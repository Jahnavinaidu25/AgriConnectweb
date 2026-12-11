export interface WeatherDay {
  date: string;
  tempMax: number;
  tempMin: number;
  rainMm: number;
  precipChance: number;
  condition: string;
}

export interface WeatherSummary {
  locationName: string;
  temperatureC: number;
  humidity: number;
  windKmh: number;
  rainMm: number;
  condition: string;
  advisory: string;
  forecast: WeatherDay[];
  fetchedAt: string;
}

function decodeWmoCode(code: number): string {
  if (code === 0) return 'Clear Sky';
  if (code <= 3) return 'Partly Cloudy';
  if (code <= 48) return 'Morning Fog';
  if (code <= 57) return 'Light Drizzle';
  if (code <= 67) return 'Rain Showers';
  if (code <= 77) return 'Cool Overcast';
  if (code <= 82) return 'Heavy Rain';
  if (code <= 99) return 'Thunderstorm';
  return 'Fair Weather';
}

function buildAgriAdvisory(temp: number, rainMm: number, windKmh: number): string {
  if (rainMm >= 4) {
    return 'High rainfall expected — hold drone spraying and schedule drainage checks.';
  }
  if (windKmh >= 18) {
    return 'Gusty winds — ideal for harvesting/winnowing, avoid foliar drone spraying.';
  }
  if (temp >= 34) {
    return 'Warm afternoon conditions — schedule irrigation and soil tilling early morning.';
  }
  return 'Favorable field conditions for plowing, spraying, and crop operations.';
}

export async function fetchLocalWeather(
  lat: number,
  lng: number,
  locationName: string,
): Promise<WeatherSummary> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}` +
    `&longitude=${encodeURIComponent(lng)}` +
    `&current=temperature_2m,relative_humidity_2m,rain,wind_speed_10m,weather_code` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,rain_sum,precipitation_probability_max` +
    `&timezone=auto&forecast_days=4`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Weather service returned ${response.status}`);
  }
  const data = await response.json();

  const current = data.current ?? {};
  const daily = data.daily ?? {};
  const temp = Math.round((current.temperature_2m ?? 26) * 10) / 10;
  const rainMm = Math.round((current.rain ?? 0) * 10) / 10;
  const windKmh = Math.round((current.wind_speed_10m ?? 8) * 10) / 10;
  const humidity = Math.round(current.relative_humidity_2m ?? 60);
  const condition = decodeWmoCode(Number(current.weather_code ?? 0));

  const dates: string[] = daily.time ?? [];
  const forecast: WeatherDay[] = dates.slice(1, 4).map((d, idx) => {
    const i = idx + 1;
    return {
      date: d,
      tempMax: Math.round(daily.temperature_2m_max?.[i] ?? temp + 3),
      tempMin: Math.round(daily.temperature_2m_min?.[i] ?? temp - 5),
      rainMm: Math.round((daily.rain_sum?.[i] ?? 0) * 10) / 10,
      precipChance: Math.round(daily.precipitation_probability_max?.[i] ?? 0),
      condition: decodeWmoCode(Number(daily.weather_code?.[i] ?? 0)),
    };
  });

  return {
    locationName,
    temperatureC: temp,
    humidity,
    windKmh,
    rainMm,
    condition,
    advisory: buildAgriAdvisory(temp, rainMm, windKmh),
    forecast,
    fetchedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
}
