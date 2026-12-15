import React from "react";
import { ChipGroup, SettingsRow, SettingsSection, SwitchRow } from "./ui";

export function SidebarSettings({
  sidebarSlide,
  updateSidebarSlide,
  sidebarOnRight,
  setSidebarOnRight,
  rightSidebarEnabled,
  handleToggleRightSidebar,
}) {
  return (
    <div className="editor-panel">
      <div className="editor-header">
        <h2>Sidebar</h2>
      </div>

      <div className="m3-settings-list">
        <SettingsSection title="Onderdelen">
          <SwitchRow
            title="QR-code"
            subtitle="Staat standaard aan wanneer een dia een link heeft."
            checked={true}
            disabled={true}
            onChange={() => {}}
          />
          <SwitchRow
            title="Digitale tijd"
            checked={Boolean(sidebarSlide?.showDigitalClock)}
            onChange={(next) => updateSidebarSlide({ showDigitalClock: next })}
          />
          <SwitchRow
            title="Analoge tijd"
            checked={Boolean(sidebarSlide?.showAnalogClock)}
            onChange={(next) => updateSidebarSlide({ showAnalogClock: next })}
          />
          <SwitchRow
            title="Datum"
            subtitle="Alleen beschikbaar wanneer digitale of analoge tijd aan staat."
            disabled={!(sidebarSlide?.showDigitalClock || sidebarSlide?.showAnalogClock)}
            checked={Boolean(sidebarSlide?.showDate) && Boolean(sidebarSlide?.showDigitalClock || sidebarSlide?.showAnalogClock)}
            onChange={(next) => updateSidebarSlide({ showDate: next })}
          />
          <SwitchRow
            title="Weer"
            subtitle="Toont de huidige temperatuur en weersomschrijving."
            checked={Boolean(sidebarSlide?.showWeather)}
            onChange={(next) => updateSidebarSlide({ showWeather: next })}
          />
          <SettingsRow
            title="Logo"
            subtitle="Upload een eigen logo om in de sidebar te tonen."
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {sidebarSlide?.logo && (
                <img
                  src={sidebarSlide.logo}
                  alt="Sidebar logo"
                  style={{ height: 32, maxWidth: 80, objectFit: "contain", borderRadius: 6 }}
                />
              )}
              <label className="weather-test-chip" style={{ cursor: "pointer", margin: 0 }}>
                {sidebarSlide?.logo ? "Wijzigen" : "Uploaden"}
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      const raw = typeof reader.result === "string" ? reader.result : "";
                      if (!raw) return;
                      if (file.type === "image/svg+xml" || file.size <= 250 * 1024) {
                        updateSidebarSlide({ logo: raw });
                        return;
                      }
                      const img = new Image();
                      img.onload = () => {
                        const maxSide = 800;
                        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
                        const w = Math.max(1, Math.round(img.width * scale));
                        const h = Math.max(1, Math.round(img.height * scale));
                        const canvas = document.createElement("canvas");
                        canvas.width = w;
                        canvas.height = h;
                        const ctx = canvas.getContext("2d");
                        if (!ctx) return updateSidebarSlide({ logo: raw });
                        ctx.imageSmoothingEnabled = true;
                        ctx.imageSmoothingQuality = "high";
                        ctx.drawImage(img, 0, 0, w, h);
                        try {
                          updateSidebarSlide({ logo: canvas.toDataURL("image/png") });
                        } catch {
                          updateSidebarSlide({ logo: raw });
                        }
                      };
                      img.onerror = () => updateSidebarSlide({ logo: raw });
                      img.src = raw;
                    };
                    reader.readAsDataURL(file);
                  }}
                />
              </label>
              {sidebarSlide?.logo && (
                <button
                  type="button"
                  className="weather-test-chip"
                  onClick={() => updateSidebarSlide({ logo: "" })}
                >
                  Verwijderen
                </button>
              )}
            </div>
          </SettingsRow>
          {sidebarSlide?.logo && (
            <SettingsRow title="Logo weergave" stacked>
              <ChipGroup
                options={[
                  { id: "contain", label: "Passend" },
                  { id: "cover", label: "Vullend" },
                  { id: "bare", label: "Zonder kader" },
                ]}
                value={sidebarSlide?.logoFit || "contain"}
                onChange={(id) => updateSidebarSlide({ logoFit: id })}
              />
            </SettingsRow>
          )}
        </SettingsSection>

        <SettingsSection title="Weergave">
          <SettingsRow title="Sidebar plaatsing" stacked>
            <ChipGroup
              options={[
                { id: false, label: "Links" },
                { id: true, label: "Rechts" },
              ]}
              value={sidebarOnRight}
              onChange={(id) => {
                setSidebarOnRight(id);
                try {
                  localStorage.setItem("wachtwijs_sidebar_right", String(id));
                } catch {}
              }}
            />
          </SettingsRow>
          <SwitchRow
            title="Sidebar altijd weergeven"
            subtitle="Anders verschijnt de sidebar alleen als een dia een link heeft."
            checked={rightSidebarEnabled}
            onChange={handleToggleRightSidebar}
          />
        </SettingsSection>
      </div>
    </div>
  );
}
