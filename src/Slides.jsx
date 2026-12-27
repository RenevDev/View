import { Fragment, memo, useState, useEffect, useMemo, useRef } from "react";
import qrcode from "./qrcode-gen.js";
import { WW_TEMPLATES, TEMPLATE_COMPONENTS } from "./templates";
import TextTemplate from "./templates/TextTemplate";
import { EditableText, formatSlideText } from "./templates/shared";
import SlideImagePane from "./templates/SlideImagePane";
import { describeWeatherCode } from "./templates/WeatherDetailTemplate";
import { APP_VERSION } from "./offline";

export { WW_TEMPLATES, EditableText, describeWeatherCode };

export const DEFAULT_PRESENTATION = {
  format: "wachtwijs-presentation",
  version: "1.0",
  title: "Renev View",
  author: "Renev., Rochel & Warden",
  slides: [
    {
      id: "welkom-1",
      template: "title",
      duration: 20,
      title: "Renev View",
      subtitle: `v${APP_VERSION} • GitHub editie`,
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
    imageFit:
      slide.template === "slideshow"
        ? slide.imageFit === "contain"
          ? "contain"
          : "cover"
        : slide.imageFit === "cover"
          ? "cover"
          : "contain",
    imageBg: typeof slide.imageBg === "string" ? slide.imageBg : "",
    imageRotation: Number(slide.imageRotation) || 0,
    images: Array.isArray(slide.images) ? slide.images : [],
    slideshowInterval: Number(slide.slideshowInterval) || 8,
    slideshowTransition: slide.slideshowTransition || "fade",
    slideshowShuffle: Boolean(slide.slideshowShuffle),
    clockStyle: slide.clockStyle || "graphic",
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
    widgets: Array.isArray(slide.widgets) ? slide.widgets : undefined,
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

export function SlideView({ slide, editable = false, onUpdate }) {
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
      <TemplateComponent slide={slide} editable={editable} onUpdate={onUpdate} />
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
const CAROUSEL_GAP_PX = 24;
const SPRING_STIFFNESS = 260;
const SPRING_DAMPING = 28;

function applyRubberBand(value, min, max) {
  if (value < min) {
    const over = min - value;
    return min - (over * 0.28) / (1 + over * 0.45);
  }
  if (value > max) {
    const over = value - max;
    return max + (over * 0.28) / (1 + over * 0.45);
  }
  return value;
}

export function SlidePlayer({
  presentation,
  currentIndex,
  onSelectIndex,
  swipeEnabled = false,
  editMode = false,
  onEnterEditMode,
  onExitEditMode,
  onEditSlide,
  onDeleteSlide,
  onLoadWWFile,
  reduceAnimations = false,
  disableTransitions = false,
  editable = false,
  onUpdateSlide,
}) {
  const slides = presentation?.slides || [];
  const total = slides.length;
  const safeIndex = total > 0 ? Math.max(0, Math.min(currentIndex, total - 1)) : 0;
  const [isSwiping, setIsSwiping] = useState(false);
  const [animSpan, setAnimSpan] = useState(() => [safeIndex, safeIndex]);

  const stageRef = useRef(null);
  const stageWidthRef = useRef(1200);
  const stageHeightRef = useRef(700);
  const cardRefs = useRef(new Map());
  const actionRefs = useRef(new Map());
  const posRef = useRef(safeIndex);
  const velRef = useRef(0);
  const targetRef = useRef(safeIndex);
  const prevTotalRef = useRef(total);
  const prevSafeIndexRef = useRef(safeIndex);
  const editProgRef = useRef(editMode ? 1 : 0);
  const editVelRef = useRef(0);
  const editTargetRef = useRef(editMode ? 1 : 0);
  const pressScaleRef = useRef(1);
  const pressTargetRef = useRef(1);
  const longPressTimerRef = useRef(null);
  const pressFeedbackTimerRef = useRef(null);
  const longPressCleanupRef = useRef(null);
  const onEnterEditModeRef = useRef(onEnterEditMode);
  onEnterEditModeRef.current = onEnterEditMode;
  const rafRef = useRef(null);
  const lastFrameRef = useRef(0);
  const draggingRef = useRef(false);
  const dragStateRef = useRef(null);
  const suppressClickRef = useRef(false);
  const wheelAccRef = useRef(0);
  const wheelResetTimerRef = useRef(null);
  const wheelCooldownRef = useRef(0);
  const animSpanRef = useRef([safeIndex, safeIndex]);
  const noSlideTransition = reduceAnimations || disableTransitions;

  function clearLongPressTimers() {
    if (longPressCleanupRef.current) {
      longPressCleanupRef.current();
      longPressCleanupRef.current = null;
    }
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    if (pressFeedbackTimerRef.current) {
      clearTimeout(pressFeedbackTimerRef.current);
      pressFeedbackTimerRef.current = null;
    }
    if (pressTargetRef.current !== 1) {
      pressTargetRef.current = 1;
      startSpring();
    }
  }

  function syncAnimSpan(pos) {
    const lo = Math.max(0, Math.floor(pos) - 1);
    const hi = Math.min(Math.max(0, total - 1), Math.ceil(pos) + 1);
    if (animSpanRef.current[0] !== lo || animSpanRef.current[1] !== hi) {
      animSpanRef.current = [lo, hi];
      setAnimSpan([lo, hi]);
    }
  }

  function getStepPx(editP = editProgRef.current) {
    const w = Math.max(200, stageWidthRef.current);
    return w * (1 - editP * 0.18) + (1 - editP) * CAROUSEL_GAP_PX;
  }

  function applyCardTransforms(pos, editP = editProgRef.current) {
    const stageW = Math.max(200, stageWidthRef.current);
    const stageH = Math.max(200, stageHeightRef.current);
    const stepPx = getStepPx(editP);
    const maxVisibleDelta = editP > 0.05 ? 1.85 : 1.55;
    const baseScale = 1 - editP * 0.22;
    const neighborDrop = 0.045 + editP * 0.015;
    const pressScale = pressScaleRef.current;
    const editAlpha = Math.max(0, Math.min(1, (editP - 0.15) / 0.85));

    cardRefs.current.forEach((el, idx) => {
      if (!el) return;
      const actionEl = actionRefs.current.get(idx);
      const delta = idx - pos;
      const absDelta = Math.abs(delta);
      if (absDelta > maxVisibleDelta) {
        el.style.visibility = "hidden";
        el.style.pointerEvents = "none";
        if (actionEl) {
          actionEl.style.visibility = "hidden";
          actionEl.style.pointerEvents = "none";
          actionEl.style.opacity = "0";
        }
        return;
      }
      const dist = Math.min(1, absDelta);
      const xPx = delta * stepPx;
      const activePress = absDelta < 0.35 ? pressScale : 1;
      const scale = (baseScale - dist * neighborDrop) * activePress;
      const opacity =
        editP > 0.01
          ? Math.max(0.35, 1 - dist * (0.22 + editP * 0.16))
          : Math.max(0, 1 - dist * 0.22);
      el.style.visibility = "visible";
      el.style.pointerEvents =
        editP > 0.35
          ? absDelta < 1.2
            ? "auto"
            : "none"
          : absDelta < 0.2
            ? "auto"
            : "none";
      el.style.zIndex = absDelta < 0.5 ? "2" : "1";
      el.style.opacity = opacity.toFixed(3);
      el.style.transform = `translate3d(${xPx.toFixed(2)}px, 0, 0) scale(${scale.toFixed(4)})`;

      if (actionEl) {
        if (editAlpha <= 0.005) {
          actionEl.style.visibility = "hidden";
          actionEl.style.pointerEvents = "none";
          actionEl.style.opacity = "0";
        } else {
          const tx = xPx - (stageW * (1 - scale)) / 2;
          const ty = (stageH * (1 + scale)) / 2 + 14;
          actionEl.style.visibility = "visible";
          actionEl.style.pointerEvents = editP > 0.6 && absDelta < 0.45 ? "auto" : "none";
          actionEl.style.zIndex = absDelta < 0.5 ? "12" : "10";
          actionEl.style.opacity = (editAlpha * opacity).toFixed(3);
          actionEl.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`;
        }
      }
    });
  }

  function stopSpring() {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }

  function startSpring() {
    stopSpring();
    if (noSlideTransition) {
      posRef.current = targetRef.current;
      velRef.current = 0;
      editProgRef.current = editTargetRef.current;
      editVelRef.current = 0;
      pressScaleRef.current = pressTargetRef.current;
      applyCardTransforms(posRef.current, editProgRef.current);
      syncAnimSpan(posRef.current);
      return;
    }
    lastFrameRef.current = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.04, Math.max(0.001, (now - lastFrameRef.current) / 1000));
      lastFrameRef.current = now;

      let settled = true;

      if (!draggingRef.current) {
        const displacement = posRef.current - targetRef.current;
        const accel = -SPRING_STIFFNESS * displacement - SPRING_DAMPING * velRef.current;
        velRef.current += accel * dt;
        posRef.current += velRef.current * dt;
        if (Math.abs(displacement) < 0.0008 && Math.abs(velRef.current) < 0.002) {
          posRef.current = targetRef.current;
          velRef.current = 0;
        } else {
          settled = false;
        }
      }

      const editDisp = editProgRef.current - editTargetRef.current;
      const editAccel = -290 * editDisp - 30 * editVelRef.current;
      editVelRef.current += editAccel * dt;
      editProgRef.current += editVelRef.current * dt;
      if (Math.abs(editDisp) < 0.001 && Math.abs(editVelRef.current) < 0.003) {
        editProgRef.current = editTargetRef.current;
        editVelRef.current = 0;
      } else {
        settled = false;
      }

      const pressDiff = pressTargetRef.current - pressScaleRef.current;
      if (Math.abs(pressDiff) < 0.0005) {
        pressScaleRef.current = pressTargetRef.current;
      } else {
        pressScaleRef.current += pressDiff * Math.min(1, dt * 18);
        settled = false;
      }

      applyCardTransforms(posRef.current, editProgRef.current);
      syncAnimSpan(posRef.current);

      if (settled) {
        rafRef.current = null;
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      stageWidthRef.current = el.clientWidth || window.innerWidth || 1200;
      stageHeightRef.current = el.clientHeight || window.innerHeight || 700;
      applyCardTransforms(posRef.current, editProgRef.current);
    };
    measure();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [total]);

  useEffect(() => {
    const prevTotal = prevTotalRef.current;
    const prevSafeIndex = prevSafeIndexRef.current;
    prevTotalRef.current = total;
    prevSafeIndexRef.current = safeIndex;

    const maxIdx = Math.max(0, total - 1);
    if (noSlideTransition) {
      if (posRef.current > maxIdx) posRef.current = maxIdx;
    } else if (total < prevTotal && !draggingRef.current) {
      if (posRef.current > maxIdx) {
        // Last slide was deleted: start from maxIdx + 1 and spring back to maxIdx
        posRef.current = Math.min(posRef.current, maxIdx + 1);
      } else if (safeIndex === prevSafeIndex) {
        // Non-last slide was deleted: slide the replacement card in from the right
        posRef.current = safeIndex - 1;
      }
    } else if (posRef.current > maxIdx) {
      posRef.current = maxIdx;
    }

    targetRef.current = safeIndex;
    if (!draggingRef.current) {
      if (Math.abs(posRef.current - safeIndex) > 0.001) {
        startSpring();
      } else {
        applyCardTransforms(safeIndex);
        syncAnimSpan(safeIndex);
      }
    }
  }, [safeIndex, total, noSlideTransition]);

  useEffect(() => {
    editTargetRef.current = editMode ? 1 : 0;
    if (!editMode) {
      clearLongPressTimers();
    }
    startSpring();
  }, [editMode, noSlideTransition]);

  useEffect(() => {
    applyCardTransforms(posRef.current, editProgRef.current);
  });

  useEffect(() => {
    return () => {
      stopSpring();
      clearLongPressTimers();
      if (wheelResetTimerRef.current) clearTimeout(wheelResetTimerRef.current);
    };
  }, []);

  function handlePointerDown(e) {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    suppressClickRef.current = false;
    if (e.target.closest("button, a, input, textarea, select, [contenteditable='true'], .home-edit-card-actions")) return;

    if (!editMode && swipeEnabled && onEnterEditModeRef.current) {
      clearLongPressTimers();
      const pointerId = e.pointerId;
      const startX = e.clientX;
      const startY = e.clientY;
      const onWinMove = (ev) => {
        if (ev.pointerId !== pointerId) return;
        const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
        if (dist > 14) {
          clearLongPressTimers();
        }
      };
      const onWinEnd = (ev) => {
        if (ev.type === "blur" || ev.pointerId === pointerId) {
          clearLongPressTimers();
        }
      };
      window.addEventListener("pointermove", onWinMove, { passive: true });
      window.addEventListener("pointerup", onWinEnd, { passive: true });
      window.addEventListener("pointercancel", onWinEnd, { passive: true });
      window.addEventListener("blur", onWinEnd);
      longPressCleanupRef.current = () => {
        window.removeEventListener("pointermove", onWinMove);
        window.removeEventListener("pointerup", onWinEnd);
        window.removeEventListener("pointercancel", onWinEnd);
        window.removeEventListener("blur", onWinEnd);
      };
      pressFeedbackTimerRef.current = setTimeout(() => {
        pressTargetRef.current = 0.975;
        startSpring();
      }, 80);
      longPressTimerRef.current = setTimeout(() => {
        if (longPressCleanupRef.current) {
          longPressCleanupRef.current();
          longPressCleanupRef.current = null;
        }
        longPressTimerRef.current = null;
        pressTargetRef.current = 1;
        dragStateRef.current = null;
        suppressClickRef.current = true;
        onEnterEditModeRef.current?.();
      }, 420);
    }

    if (!swipeEnabled || total <= 1) return;
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startPos: posRef.current,
      baseIdx: safeIndex,
      active: false,
      moved: 0,
      samples: [{ x: e.clientX, t: performance.now() }],
    };
  }

  function handlePointerMove(e) {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    st.moved = Math.max(st.moved, Math.abs(dx), Math.abs(dy));

    if (st.moved > 14) {
      clearLongPressTimers();
    }

    if (!st.active) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx) * 1.15) {
        dragStateRef.current = null;
        return;
      }
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.15) {
        st.active = true;
        draggingRef.current = true;
        stopSpring();
        setIsSwiping(true);
        try {
          stageRef.current?.setPointerCapture(e.pointerId);
        } catch { }
      } else {
        return;
      }
    }

    const now = performance.now();
    st.samples.push({ x: e.clientX, t: now });
    while (st.samples.length > 2 && now - st.samples[0].t > 120) {
      st.samples.shift();
    }

    const stepPx = getStepPx();
    const rawPos = st.startPos - dx / stepPx;
    const clampedPos = applyRubberBand(rawPos, 0, Math.max(0, total - 1));
    posRef.current = clampedPos;
    applyCardTransforms(clampedPos, editProgRef.current);
    syncAnimSpan(clampedPos);
  }

  function finishPointerDrag(e) {
    clearLongPressTimers();
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    dragStateRef.current = null;
    if (!st.active) return;

    draggingRef.current = false;
    setIsSwiping(false);
    suppressClickRef.current = st.moved > 10;
    try {
      stageRef.current?.releasePointerCapture(e.pointerId);
    } catch { }

    const stepPx = getStepPx();
    const samples = st.samples;
    let velSlides = 0;
    if (samples.length >= 2) {
      const first = samples[0];
      const last = samples[samples.length - 1];
      const dtSec = Math.max(0.016, (last.t - first.t) / 1000);
      const vxPxPerSec = (last.x - first.x) / dtSec;
      velSlides = Math.max(-8, Math.min(8, -vxPxPerSec / stepPx));
    }

    const curPos = posRef.current;
    let nextIdx;
    if (velSlides > 0.65) {
      nextIdx = Math.floor(curPos) + 1;
    } else if (velSlides < -0.65) {
      nextIdx = Math.ceil(curPos) - 1;
    } else if (curPos - st.baseIdx > 0.2) {
      nextIdx = st.baseIdx + 1;
    } else if (st.baseIdx - curPos > 0.2) {
      nextIdx = st.baseIdx - 1;
    } else {
      nextIdx = Math.round(curPos);
    }
    nextIdx = Math.max(0, Math.min(total - 1, nextIdx));

    velRef.current = velSlides;
    targetRef.current = nextIdx;
    if (nextIdx !== safeIndex && onSelectIndex) {
      onSelectIndex(nextIdx);
    }
    startSpring();
  }

  function handleWheel(e) {
    if (!swipeEnabled || total <= 1) return;
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.2 || Math.abs(e.deltaX) <= 4) return;
    const now = performance.now();
    if (wheelResetTimerRef.current) clearTimeout(wheelResetTimerRef.current);
    wheelResetTimerRef.current = setTimeout(() => {
      wheelAccRef.current = 0;
    }, 180);

    if (now < wheelCooldownRef.current) return;
    wheelAccRef.current += e.deltaX;
    if (Math.abs(wheelAccRef.current) >= 45) {
      const dir = wheelAccRef.current > 0 ? 1 : -1;
      const nextIdx = Math.max(0, Math.min(total - 1, safeIndex + dir));
      wheelAccRef.current = 0;
      wheelCooldownRef.current = now + 420;
      if (nextIdx !== safeIndex && onSelectIndex) {
        onSelectIndex(nextIdx);
      }
    }
  }

  function handleClickCapture(e) {
    if (e.target.closest(".home-edit-card-actions")) return;
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      e.preventDefault();
      e.stopPropagation();
    }
  }

  if (total === 0) {
    return (
      <div className="slide-player-empty">
        <h2>Geen dia&apos;s ingeladen</h2>
        <p>Voeg een dia toe via het Apps-menu onderaan.</p>
      </div>
    );
  }

  const mountedSet = new Set();
  for (let i = Math.max(0, safeIndex - 1); i <= Math.min(total - 1, safeIndex + 1); i++) {
    mountedSet.add(i);
  }
  for (let i = Math.max(0, animSpan[0]); i <= Math.min(total - 1, animSpan[1]); i++) {
    mountedSet.add(i);
  }
  const mountedIndices = Array.from(mountedSet).sort((a, b) => a - b);

  return (
    <div className="slide-player">
      <div
        ref={stageRef}
        className={`slide-stage slide-carousel-stage${swipeEnabled && total > 1 ? " is-swipeable" : ""}${isSwiping ? " is-swiping" : ""}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishPointerDrag}
        onPointerCancel={finishPointerDrag}
        onDragStart={(e) => { if (!editable) e.preventDefault(); }}
        onContextMenu={(e) => { if (!editable) e.preventDefault(); }}
        onWheel={handleWheel}
        onClickCapture={handleClickCapture}
      >
        {mountedIndices.map((idx) => {
          const slide = slides[idx];
          if (!slide) return null;
          return (
            <Fragment key={slide.id || idx}>
              <div
                ref={(el) => {
                  if (el) cardRefs.current.set(idx, el);
                  else cardRefs.current.delete(idx);
                }}
                className={`slide-card-anim slide-carousel-card${editMode && idx === safeIndex ? " is-home-edit-active" : ""}`}
                onClick={
                  editMode
                    ? () => {
                        if (idx !== safeIndex) {
                          onSelectIndex?.(idx);
                        } else {
                          onExitEditMode?.();
                        }
                      }
                    : undefined
                }
              >
                <SlideView
                  slide={slide}
                  editable={editable && idx === safeIndex}
                  onUpdate={idx === safeIndex ? onUpdateSlide : undefined}
                />
              </div>
              {(onEditSlide || onDeleteSlide) && (
                <div
                  ref={(el) => {
                    if (el) actionRefs.current.set(idx, el);
                    else actionRefs.current.delete(idx);
                  }}
                  className="home-edit-card-actions"
                  aria-hidden={!editMode}
                >
                  {onEditSlide && (
                    <button
                      type="button"
                      className="home-edit-icon-btn"
                      title="Aanpassen"
                      aria-label="Aanpassen"
                      tabIndex={editMode ? 0 : -1}
                      onClick={() => onEditSlide(idx)}
                    >
                      <span className="material-symbols-rounded" aria-hidden="true">
                        edit
                      </span>
                    </button>
                  )}
                  {onDeleteSlide && (
                    <button
                      type="button"
                      className="home-edit-icon-btn is-danger"
                      title="Pagina verwijderen"
                      aria-label="Pagina verwijderen"
                      tabIndex={editMode ? 0 : -1}
                      disabled={total <= 1}
                      onClick={() => onDeleteSlide(idx)}
                    >
                      <span className="material-symbols-rounded" aria-hidden="true">
                        delete
                      </span>
                    </button>
                  )}
                </div>
              )}
            </Fragment>
          );
        })}
      </div>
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
