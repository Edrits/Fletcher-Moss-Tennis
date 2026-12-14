// Shared by the homepage, sign-up and pairings. Use the courts' coordinates.
(() => {
    const endpoint = 'https://api.open-meteo.com/v1/forecast?latitude=53.4099&longitude=-2.2298'
        + '&current=temperature_2m,weather_code,precipitation_probability';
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

    async function readForecast(model) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);
        try {
            const response = await fetch(endpoint + model + '&timeformat=unixtime', { signal: controller.signal });
            if (!response.ok) return {};
            const { current } = await response.json();
            if (!Number.isFinite(current?.time) || Math.abs(Date.now() / 1000 - current.time) > 3600) return {};
            const { temperature_2m: temp, weather_code: code, precipitation_probability: rain } = current;
            return {
                temp: Number.isFinite(temp) ? Math.round(temp) + '°C' : undefined,
                condition: Number.isInteger(code) ? WEATHER_CODES[code] : undefined,
                rain: Number.isFinite(rain) && rain >= 0 && rain <= 100 ? rain : undefined
            };
        } catch {
            return {};
        } finally {
            clearTimeout(timeout);
        }
    }

    async function refresh() {
        const forecast = await readForecast('&models=ukmo_seamless');
        // Fill only missing readings from Open-Meteo's automatic model selection.
        if (!forecast.temp || !forecast.condition || forecast.rain == null) {
            const backup = await readForecast('');
            forecast.temp ??= backup.temp;
            forecast.condition ??= backup.condition;
            forecast.rain ??= backup.rain;
        }
        const { temp, condition, rain } = forecast;
        document.getElementById('rainAlertBanner').style.display = rain >= 60 ? 'block' : 'none';
        const hero = document.getElementById('heroTemp');
        if (!hero) return;
        const details = [condition, rain == null ? null : rain + '% rain'].filter(Boolean);
        hero.textContent = temp || '';
        document.getElementById('heroSep').style.display = temp && details.length ? '' : 'none';
        document.getElementById('heroConditions').textContent = details.join(' · ')
            || (temp ? '' : 'Weather unavailable, check WhatsApp');
    }

    refresh();
    setInterval(refresh, 600000);
})();
