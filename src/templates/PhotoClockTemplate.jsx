import { useEffect, useState } from "react";
import SlideFrame from "./SlideFrame";
import { getCachedImageUrl } from "./imageCache";

export default function PhotoClockTemplate({ slide }) {
  const [now, setNow] = useState(() => new Date());
  const [resolvedSrc, setResolvedSrc] = useState(slide?.image || "");

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setResolvedSrc(slide?.image || "");
    if (slide?.image) {
      getCachedImageUrl(slide.image).then((cached) => {
        if (!cancelled && cached) setResolvedSrc(cached);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [slide?.image]);

  const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

  return (
    <SlideFrame align="full" padding="none">
      <div className="ww-photoclock">
        {resolvedSrc ? (
          <img
            src={resolvedSrc}
            alt=""
            draggable={false}
            className="ww-photoclock-bg"
            style={{
              transform: slide?.imageRotation ? `rotate(${Number(slide.imageRotation)}deg)` : undefined,
            }}
          />
        ) : (
          <div className="ww-photoclock-fallback" />
        )}
        <div className="ww-photoclock-scrim" />
        <div className="ww-photoclock-time">{timeStr}</div>
        {(slide?.title || slide?.subtitle) && (
          <div className="ww-photoclock-caption">
            {slide.title && <strong>{slide.title}</strong>}
            {slide.subtitle && <span>{slide.subtitle}</span>}
          </div>
        )}
      </div>
    </SlideFrame>
  );
}
