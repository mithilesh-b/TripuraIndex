export type CurrentWeather = {
  temperatureC: number;
  weatherCode: number | null;
  observedAt: string | null;
};

const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast';
const AGARTALA_LATITUDE = 23.8315;
const AGARTALA_LONGITUDE = 91.2868;

export function parseCurrentWeather(data: unknown): CurrentWeather | null {
  if (!data || typeof data !== 'object') return null;
  const current = (data as { current?: unknown }).current;
  if (!current || typeof current !== 'object') return null;
  const record = current as Record<string, unknown>;
  const temperatureC = record.temperature_2m;
  if (
    typeof temperatureC !== 'number' ||
    !Number.isFinite(temperatureC) ||
    temperatureC < -60 ||
    temperatureC > 60
  ) {
    return null;
  }
  const weatherCode =
    typeof record.weather_code === 'number' && Number.isFinite(record.weather_code)
      ? record.weather_code
      : null;
  const observedAt =
    typeof record.time === 'string' && Number.isFinite(Date.parse(record.time))
      ? record.time
      : null;
  return { temperatureC, weatherCode, observedAt };
}

export async function fetchAgartalaWeather(): Promise<CurrentWeather | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  try {
    const url = new URL(OPEN_METEO_URL);
    url.searchParams.set('latitude', String(AGARTALA_LATITUDE));
    url.searchParams.set('longitude', String(AGARTALA_LONGITUDE));
    url.searchParams.set('current', 'temperature_2m,weather_code');
    url.searchParams.set('timezone', 'Asia/Kolkata');
    const response = await fetch(url, {
      signal: controller.signal,
      next: { revalidate: 600 },
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return null;
    return parseCurrentWeather(await response.json());
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
