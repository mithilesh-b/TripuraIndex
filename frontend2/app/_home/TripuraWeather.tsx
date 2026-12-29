import { CalendarDays, Thermometer } from 'lucide-react';
import { indiaToday } from '@/lib/tripura-events';
import { fetchAgartalaWeather } from '@/lib/weather';
import styles from '../home.module.css';

export default async function TripuraWeather({ bn }: { bn: boolean }) {
  const now = new Date();
  const today = indiaToday(now);
  const dateParts = new Intl.DateTimeFormat(bn ? 'bn-IN' : 'en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).formatToParts(now);
  const datePart = (type: Intl.DateTimeFormatPartTypes) =>
    dateParts.find((part) => part.type === type)?.value ?? '';
  const dateLabel = `${datePart('weekday')}, ${datePart('day')} ${datePart('month')} ${datePart('year')}`;
  const weather = await fetchAgartalaWeather();

  return (
    <div className={styles.filmWeather} aria-labelledby="tripura-weather-title">
      <h2 id="tripura-weather-title" className="sr-only">
        {bn ? 'আজ ত্রিপুরায়' : 'Today in Tripura'}
      </h2>

      <dl className={styles.filmWeatherList}>
        <div className={styles.filmWeatherRow}>
          <dt>
            <CalendarDays size={15} aria-hidden="true" />
            {bn ? 'তারিখ' : 'Date'}
          </dt>
          <dd>
            <time dateTime={today}>{dateLabel}</time>
          </dd>
        </div>
        <div className={styles.filmWeatherRow}>
          <dt>
            <Thermometer size={15} aria-hidden="true" />
            {bn ? 'তাপমাত্রা' : 'Temperature'}
          </dt>
          <dd>
            {weather ? (
              <span className={styles.filmWeatherTemp}>
                {Math.round(weather.temperatureC)}°C
              </span>
            ) : (
              <span className={styles.filmWeatherUnavailable}>
                {bn ? 'উপলব্ধ নয়' : 'Unavailable'}
              </span>
            )}
          </dd>
        </div>
      </dl>
      <p className={styles.filmWeatherSource}>
        {bn ? 'আগরতলা' : 'Agartala'}
        {weather && (
          <>
            {' · '}
            <a
              href="https://open-meteo.com/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Open-Meteo
            </a>
          </>
        )}
      </p>
    </div>
  );
}
