// Current conditions set the light on every page. Only session pages need the outlook.
(() => {
    const WEATHER_CODES = {
        0: 'Clear', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Overcast',
        45: 'Foggy', 48: 'Foggy',
        51: 'Light drizzle', 53: 'Drizzle', 55: 'Dense drizzle',
        61: 'Light rain', 63: 'Rain', 65: 'Heavy rain',
        71: 'Snow', 73: 'Snow', 75: 'Heavy snow',
        80: 'Light showers', 81: 'Rain showers', 82: 'Heavy showers',
        56: 'Freezing drizzle', 57: 'Freezing drizzle', 66: 'Freezing rain', 67: 'Freezing rain',
        77: 'Snow grains', 85: 'Snow showers', 86: 'Heavy snow showers',
        95: 'Thunderstorm', 96: 'Thunderstorm with hail', 99: 'Thunderstorm with hail'
    };

    // WMO codes describe current conditions. A high probability alone shouldn't
    // make the courts look wet. Keep the original photograph on missing data.
    const skies = {
        clear: [0, 1], broken: [2], overcast: [3], mist: [45, 48],
        rain: [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82],
        snow: [71, 73, 75, 77, 85, 86], storm: [95, 96, 99]
    };

    // Approximate solar elevation at the courts. Work in UTC so visitors abroad
    // and the two UK clock changes see the same light as people in Didsbury.
    function daylight(time) {
        const d = new Date(time);
        const minutes = d.getUTCHours() * 60 + d.getUTCMinutes();
        const days = (time - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400000;
        const rad = Math.PI / 180;
        const phase = 2 * Math.PI * (days - 0.5) / 365.25;
        const correction = 229.18 * (0.000075 + 0.001868 * Math.cos(phase)
            - 0.032077 * Math.sin(phase) - 0.014615 * Math.cos(2 * phase) - 0.040849 * Math.sin(2 * phase));
        const angle = (minutes + correction - 4 * 2.2298 - 720) / 4 * rad;
        const latitude = 53.4099 * rad;
        const declination = 23.44 * rad * Math.sin(2 * Math.PI * (days - 79) / 365.25);
        const elevation = Math.asin(Math.sin(latitude) * Math.sin(declination)
            + Math.cos(latitude) * Math.cos(declination) * Math.cos(angle)) / rad;
        return elevation < -6 ? 'night' : elevation < 7 ? (angle < 0 ? 'dawn' : 'dusk') : 'day';
    }

    const glyphs = {
        sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4L19 5',
        moon: 'M21 14A9.3 9.3 0 0 1 10 3a9.2 9.2 0 1 0 11 11Z',
        cloud: 'M6 18a4.5 4.5 0 0 1-.3-9A6.5 6.5 0 0 1 18 10a4 4 0 0 1 0 8Z',
        mist: 'M5 6h14M2 10h15M6 14h16M4 18h14',
        rain: 'M5 15a4 4 0 0 1 0-8 6 6 0 0 1 11.5 1A4 4 0 1 1 19 15M9 14l-2 5m7-5-3 8m7-5-1 3',
        snow: 'M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4-1-1-4M17 19l-1-4 4-1M4 14l4 1-1 4M17 5l-1 4 4 1',
        storm: 'M5 15a4 4 0 0 1 0-8 6 6 0 0 1 11.5 1A4 4 0 1 1 19 15M13 11l-4 6h5l-3 5'
    };

    function setAtmosphere(code, time) {
        const root = document.documentElement;
        const sky = Object.keys(skies).find(key => skies[key].includes(code));
        if (document.querySelector('.main-container')) root.dataset.courtPage = 'true';
        const icon = document.querySelector('#heroPill .icon');
        if (!sky) {
            delete root.dataset.sky;
            delete root.dataset.light;
            if (icon) icon.style.display = 'none';
            return;
        }
        const light = daylight(time);
        root.dataset.sky = sky;
        root.dataset.light = light;
        if (icon) {
            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            const symbol = sky === 'clear' ? (light === 'night' ? 'moon' : 'sun') : sky;
            path.setAttribute('d', glyphs[symbol] || glyphs.cloud);
            icon.textContent = '';
            icon.append(path);
            icon.style.display = '';
        }
    }

    const panel = document.getElementById('courtOutlook');
    const summary = panel?.querySelector('summary');
    const list = panel?.querySelector('.court-hours');
    const hour = 3600000;
    const london = options => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', ...options });
    const clock = london({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    const day = london({ weekday: 'short', day: 'numeric', month: 'short' });
    const date = london({ year: 'numeric', month: '2-digit', day: '2-digit' });
    let forecast;

    function nextSlot(now) {
        const chosen = panel.dataset.date;
        const times = panel.dataset.slot?.match(/(\d{1,2}):00\s*(AM|PM)?\s*(?:to|[-–])\s*(\d{1,2}):00\s*(AM|PM)/i);
        const to24 = (n, period) => Number(n) % 12 + (period.toUpperCase() === 'PM' ? 12 : 0);
        for (let i = -4; i <= 96; i++) {
            const start = (Math.floor(now / hour) + i) * hour;
            const weekday = day.format(start).slice(0, 3);
            const selected = chosen && date.format(start).split('/').reverse().join('-') === chosen;
            let slot = { Mon: [18,20], Thu: [18,20], Sat: [11,13] }[weekday];
            if (selected && times) slot = [to24(times[1], times[2] || times[4]), to24(times[3], times[4])];
            if (!slot || Number(clock.format(start).slice(0,2)) !== slot[0]) continue;
            const end = start + (slot[1] - slot[0]) * hour;
            if (end <= now || end <= start) continue;
            if (chosen && !selected && chosen >= date.format(now).split('/').reverse().join('-')) continue;
            return { start, end };
        }
    }

    function add(tag, text) {
        const node = document.createElement(tag);
        node.textContent = text;
        list.append(node);
    }

    function renderSession() {
        list.textContent = '';
        const now = Date.now();
        const slot = nextSlot(now);
        summary.textContent = 'Session forecast unavailable';
        if (!slot || !forecast || Math.abs(now - forecast.checked) > 30 * 60000) return;
        const { start, end } = slot;
        const label = day.format(start) + ' · ' + clock.format(start) + '–' + clock.format(end);
        const rows = forecast.hours.filter(h => h.time >= start && h.time < end);
        if (rows.length !== (end - start) / hour) {
            summary.textContent = label + ' · Forecast incomplete';
            return;
        }
        const peak = Math.max(...rows.filter(h => h.time + hour > now).map(h => h.p));
        const risk = peak >= 60 ? 'High rain risk' : peak >= 30 ? 'Possible rain' : 'Low rain risk';
        summary.textContent = label + ' · ' + risk + ' (' + Math.round(peak) + '% peak)';
        for (const h of rows) {
            add('div', clock.format(h.time) + '–' + clock.format(h.time + hour)
                + ' · ' + Math.round(h.p) + '% rain' + (h.mm == null ? '' : ' · ' + h.mm.toFixed(1) + ' mm'));
            const details = [];
            if (h.temp != null) details.push(Math.round(h.temp) + '°C');
            if (h.wind != null) details.push('Wind ' + Math.round(h.wind) + ' mph');
            if (h.gust != null) details.push('Gusts ' + Math.round(h.gust) + ' mph');
            if (details.length) add('small', details.join(' · '));
        }
        const prior = forecast.hours.filter(h => h.time >= start - 2 * hour && h.time < start);
        if (prior.length === 2 && prior.every(h => h.mm != null)) {
            add('small', 'Forecast for the two hours before play · ' + (prior[0].mm + prior[1].mm).toFixed(1) + ' mm');
        }
        const sources = { DataHub: 'Met Office DataHub', UKMO: 'Met Office via Open-Meteo', 'Best Match': 'Open-Meteo Best Match' };
        add('small', [...new Set(rows.concat(prior).map(h => sources[h.source]))].join(' + ') + ' · Checked ' + clock.format(forecast.checked));
        add('small', 'Peak is the highest hourly chance of precipitation during remaining play. Check WhatsApp for session updates.');
    }

    async function refresh() {
        const controller = new AbortController();
        const limit = setTimeout(() => controller.abort(), 12500);
        try {
            const res = await fetch('/api/weather', { signal: controller.signal });
            if (!res.ok) throw new Error();
            const data = await res.json();
            if (!Array.isArray(data.hours) || !Number.isFinite(data.checked)) throw new Error();
            forecast = data;
        } catch {
            if (!forecast || Math.abs(Date.now() - forecast.checked) > 30 * 60000) forecast = null;
        }
        clearTimeout(limit);
        const cur = forecast?.current || {};
        setAtmosphere(cur.weather_code, Date.now());
        if (document.querySelector('main .slots')) {
            document.dispatchEvent(new CustomEvent('clubforecast', {detail: forecast}));
        }
        if (!panel) return;
        renderSession();
        const temp = cur.temperature_2m == null ? '' : Math.round(cur.temperature_2m) + '°C';
        const rain = cur.precipitation_probability;
        const condition = WEATHER_CODES[cur.weather_code];
        document.getElementById('rainAlertBanner').style.display = rain >= 60 ? 'block' : 'none';
        const hero = document.getElementById('heroTemp');
        if (!hero) return;
        const details = [condition, rain == null ? null : rain + '% rain'].filter(Boolean);
        hero.textContent = temp || '';
        document.getElementById('heroSep').style.display = temp && details.length ? '' : 'none';
        document.getElementById('heroConditions').textContent = details.join(' · ')
            || (temp ? '' : 'Weather unavailable, check WhatsApp');
    }

    panel?.addEventListener("slotchange", renderSession);
    // A suspended phone tab can reopen hours after sunset.
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden && (!forecast || Date.now() - forecast.checked >= 600000)) refresh();
    });
    refresh();
    setInterval(() => { if (!document.hidden) refresh(); }, 600000);
})();
