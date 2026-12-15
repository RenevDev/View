import { useState, useEffect, useMemo, useId } from "react";
import geheelBewolktBg from "../assets/weather/geheel-bewolkt.jpg";
import clearDayBg from "../assets/weather/clear-day.jpg";
import clearNightBg from "../assets/weather/clear-night.jpg";
import thunderDayBg from "../assets/weather/thunder-day.jpg";
import fogDayBg from "../assets/weather/fog-day.jpg";

const weatherMemoryCache = new Map();

export function describeWeatherCode(code) {
  switch (Number(code)) {
    case 0:
      return "Onbewolkt";
    case 1:
      return "Licht bewolkt";
    case 2:
      return "Gedeeltelijk bewolkt";
    case 3:
      return "Geheel bewolkt";
    case 45:
    case 48:
      return "Mist";
    case 51:
    case 53:
    case 55:
      return "Motregen";
    case 56:
    case 57:
      return "IJzel";
    case 61:
      return "Lichte regen";
    case 63:
      return "Matige regen";
    case 65:
      return "Zware regen";
    case 66:
    case 67:
      return "IJskoude regen";
    case 71:
    case 73:
    case 75:
    case 77:
      return "Sneeuwval";
    case 80:
    case 81:
    case 82:
      return "Regenbuien";
    case 85:
    case 86:
      return "Sneeuwbuien";
    case 95:
      return "Onweer";
    case 96:
    case 99:
      return "Onweer met hagel";
    default:
      return "Gedeeltelijk bewolkt";
  }
}

function WeatherConditionIcon({ code }) {
  const num = Number(code);
  let iconName = "cloud";

  if (num === 0) {
    iconName = "clear_day";
  } else if (num === 1 || num === 2 || Number.isNaN(num)) {
    iconName = "partly_cloudy_day";
  } else if (num === 45 || num === 48) {
    iconName = "foggy";
  } else if ((num >= 51 && num <= 67) || (num >= 80 && num <= 82)) {
    iconName = "rainy";
  } else if ((num >= 71 && num <= 77) || num === 85 || num === 86) {
    iconName = "weather_snowy";
  } else if (num >= 95) {
    iconName = "thunderstorm";
  }

  return (
    <span
      className="material-symbols-rounded weather-cond-icon"
      aria-hidden="true"
    >
      {iconName}
    </span>
  );
}


const WEATHER_BACKGROUNDS = { 3: geheelBewolktBg };

const weatherDetailCache = new Map();

function formatSunsetTime(iso) {
  if (!iso || typeof iso !== "string") return "--:--";
  const m = iso.match(/T(\d{2}:\d{2})/);
  return m ? m[1] : "--:--";
}

function weatherKind(code) {
  const n = Number(code);
  if (n === 0 || n === 1) return "clear";
  if (n === 2) return "partly";
  if (n === 3) return "cloudy";
  if (n === 45 || n === 48) return "fog";
  if (n >= 51 && n <= 57) return "drizzle";
  if (n === 65 || n === 82 || n === 67) return "heavyrain";
  if ((n >= 61 && n <= 66) || (n >= 80 && n <= 81)) return "rain";
  if ((n >= 71 && n <= 77) || n === 85 || n === 86) return "snow";
  if (n >= 95) return "thunder";
  return "partly";
}

function seededRand(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function cloudStyle(kind, isDay) {
  const day = {
    partly: { lit: [255, 255, 255], shade: [190, 208, 232], bias: -2.15 },
    cloudy: { lit: [228, 233, 239], shade: [148, 160, 175], bias: -1.1 },
    fog: { lit: [236, 239, 241], shade: [196, 203, 210], bias: -1.5 },
    drizzle: { lit: [180, 189, 199], shade: [108, 120, 135], bias: -0.9 },
    rain: { lit: [148, 158, 170], shade: [84, 95, 110], bias: -0.8 },
    heavyrain: { lit: [112, 122, 136], shade: [58, 67, 81], bias: -0.55 },
    thunder: { lit: [98, 108, 124], shade: [48, 56, 70], bias: -0.5 },
    snow: { lit: [234, 240, 247], shade: [168, 181, 200], bias: -0.9 },
  };
  const base = day[kind];
  if (!base) return null;
  if (isDay) return base;
  const dim = (c, f, blue) => [
    Math.round(c[0] * f),
    Math.round(c[1] * f),
    Math.min(255, Math.round(c[2] * f + blue)),
  ];
  return {
    lit: dim(base.lit, 0.3, 22),
    shade: dim(base.shade, 0.13, 16),
    bias: base.bias,
  };
}

function CloudTile({ id, lit, shade, bias, seed, freq }) {
  const gain = 4.2;
  const m = (c) => `0 0 0 0 ${c[0] / 255} 0 0 0 0 ${c[1] / 255} 0 0 0 0 ${c[2] / 255} 0 0 0 ${gain} ${bias}`;
  return (
    <svg
      className="wd-cloud-tile"
      viewBox="0 0 1600 340"
      preserveAspectRatio="none"
    >
      <defs>
        <filter
          id={id}
          x="0"
          y="0"
          width="100%"
          height="100%"
          colorInterpolationFilters="sRGB"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency={freq}
            numOctaves="5"
            seed={seed}
            result="n"
          />
          <feColorMatrix in="n" type="matrix" values={m(lit)} result="lit" />
          <feColorMatrix in="n" type="matrix" values={m(shade)} result="shade" />
          <feOffset in="lit" dx="0" dy="-9" result="litUp" />
          <feComposite in="litUp" in2="shade" operator="in" result="litClip" />
          <feMerge result="merged">
            <feMergeNode in="shade" />
            <feMergeNode in="litClip" />
          </feMerge>
          <feGaussianBlur in="merged" stdDeviation="1.6" />
        </filter>
      </defs>
      <rect width="1600" height="340" fill="#fff" filter={`url(#${id})`} />
    </svg>
  );
}

function CloudLayer({ kind, isDay, layer, uid }) {
  const style = cloudStyle(kind, isDay);
  if (!style) return null;
  const back = layer === "back";
  const bias = style.bias + (back ? 0.18 : 0);
  const id = `wdc-${uid}-${layer}`;
  return (
    <div
      className={`wd-cloud-layer wd-cloud-${layer} ${kind === "partly" ? "wd-cloud-open" : ""}`}
    >
      <div className="wd-cloud-track">
        <CloudTile
          id={id}
          lit={style.lit}
          shade={style.shade}
          bias={bias}
          seed={back ? 3 : 11}
          freq={back ? "0.0035 0.006" : "0.005 0.0085"}
        />
      </div>
    </div>
  );
}

function WeatherBackdrop({ kind, isDay, lightning, hasPhoto }) {
  const uid = useId().replace(/:/g, "");

  const particles = useMemo(() => {
    const counts = {
      drizzle: 28,
      rain: 45,
      heavyrain: 65,
      thunder: 60,
      snow: 40,
    };
    const n = counts[kind] || 0;
    const rnd = seededRand(1234);
    return Array.from({ length: n }, (_, i) => {
      const depth = i % 3; // 0 ver, 1 midden, 2 dichtbij
      const near = depth === 2 ? 1 : depth === 1 ? 0.7 : 0.45;
      return {
        id: i,
        depth,
        left: rnd() * 120 - 10,
        delay: -rnd() * 8,
        dur:
          kind === "snow"
            ? (7 + rnd() * 5) / (0.6 + near * 0.6)
            : kind === "drizzle"
              ? (1.5 + rnd() * 0.6) / (0.7 + near * 0.5)
              : (0.9 + rnd() * 0.3) / (0.6 + near * 0.8),
        near,
        sway: 2 + rnd() * 4,
        swayDur: 2.5 + rnd() * 3,
      };
    });
  }, [kind]);

  const stars = useMemo(() => {
    const rnd = seededRand(777);
    return Array.from({ length: 70 }, (_, i) => ({
      id: i,
      left: rnd() * 100,
      top: rnd() * 60,
      size: 0.18 + rnd() * rnd() * 0.7,
      delay: -rnd() * 6,
      dur: 2.5 + rnd() * 4,
    }));
  }, []);

  const precip = ["drizzle", "rain", "heavyrain", "thunder"].includes(kind)
    ? "rain"
    : kind === "snow"
      ? "snow"
      : null;
  const showSky = kind === "clear" || kind === "partly";

  return (
    <div className="wd-backdrop" aria-hidden="true">
      {!hasPhoto && showSky && !isDay && (
        <>
          {stars.map((s) => (
            <span
              key={s.id}
              className="wd-star"
              style={{
                left: `${s.left}%`,
                top: `${s.top}%`,
                width: `${s.size}cqmin`,
                height: `${s.size}cqmin`,
                animationDelay: `${s.delay}s`,
                animationDuration: `${s.dur}s`,
              }}
            />
          ))}
          <div className="wd-moon">
            <div className="wd-moon-disc" />
          </div>
        </>
      )}
      {!hasPhoto && showSky && isDay && (
        <div className="wd-sun">
          <div className="wd-sun-halo" />
          <div className="wd-sun-rays" />
          <div className="wd-sun-core" />
        </div>
      )}

      {!hasPhoto && <CloudLayer kind={kind} isDay={isDay} layer="back" uid={uid} />}
      {!hasPhoto && <CloudLayer kind={kind} isDay={isDay} layer="front" uid={uid} />}

      {kind === "fog" && (
        <>
          <div className="wd-fog wd-fog-a" />
          <div className="wd-fog wd-fog-b" />
          <div className="wd-fog wd-fog-c" />
        </>
      )}

      {precip === "rain" && <div className="wd-rain-mist" />}
      {precip === "snow" && <div className="wd-snow-haze" />}

      {precip === "rain" &&
        particles.map((p) => (
          <span
            key={p.id}
            className="wd-drop"
            style={{
              left: `${p.left}%`,
              animationDuration: `${p.dur}s`,
              animationDelay: `${p.delay}s`,
              "--w": `${0.12 + p.near * 0.2}cqmin`,
              "--len": `${(kind === "drizzle" ? 2.2 : 4.5) * (0.5 + p.near)}cqmin`,
              "--op": 0.25 + p.near * 0.5,
            }}
          />
        ))}

      {precip === "snow" &&
        particles.map((p) => (
          <span
            key={p.id}
            className="wd-flake"
            style={{
              left: `${p.left}%`,
              animationDuration: `${p.dur}s`,
              animationDelay: `${p.delay}s`,
              "--d": `${0.5 + p.near * 1.5}cqmin`,
              "--op": 0.45 + p.near * 0.5,
            }}
          >
            <i
              style={{
                animationDuration: `${p.swayDur}s`,
                "--sway": `${p.sway * p.near}cqw`,
              }}
            />
          </span>
        ))}

      {kind === "thunder" && lightning && <div className="wd-lightning" />}
    </div>
  );
}

function WeatherDetailSlideView({ slide }) {
  const globalCity = window.__WACHTWIJS_WEATHER__?.city;
  const globalCountry = window.__WACHTWIJS_WEATHER__?.country;
  const globalFahrenheit = window.__WACHTWIJS_WEATHER__?.useFahrenheit;

  const rawCity = (globalCity ?? slide.location ?? "Amsterdam").trim() || "Amsterdam";
  const rawCountry = (globalCountry ?? slide.country ?? "Nederland").trim();
  const useFahrenheit =
    globalFahrenheit !== undefined
      ? Boolean(globalFahrenheit)
      : Boolean(slide.useFahrenheit);
  const query = rawCountry ? `${rawCity}|${rawCountry}` : rawCity;

  const [data, setData] = useState(
    () => weatherDetailCache.get(query.toLowerCase()) || null
  );
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const key = query.toLowerCase();
    setData(weatherDetailCache.get(key) || null);

    function accept(result) {
      weatherDetailCache.set(key, result);
      if (!cancelled) setData(result);
    }

    async function load() {
      try {
        if (window.__TAURI__) {
          const rawJson = await invoke("request_city_weather", { city: query });
          const map = JSON.parse(rawJson || "{}");
          const e = map[key] || (!rawCountry ? map[rawCity.toLowerCase()] : null);
          if (
            e &&
            !e.notFound &&
            typeof e.temperature === "number" &&
            e.humidity !== undefined
          ) {
            accept({
              name: e.locationName || rawCity,
              temp: e.temperature,
              code: e.weatherCode ?? 2,
              max: e.tempMax,
              min: e.tempMin,
              sunset: e.sunset,
              wind: e.windKmh,
              humidity: e.humidity,
              aqi: e.aqi,
              isDay: e.isDay ?? 1,
            });
            return true;
          }
        }
      } catch { }
      try {
        const geoRes = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
            rawCity
          )}&count=15&language=nl&format=json`
        );
        if (!geoRes.ok) return false;
        const results = (await geoRes.json())?.results || [];
        let place = results[0] || null;
        if (place && rawCountry) {
          const t = rawCountry.toLowerCase();
          place =
            results.find(
              (r) =>
                (r.country && r.country.toLowerCase().includes(t)) ||
                (r.country_code && r.country_code.toLowerCase() === t)
            ) || null;
        }
        if (!place) return false;
        const wxRes = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,weather_code,relative_humidity_2m,wind_speed_10m,is_day&daily=temperature_2m_max,temperature_2m_min,sunset&timezone=auto`
        );
        if (!wxRes.ok) return false;
        const wx = await wxRes.json();
        let aqi = null;
        try {
          const aqRes = await fetch(
            `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${place.latitude}&longitude=${place.longitude}&current=european_aqi`
          );
          if (aqRes.ok) {
            const v = Number((await aqRes.json())?.current?.european_aqi);
            if (Number.isFinite(v)) aqi = v;
          }
        } catch { }
        accept({
          name: place.name || rawCity,
          temp: Number(wx?.current?.temperature_2m),
          code: Number(wx?.current?.weather_code ?? 2),
          max: Number(wx?.daily?.temperature_2m_max?.[0]),
          min: Number(wx?.daily?.temperature_2m_min?.[0]),
          sunset: wx?.daily?.sunset?.[0],
          wind: Number(wx?.current?.wind_speed_10m),
          humidity: Number(wx?.current?.relative_humidity_2m),
          aqi,
          isDay: Number(wx?.current?.is_day ?? 1),
        });
        return true;
      } catch { }
      return false;
    }

    let intervalId = null;
    const timer = setTimeout(async () => {
      const ok = await load();
      if (!ok && !cancelled) {
        intervalId = setInterval(async () => {
          if (await load()) {
            clearInterval(intervalId);
            intervalId = null;
          }
        }, 1000);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (intervalId) clearInterval(intervalId);
    };
  }, [query, rawCity, rawCountry]);

  const conv = (c) =>
    typeof c === "number" && Number.isFinite(c)
      ? Math.round(useFahrenheit ? (c * 9) / 5 + 32 : c)
      : null;
  const temp = data ? conv(data.temp) : null;
  const fmtNum = (v, digits = 0) =>
    typeof v === "number" && Number.isFinite(v) ? v.toFixed(digits) : "â€”";
  const timeLabel = `${String(now.getHours()).padStart(2, "0")}:${String(
    now.getMinutes()
  ).padStart(2, "0")}`;

  const stats = [
    { key: "showWeatherSunset", icon: "wb_twilight", value: formatSunsetTime(data?.sunset), label: "Zonsondergang" },
    { key: "showWeatherWind", icon: "air", value: `${fmtNum(data?.wind)} km/u`, label: "Wind" },
    { key: "showWeatherHumidity", icon: "humidity_percentage", value: `${fmtNum(data?.humidity)}%`, label: "Vochtigheid" },
    { key: "showWeatherAqi", icon: "grain", value: fmtNum(data?.aqi), label: "Luchtkwaliteit" },
  ].filter((s) => slide[s.key] !== false);

  const testCode = window.__WACHTWIJS_WEATHER__?.testCode;
  const testActive = testCode !== null && testCode !== undefined;
  const effCode = testActive ? testCode : data?.code ?? 2;
  const kind = weatherKind(effCode);
  const isDay = testActive
    ? window.__WACHTWIJS_WEATHER__?.testIsDay !== false
    : data
      ? Number(data.isDay ?? 1) !== 0
      : true;

  const customBgColor = testActive ? "" : (slide.weatherBgColor || "");
  const customTextColor = slide.weatherTextColor || "";
  const customTempColor = slide.weatherTempColor || customTextColor;
  const photoBg = customBgColor
    ? null
    : kind === "clear" && isDay
      ? clearDayBg
      : kind === "clear" && !isDay
        ? clearNightBg
        : kind === "cloudy" && isDay
          ? geheelBewolktBg
          : kind === "fog" && isDay
            ? fogDayBg
            : kind === "thunder"
              ? thunderDayBg
              : null;

  return (
    <div
      className={`slide-tpl-weather-detail wd-kind-${kind} ${isDay ? "wd-day" : "wd-night"}`}
      style={
        customBgColor
          ? { background: customBgColor }
          : photoBg
            ? {
              backgroundImage: `url("${photoBg}")`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }
            : undefined
      }
    >
      <WeatherBackdrop
        kind={kind}
        isDay={isDay}
        lightning={window.__WACHTWIJS_WEATHER__?.lightning === true}
        hasPhoto={Boolean(photoBg || customBgColor)}
      />
      {!customBgColor && <div className="wd-scrim-top" aria-hidden="true" />}
      {!customBgColor && <div className="wd-scrim-bottom" aria-hidden="true" />}
      <div
        className="wd-top"
        style={customTextColor ? { color: customTextColor } : undefined}
      >
        <div className="wd-top-left">
          <div className="wd-condition">
            <WeatherConditionIcon code={effCode} />
            <span>{data || testActive ? describeWeatherCode(effCode) : "Weer ophalen..."}</span>
          </div>
        </div>
        <div className="wd-time">{timeLabel}</div>
      </div>
      <div
        className="wd-temp"
        style={customTempColor ? { color: customTempColor } : undefined}
      >
        {temp !== null ? `${temp}Â°` : "â€”"}
      </div>
      {stats.length > 0 && (
        <div
          className="wd-stats"
          style={{
            gridTemplateColumns: `repeat(${stats.length}, 1fr)`,
            ...(customTextColor ? { color: customTextColor } : {}),
          }}
        >
          {stats.map((s) => (
            <div className="wd-stat" key={s.label}>
              <span className="material-symbols-rounded wd-stat-icon" aria-hidden="true">
                {s.icon}
              </span>
              <span className="wd-stat-value">{s.value}</span>
              <span className="wd-stat-label">{s.label}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}


export default WeatherDetailSlideView;
