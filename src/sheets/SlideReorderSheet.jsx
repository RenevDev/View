import React, { useEffect, useState } from "react";

export function SlideReorderSheet({
  slides = [],
  templateOptions = [],
  currentIndex = 0,
  onSelectSlide,
  onReorderSlides,
  onToggleHideSlide,
}) {
  const [dragIdx, setDragIdx] = useState(null);
  const [overIdx, setOverIdx] = useState(null);

  useEffect(() => {
    setDragIdx(null);
    setOverIdx(null);
  }, [slides.length]);

  return (
    <div
      className="m3-settings-list"
      style={{
        overflowY: "auto",
        paddingRight: 4,
        display: "flex",
        flexDirection: "column",
        gap: 8,
      }}
    >
      {slides.map((s, idx) => {
        const tplMeta = templateOptions.find((t) => t.id === (s.template || "title"));
        const isCurrent = idx === currentIndex;
        const isDragging = dragIdx === idx;
        const isOver = overIdx === idx && dragIdx !== null && dragIdx !== idx;
        const displayTitle = (s.title || "").trim() || tplMeta?.title || `Dia ${idx + 1}`;
        return (
          <div
            key={s.id || idx}
            draggable
            onDragStart={(e) => {
              setDragIdx(idx);
              e.dataTransfer.effectAllowed = "move";
              try {
                e.dataTransfer.setData("text/plain", String(idx));
              } catch {}
            }}
            onDragOver={(e) => {
              e.preventDefault();
              if (overIdx !== idx) setOverIdx(idx);
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (dragIdx !== null && dragIdx !== idx) {
                onReorderSlides?.(dragIdx, idx);
              }
              setDragIdx(null);
              setOverIdx(null);
            }}
            onDragEnd={() => {
              setDragIdx(null);
              setOverIdx(null);
            }}
            onClick={() => onSelectSlide?.(idx)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "10px 12px",
              borderRadius: 14,
              background: isCurrent
                ? "color-mix(in srgb, var(--accent, #2563eb) 14%, transparent)"
                : "color-mix(in srgb, var(--box-fg, #000) 6%, transparent)",
              border: isOver
                ? "2px solid var(--accent, #2563eb)"
                : isCurrent
                  ? "1px solid color-mix(in srgb, var(--accent, #2563eb) 45%, transparent)"
                  : "1px solid transparent",
              opacity: isDragging ? 0.45 : s.hidden ? 0.6 : 1,
              cursor: "grab",
              transition: "border-color 0.15s ease, opacity 0.15s ease",
            }}
          >
            <span
              className="material-symbols-rounded"
              style={{ fontSize: 20, opacity: 0.65, flexShrink: 0 }}
              aria-hidden="true"
            >
              drag_indicator
            </span>
            <span style={{ fontWeight: 700, fontSize: 13, minWidth: 22, opacity: 0.75 }}>
              {idx + 1}.
            </span>
            <div
              style={{
                flex: 1,
                minWidth: 0,
                fontWeight: 600,
                fontSize: 14,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {displayTitle}
            </div>
            <div
              style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="weather-test-chip"
                title="Omhoog"
                disabled={idx === 0}
                style={{
                  width: 32,
                  height: 32,
                  padding: 0,
                  borderRadius: "999px",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: idx === 0 ? 0.35 : 1,
                }}
                onClick={() => onReorderSlides?.(idx, idx - 1)}
              >
                <span className="material-symbols-rounded" style={{ fontSize: 18 }}>
                  arrow_upward
                </span>
              </button>
              <button
                type="button"
                className="weather-test-chip"
                title="Omlaag"
                disabled={idx === slides.length - 1}
                style={{
                  width: 32,
                  height: 32,
                  padding: 0,
                  borderRadius: "999px",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: idx === slides.length - 1 ? 0.35 : 1,
                }}
                onClick={() => onReorderSlides?.(idx, idx + 1)}
              >
                <span className="material-symbols-rounded" style={{ fontSize: 18 }}>
                  arrow_downward
                </span>
              </button>
              <button
                type="button"
                className="weather-test-chip"
                title={s.hidden ? "Dia tonen" : "Dia verbergen"}
                style={{
                  width: 32,
                  height: 32,
                  padding: 0,
                  borderRadius: "999px",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
                onClick={() => onToggleHideSlide?.(idx)}
              >
                <span className="material-symbols-rounded" style={{ fontSize: 18 }}>
                  {s.hidden ? "visibility_off" : "visibility"}
                </span>
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
