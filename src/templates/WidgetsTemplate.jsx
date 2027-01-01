import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import SlideFrame from "./SlideFrame";
import { describeWeatherCode } from "./WeatherDetailTemplate";
import { isTauriEnv } from "../offline";

export const WIDGET_TYPES = [
  { type: "clock", label: "Klok", icon: "schedule", description: "Digitale tijd en datum" },
  { type: "analog-clock", label: "Analoge klok", icon: "pace", description: "Klassieke wijzerplaat" },
  { type: "date", label: "Datum", icon: "today", description: "Dag van de week en datum" },
  { type: "weather", label: "Weer", icon: "partly_cloudy_day", description: "Actuele temperatuur & weer" },
  { type: "calendar", label: "Kalender", icon: "calendar_month", description: "Maandoverzicht met vandaag" },
  { type: "note", label: "Notitie", icon: "sticky_note_2", description: "Korte herinnering of tekst" },
  { type: "ha-action", label: "Home Assistant", icon: "home", description: "Schakel een apparaat of scène" },
];

export const WIDGET_SIZES = [
  { id: "1x1", label: "1×1" },
  { id: "2x1", label: "2×1" },
  { id: "2x2", label: "2×2" },
];

export const DEFAULT_PAGE_WIDGETS = [
  { id: "w-clock", type: "clock" },
  { id: "w-date", type: "date" },
  { id: "w-weather", type: "weather", location: "Amsterdam" },
];

const SHORT_DAYS = ["ZO", "MA", "DI", "WO", "DO", "VR", "ZA"];
const CALENDAR_DAYS = ["Ma", "Di", "Wo", "Do", "Vr", "Za", "Zo"];

function useLiveNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

function WeatherWidgetContent({ location = "Amsterdam", compact = false, size = "2x2" }) {
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const city = (location || "Amsterdam").trim() || "Amsterdam";
    async function load() {
      setLoading(true);
      try {
        const geoRes = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=nl&format=json`
        );
        const geoData = await geoRes.json();
        const place = geoData?.results?.[0];
        if (!place) {
          if (!cancelled) setLoading(false);
          return;
        }
        const wRes = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,weather_code&timezone=auto`
        );
        const wData = await wRes.json();
        if (!cancelled && wData?.current) {
          setWeather({
            city: place.name || city,
            temp: Math.round(wData.current.temperature_2m),
            code: wData.current.weather_code,
          });
        }
      } catch {
        // Negeer netwerkfouten in widget
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    const t = setInterval(load, 10 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [location]);

  const cityLabel = weather?.city || location || "Weer";
  const tempText = weather ? `${weather.temp}°` : loading ? "…" : "--°";
  const descText = weather ? describeWeatherCode(weather.code) : loading ? "Laden" : "Geen data";

  if (size === "2x1") {
    return (
      <div className="ww-widget-wide-row">
        <div className="ww-widget-wide-left">
          <div className="ww-widget-label">{cityLabel}</div>
          <div className="ww-widget-sub">{descText}</div>
        </div>
        <div className="ww-widget-wide-right">
          <div className={`ww-widget-temp ${compact ? "is-compact" : ""}`}>{tempText}</div>
          <span className="material-symbols-rounded ww-widget-icon">partly_cloudy_day</span>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="ww-widget-top">
        <span className="ww-widget-label">{cityLabel}</span>
        <span className="material-symbols-rounded ww-widget-icon">partly_cloudy_day</span>
      </div>
      <div className="ww-widget-bottom">
        <div className={`ww-widget-temp ${compact ? "is-compact" : ""} ${size === "1x1" ? "is-mini" : ""}`}>
          {tempText}
        </div>
        {size !== "1x1" && <div className="ww-widget-sub">{descText}</div>}
      </div>
    </>
  );
}

function MiniCalendarContent({ now, size = "2x2" }) {
  const year = now.getFullYear();
  const month = now.getMonth();
  const today = now.getDate();
  const monthName = now.toLocaleDateString("nl-NL", { month: "long" });
  const weekday = now.toLocaleDateString("nl-NL", { weekday: "long" });

  if (size === "1x1") {
    return (
      <>
        <div className="ww-widget-top">
          <span className="ww-widget-label is-accent" style={{ textTransform: "uppercase" }}>
            {now.toLocaleDateString("nl-NL", { month: "short" })}
          </span>
          <span className="material-symbols-rounded ww-widget-icon">calendar_month</span>
        </div>
        <div className="ww-widget-bottom">
          <div className="ww-widget-date-num is-mini">{today}</div>
        </div>
      </>
    );
  }

  if (size === "2x1") {
    return (
      <div className="ww-widget-wide-row">
        <div className="ww-widget-wide-left">
          <span className="ww-widget-label is-accent" style={{ textTransform: "capitalize" }}>
            {weekday}
          </span>
          <div className="ww-widget-sub" style={{ textTransform: "capitalize" }}>
            {monthName} {year}
          </div>
        </div>
        <div className="ww-widget-date-num is-compact">{today}</div>
      </div>
    );
  }

  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7; // Maandag = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  return (
    <div className="ww-widget-cal">
      <div className="ww-widget-cal-head">
        <span>{monthName}</span>
        <span className="ww-widget-cal-year">{year}</span>
      </div>
      <div className="ww-widget-cal-grid">
        {CALENDAR_DAYS.map((d) => (
          <span key={d} className="ww-widget-cal-wd">
            {d[0]}
          </span>
        ))}
        {cells.map((d, idx) => (
          <span
            key={idx}
            className={`ww-widget-cal-day ${d === today ? "is-today" : ""} ${d === null ? "is-empty" : ""}`}
          >
            {d || ""}
          </span>
        ))}
      </div>
    </div>
  );
}

function loadHaConfig() {
  try {
    const raw = localStorage.getItem("wachtwijs_ha_config");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.url === "string" && parsed.url.trim()) {
      return {
        url: parsed.url.trim(),
        token: typeof parsed.token === "string" ? parsed.token.trim() : "",
      };
    }
  } catch {}
  return null;
}

function HaActionWidgetContent({ widget, compact = false, size = "2x2", disableAction = false }) {
  const entityId = (widget?.entityId || "").trim();
  const domain = entityId.split(".")[0] || "";
  const [entityState, setEntityState] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const cfg = loadHaConfig();
    if (!entityId || !cfg?.url || !cfg?.token || !isTauriEnv()) return;
    let cancelled = false;
    async function load() {
      try {
        const res = await invoke("ha_fetch_rooms", { url: cfg.url, token: cfg.token });
        if (cancelled) return;
        const found = (res?.states || []).find((s) => s?.entity_id === entityId);
        if (found) setEntityState(found);
      } catch {}
    }
    load();
    const t = setInterval(load, 10000);
    return () => {
      cancelled = true;
      clearInterval(t);
    };
  }, [entityId]);

  const rawState = entityState?.state || "";
  const isOn =
    rawState === "on" ||
    (domain === "climate" && rawState && rawState !== "off" && rawState !== "unavailable");

  let icon = "home";
  if (domain === "light") icon = isOn ? "lightbulb" : "lightbulb_outline";
  else if (domain === "switch" || domain === "input_boolean") icon = isOn ? "toggle_on" : "toggle_off";
  else if (domain === "scene") icon = "auto_awesome";
  else if (domain === "script") icon = "play_circle";
  else if (domain === "fan") icon = "mode_fan";
  else if (domain === "climate") icon = "thermostat";

  const title =
    (widget?.label || "").trim() ||
    entityState?.attributes?.friendly_name ||
    entityId ||
    "Home Assistant";

  let subtitle = "Kies actie";
  if (!loadHaConfig()?.url) subtitle = "Niet gekoppeld";
  else if (!entityId) subtitle = "Kies actie";
  else if (domain === "scene" || domain === "script") subtitle = "Activeren";
  else if (rawState === "unavailable") subtitle = "Niet beschikbaar";
  else if (rawState === "on") subtitle = "Aan";
  else if (rawState === "off") subtitle = "Uit";
  else if (rawState) subtitle = rawState;
  else subtitle = "Tik om te schakelen";

  async function handleTrigger() {
    if (disableAction) return;
    const cfg = loadHaConfig();
    if (!entityId || !cfg?.url || !cfg?.token || !isTauriEnv() || busy) return;
    let service = "toggle";
    let nextState = rawState === "on" ? "off" : "on";
    if (domain === "scene" || domain === "script") {
      service = "turn_on";
      nextState = rawState || "on";
    } else if (domain === "climate") {
      service = rawState === "off" ? "turn_on" : "turn_off";
      nextState = rawState === "off" ? "heat" : "off";
    } else if (domain === "light" || domain === "switch" || domain === "fan" || domain === "input_boolean") {
      service = rawState === "on" ? "turn_off" : "turn_on";
    }

    setBusy(true);
    setEntityState((prev) => ({ ...(prev || { entity_id: entityId }), state: nextState }));
    try {
      await invoke("ha_call_service", {
        url: cfg.url,
        token: cfg.token,
        domain,
        service,
        entityId,
      });
    } catch {} finally {
      setBusy(false);
    }
  }

  const sizeClass = `is-size-${size}`;

  return (
    <button
      type="button"
      className={`ww-widget-card ww-widget-ha-btn ${compact ? "is-compact" : ""} ${sizeClass} ${isOn ? "is-on" : ""}`}
      onClick={handleTrigger}
      disabled={!disableAction && !entityId}
    >
      {size === "2x1" ? (
        <div className="ww-widget-wide-row">
          <div className="ww-widget-wide-left">
            <div className="ww-widget-ha-title is-single-line">{title}</div>
            <div className="ww-widget-sub">{subtitle}</div>
          </div>
          <span className="material-symbols-rounded ww-widget-icon is-large">{icon}</span>
        </div>
      ) : (
        <>
          <div className="ww-widget-top">
            <span className="ww-widget-label">{domain ? domain.toUpperCase() : "HA"}</span>
            <span className="material-symbols-rounded ww-widget-icon">{icon}</span>
          </div>
          <div className="ww-widget-bottom">
            <div className={`ww-widget-ha-title ${size === "1x1" ? "is-mini" : ""}`}>{title}</div>
            {size !== "1x1" && <div className="ww-widget-sub">{subtitle}</div>}
          </div>
        </>
      )}
    </button>
  );
}

export function WidgetTile({ widget, compact = false, disableAction = false }) {
  const now = useLiveNow();
  const type = widget?.type || "clock";
  const size = widget?.size === "1x1" || widget?.size === "2x1" ? widget.size : "2x2";
  const sizeClass = `is-size-${size}`;

  if (type === "ha-action") {
    return (
      <HaActionWidgetContent
        widget={widget}
        compact={compact}
        size={size}
        disableAction={disableAction}
      />
    );
  }

  if (type === "analog-clock") {
    const hours = now.getHours() % 12;
    const minutes = now.getMinutes();
    const seconds = now.getSeconds();
    const hourDeg = hours * 30 + minutes * 0.5;
    const minDeg = minutes * 6 + seconds * 0.1;
    const secDeg = seconds * 6;
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const shortDate = now.toLocaleDateString("nl-NL", { weekday: "short", day: "numeric", month: "short" });

    const svgClock = (
      <svg viewBox="0 0 120 120" className="ww-widget-analog-svg" aria-hidden="true">
        <circle cx="60" cy="60" r="54" className="ww-widget-analog-bg" />
        {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
          <line
            key={deg}
            x1="60"
            y1="10"
            x2="60"
            y2={deg % 90 === 0 ? "17" : "14"}
            transform={`rotate(${deg} 60 60)`}
            className="ww-widget-analog-tick"
          />
        ))}
        <line x1="60" y1="60" x2="60" y2="33" transform={`rotate(${hourDeg} 60 60)`} className="ww-widget-analog-hour" />
        <line x1="60" y1="60" x2="60" y2="20" transform={`rotate(${minDeg} 60 60)`} className="ww-widget-analog-min" />
        <line x1="60" y1="68" x2="60" y2="16" transform={`rotate(${secDeg} 60 60)`} className="ww-widget-analog-sec" />
        <circle cx="60" cy="60" r="3.5" className="ww-widget-analog-center" />
      </svg>
    );

    if (size === "2x1") {
      return (
        <div className={`ww-widget-card ${compact ? "is-compact" : ""} ${sizeClass}`}>
          <div className="ww-widget-wide-row">
            <div className="ww-widget-wide-analog">{svgClock}</div>
            <div className="ww-widget-wide-right" style={{ alignItems: "flex-end", flexDirection: "column" }}>
              <div className={`ww-widget-time ${compact ? "is-compact" : ""}`}>{hh}:{mm}</div>
              <div className="ww-widget-sub" style={{ textTransform: "capitalize" }}>{shortDate}</div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className={`ww-widget-card ${compact ? "is-compact" : ""} ${sizeClass}`}>
        {svgClock}
      </div>
    );
  }

  if (type === "date") {
    const weekday = now.toLocaleDateString("nl-NL", { weekday: "long" });
    const month = now.toLocaleDateString("nl-NL", { month: "long" });
    return (
      <div className={`ww-widget-card ${compact ? "is-compact" : ""} ${sizeClass}`}>
        {size === "2x1" ? (
          <div className="ww-widget-wide-row">
            <div className="ww-widget-wide-left">
              <span className="ww-widget-label is-accent">{SHORT_DAYS[now.getDay()]}</span>
              <div className="ww-widget-sub" style={{ textTransform: "capitalize" }}>
                {weekday} • {month}
              </div>
            </div>
            <div className={`ww-widget-date-num ${compact ? "is-compact" : ""}`}>{now.getDate()}</div>
          </div>
        ) : (
          <>
            <div className="ww-widget-top">
              <span className="ww-widget-label is-accent">{SHORT_DAYS[now.getDay()]}</span>
              <span className="material-symbols-rounded ww-widget-icon">today</span>
            </div>
            <div className="ww-widget-bottom">
              <div className={`ww-widget-date-num ${compact ? "is-compact" : ""} ${size === "1x1" ? "is-mini" : ""}`}>
                {now.getDate()}
              </div>
              {size !== "1x1" && (
                <div className="ww-widget-sub" style={{ textTransform: "capitalize" }}>
                  {weekday} • {month}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    );
  }

  if (type === "weather") {
    return (
      <div className={`ww-widget-card ${compact ? "is-compact" : ""} ${sizeClass}`}>
        <WeatherWidgetContent location={widget?.location || "Amsterdam"} compact={compact} size={size} />
      </div>
    );
  }

  if (type === "calendar") {
    return (
      <div className={`ww-widget-card ${compact ? "is-compact" : ""} ${sizeClass}`}>
        <MiniCalendarContent now={now} size={size} />
      </div>
    );
  }

  if (type === "note") {
    return (
      <div className={`ww-widget-card ${compact ? "is-compact" : ""} ${sizeClass}`}>
        <div className="ww-widget-top">
          <span className="ww-widget-label">{widget?.title || "Notitie"}</span>
          <span className="material-symbols-rounded ww-widget-icon">sticky_note_2</span>
        </div>
        <div className={`ww-widget-note-body ${size === "1x1" ? "is-mini" : ""} ${size === "2x1" ? "is-wide" : ""}`}>
          {widget?.text || "Geen tekst"}
        </div>
      </div>
    );
  }

  // Standaard: digitale klok
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const ss = String(now.getSeconds()).padStart(2, "0");
  const shortDate = now.toLocaleDateString("nl-NL", { weekday: "short", day: "numeric", month: "short" });

  if (size === "2x1") {
    return (
      <div className={`ww-widget-card ${compact ? "is-compact" : ""} ${sizeClass}`}>
        <div className="ww-widget-wide-row">
          <div className="ww-widget-wide-left">
            <div className={`ww-widget-time ${compact ? "is-compact" : ""}`}>
              {hh}:{mm}
            </div>
            <div className="ww-widget-sub" style={{ textTransform: "capitalize" }}>
              {shortDate}
            </div>
          </div>
          <span className="ww-widget-sec">{ss}</span>
        </div>
      </div>
    );
  }

  return (
    <div className={`ww-widget-card ${compact ? "is-compact" : ""} ${sizeClass}`}>
      <div className="ww-widget-top">
        <span className="ww-widget-label">Tijd</span>
        <span className="ww-widget-sec">{ss}</span>
      </div>
      <div className="ww-widget-bottom">
        <div className={`ww-widget-time ${compact ? "is-compact" : ""} ${size === "1x1" ? "is-mini" : ""}`}>
          {hh}:{mm}
        </div>
        {size !== "1x1" && (
          <div className="ww-widget-sub" style={{ textTransform: "capitalize" }}>
            {shortDate}
          </div>
        )}
      </div>
    </div>
  );
}

export default function WidgetsTemplate({ slide }) {
  const widgets = Array.isArray(slide?.widgets) ? slide.widgets : DEFAULT_PAGE_WIDGETS;

  return (
    <SlideFrame align="center" padding="md" bgIcon={slide?.bgIcon} bgIconAnimation={slide?.bgIconAnimation}>
      {widgets.length === 0 ? (
        <div className="ww-widgets-empty">
          Voeg 2×2 widgets toe via <strong>Pagina bewerken</strong>.
        </div>
      ) : (
        <div className="ww-widgets-page-grid">
          {widgets.map((w, idx) => (
            <WidgetTile key={w.id || idx} widget={w} />
          ))}
        </div>
      )}
    </SlideFrame>
  );
}
