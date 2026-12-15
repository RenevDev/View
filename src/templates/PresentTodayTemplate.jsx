import { useEffect, useState } from "react";
import SlideFrame from "./SlideFrame";
import { loadTeamMembers } from "./teamStore";

function getInitials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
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

export default function PresentTodayTemplate({ slide, teamMembers }) {
  const [localMembers, setLocalMembers] = useState(() => loadTeamMembers());
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const onUpdate = () => setLocalMembers(loadTeamMembers());
    window.addEventListener("wachtwijs-team-updated", onUpdate);
    const id = setInterval(() => setNow(new Date()), 60000);
    return () => {
      window.removeEventListener("wachtwijs-team-updated", onUpdate);
      clearInterval(id);
    };
  }, []);

  const members = Array.isArray(teamMembers) ? teamMembers : localMembers;
  const dayKey = String(now.getDay());
  const presentMembers = members.filter((m) => m.schedule?.[dayKey]?.active);

  return (
    <SlideFrame align="top-left" padding="lg">
      <div className="ww-team-header">
        <h1 className="ww-team-title">{slide?.title || "Vandaag aanwezig"}</h1>
      </div>

      {presentMembers.length === 0 ? (
        <div className="ww-team-empty">
          Vandaag is er niemand ingeroosterd.
        </div>
      ) : (
        <div className="ww-team-grid">
          {presentMembers.map((m) => (
              <div className="ww-team-card" key={m.id}>
                <div className="ww-team-avatar">
                  {m.photo ? (
                    <img src={m.photo} alt={m.name || "Profielfoto"} style={getAvatarImgStyle(m)} />
                  ) : (
                    <span>{getInitials(m.name)}</span>
                  )}
                </div>
                <div className="ww-team-info">
                  <div className="ww-team-name">{m.name || "Onbekend"}</div>
                  {m.role && <div className="ww-team-role">{m.role}</div>}
                </div>
              </div>
          ))}
        </div>
      )}
    </SlideFrame>
  );
}
