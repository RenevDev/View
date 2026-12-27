import { useEffect, useState } from "react";
import SlideFrame from "./SlideFrame";
import { describeWeatherCode } from "./WeatherDetailTemplate";

const SHORT_DAYS = ["Zo", "Ma", "Di", "Wo", "Do", "Vr", "Za"];
const SHORT_MONTHS = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];

export default function ClockHubTemplate({ slide }) {
  const [now, setNow] = useState(() => new Date());
  const [weather, setWeather] = useState(null);

  const location = (slide?.location || "").trim() || "Amsterdam";
  const country = (slide?.country || "").trim() || "Nederland";
  const useFahrenheit = Boolean(slide?.useFahrenheit);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadWeather() {
      try {
        const geoRes = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(location)}&count=3&language=nl&format=json`
        );
        const geo = await geoRes.json();
        const match =
          (geo?.results || []).find((r) =>
            country ? String(r.country || "").toLowerCase().includes(country.toLowerCase()) : true
          ) || geo?.results?.[0];
        if (!match) return;
        const unitParam = useFahrenheit ? "&temperature_unit=fahrenheit" : "";
        const wRes = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${match.latitude}&longitude=${match.longitude}&current=temperature_2m,weather_code,is_day&timezone=auto${unitParam}`
        );
        const wData = await wRes.json();
        if (!cancelled && wData?.current) {
          setWeather({
            temp: Math.round(wData.current.temperature_2m),
            code: wData.current.weather_code,
            isDay: wData.current.is_day === 1,
            city: match.name || location,
          });
        }
      } catch {}
    }
    loadWeather();
    const poll = setInterval(loadWeather, 10 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(poll);
    };
  }, [location, country, useFahrenheit]);

  const hours = now.getHours() % 12;
  const minutes = now.getMinutes();
  const seconds = now.getSeconds();
  const hourDeg = hours * 30 + minutes * 0.5;
  const minDeg = minutes * 6 + seconds * 0.1;
  const secDeg = seconds * 6;

  const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  const dayLabel = `${SHORT_DAYS[now.getDay()]} ${SHORT_MONTHS[now.getMonth()]}`;
  const weatherMeta = weather ? describeWeatherCode(weather.code, weather.isDay) : null;

  return (
    <SlideFrame align="full" padding="lg" bgIcon={slide?.bgIcon} bgIconAnimation={slide?.bgIconAnimation}>
      <div className="ww-hub-grid">
        <div className="ww-hub-cell is-date">
          <span className="ww-hub-day">{dayLabel}</span>
          <span className="ww-hub-date-num">{now.getDate()}</span>
        </div>

        <div className="ww-hub-cell is-analog">
          <svg viewBox="0 0 120 120" className="ww-hub-dial" aria-hidden="true">
            <circle cx="60" cy="60" r="56" className="ww-hub-dial-bg" />
            {Array.from({ length: 12 }).map((_, i) => (
              <line
                key={i}
                x1="60"
                y1="10"
                x2="60"
                y2={i % 3 === 0 ? "17" : "14"}
                transform={`rotate(${i * 30} 60 60)`}
                className="ww-hub-tick"
              />
            ))}
            <line
              x1="60"
              y1="60"
              x2="60"
              y2="30"
              transform={`rotate(${hourDeg} 60 60)`}
              className="ww-hub-hand-hour"
            />
            <line
              x1="60"
              y1="60"
              x2="60"
              y2="18"
              transform={`rotate(${minDeg} 60 60)`}
              className="ww-hub-hand-min"
            />
            <line
              x1="60"
              y1="68"
              x2="60"
              y2="16"
              transform={`rotate(${secDeg} 60 60)`}
              className="ww-hub-hand-sec"
            />
            <circle cx="60" cy="60" r="3.5" className="ww-hub-center-dot" />
          </svg>
        </div>

        <div className="ww-hub-cell is-digital">
          <span className="ww-hub-digital-time">{timeStr}</span>
          {slide?.title && <span className="ww-hub-caption">{slide.title}</span>}
        </div>

        <div className="ww-hub-cell is-weather">
          <span className="ww-hub-weather-city">{weather?.city || location}</span>
          <span className="ww-hub-weather-temp">
            {weather ? `${weather.temp}°` : "--°"}
          </span>
          <span className="ww-hub-weather-desc">
            {weatherMeta?.label || "Laden..."}
          </span>
        </div>
      </div>
    </SlideFrame>
  );
}
