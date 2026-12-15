import React from "react";

export function BottomSheet({
  open,
  onClose,
  title,
  children,
  zIndex = 9999,
  maxWidth = 560,
  headerAction = null,
}) {
  if (!open) return null;
  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0, 0, 0, 0.56)",
        backdropFilter: "blur(14px)",
        WebkitBackdropFilter: "blur(14px)",
        zIndex,
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: `min(${maxWidth}px, 94vw)`,
          maxHeight: "82vh",
          overflowY: "auto",
          background: "var(--fg, #f4f3ee)",
          color: "var(--box-fg, #000000)",
          border: "1px solid var(--fg-muted, rgba(0, 0, 0, 0.12))",
          borderBottom: "none",
          borderRadius: "24px 24px 0 0",
          padding: "20px 22px 26px",
          fontFamily: '"Google Sans Flex", "Google Sans", system-ui, sans-serif',
          fontVariationSettings: "'ROND' 100",
          boxShadow: "0 -12px 40px rgba(0, 0, 0, 0.28)",
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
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
              onClick={onClose}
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
