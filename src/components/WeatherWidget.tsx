import { useEffect, useState } from 'react';
import { CloudRain, RefreshCw, Sun, Wind } from 'lucide-react';
import { LocationHub } from '../data/catalog';
import { TranslationBundle } from '../data/i18n';
import { fetchLocalWeather, WeatherSummary } from '../services/weather';

interface WeatherWidgetProps {
  hub: LocationHub;
  t: TranslationBundle;
}

export function WeatherWidget({ hub, t }: WeatherWidgetProps) {
  const [weather, setWeather] = useState<WeatherSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchLocalWeather(hub.lat, hub.lng, hub.name);
      setWeather(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.weather.unavailable);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [hub.lat, hub.lng, hub.name]);

  if (loading && !weather) {
    return (
      <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-5 animate-pulse">
        <div className="h-4 w-40 bg-slate-200 dark:bg-slate-700 rounded mb-3" />
        <div className="h-8 w-24 bg-slate-200 dark:bg-slate-700 rounded mb-2" />
        <div className="h-3 w-full bg-slate-100 dark:bg-slate-800 rounded" />
      </div>
    );
  }

  if (error && !weather) {
    return (
      <div className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-5 flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#111C16] dark:text-[#EDF5EF]">
            {t.weather.unavailable} ({hub.district})
          </p>
          <p className="text-xs text-[#4A5951] dark:text-[#9BB0A3] mt-0.5">{error}</p>
        </div>
        <button
          type="button"
          onClick={load}
          className="px-3 py-1.5 text-xs font-medium text-[#111C16] dark:text-[#EDF5EF] border border-[#E2E8E4] dark:border-[#26362C] rounded-lg hover:bg-slate-50 dark:hover:bg-[#1E2E24] whitespace-nowrap cursor-pointer"
        >
          {t.weather.retry}
        </button>
      </div>
    );
  }

  if (!weather) return null;

  return (
    <section
      aria-label="Local agricultural weather"
      className="bg-white dark:bg-[#131D17] border border-[#E2E8E4] dark:border-[#26362C] rounded-xl p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E2E8E4] dark:border-[#26362C]">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#4A5951] dark:text-[#9BB0A3] mb-1">
            <span>{t.weather.fieldWeather}</span>
            <span aria-hidden="true">·</span>
            <span>{hub.district}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {t.weather.updated} {weather.fetchedAt}
            </span>
          </div>
          <div className="flex items-baseline gap-3">
            <span className="text-2xl font-bold text-[#111C16] dark:text-[#EDF5EF] font-mono-num">
              {weather.temperatureC}°C
            </span>
            <span className="text-sm font-medium text-[#111C16] dark:text-[#EDF5EF]">{weather.condition}</span>
          </div>
        </div>

        <div className="flex items-center gap-5 text-xs text-[#4A5951] dark:text-[#9BB0A3]">
          <div className="flex items-center gap-1.5">
            <CloudRain className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <span className="tabular-nums">
              {weather.rainMm} mm {t.weather.rain}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Wind className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <span className="tabular-nums">
              {weather.windKmh} km/h {t.weather.wind}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Sun className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <span className="tabular-nums">
              {weather.humidity}% {t.weather.rh}
            </span>
          </div>
          <button
            type="button"
            onClick={load}
            aria-label="Refresh weather"
            className="p-1.5 text-[#4A5951] dark:text-[#9BB0A3] hover:text-[#111C16] dark:hover:text-[#EDF5EF] rounded-md hover:bg-slate-100 dark:hover:bg-[#1E2E24] transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="pt-3 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <p className="text-sm text-[#4A5951] dark:text-[#9BB0A3]">{weather.advisory}</p>
        <div className="grid grid-cols-3 gap-4 shrink-0 text-xs">
          {weather.forecast.map((day) => {
            const label = new Date(day.date + 'T00:00:00').toLocaleDateString(undefined, {
              weekday: 'short',
            });
            return (
              <div key={day.date} className="border-l border-[#E2E8E4] dark:border-[#26362C] pl-3">
                <div className="font-medium text-[#111C16] dark:text-[#EDF5EF]">{label}</div>
                <div className="font-mono-num text-[#111C16] dark:text-[#EDF5EF] mt-0.5">
                  {day.tempMax}° / {day.tempMin}°
                </div>
                <div className="text-[#4A5951] dark:text-[#9BB0A3] tabular-nums">
                  {day.precipChance}% {t.weather.rain}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
