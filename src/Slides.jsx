import { memo, useState, useEffect, useMemo, useRef } from "react";
import qrcode from "./qrcode-gen.js";
import { WW_TEMPLATES, TEMPLATE_COMPONENTS } from "./templates";
import TextTemplate from "./templates/TextTemplate";
import { EditableText, formatSlideText } from "./templates/shared";
import SlideImagePane from "./templates/SlideImagePane";
import { describeWeatherCode } from "./templates/WeatherDetailTemplate";

export { WW_TEMPLATES, EditableText, describeWeatherCode };

export const DEFAULT_PRESENTATION = {
  format: "wachtwijs-presentation",
  version: "1.0",
  title: "Wachtwijs",
  author: "Renev., Rochel & Warden",
  slides: [
    {
      id: "welkom-1",
      template: "title",
      duration: 20,
      title: "Wachtwijs",
      subtitle: "v1.0.0 • GitHub editie",
      link: "",
    },
  ],
};

export function parseWWContent(rawText, fileName = "presentatie.ww") {
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error("Het .ww-bestand bevat geen geldige JSON-structuur.");
  }

  const slidesArray = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.slides)
      ? parsed.slides
      : null;

  if (!slidesArray || slidesArray.length === 0) {
    throw new Error("Het .ww-bestand bevat geen dia's ('slides'-lijst ontbreekt of is leeg).");
  }

  const defaultDur =
    typeof parsed.interval === "number" && parsed.interval >= 1
      ? parsed.interval
      : 20;

  const normalizedSlides = slidesArray.map((slide, idx) => ({
    id: slide.id || `slide-${idx + 1}`,
    template: slide.template === "title-mega" ? "title" : slide.template || "text",
    titleAlign: slide.titleAlign || "bottom-left",
    duration:
      typeof slide.duration === "number" && slide.duration >= 1
        ? slide.duration
        : defaultDur,
    title: slide.title || "",
    subtitle: slide.subtitle || "",
    body: slide.body || "",
    bullets: Array.isArray(slide.bullets) ? slide.bullets : [],
    image: slide.image || "",
    videoUrl: slide.videoUrl || "",
    videoMuted: slide.videoMuted !== false,
    youtubeCaptions: Boolean(slide.youtubeCaptions),
    advanceOnVideoEnd: Boolean(slide.advanceOnVideoEnd),
    showImage: Boolean(slide.showImage || (slide.template === "title" && slide.image)),
    imageFit: slide.imageFit === "cover" ? "cover" : "contain",
    imageBg: typeof slide.imageBg === "string" ? slide.imageBg : "",
    imageRotation: Number(slide.imageRotation) || 0,
    caption: slide.caption || "",
    imagePosition: slide.imagePosition === "left" ? "left" : "right",
    location:
      slide.location ||
      (slide.template === "weather-detail" ? "Amsterdam" : ""),
    country:
      slide.country ??
      (slide.template === "weather-detail" ? "Nederland" : ""),
    useFahrenheit: Boolean(slide.useFahrenheit),
    watchColor: slide.watchColor || "#34925e",
    watchSecondColor: slide.watchSecondColor || "",
    weatherBgColor: slide.weatherBgColor || "",
    weatherTextColor: slide.weatherTextColor || "",
    weatherTempColor: slide.weatherTempColor || "",
    hideSidebar: Boolean(slide.hideSidebar),
    hidden: Boolean(slide.hidden),
    showWeatherSunset: slide.showWeatherSunset !== false,
    showWeatherWind: slide.showWeatherWind !== false,
    showWeatherHumidity: slide.showWeatherHumidity !== false,
    showWeatherAqi: slide.showWeatherAqi !== false,
    watchHandColor: slide.watchHandColor || "",
    watchNumColor: slide.watchNumColor || "",
    link: slide.link || "",
    bgIcon: slide.bgIcon || "",
    bgIconAnimation: slide.bgIconAnimation || "float",
    slideBg: slide.slideBg || "",
    slideText: slide.slideText || "",
    slideAccent: slide.slideAccent || "",
    slideFont: slide.slideFont || "",
    imageMaxWidth: Number(slide.imageMaxWidth) || 50,
  }));

  return {
    format: parsed.format || "wachtwijs-presentation",
    version: parsed.version || "1.0",
    title: parsed.title || fileName.replace(/\.ww$/i, ""),
    author: parsed.author || "",
    interval: defaultDur,
    slides: normalizedSlides,
  };
}

export function SlideView({ slide, editable = false, onUpdate, onVideoEnded, teamMembers }) {
  if (!slide) return null;
  const TemplateComponent = TEMPLATE_COMPONENTS[slide.template] || TextTemplate;
  const fontMap = {
    sans: '"Google Sans Flex", system-ui, -apple-system, sans-serif',
    serif: '"Fraunces", Georgia, serif',
    dm: '"DM Sans", system-ui, -apple-system, sans-serif',
  };
  const customStyle = {
    width: "100%",
    height: "100%",
    display: "flex",
    flex: 1,
    minWidth: 0,
    minHeight: 0,
    ...(slide.slideBg ? { "--fg": slide.slideBg } : {}),
    ...(slide.slideText ? { "--box-fg": slide.slideText } : {}),
    ...(slide.slideAccent ? { "--accent": slide.slideAccent, "--md-sys-color-primary": slide.slideAccent } : {}),
    ...(slide.slideFont && fontMap[slide.slideFont] ? { fontFamily: fontMap[slide.slideFont] } : {}),
  };
  return (
    <div style={customStyle}>
      <TemplateComponent slide={slide} editable={editable} onUpdate={onUpdate} onVideoEnded={onVideoEnded} teamMembers={teamMembers} />
    </div>
  );
}

export function SlideSplitImageBox({ slide, editable = false, onUpdate }) {
  const hasUploadedImage = Boolean((slide?.image || "").trim());
  const isSplitImage =
    slide &&
    (slide.template === "title" ||
      slide.template === "title-small" ||
      slide.template === "text") &&
    hasUploadedImage;
  if (!isSplitImage) return null;
  const isLeft = slide.imagePosition === "left";

  return (
    <aside
      className={`slide-image-box ${isLeft ? "image-left" : "image-right"} ${editable ? "live-editable-image-box" : ""}`}
      style={{
        maxWidth: `${Number(slide.imageMaxWidth) || 50}%`,
        background: (slide.imageFit || "contain") === "contain" ? (slide.imageBg || slide.slideBg || "var(--slide-bg, #000000)") : "#000000",
      }}
      key={`${slide.id}-img`}
    >
      <SlideImagePane
        src={slide.image}
        alt={slide.title || "Dia afbeelding"}
        fit={slide.imageFit || "contain"}
        bgColor={slide.imageBg || slide.slideBg || "var(--slide-bg, #000000)"}
        rotation={slide.imageRotation || 0}
        side
        editable={editable}
        onUpdate={onUpdate}
      />
    </aside>
  );
}
export function SlidePlayer({
  presentation,
  currentIndex,
  onLoadWWFile,
  reduceAnimations = false,
  disableTransitions = false,
  editable = false,
  onUpdateSlide,
  onVideoEnded,
  teamMembers,
}) {
  const slides = presentation?.slides || [];
  const total = slides.length;
  const safeIndex = total > 0 ? Math.min(currentIndex, total - 1) : 0;
  const currentSlide = slides[safeIndex];
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [dropError, setDropError] = useState("");

  function readAndLoadFile(file) {
    setDropError("");
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        onLoadWWFile(String(ev.target?.result || ""), file.name);
      } catch (err) {
        setDropError(err.message || "Kon .ww-bestand niet inladen.");
      }
    };
    reader.readAsText(file);
  }

  function handleDragOver(e) {
    e.preventDefault();
    setIsDraggingOver(true);
  }

  function handleDragLeave() {
    setIsDraggingOver(false);
  }

  function handleDrop(e) {
    e.preventDefault();
    setIsDraggingOver(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      readAndLoadFile(file);
    }
  }

  const [prevSlide, setPrevSlide] = useState(null);
  const [navDir, setNavDir] = useState("next");
  const lastSlideRef = useRef(currentSlide);
  const lastIndexRef = useRef(safeIndex);

  const noSlideTransition = reduceAnimations || disableTransitions;
  let activePrev = noSlideTransition ? null : prevSlide;
  let activeDir = navDir;
  if (!noSlideTransition && lastSlideRef.current && currentSlide && lastSlideRef.current.id !== currentSlide.id) {
    activePrev = lastSlideRef.current;
    activeDir = safeIndex < lastIndexRef.current && !(lastIndexRef.current === total - 1 && safeIndex === 0) ? "prev" : "next";
  }

  useEffect(() => {
    if (lastSlideRef.current && currentSlide && lastSlideRef.current.id !== currentSlide.id) {
      const old = lastSlideRef.current;
      const dir = safeIndex < lastIndexRef.current && !(lastIndexRef.current === total - 1 && safeIndex === 0) ? "prev" : "next";
      lastSlideRef.current = currentSlide;
      lastIndexRef.current = safeIndex;
      if (noSlideTransition) {
        setPrevSlide(null);
        return;
      }
      setNavDir(dir);
      setPrevSlide(old);
      const t = setTimeout(() => setPrevSlide(null), 480);
      return () => clearTimeout(t);
    }
    lastSlideRef.current = currentSlide;
    lastIndexRef.current = safeIndex;
  }, [currentSlide, safeIndex, total]);

  if (total === 0) {
    return (
      <div className="slide-player-empty">
        <h2>Geen dia&apos;s ingeladen</h2>
        <p>Laad een .ww-presentatiebestand in via Instellingen &gt; Dia&apos;s.</p>
      </div>
    );
  }

  return (
    <div
      className={`slide-player ${isDraggingOver ? "dragging-over" : ""}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className="slide-stage">
        {activePrev && (
          <div
            key={`prev-${activePrev.id}`}
            className={activeDir === "prev" ? "slide-card-back-out" : "slide-card-push-out"}
          >
            <SlideView slide={activePrev} />
          </div>
        )}
        <div
          key={`cur-${currentSlide.id || safeIndex}`}
          className={
            activePrev
              ? activeDir === "prev"
                ? "slide-card-back-in"
                : "slide-card-push-in"
              : "slide-card-anim"
          }
        >
          <SlideView
            slide={currentSlide}
            editable={editable}
            onUpdate={onUpdateSlide}
            onVideoEnded={onVideoEnded}
            teamMembers={teamMembers}
          />
        </div>
      </div>

      {dropError && <div className="slide-error-toast">{dropError}</div>}
    </div>
  );
}

export function SlideProgressBox({
  presentation,
  currentIndex,
  onSelectIndex,
  isPlaying,
  onTogglePlay,
}) {
  const slides = presentation?.slides || [];
  const total = slides.length;
  const safeIndex = total > 0 ? Math.min(currentIndex, total - 1) : 0;
  const currentSlide = slides[safeIndex];
  const durationSec = Math.max(1, Number(currentSlide?.duration) || 8);

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        if (total > 0) onSelectIndex((safeIndex + 1) % total);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (total > 0) onSelectIndex((safeIndex - 1 + total) % total);
      } else if (e.key.toLowerCase() === "p") {
        e.preventDefault();
        onTogglePlay();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [safeIndex, total, onSelectIndex, onTogglePlay]);

  if (total === 0 || !isPlaying) return null;

  function handleAnimationEnd() {
    if (isPlaying && total > 1) {
      const isOffline =
        typeof navigator !== "undefined" && navigator.onLine === false;
      let next = (safeIndex + 1) % total;
      if (isOffline) {
        for (let step = 0; step < total; step++) {
          const tpl = slides[next]?.template;
          if (tpl !== "weather" && tpl !== "weather-detail") break;
          next = (next + 1) % total;
        }
      }
      onSelectIndex(next);
    }
  }

  return (
    <div className="slide-progress-box">
      {slides.map((_, idx) => {
        const isPast = idx < safeIndex;
        const isActive = idx === safeIndex;
        const stateClass = isPast
          ? "is-past"
          : isActive
            ? "is-active"
            : "is-future";
        return (
          <button
            key={idx}
            type="button"
            className={`slide-progress-segment ${stateClass}`}
            onClick={() => onSelectIndex(idx)}
            aria-label={`Ga naar dia ${idx + 1}`}
          >
            {isActive && (
              <div
                key={`${safeIndex}-${durationSec}-${total}`}
                className="slide-progress-fill"
                style={{
                  animationDuration: `${durationSec}s`,
                  animationPlayState: isPlaying && total > 1 ? "running" : "paused",
                }}
                onAnimationEnd={handleAnimationEnd}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

const QR_ORIGIN_CACHE_KEY = "wachtwijs_qr_origin_check";
const QR_ORIGIN_TTL_MS = 6 * 60 * 60 * 1000;

async function checkQrOrigin() {
  try {
    const cached = JSON.parse(localStorage.getItem(QR_ORIGIN_CACHE_KEY) || "null");
    if (cached && cached.origin && Date.now() - Number(cached.checkedAt || 0) < QR_ORIGIN_TTL_MS) {
      return cached.origin;
    }
  } catch {}
  let origin = "https://qr.ww.renev.nl";
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    const res = await fetch("https://qr.wachtwijs.app/version.json", {
      cache: "no-store",
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (res.ok) origin = "https://qr.wachtwijs.app";
  } catch {}
  try {
    localStorage.setItem(QR_ORIGIN_CACHE_KEY, JSON.stringify({ origin, checkedAt: Date.now() }));
  } catch {}
  return origin;
}

export function buildWachtWijsQrUrl(slides, currentIndex, customOrigin) {
  const total = Array.isArray(slides) ? slides.length : 0;
  if (total === 0) return null;

  const safeIndex = Math.min(Math.max(0, currentIndex), total - 1);
  const currSlide = slides[safeIndex];
  const prevSlide = total > 1 ? slides[(safeIndex - 1 + total) % total] : null;
  const prev2Slide = total > 2 ? slides[(safeIndex - 2 + total) % total] : null;

  const currLink = (currSlide?.link || "").trim();
  const prevLink = (prevSlide?.link || "").trim();
  const prev2Link = (prev2Slide?.link || "").trim();

  const parts = [];
  if (currLink) {
    parts.push(`huidige=${encodeURIComponent(currLink)}`);
    const t = (currSlide?.title || "").trim().slice(0, 40);
    if (t) parts.push(`ht=${encodeURIComponent(t)}`);
  }
  if (prevLink) {
    parts.push(`vorige=${encodeURIComponent(prevLink)}`);
    const t = (prevSlide?.title || "").trim().slice(0, 40);
    if (t) parts.push(`vt=${encodeURIComponent(t)}`);
  }
  if (prev2Link) {
    parts.push(`voorvorige=${encodeURIComponent(prev2Link)}`);
    const t = (prev2Slide?.title || "").trim().slice(0, 40);
    if (t) parts.push(`vvt=${encodeURIComponent(t)}`);
  }

  if (parts.length === 0) {
    return null;
  }
  const qrOrigin =
    customOrigin ||
    (typeof window !== "undefined" && window.location.hostname.includes("renev.nl")
      ? "https://qr.ww.renev.nl"
      : "https://qr.wachtwijs.app");
  return `${qrOrigin}/?${parts.join("&")}`;
}

export function SidebarQrBox({ presentation, currentIndex }) {
  const slides = presentation?.slides || [];
  const [qrOrigin, setQrOrigin] = useState("https://qr.wachtwijs.app");

  useEffect(() => {
    let cancelled = false;
    checkQrOrigin().then((origin) => {
      if (!cancelled && origin) setQrOrigin(origin);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const qrUrl = buildWachtWijsQrUrl(slides, currentIndex, qrOrigin);
  const hasPrevLink = useMemo(() => {
    const total = slides.length;
    if (total <= 1) return false;
    const safeIndex = Math.min(Math.max(0, currentIndex), total - 1);
    const prev = slides[(safeIndex - 1 + total) % total];
    const prev2 = total > 2 ? slides[(safeIndex - 2 + total) % total] : null;
    return Boolean((prev?.link || "").trim() || (prev2?.link || "").trim());
  }, [slides, currentIndex]);

  const [justChanged, setJustChanged] = useState(false);

  useEffect(() => {
    if (!hasPrevLink) {
      setJustChanged(false);
      return;
    }
    setJustChanged(true);
    const t = setTimeout(() => setJustChanged(false), 2000);
    return () => clearTimeout(t);
  }, [currentIndex, hasPrevLink]);

  const qrMatrix = useMemo(() => {
    if (!qrUrl) return null;
    try {
      const qr = qrcode(0, "M");
      qr.addData(qrUrl);
      qr.make();
      const count = qr.getModuleCount();
      const cells = [];
      for (let r = 0; r < count; r++) {
        for (let c = 0; c < count; c++) {
          if (qr.isDark(r, c)) {
            cells.push([c, r]);
          }
        }
      }
      return { count, cells };
    } catch (e) {
      console.error("QR generatie fout:", e);
      return null;
    }
  }, [qrUrl]);

  if (!qrUrl || !qrMatrix) return null;

  const quietZone = 2;
  const viewSize = qrMatrix.count + quietZone * 2;

  return (
    <div className="right-sidebar-qr-box" title={qrUrl}>
      <div className="sidebar-qr-svg-wrap" style={{ position: "relative" }}>
        <svg
          viewBox={`0 0 ${viewSize} ${viewSize}`}
          className="sidebar-qr-svg"
          shapeRendering="crispEdges"
          aria-label={`QR-code voor ${qrUrl}`}
          style={{
            transition: "opacity 0.4s ease",
            opacity: justChanged ? 0 : 1,
          }}
        >
          <rect width={viewSize} height={viewSize} fill="#ffffff" />
          {qrMatrix.cells.map(([x, y], i) => (
            <rect
              key={i}
              x={x + quietZone}
              y={y + quietZone}
              width={1}
              height={1}
              fill="#181816"
            />
          ))}
        </svg>
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            padding: 8,
            fontSize: 13,
            fontWeight: 600,
            color: "var(--box-fg, #181816)",
            pointerEvents: "none",
            transition: "opacity 0.4s ease",
            opacity: justChanged ? 1 : 0,
          }}
        >
          <span className="material-symbols-rounded" style={{ fontSize: 22, marginBottom: 4 }} aria-hidden="true">
            history
          </span>
          <span>Ook voor de vorige dia</span>
        </div>
      </div>
    </div>
  );
}

export function SidebarClockBox({ showDigital = false, showAnalog = false, showDate = false, embedded = false }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!showDigital && !showAnalog) return;
    const id = setInterval(() => setNow(new Date()), showAnalog ? 1000 : 15000);
    return () => clearInterval(id);
  }, [showDigital, showAnalog]);

  if (!showDigital && !showAnalog) return null;

  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  const sec = now.getSeconds();
  const minDeg = (now.getMinutes() + sec / 60) * 6;
  const hourDeg = ((now.getHours() % 12) + now.getMinutes() / 60) * 30;
  const secDeg = sec * 6;
  const dateLabel = now.toLocaleDateString("nl-NL", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const analogContent = (
    <>
      <svg viewBox="0 0 120 120" width="96" height="96" aria-hidden="true">
        <circle cx="60" cy="60" r="54" fill="none" stroke="currentColor" strokeOpacity="0.22" strokeWidth="3" />
        <line
          x1="60"
          y1="60"
          x2="60"
          y2="30"
          stroke="currentColor"
          strokeWidth="4.5"
          strokeLinecap="round"
          transform={`rotate(${hourDeg} 60 60)`}
        />
        <line
          x1="60"
          y1="60"
          x2="60"
          y2="18"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          transform={`rotate(${minDeg} 60 60)`}
        />
        <line
          x1="60"
          y1="66"
          x2="60"
          y2="14"
          stroke="var(--accent, #2563eb)"
          strokeWidth="1.8"
          strokeLinecap="round"
          transform={`rotate(${secDeg} 60 60)`}
        />
        <circle cx="60" cy="60" r="3.5" fill="currentColor" />
      </svg>
      {showDate && <div className="right-sidebar-clock-date">{dateLabel}</div>}
    </>
  );

  const digitalContent = (
    <>
      <div className="right-sidebar-clock-time">
        {hours}:{minutes}
      </div>
      {showDate && <div className="right-sidebar-clock-date">{dateLabel}</div>}
    </>
  );

  return (
    <>
      {showAnalog && (embedded ? analogContent : <div className="right-sidebar-clock-box">{analogContent}</div>)}
      {showDigital && (embedded ? digitalContent : <div className="right-sidebar-clock-box">{digitalContent}</div>)}
    </>
  );
}

function weatherIconName(code) {
  if (code === 0) return "sunny";
  if (code === 1 || code === 2) return "partly_cloudy_day";
  if (code === 3) return "cloud";
  if (code === 45 || code === 48) return "foggy";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "rainy";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "ac_unit";
  if (code >= 95) return "thunderstorm";
  return "cloud";
}

export function SidebarWeatherBox({ city = "Amsterdam", country = "Nederland", useFahrenheit = false, embedded = false }) {
  const [weather, setWeather] = useState(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const q = [city || "Amsterdam", country].filter(Boolean).join(", ");
        const geoRes = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=1&language=nl&format=json`
        );
        const geo = await geoRes.json();
        const loc = geo?.results?.[0];
        if (!loc) return;
        const unit = useFahrenheit ? "&temperature_unit=fahrenheit" : "";
        const wxRes = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&current=temperature_2m,weather_code${unit}`
        );
        const wx = await wxRes.json();
        if (!cancelled && wx?.current) {
          setWeather({
            temp: Math.round(wx.current.temperature_2m),
            code: wx.current.weather_code,
            name: loc.name || city || "Amsterdam",
          });
        }
      } catch {}
    }
    load();
    const id = setInterval(load, 600000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [city, country, useFahrenheit]);

  if (!weather) return null;

  const content = (
    <>
      <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
        <span className="material-symbols-rounded" style={{ fontSize: 32 }} aria-hidden="true">
          {weatherIconName(weather.code)}
        </span>
        <div className="right-sidebar-clock-time">
          {weather.temp}°{useFahrenheit ? "F" : ""}
        </div>
      </div>
      <div className="right-sidebar-clock-date">
        {weather.name}
      </div>
    </>
  );

  if (embedded) return content;
  return <div className="right-sidebar-clock-box">{content}</div>;
}
