import React, { useEffect, useRef, useState } from "react";

const SHEET_STIFFNESS = 290;
const SHEET_DAMPING = 31;

function rubberBandOverscroll(value) {
  return (value * 0.14) / (1 + Math.abs(value) / 140);
}

export function BottomSheet({
  open,
  onClose,
  onOpen,
  swipeControllerRef = null,
  title,
  children,
  zIndex = 9999,
  maxWidth = 560,
  headerAction = null,
}) {
  const [mounted, setMounted] = useState(open);
  const backdropRef = useRef(null);
  const panelRef = useRef(null);

  const mountedRef = useRef(open);
  const progressRef = useRef(open ? 1 : 0);
  const velRef = useRef(0);
  const targetRef = useRef(open ? 1 : 0);
  const rafRef = useRef(null);
  const lastFrameRef = useRef(0);
  const panelHeightRef = useRef(360);

  const draggingRef = useRef(false);
  const pullUpActiveRef = useRef(false);
  const pendingPullPxRef = useRef(null);
  const pullRafRef = useRef(null);
  const dragStateRef = useRef(null);
  const suppressClickRef = useRef(false);
  const onOpenRef = useRef(onOpen);
  const onCloseRef = useRef(onClose);
  onOpenRef.current = onOpen;
  onCloseRef.current = onClose;

  function measureHeight() {
    const h = panelRef.current?.offsetHeight;
    if (h && h > 40) panelHeightRef.current = h;
    return panelHeightRef.current;
  }

  function applyProgress(p) {
    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    const h = measureHeight();
    if (panel) {
      const yPx = (1 - p) * h;
      panel.style.transform = `translate3d(0, ${yPx.toFixed(2)}px, 0)`;
    }
    if (backdrop) {
      const opacity = Math.max(0, Math.min(1, p));
      backdrop.style.opacity = opacity.toFixed(3);
      backdrop.style.pointerEvents =
        targetRef.current === 0 && !draggingRef.current ? "none" : "auto";
    }
  }

  function stopSpring() {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }

  function startSpring(target) {
    targetRef.current = target;
    stopSpring();
    lastFrameRef.current = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.04, Math.max(0.001, (now - lastFrameRef.current) / 1000));
      lastFrameRef.current = now;

      const displacement = progressRef.current - targetRef.current;
      const accel = -SHEET_STIFFNESS * displacement - SHEET_DAMPING * velRef.current;
      velRef.current += accel * dt;
      progressRef.current += velRef.current * dt;

      if (Math.abs(displacement) < 0.0012 && Math.abs(velRef.current) < 0.006) {
        progressRef.current = targetRef.current;
        velRef.current = 0;
        applyProgress(progressRef.current);
        rafRef.current = null;
        if (targetRef.current === 0 && !draggingRef.current) {
          mountedRef.current = false;
          setMounted(false);
        }
        return;
      }

      applyProgress(progressRef.current);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }

  useEffect(() => {
    if (open) {
      if (!mountedRef.current) {
        mountedRef.current = true;
        progressRef.current = 0;
        velRef.current = 0;
        setMounted(true);
        requestAnimationFrame(() => {
          measureHeight();
          applyProgress(progressRef.current);
          if (!pullUpActiveRef.current) {
            startSpring(1);
          }
        });
      } else if (!pullUpActiveRef.current && !draggingRef.current) {
        startSpring(1);
      }
      return;
    }
    if (mountedRef.current && !pullUpActiveRef.current) {
      startSpring(0);
    }
  }, [open]);

  useEffect(() => {
    if (mounted) {
      measureHeight();
      applyProgress(progressRef.current);
    }
  }, [mounted]);

  useEffect(() => {
    if (!swipeControllerRef) return;
    swipeControllerRef.current = {
      beginPullUp() {
        stopSpring();
        draggingRef.current = true;
        pullUpActiveRef.current = true;
        targetRef.current = 1;
        if (!mountedRef.current) {
          mountedRef.current = true;
          progressRef.current = 0;
          velRef.current = 0;
          setMounted(true);
        } else {
          applyProgress(progressRef.current);
        }
      },
      updatePullUp(pullPx) {
        pendingPullPxRef.current = pullPx;
        if (pullRafRef.current !== null) return;
        pullRafRef.current = requestAnimationFrame(() => {
          pullRafRef.current = null;
          if (!pullUpActiveRef.current || pendingPullPxRef.current === null) return;
          const px = pendingPullPxRef.current;
          const h = measureHeight();
          const rawP = px / h;
          const p = rawP <= 1 ? Math.max(0, rawP) : 1 + rubberBandOverscroll(px - h) / h;
          progressRef.current = p;
          applyProgress(p);
        });
      },
      endPullUp(vyPxPerSec) {
        if (pullRafRef.current !== null) {
          cancelAnimationFrame(pullRafRef.current);
          pullRafRef.current = null;
        }
        pullUpActiveRef.current = false;
        draggingRef.current = false;
        pendingPullPxRef.current = null;

        const h = measureHeight();
        const p = progressRef.current;
        velRef.current = Math.max(-6, Math.min(6, -vyPxPerSec / h));

        if (p > 0.14 || vyPxPerSec < -280) {
          startSpring(1);
          onOpenRef.current?.();
        } else {
          startSpring(0);
        }
      },
    };
    return () => {
      if (swipeControllerRef) swipeControllerRef.current = null;
    };
  }, [swipeControllerRef]);

  useEffect(() => {
    return () => {
      stopSpring();
      if (pullRafRef.current !== null) cancelAnimationFrame(pullRafRef.current);
    };
  }, []);

  if (!mounted) return null;

  function handleBackdropPointerDown(e) {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if (targetRef.current === 0) return;

    const panel = panelRef.current;
    const startedOnBackdrop = e.target === e.currentTarget;
    if (!startedOnBackdrop) {
      if (e.target.closest("input, textarea, select, [draggable='true'], [data-no-sheet-swipe='true']")) return;
      if (panel && panel.scrollTop > 0) return;
    }

    suppressClickRef.current = false;
    dragStateRef.current = {
      pointerId: e.pointerId,
      startedOnBackdrop,
      startX: e.clientX,
      startY: e.clientY,
      lastY: e.clientY,
      active: false,
      moved: 0,
      samples: [{ y: e.clientY, t: performance.now() }],
      rafPending: false,
    };
  }

  function handleBackdropPointerMove(e) {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    st.moved = Math.max(st.moved, Math.abs(dx), Math.abs(dy));

    if (!st.active) {
      if (dy > 6 && dy > Math.abs(dx) * 1.05) {
        st.active = true;
        draggingRef.current = true;
        stopSpring();
        try {
          backdropRef.current?.setPointerCapture(e.pointerId);
        } catch { }
      } else {
        return;
      }
    }

    const now = performance.now();
    st.lastY = e.clientY;
    st.samples.push({ y: e.clientY, t: now });
    while (st.samples.length > 2 && now - st.samples[0].t > 100) {
      st.samples.shift();
    }

    if (!st.rafPending) {
      st.rafPending = true;
      requestAnimationFrame(() => {
        st.rafPending = false;
        if (!dragStateRef.current || !dragStateRef.current.active) return;
        const deltaY = dragStateRef.current.lastY - dragStateRef.current.startY;
        const h = measureHeight();
        const p =
          deltaY >= 0
            ? Math.max(0, 1 - deltaY / h)
            : 1 + rubberBandOverscroll(-deltaY) / h;
        progressRef.current = p;
        applyProgress(p);
      });
    }
  }

  function handleBackdropPointerEnd(e) {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    dragStateRef.current = null;

    if (!st.active) {
      if (st.startedOnBackdrop && st.moved <= 10) {
        onCloseRef.current?.();
      }
      return;
    }

    draggingRef.current = false;
    suppressClickRef.current = st.moved > 10;
    try {
      backdropRef.current?.releasePointerCapture(e.pointerId);
    } catch { }

    const h = measureHeight();
    const deltaY = st.lastY - st.startY;
    let vyPxPerSec = 0;
    if (st.samples.length >= 2) {
      const first = st.samples[0];
      const last = st.samples[st.samples.length - 1];
      const dt = Math.max(0.016, (last.t - first.t) / 1000);
      vyPxPerSec = (last.y - first.y) / dt;
    }

    velRef.current = Math.max(-6, Math.min(6, -vyPxPerSec / h));

    if (deltaY > Math.min(72, h * 0.18) || vyPxPerSec > 320) {
      startSpring(0);
      onCloseRef.current?.();
    } else {
      startSpring(1);
    }
  }

  function handleClickCapture(e) {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      e.preventDefault();
      e.stopPropagation();
    }
  }

  return (
    <div
      ref={backdropRef}
      className="ww-sheet-backdrop"
      onPointerDown={handleBackdropPointerDown}
      onPointerMove={handleBackdropPointerMove}
      onPointerUp={handleBackdropPointerEnd}
      onPointerCancel={handleBackdropPointerEnd}
      onClickCapture={handleClickCapture}
      role="dialog"
      aria-modal="true"
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0, 0, 0, 0.5)",
        zIndex,
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        opacity: 0,
        willChange: "opacity",
        transform: "translateZ(0)",
        contain: "strict",
        touchAction: "none",
      }}
    >
      <div
        ref={panelRef}
        className="ww-sheet-panel"
        style={{
          width: `min(${maxWidth}px, 94vw)`,
          maxHeight: "82vh",
          overflowY: "auto",
          background: "var(--fg, #f4f3ee)",
          color: "var(--box-fg, #000000)",
          border: "1px solid var(--fg-muted, rgba(0, 0, 0, 0.12))",
          borderBottom: "none",
          borderRadius: "24px 24px 0 0",
          padding: "12px 22px 26px",
          fontFamily: '"Google Sans Flex", "Google Sans", system-ui, sans-serif',
          fontVariationSettings: "'ROND' 100",
          boxShadow: "0 -12px 40px rgba(0, 0, 0, 0.24)",
          display: "flex",
          flexDirection: "column",
          gap: 14,
          touchAction: "pan-x",
          transform: "translate3d(0, 100%, 0)",
        }}
      >
        <div className="ww-sheet-handle" aria-hidden="true" />
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>{title}</h3>
          {headerAction || (
            <button
              type="button"
              title="Sluiten"
              aria-label="Sluiten"
              onClick={() => onCloseRef.current?.()}
              style={{
                width: 34,
                height: 34,
                borderRadius: "999px",
                border: "none",
                background: "#141414",
                color: "#ffffff",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              <span className="material-symbols-rounded" style={{ fontSize: 20 }} aria-hidden="true">
                close
              </span>
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

export function SettingsSection({ title, children }) {
  return (
    <div className="m3-section">
      {title && <span className="m3-section-title">{title}</span>}
      <div className="m3-group">{children}</div>
    </div>
  );
}

export function SettingsRow({ title, subtitle, children, stacked = false }) {
  if (stacked) {
    return (
      <div
        className="m3-row"
        style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}
      >
        {(title || subtitle) && (
          <div className="m3-row-text">
            {title && <span className="m3-row-title">{title}</span>}
            {subtitle && <span className="m3-row-subtitle">{subtitle}</span>}
          </div>
        )}
        {children}
      </div>
    );
  }
  return (
    <div className="m3-row">
      <div className="m3-row-text">
        {title && <span className="m3-row-title">{title}</span>}
        {subtitle && <span className="m3-row-subtitle">{subtitle}</span>}
      </div>
      <div className="m3-row-End">{children}</div>
    </div>
  );
}

export function SwitchRow({
  title,
  subtitle,
  checked,
  disabled = false,
  onChange,
}) {
  return (
    <SettingsRow title={title} subtitle={subtitle}>
      <button
        type="button"
        role="switch"
        disabled={disabled}
        aria-checked={Boolean(checked)}
        className={`m3-switch ${checked ? "checked" : ""}`}
        onClick={() => !disabled && onChange?.(!checked)}
      >
        <span className="m3-switch-thumb" />
      </button>
    </SettingsRow>
  );
}

export function ChipGroup({ options = [], value, onChange }) {
  return (
    <div className="weather-test-chips">
      {options.map((opt) => (
        <button
          key={String(opt.id)}
          type="button"
          className={`weather-test-chip ${value === opt.id ? "active" : ""}`}
          onClick={() => onChange?.(opt.id)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
