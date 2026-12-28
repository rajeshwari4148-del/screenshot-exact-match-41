import { Cloud, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Moon, Sun } from 'lucide-react';
import { weatherCondition } from '@/lib/weather';

export function WeatherIcon({ code, size = 'normal', night = false }: { code: number; size?: 'normal' | 'large' | 'small'; night?: boolean }) {
  const { kind } = weatherCondition(code);
  const Icon = kind === 'sun' ? (night ? Moon : Sun) : kind === 'partly' ? CloudSun : kind === 'rain' ? CloudRain : kind === 'snow' ? CloudSnow : kind === 'storm' ? CloudLightning : kind === 'fog' ? CloudFog : Cloud;
  return <span className={`weather-icon weather-icon--${kind} weather-icon--${size}`} aria-hidden="true"><Icon strokeWidth={1.4} /></span>;
}
