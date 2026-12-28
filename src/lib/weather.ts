import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';

export const API_URLS = {
  geocoding: 'https://geocoding-api.open-meteo.com/v1/search',
  forecast: 'https://api.open-meteo.com/v1/forecast',
};
export const SERVICE_ERROR = 'Unable to connect to the weather service. Please try again.';
export const STORAGE_KEY = 'skycast-last-city';
const citySchema = z.object({ name: z.string(), country: z.string().optional(), latitude: z.number(), longitude: z.number(), admin1: z.string().optional() });
const forecastSchema = z.object({
  timezone: z.string(),
  current: z.object({ time: z.string(), temperature_2m: z.number(), weather_code: z.number(), is_day: z.number(), relative_humidity_2m: z.number(), apparent_temperature: z.number(), wind_speed_10m: z.number() }),
  daily: z.object({ time: z.array(z.string()).length(5), weather_code: z.array(z.number()).length(5), temperature_2m_max: z.array(z.number()).length(5), temperature_2m_min: z.array(z.number()).length(5), sunrise: z.array(z.string()).length(5), sunset: z.array(z.string()).length(5), precipitation_probability_max: z.array(z.number().nullable()).length(5) }),
});
export type City = z.infer<typeof citySchema>;
export type Weather = z.infer<typeof forecastSchema>;
export type WeatherData = { city: City; weather: Weather; updated: string };
export type WeatherResult = { data: WeatherData | null; error: string | null };

async function fetchJSON(url: string): Promise<unknown> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error(SERVICE_ERROR);
    return await response.json();
  } catch { throw new Error(SERVICE_ERROR); }
}
export async function findCity(name: string): Promise<City> {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('Please enter a city name.');
  const raw = await fetchJSON(`${API_URLS.geocoding}?name=${encodeURIComponent(trimmed)}&count=1&language=en&format=json`);
  const parsed = z.object({ results: z.array(citySchema).optional() }).safeParse(raw);
  if (!parsed.success) throw new Error(SERVICE_ERROR);
  const city = parsed.data.results?.[0];
  if (!city) throw new Error('City not found. Please check the spelling.');
  return city;
}
export async function getWeather(lat: number, lon: number): Promise<Weather> {
  const params = new URLSearchParams({ latitude: String(lat), longitude: String(lon), current: 'temperature_2m,weather_code,is_day,relative_humidity_2m,apparent_temperature,wind_speed_10m', daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max', forecast_days: '5', timezone: 'auto', temperature_unit: 'celsius', wind_speed_unit: 'kmh' });
  const parsed = forecastSchema.safeParse(await fetchJSON(`${API_URLS.forecast}?${params}`));
  if (!parsed.success) throw new Error(SERVICE_ERROR);
  return parsed.data;
}
export async function loadWeather(name: string): Promise<WeatherData> {
  const city = await findCity(name);
  const weather = await getWeather(city.latitude, city.longitude);
  return { city, weather, updated: new Date().toISOString() };
}
export const initialWeatherQuery = queryOptions({ queryKey: ['weather', 'Chennai'], staleTime: 60000, queryFn: async (): Promise<WeatherResult> => {
  try { return { data: await loadWeather('Chennai'), error: null }; }
  catch (error) { return { data: null, error: error instanceof Error ? error.message : SERVICE_ERROR }; }
} });

export type WeatherKind = 'sun' | 'partly' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm';
// WMO code reference: https://open-meteo.com/en/docs#weather_variable_documentation
const CONDITIONS: Record<number, { label: string; kind: WeatherKind }> = {
  0: { label: 'Clear sky', kind: 'sun' }, 1: { label: 'Mainly clear', kind: 'partly' },
  2: { label: 'Partly cloudy', kind: 'partly' }, 3: { label: 'Cloudy', kind: 'cloud' },
  45: { label: 'Fog', kind: 'fog' }, 48: { label: 'Rime fog', kind: 'fog' },
  51: { label: 'Light drizzle', kind: 'rain' }, 53: { label: 'Drizzle', kind: 'rain' }, 55: { label: 'Dense drizzle', kind: 'rain' },
  56: { label: 'Freezing drizzle', kind: 'rain' }, 57: { label: 'Freezing drizzle', kind: 'rain' },
  61: { label: 'Light rain', kind: 'rain' }, 63: { label: 'Rain', kind: 'rain' }, 65: { label: 'Heavy rain', kind: 'rain' },
  66: { label: 'Freezing rain', kind: 'rain' }, 67: { label: 'Heavy freezing rain', kind: 'rain' },
  71: { label: 'Light snow', kind: 'snow' }, 73: { label: 'Snow', kind: 'snow' }, 75: { label: 'Heavy snow', kind: 'snow' }, 77: { label: 'Snow grains', kind: 'snow' },
  80: { label: 'Rain showers', kind: 'rain' }, 81: { label: 'Rain showers', kind: 'rain' }, 82: { label: 'Heavy rain showers', kind: 'rain' },
  85: { label: 'Snow showers', kind: 'snow' }, 86: { label: 'Heavy snow showers', kind: 'snow' },
  95: { label: 'Thunderstorm', kind: 'storm' }, 96: { label: 'Thunderstorm with hail', kind: 'storm' }, 97: { label: 'Heavy thunderstorm', kind: 'storm' }, 99: { label: 'Thunderstorm with hail', kind: 'storm' },
};
export function weatherCondition(code: number): { label: string; kind: WeatherKind } {
  return CONDITIONS[code] ?? { label: 'Unknown conditions', kind: 'cloud' };
}
export function forecastDate(date: string, options: Intl.DateTimeFormatOptions): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString('en-US', options);
}
export function localTime(iso: string | undefined): string {
  if (!iso) return '—';
  const time = iso.split('T')[1];
  if (!time) return '—';
  const [hours, minutes] = time.split(':');
  const h = Number(hours);
  return `${h % 12 || 12}:${minutes ?? '00'} ${h >= 12 ? 'PM' : 'AM'}`;
}
export function readSavedCity(): string {
  try { return window.localStorage.getItem(STORAGE_KEY)?.trim() || 'Chennai'; }
  catch { return 'Chennai'; }
}
export function saveCity(name: string): void {
  try { window.localStorage.setItem(STORAGE_KEY, name); } catch { /* Storage can be unavailable in private browsing. */ }
}
