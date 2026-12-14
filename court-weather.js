// Shared by the homepage, sign-up and pairings. Use the courts' coordinates.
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

    const panel = document.getElementById('courtOutlook');
    const summary = panel.querySelector('summary');
    const list = panel.querySelector('.court-hours');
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
        list.replaceChildren();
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
        try {
            const res = await fetch('/api/weather', { signal: AbortSignal.timeout(12500) });
            if (!res.ok) throw new Error();
            const data = await res.json();
            if (!Array.isArray(data.hours) || !Number.isFinite(data.checked)) throw new Error();
            forecast = data;
        } catch {
            if (!forecast || Math.abs(Date.now() - forecast.checked) > 30 * 60000) forecast = null;
        }
        renderSession();
        const cur = forecast?.current || {};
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

    panel.addEventListener("slotchange", renderSession);
    refresh();
    setInterval(refresh, 600000);
})();
