import { afterEach, describe, expect, it, vi } from 'vitest';
import { API_URLS, findCity, forecastDate, getWeather, readSavedCity, saveCity, SERVICE_ERROR, STORAGE_KEY, weatherCondition } from '@/lib/weather';

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); localStorage.clear(); });
describe('City search', () => {
  it('rejects an empty search without requesting the API', async () => {
    const fetchMock = vi.fn(); vi.stubGlobal('fetch', fetchMock);
    await expect(findCity('   ')).rejects.toThrow('Please enter a city name.');
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('trims and encodes city input and returns the first city', async () => {
    const city = { name: 'Chennai', country: 'India', latitude: 13.08, longitude: 80.27 };
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ results: [city, { ...city, name: 'Other' }] }) });
    vi.stubGlobal('fetch', fetchMock);
    expect(await findCity('  São Paulo  ')).toEqual(city);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${API_URLS.geocoding}?name=S%C3%A3o%20Paulo&count=1&language=en&format=json`);
  });
  it('reports a missing city', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) }));
    await expect(findCity('invalid-city')).rejects.toThrow('City not found. Please check the spelling.');
  });
  it('reports failed HTTP responses', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
    await expect(findCity('Chennai')).rejects.toThrow(SERVICE_ERROR);
  });
  it('reports connection failures', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network')));
    await expect(findCity('Chennai')).rejects.toThrow(SERVICE_ERROR);
  });
});
describe('Weather service', () => {
  it('requests five days, Celsius, and automatic timezone', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) });
    vi.stubGlobal('fetch', fetchMock);
    await expect(getWeather(13.08, 80.27)).rejects.toThrow(SERVICE_ERROR);
    const url = new URL(String(fetchMock.mock.calls[0]?.[0]));
    expect(url.searchParams.get('forecast_days')).toBe('5');
    expect(url.searchParams.get('timezone')).toBe('auto');
    expect(url.searchParams.get('temperature_unit')).toBe('celsius');
    expect(url.searchParams.get('latitude')).toBe('13.08');
    expect(url.searchParams.get('daily')).toContain('weather_code');
  });
  it.each([[0, 'sun'], [2, 'partly'], [3, 'cloud'], [45, 'fog'], [51, 'rain'], [65, 'rain'], [73, 'snow'], [95, 'storm'], [99, 'storm']] as const)('maps WMO code %i to %s', (code, kind) => {
    expect(weatherCondition(code).kind).toBe(kind);
  });
  it('handles an unknown weather code safely', () => {
    expect(weatherCondition(500).label).toBe('Unknown conditions');
  });
  it('formats a calendar date without UTC shifts', () => {
    expect(forecastDate('2026-12-28', { weekday: 'long' })).toBe('Monday');
  });
});
describe('City preference', () => {
  it('defaults to Chennai without a stored city', () => { expect(readSavedCity()).toBe('Chennai'); });
  it('restores the last city', () => { saveCity('London'); expect(readSavedCity()).toBe('London'); expect(localStorage.getItem(STORAGE_KEY)).toBe('London'); });
  it('handles blocked storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(readSavedCity()).toBe('Chennai'); expect(() => saveCity('London')).not.toThrow();
  });
});
