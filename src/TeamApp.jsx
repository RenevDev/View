import { useRef } from "react";
import { createPortal } from "react-dom";
import { TEAM_DAYS } from "./templates/teamStore";

const FULL_DAY_NAMES = {
  1: "Maandag",
  2: "Dinsdag",
  3: "Woensdag",
  4: "Donderdag",
  5: "Vrijdag",
  6: "Zaterdag",
  0: "Zondag",
};

function getInitials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function compressProfilePhoto(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === "string" ? reader.result : "";
      if (!raw) return resolve("");
      const img = new Image();
      img.onload = () => {
        const maxSide = 960;
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(raw);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, w, h);
        try {
          resolve(canvas.toDataURL("image/jpeg", 0.92));
        } catch {
          resolve(raw);
        }
      };
      img.onerror = () => resolve(raw);
      img.src = raw;
    };
    reader.onerror = () => resolve("");
    reader.readAsDataURL(file);
  });
}

function getAvatarImgStyle(m) {
  const x = typeof m?.photoX === "number" ? m.photoX : 50;
  const y = typeof m?.photoY === "number" ? m.photoY : 50;
  const zoom = typeof m?.photoZoom === "number" ? m.photoZoom : 1;
  return {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    objectPosition: `${x}% ${y}%`,
    transform: `scale(${zoom})`,
    transformOrigin: `${x}% ${y}%`,
    display: "block",
  };
}

export function TeamSidebar({ members, selectedId, onSelect, onAdd }) {
  return (
    <nav className="settings-sidebar m3-sidebar" aria-label="Vandaag aanwezig menu">
      <div className="m3-sidebar-group">
        {members.map((m) => (
          <button
            key={m.id}
            type="button"
            className={`m3-sidebar-card ${selectedId === m.id ? "active" : ""}`}
            onClick={() => onSelect(m.id)}
          >
            <span
              className="m3-sidebar-icon"
              aria-hidden="true"
              style={{
                overflow: "hidden",
                borderRadius: "999px",
                background: "color-mix(in srgb, var(--accent, #2563eb) 18%, transparent)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 700,
                fontSize: 14,
              }}
            >
              {m.photo ? (
                <img
                  src={m.photo}
                  alt={m.name || "Profielfoto"}
                  style={getAvatarImgStyle(m)}
                />
              ) : (
                getInitials(m.name)
              )}
            </span>
            <span className="m3-sidebar-text">
              <span className="m3-sidebar-title">{m.name || "Nieuwe persoon"}</span>
              <span className="m3-sidebar-subtitle">{m.role || "Geen functie"}</span>
            </span>
          </button>
        ))}

        <button
          type="button"
          className="m3-sidebar-card"
          onClick={onAdd}
        >
          <span className="m3-sidebar-icon badge-blue" aria-hidden="true">
            <span className="material-symbols-rounded">add</span>
          </span>
          <span className="m3-sidebar-text">
            <span className="m3-sidebar-title">Nieuwe</span>
            <span className="m3-sidebar-subtitle">Persoon toevoegen</span>
          </span>
        </button>
      </div>
    </nav>
  );
}

export function TeamContent({
  member,
  onUpdateMember,
  onDeleteMember,
  isEditing,
  onOpenEdit,
  onCloseEdit,
}) {
  const fileInputRef = useRef(null);

  if (!member) {
    return (
      <div className="editor-panel">
        <div className="editor-header">
          <h2>Vandaag aanwezig</h2>
        </div>
        <div className="m3-settings-list">
          <div className="m3-section">
            <div className="m3-group">
              <div className="m3-row">
                <div className="m3-row-text">
                  <span className="m3-row-title">Geen persoon geselecteerd</span>
                  <span className="m3-row-subtitle">
                    Kies een persoon in het zijmenu of klik op + om iemand toe te voegen.
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  function toggleDay(dayKey) {
    const cur = member.schedule?.[dayKey] || {
      active: false,
      start: "08:30",
      end: "17:00",
    };
    onUpdateMember(member.id, {
      schedule: {
        ...member.schedule,
        [dayKey]: { ...cur, active: !cur.active },
      },
    });
  }

  function updateDayTime(dayKey, field, val) {
    const cur = member.schedule?.[dayKey] || {
      active: true,
      start: "08:30",
      end: "17:00",
    };
    onUpdateMember(member.id, {
      schedule: {
        ...member.schedule,
        [dayKey]: { ...cur, [field]: val },
      },
    });
  }

  const sheetInputStyle = {
    width: "100%",
    boxSizing: "border-box",
    background: "transparent",
    color: "var(--box-fg, #000000)",
    border: "none",
    padding: "4px 0",
    fontFamily: "inherit",
    fontSize: 15,
    outline: "none",
  };

  return (
    <div className="editor-panel">
      <div
        className="editor-header"
        style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}
      >
        <div>
          <h2 style={{ margin: 0 }}>{member.name || "Nieuwe persoon"}</h2>
          {member.role && (
            <div style={{ fontSize: 14, opacity: 0.75, marginTop: 2 }}>{member.role}</div>
          )}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button
            type="button"
            className="weather-test-chip active"
            style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px" }}
            onClick={onOpenEdit}
          >
            <span className="material-symbols-rounded" style={{ fontSize: 18 }}>edit</span>
            <span>Bewerken</span>
          </button>
          <button
            type="button"
            className="weather-test-chip"
            title="Persoon verwijderen"
            style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 12px" }}
            onClick={() => onDeleteMember(member.id)}
          >
            <span className="material-symbols-rounded" style={{ fontSize: 18 }}>delete</span>
            <span>Verwijderen</span>
          </button>
        </div>
      </div>

      <div className="m3-settings-list">
        <div className="m3-section">
          <span className="m3-section-title">Gegevens</span>
          <div className="m3-group">
            <div className="m3-row" style={{ alignItems: "center", gap: 14 }}>
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: "999px",
                  border: "1px solid rgba(128,128,128,0.28)",
                  background: "color-mix(in srgb, var(--accent, #2563eb) 18%, transparent)",
                  color: "var(--box-fg, #181816)",
                  overflow: "hidden",
                  flexShrink: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: 700,
                  fontSize: 18,
                }}
              >
                {member.photo ? (
                  <img
                    src={member.photo}
                    alt={member.name || "Profielfoto"}
                    style={getAvatarImgStyle(member)}
                  />
                ) : (
                  getInitials(member.name)
                )}
              </div>
              <div className="m3-row-text">
                <span className="m3-row-title">{member.name || "Nieuwe persoon"}</span>
                <span className="m3-row-subtitle">{member.role || "Geen functie ingesteld"}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="m3-section">
          <span className="m3-section-title">Aanwezigheid per dag</span>
          <div className="m3-group">
            {TEAM_DAYS.map((d) => {
              const cfg = member.schedule?.[d.key];
              const active = Boolean(cfg?.active);
              return (
                <div className="m3-row" key={d.key} style={{ justifyContent: "space-between" }}>
                  <span className="m3-row-title">{FULL_DAY_NAMES[d.key]}</span>
                  <span className="m3-row-subtitle" style={{ opacity: active ? 0.95 : 0.5 }}>
                    {active ? `${cfg.start || "08:30"} – ${cfg.end || "17:00"}` : "Niet aanwezig"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {isEditing && typeof document !== "undefined" && createPortal(
        <div
          onClick={onCloseEdit}
          role="dialog"
          aria-modal="true"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0, 0, 0, 0.52)",
            backdropFilter: "blur(14px)",
            WebkitBackdropFilter: "blur(14px)",
            zIndex: 9999,
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "center",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(560px, 94vw)",
              maxHeight: "78vh",
              overflowY: "auto",
              background: "var(--fg, #f4f3ee)",
              border: "1px solid var(--fg-muted, rgba(0, 0, 0, 0.12))",
              borderBottom: "none",
              borderRadius: "24px 24px 0 0",
              padding: "20px 22px 26px",
              color: "var(--box-fg, #000000)",
              fontFamily: '"Google Sans Flex", "Google Sans", system-ui, sans-serif',
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 14,
              }}
            >
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>Persoon bewerken</h2>
              <button
                type="button"
                className="inline-edit-circle-btn"
                onClick={onCloseEdit}
                title="Sluiten"
                aria-label="Sluiten"
              >
                <span className="material-symbols-rounded" aria-hidden="true">close</span>
              </button>
            </div>

            <div className="m3-settings-list">
              <div className="m3-section">
                <span className="m3-section-title">Gegevens</span>
                <div className="m3-group">
                  <div className="m3-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 12 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                      <div
                        onPointerDown={(e) => {
                          if (!member.photo) {
                            fileInputRef.current?.click();
                            return;
                          }
                          e.currentTarget.setPointerCapture(e.pointerId);
                          e.currentTarget.dataset.dragging = "1";
                          e.currentTarget.dataset.startX = String(e.clientX);
                          e.currentTarget.dataset.startY = String(e.clientY);
                          e.currentTarget.dataset.origX = String(member.photoX ?? 50);
                          e.currentTarget.dataset.origY = String(member.photoY ?? 50);
                        }}
                        onPointerMove={(e) => {
                          if (e.currentTarget.dataset.dragging !== "1") return;
                          const dx = e.clientX - Number(e.currentTarget.dataset.startX || 0);
                          const dy = e.clientY - Number(e.currentTarget.dataset.startY || 0);
                          const origX = Number(e.currentTarget.dataset.origX || 50);
                          const origY = Number(e.currentTarget.dataset.origY || 50);
                          const nextX = Math.max(0, Math.min(100, Math.round(origX - dx * 0.6)));
                          const nextY = Math.max(0, Math.min(100, Math.round(origY - dy * 0.6)));
                          onUpdateMember(member.id, { photoX: nextX, photoY: nextY });
                        }}
                        onPointerUp={(e) => {
                          e.currentTarget.dataset.dragging = "0";
                        }}
                        title={member.photo ? "Sleep om de foto te positioneren" : "Klik om een foto te kiezen"}
                        style={{
                          width: 96,
                          height: 96,
                          borderRadius: "999px",
                          border: "1px solid rgba(128,128,128,0.28)",
                          background: "color-mix(in srgb, var(--accent, #2563eb) 18%, transparent)",
                          color: "var(--box-fg, #181816)",
                          overflow: "hidden",
                          flexShrink: 0,
                          cursor: member.photo ? "grab" : "pointer",
                          touchAction: "none",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontWeight: 700,
                          fontSize: 24,
                          userSelect: "none",
                        }}
                      >
                        {member.photo ? (
                          <img
                            src={member.photo}
                            alt={member.name || "Profielfoto"}
                            draggable={false}
                            style={getAvatarImgStyle(member)}
                          />
                        ) : (
                          getInitials(member.name)
                        )}
                      </div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        style={{ display: "none" }}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (!file) return;
                          const photo = await compressProfilePhoto(file);
                          if (photo) {
                            onUpdateMember(member.id, {
                              photo,
                              photoX: 50,
                              photoY: 50,
                              photoZoom: 1,
                            });
                          }
                        }}
                      />
                      <div className="m3-row-text" style={{ gap: 6 }}>
                        <span className="m3-row-title">Profielfoto</span>
                        <span className="m3-row-subtitle">
                          {member.photo
                            ? "Sleep de foto in de cirkel om te positioneren"
                            : "Upload een foto"}
                        </span>
                        <div style={{ display: "flex", gap: 6, marginTop: 2 }}>
                          <button
                            type="button"
                            className="weather-test-chip"
                            onClick={() => fileInputRef.current?.click()}
                          >
                            {member.photo ? "Andere foto" : "Uploaden"}
                          </button>
                          {member.photo && (
                            <button
                              type="button"
                              className="weather-test-chip"
                              onClick={() =>
                                onUpdateMember(member.id, { photoX: 50, photoY: 50, photoZoom: 1 })
                              }
                            >
                              Reset
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {member.photo && (
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span style={{ fontSize: 13, minWidth: 46 }}>Zoom</span>
                        <input
                          type="range"
                          min="1"
                          max="3"
                          step="0.05"
                          value={member.photoZoom ?? 1}
                          onChange={(e) =>
                            onUpdateMember(member.id, { photoZoom: Number(e.target.value) })
                          }
                          style={{ flex: 1, accentColor: "var(--accent, #2563eb)" }}
                        />
                        <span style={{ fontSize: 12, opacity: 0.75, minWidth: 34, textAlign: "right" }}>
                          {Math.round((member.photoZoom ?? 1) * 100)}%
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="m3-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
                    <span className="m3-row-title">Naam</span>
                    <input
                      type="text"
                      style={sheetInputStyle}
                      value={member.name || ""}
                      onChange={(e) => onUpdateMember(member.id, { name: e.target.value })}
                      placeholder="Bijv. Jan de Vries"
                    />
                  </div>

                  <div className="m3-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
                    <span className="m3-row-title">Functie</span>
                    <input
                      type="text"
                      style={sheetInputStyle}
                      value={member.role || ""}
                      onChange={(e) => onUpdateMember(member.id, { role: e.target.value })}
                      placeholder="Bijv. Docent / Receptie"
                    />
                  </div>
                </div>
              </div>

              <div className="m3-section">
                <span className="m3-section-title">Aanwezigheid per dag</span>
                <div className="m3-group">
                  {TEAM_DAYS.map((d) => {
                    const cfg = member.schedule?.[d.key] || {
                      active: false,
                      start: "08:30",
                      end: "17:00",
                    };
                    return (
                      <div
                        className="m3-row"
                        key={d.key}
                        style={{ flexWrap: "wrap", gap: 10, justifyContent: "space-between" }}
                      >
                        <span className="m3-row-title" style={{ minWidth: 96 }}>
                          {FULL_DAY_NAMES[d.key]}
                        </span>

                        {cfg.active && (
                          <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                            <input
                              type="time"
                              value={cfg.start || "08:30"}
                              onChange={(e) => updateDayTime(d.key, "start", e.target.value)}
                              style={{
                                background: "transparent",
                                border: "1px solid rgba(128,128,128,0.28)",
                                borderRadius: 8,
                                padding: "4px 6px",
                                fontSize: 13,
                              }}
                            />
                            <span>tot</span>
                            <input
                              type="time"
                              value={cfg.end || "17:00"}
                              onChange={(e) => updateDayTime(d.key, "end", e.target.value)}
                              style={{
                                background: "transparent",
                                border: "1px solid rgba(128,128,128,0.28)",
                                borderRadius: 8,
                                padding: "4px 6px",
                                fontSize: 13,
                              }}
                            />
                          </div>
                        )}

                        <div className="m3-row-End">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={Boolean(cfg.active)}
                            className={`m3-switch ${cfg.active ? "checked" : ""}`}
                            onClick={() => toggleDay(d.key)}
                          >
                            <span className="m3-switch-thumb" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      , document.body)}
    </div>
  );
}
