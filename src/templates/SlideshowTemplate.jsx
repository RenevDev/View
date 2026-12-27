import { useEffect, useMemo, useRef, useState } from "react";
import SlideFrame from "./SlideFrame";
import { getCachedImageUrl } from "./imageCache";

function normalizeSlideshowImages(rawImages) {
  if (!Array.isArray(rawImages)) return [];
  return rawImages
    .map((item, idx) => {
      if (typeof item === "string") {
        const src = item.trim();
        return src ? { id: `img-${idx}`, src, rotation: 0 } : null;
      }
      if (item && typeof item.src === "string" && item.src.trim()) {
        return {
          id: item.id || `img-${idx}`,
          src: item.src.trim(),
          rotation: Number(item.rotation) || 0,
        };
      }
      return null;
    })
    .filter(Boolean);
}

function SlideshowImageLayer({ item, fit, rotation, paneSize, className, animKey, durationMs }) {
  const [resolvedSrc, setResolvedSrc] = useState(item?.src || "");

  useEffect(() => {
    let cancelled = false;
    setResolvedSrc(item?.src || "");
    if (item?.src) {
      getCachedImageUrl(item.src).then((cached) => {
        if (!cancelled && cached) setResolvedSrc(cached);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [item?.src]);

  if (!item || !resolvedSrc) return null;

  const normRot = ((Number(rotation) || 0) % 360 + 360) % 360;
  const isQuarterTurn = normRot === 90 || normRot === 270;
  const imgStyle = {
    position: "absolute",
    top: "50%",
    left: "50%",
    objectFit: fit === "cover" ? "cover" : "contain",
    width: isQuarterTurn && paneSize.height > 0 ? `${paneSize.height}px` : "100%",
    height: isQuarterTurn && paneSize.width > 0 ? `${paneSize.width}px` : "100%",
    transform: `translate(-50%, -50%)${normRot ? ` rotate(${normRot}deg)` : ""}`,
    maxWidth: "none",
    maxHeight: "none",
  };

  return (
    <div
      key={animKey}
      className={`ww-slideshow-layer ${className}`}
      style={{ "--ss-duration": `${durationMs}ms` }}
    >
      <img
        src={resolvedSrc}
        alt=""
        draggable={false}
        referrerPolicy="no-referrer"
        style={imgStyle}
      />
    </div>
  );
}

export default function SlideshowTemplate({ slide }) {
  const images = useMemo(() => normalizeSlideshowImages(slide?.images), [slide?.images]);
  const fit = slide?.imageFit || "cover";
  const bgColor = fit === "contain" ? (slide?.imageBg || "#000000") : "#000000";
  const intervalSec = Math.max(2, Number(slide?.slideshowInterval) || 8);
  const transition = slide?.slideshowTransition || "fade";
  const shuffle = Boolean(slide?.slideshowShuffle);

  const stageRef = useRef(null);
  const [paneSize, setPaneSize] = useState({ width: 0, height: 0 });
  const [activeIdx, setActiveIdx] = useState(0);
  const [prevIdx, setPrevIdx] = useState(null);
  const [tickCount, setTickCount] = useState(0);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect) {
        setPaneSize({ width: rect.width, height: rect.height });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (activeIdx >= images.length) {
      setActiveIdx(0);
      setPrevIdx(null);
    }
  }, [images.length, activeIdx]);

  useEffect(() => {
    if (images.length <= 1) return;
    const timer = setInterval(() => {
      setActiveIdx((current) => {
        const safeCur = current < images.length ? current : 0;
        let next;
        if (shuffle && images.length > 1) {
          next = Math.floor(Math.random() * (images.length - 1));
          if (next >= safeCur) next += 1;
        } else {
          next = (safeCur + 1) % images.length;
        }
        setPrevIdx(safeCur);
        setTickCount((n) => n + 1);
        return next;
      });
    }, intervalSec * 1000);
    return () => clearInterval(timer);
  }, [images.length, intervalSec, shuffle]);

  useEffect(() => {
    if (prevIdx === null) return;
    const clearTimer = setTimeout(() => setPrevIdx(null), 950);
    return () => clearTimeout(clearTimer);
  }, [prevIdx, tickCount]);

  if (images.length === 0) {
    return (
      <SlideFrame align="full" padding="none">
        <div className="ww-slideshow ww-slideshow-empty">
          <span className="material-symbols-rounded" aria-hidden="true">
            photo_library
          </span>
          <p>Nog geen foto&apos;s — houd ingedrukt en kies Aanpassen om foto&apos;s toe te voegen</p>
        </div>
      </SlideFrame>
    );
  }

  const safeActive = images[activeIdx] ? activeIdx : 0;
  const activeItem = images[safeActive];
  const prevItem = prevIdx !== null && prevIdx !== safeActive ? images[prevIdx] : null;
  const transClass =
    transition === "slide"
      ? "is-slide"
      : transition === "zoom"
        ? "is-zoom"
        : "is-fade";

  return (
    <SlideFrame align="full" padding="none">
      <div
        ref={stageRef}
        className={`ww-slideshow ${transClass}`}
        style={{ backgroundColor: bgColor }}
      >
        {prevItem && (
          <SlideshowImageLayer
            item={prevItem}
            fit={fit}
            rotation={prevItem.rotation}
            paneSize={paneSize}
            className="is-leaving"
            animKey={`leave-${prevItem.id}-${tickCount}`}
            durationMs={intervalSec * 1000}
          />
        )}
        <SlideshowImageLayer
          item={activeItem}
          fit={fit}
          rotation={activeItem.rotation}
          paneSize={paneSize}
          className={prevItem ? "is-entering" : "is-steady"}
          animKey={`active-${activeItem.id}-${tickCount}`}
          durationMs={intervalSec * 1000}
        />
      </div>
    </SlideFrame>
  );
}
