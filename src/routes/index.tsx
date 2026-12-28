import { createFileRoute } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, ArrowUpRight, Check, CloudSun, Droplets, Globe2, Info, LoaderCircle, MapPin, RefreshCw, Search, Sunrise, Sunset, Wind } from 'lucide-react';
import { WeatherIcon } from '@/components/weather-icon';
import { forecastDate, initialWeatherQuery, loadWeather, localTime, readSavedCity, saveCity, SERVICE_ERROR, weatherCondition, type WeatherData } from '@/lib/weather';

export const Route = createFileRoute('/')({
  loader: ({ context }) => context.queryClient.ensureQueryData(initialWeatherQuery),
  head: () => ({ meta: [
    { title: 'SkyCast Weather — Your sky, at a glance' },
    { name: 'description', content: 'Explore live weather conditions and a five-day forecast for cities worldwide with SkyCast Weather.' },
    { property: 'og:title', content: 'SkyCast Weather — Live Weather Forecast' },
    { property: 'og:description', content: 'Your daily dose of clarity. Live city weather and a five-day forecast, powered by Open-Meteo.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  pendingComponent: PendingDashboard,
  errorComponent: () => <PendingDashboard failed />,
  component: Dashboard,
});
function Header() {
  return <header className="site-header"><div className="brand"><span className="brand-icon"><CloudSun size={29} strokeWidth={1.6} /></span><div><span className="brand-name">SkyCast<span> Weather</span></span><p>Live Weather Forecast</p></div></div><span className="header-tag"><span className="status-dot" />A world of weather. One place.</span><div className="unit-badge">°C <span>Celsius</span></div></header>;
}
function Footer() {
  return <footer className="site-footer"><p>Powered by <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo <ArrowUpRight size={12} /></a><span className="footer-divider">|</span>SkyCast Weather</p><span>Made for a clearer day.</span></footer>;
}
function Intro() {
  return <div className="intro"><div className="eyebrow"><span /> EVERY DAY, A NEW SKY</div><h1>Your sky, at a glance<span>.</span></h1><p>A little weather insight. A better-planned day.</p></div>;
}
function PendingDashboard({ failed = false }: { failed?: boolean }) {
  return <div className="app-shell"><Header /><main><Intro /><div className="pending-panel glass" role="status"><CloudSun size={60} /><h2>{failed ? 'Let’s try that again' : 'A clearer forecast is on its way'}</h2><p>{failed ? SERVICE_ERROR : 'Loading weather data...'}</p>{failed && <button className="primary-button" onClick={() => window.location.reload()}>Try again</button>}{!failed && <LoaderCircle className="spin" size={22} />}</div></main><Footer /></div>;
}
function Dashboard() {
  const { data: initial } = useSuspenseQuery(initialWeatherQuery);
  const [data, setData] = useState<WeatherData | null>(initial.data);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [message, setMessage] = useState(initial.error ?? 'Weather data loaded successfully.');
  const [isError, setIsError] = useState(Boolean(initial.error));
  const busy = useRef(false);
  const restored = useRef(false);
  async function search(name: string) {
    if (busy.current) return;
    const city = name.trim();
    if (!city) { setMessage('Please enter a city name.'); setIsError(true); return; }
    busy.current = true;
    setLoading(true); setIsError(false); setMessage('Loading weather data...');
    try {
      const result = await loadWeather(city);
      setData(result); saveCity(result.city.name); setInput('');
      setMessage('Weather data loaded successfully.');
    } catch (error) { setIsError(true); setMessage(error instanceof Error ? error.message : SERVICE_ERROR); }
    finally { busy.current = false; setLoading(false); }
  }
  useEffect(() => {
    setHydrated(true);
    if (restored.current) return;
    restored.current = true;
    const saved = readSavedCity();
    if (saved !== 'Chennai') void search(saved);
    else if (initial.data) saveCity(initial.data.city.name);
  }, []);
  function submit(event: FormEvent) { event.preventDefault(); void search(input); }
  const current = data?.weather.current;
  const daily = data?.weather.daily;
  const condition = current ? weatherCondition(current.weather_code) : null;
  const currentDate = current?.time.split('T')[0];
  const updated = data ? new Date(data.updated).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: data.weather.timezone }) : '';
  return <div className="app-shell"><Header /><main><Intro />
    <section className="search-section" aria-label="City search">
      <form className="search-form glass" onSubmit={submit}><Search size={20} className="search-leading" /><label htmlFor="city-search" className="sr-only">City name</label><input id="city-search" value={input} onChange={e => setInput(e.target.value)} placeholder="Search for a city..." autoComplete="off" maxLength={120} disabled={loading} /><span className="enter-hint">↵</span><button className="primary-button" type="submit" disabled={loading || !hydrated}>{loading ? <LoaderCircle size={17} className="spin" /> : <Search size={17} />}<span>{loading ? 'Searching...' : 'Search city'}</span></button></form>
      <div className="search-suggestions"><span>Explore somewhere new</span>{['Chennai', 'London', 'Tokyo', 'New York'].map(city => <button key={city} disabled={loading || !hydrated} onClick={() => void search(city)}>{city}<ArrowUpRight size={12} /></button>)}</div>
    </section>
    <div className={`feedback ${isError ? 'feedback--error' : ''}`} role={isError ? 'alert' : 'status'} aria-live="polite">{loading ? <LoaderCircle size={14} className="spin" /> : isError ? <Info size={14} /> : <Check size={14} />}<span>{message}</span></div>
    {data && current && daily && condition ? <div className={`weather-content ${loading ? 'is-loading' : ''}`} aria-busy={loading}>
      <div className="dashboard-heading"><h2><MapPin size={18} />Weather overview</h2><button className="refresh-button" disabled={loading || !hydrated} onClick={() => void search(data.city.name)} aria-label="Refresh weather"><RefreshCw size={15} className={loading ? 'spin' : ''} /><span>Refresh weather</span></button></div>
      <div className="overview-grid">
        <section className="current-card glass" aria-label="Current weather"><div className="current-top"><span className="section-kicker">CURRENT WEATHER</span><span className="live-pill"><span className="status-dot" />Live forecast</span></div>
          <div className="location"><h2>{data.city.name}</h2><p><MapPin size={14} />{data.city.country ?? data.city.admin1 ?? 'Worldwide'}<span>•</span>{currentDate ? forecastDate(currentDate, { weekday: 'long', month: 'short', day: 'numeric' }) : ''}</p></div>
          <div className="temperature-row"><div><div className="temperature">{Math.round(current.temperature_2m)}<span>°<small>C</small></span></div><p className="condition-label">{condition.label}</p><p className="feels-like">Feels like {Math.round(current.apparent_temperature)}°C</p></div><WeatherIcon code={current.weather_code} size="large" night={current.is_day === 0} /></div>
          <div className="current-bottom"><span><ArrowUp size={14} />High <strong>{Math.round(daily.temperature_2m_max[0] ?? current.temperature_2m)}°</strong><span className="metric-separator" /><ArrowDown size={14} />Low <strong>{Math.round(daily.temperature_2m_min[0] ?? current.temperature_2m)}°</strong></span><span className="updated">Updated {updated}</span></div>
        </section>
        <section className="details-section" aria-labelledby="details-title"><h3 id="details-title">Today’s highlights <span>THE LITTLE DETAILS</span></h3><div className="details-grid">
          <div className="detail-card glass"><span className="detail-icon"><Droplets size={21} /></span><p>Humidity</p><div>{current.relative_humidity_2m}<small>%</small></div><span className="detail-caption">Relative humidity</span></div>
          <div className="detail-card glass"><span className="detail-icon"><Wind size={21} /></span><p>Wind speed</p><div>{Math.round(current.wind_speed_10m)}<small>km/h</small></div><span className="detail-caption">At 10 meters</span></div>
          <div className="detail-card glass"><span className="detail-icon sunrise-icon"><Sunrise size={22} /></span><p>Sunrise</p><div className="time-value">{localTime(daily.sunrise[0]).split(' ')[0]}<small>{localTime(daily.sunrise[0]).split(' ')[1]}</small></div><span className="detail-caption">First light of the day</span></div>
          <div className="detail-card glass"><span className="detail-icon sunset-icon"><Sunset size={22} /></span><p>Sunset</p><div className="time-value">{localTime(daily.sunset[0]).split(' ')[0]}<small>{localTime(daily.sunset[0]).split(' ')[1]}</small></div><span className="detail-caption">The day winds down</span></div>
        </div></section>
      </div>
      <section className="forecast-section" aria-labelledby="forecast-title"><div className="forecast-heading"><h2 id="forecast-title">Five-Day Forecast</h2><span>A look at the days ahead <span className="forecast-unit">°C</span></span></div><div className="forecast-grid">{daily.time.map((date, i) => {
        const dayCondition = weatherCondition(daily.weather_code[i] ?? -1);
        return <article className={`forecast-card glass ${i === 0 ? 'forecast-card--today' : ''}`} key={date} aria-label={`${i === 0 ? 'Today' : forecastDate(date, { weekday: 'long' })} forecast`}><div className="forecast-day"><h3>{i === 0 ? 'Today' : forecastDate(date, { weekday: 'short' })}</h3>{i === 0 && <span className="today-dot" />}</div><p className="forecast-date">{forecastDate(date, { month: 'short', day: 'numeric' })}</p><WeatherIcon code={daily.weather_code[i] ?? -1} /><p className="forecast-condition">{dayCondition.label}</p><div className="forecast-temperatures"><strong>{Math.round(daily.temperature_2m_max[i] ?? 0)}°</strong><span>{Math.round(daily.temperature_2m_min[i] ?? 0)}°</span></div><div className="rain-chance"><Droplets size={12} />{daily.precipitation_probability_max[i] === null ? '—' : `${daily.precipitation_probability_max[i] ?? 0}%`}<span>rain</span></div></article>;
      })}</div></section>
    </div> : <section className="empty-state glass"><CloudSun size={56} /><h2>Your next forecast starts here</h2><p>Search for a city to see its current weather and five-day forecast.</p></section>}
    <div className="live-note"><span className="note-icon"><Globe2 size={20} /></span><div><h3>Real weather. Right now.</h3><p>Weather information is retrieved from the live Open-Meteo API. Forecasts update as the sky changes.</p></div><span className="no-key"><span className="status-dot" />No API key needed</span></div>
  </main><Footer /></div>;
}
