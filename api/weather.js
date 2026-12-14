import { command, isConfigured } from './_lib/redis.js';

const hour = 3600000;
const location = 'latitude=53.4099&longitude=-2.2298';
const openUrl = 'https://api.open-meteo.com/v1/forecast?' + location
    + '&timeformat=unixtime&wind_speed_unit=mph&past_hours=6&forecast_hours=100'
    + '&current=temperature_2m,weather_code,precipitation_probability'
    + '&hourly=precipitation_probability,precipitation,wind_speed_10m,wind_gusts_10m,temperature_2m';
const spotUrl = 'https://data.hub.api.metoffice.gov.uk/sitespecific/v0/point/hourly?'
    + location + '&excludeParameterMetadata=true';

const valid = (n, min, max) => Number.isFinite(n) && n >= min && n <= max ? n : null;
const mph = n => Number.isFinite(n) ? n * 2.23694 : null;

async function read(url, headers) {
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(4000), redirect: 'error' });
    if (!response.ok) throw new Error('Forecast unavailable');
    return response.json();
}

// Share a 10-minute fetch allowance across Vercel instances, even on upstream failure.
// If the limiter is offline, skip the paid-capable provider entirely.
async function spot() {
    const key = process.env.MET_OFFICE_API_KEY;
    if (!key || !isConfigured()) return [];
    const cache = 'fm:weather:spot:v1';
    const cached = await command(['GET', cache]);
    if (cached) return JSON.parse(cached);
    if (!await command(['SET', cache + ':lock', '1', 'NX', 'EX', 600])) return [];
    const data = await read(spotUrl, { apikey: key });
    const props = data.features?.[0]?.properties;
    const run = Date.parse(props?.modelRunDate);
    if (Number.isFinite(run) && Date.now() - run > 6 * hour) return [];
    const rows = props.timeSeries.map(r => ({
        end: Date.parse(r.time), p: r.probOfPrecipitation, mm: r.totalPrecipAmount,
        wind: mph(r.windSpeed10m), gust: mph(r.max10mWindGust ?? r.max10MWindGust ?? r.windGustSpeed10m),
        temp: r.screenTemperature
    }));
    await command(['SET', cache, JSON.stringify(rows), 'EX', 600]).catch(() => {});
    return rows;
}

async function open(model) {
    const { current, hourly: h } = await read(openUrl + model);
    const rows = h?.time?.map((time, i) => ({
        end: time * 1000, p: h.precipitation_probability?.[i], mm: h.precipitation?.[i],
        wind: h.wind_speed_10m?.[i], gust: h.wind_gusts_10m?.[i], temp: h.temperature_2m?.[i]
    })) || [];
    return { current, rows };
}

// Hourly accumulations are stamped at the END of the period. Instantaneous wind
// and temperature use the sample at the beginning of the playing hour.
export function normalise(rows, source) {
    const result = new Map();
    const samples = new Map(rows.map(r => [r.end, r]));
    for (const r of rows) {
        const time = r.end - hour;
        const start = samples.get(time);
        const p = valid(r.p, 0, 100);
        if (!Number.isFinite(time) || p === null) continue;
        result.set(time, { time, source, p, mm: valid(r.mm, 0, 300),
            wind: valid(start?.wind, 0, 200), gust: valid(r.gust, 0, 250),
            temp: valid(start?.temp, -50, 60) });
    }
    return result;
}

export default async function handler(req, res) {
    if (req.method !== 'GET') return res.status(405).end();
    const [direct, uk] = await Promise.all([
        Promise.race([spot(), new Promise(resolve => {
            const timer = setTimeout(() => resolve([]), 5000);
            timer.unref?.();
        })]).catch(() => []),
        open('&models=ukmo_seamless').catch(() => ({}))
    ]);
    const now = Date.now();
    const base = Math.floor(now / hour) * hour;
    const times = Array.from({ length: 101 }, (_, i) => base + (i - 4) * hour);
    const met = normalise(direct, 'DataHub');
    const local = normalise(uk.rows || [], 'UKMO');
    const fresh = c => Number.isFinite(c?.time) && Math.abs(now - c.time * 1000) < hour;
    const needBackup = !fresh(uk.current) || times.some(t => !met.has(t) && !local.has(t));
    const backup = needBackup ? await open('').catch(() => ({})) : {};
    const auto = normalise(backup.rows || [], 'Best Match');
    const hours = times.map(t => met.get(t) || local.get(t) || auto.get(t)).filter(Boolean);
    const c = [uk.current, backup.current].find(fresh);
    const current = c ? { temperature_2m: valid(c.temperature_2m,-50,60),
        weather_code: valid(c.weather_code,0,99), precipitation_probability: valid(c.precipitation_probability,0,100) } : null;
    if (!current && !hours.length) return res.status(503).json({ error: 'Forecast unavailable' });
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=600, stale-while-revalidate=120');
    return res.status(200).json({ checked: now, current, hours });
}
