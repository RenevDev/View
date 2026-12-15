import React, { useState } from "react";
import { BottomSheet, SettingsRow, SettingsSection } from "./ui";
import slidesAppLogo from "./assets/slides-app-logo.svg";

export function QrLandingPage({ fontMode }) {
  const [pendingLink, setPendingLink] = useState(null);

  const params =
    typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams();

  const items = [
    {
      key: "huidige",
      badge: "Huidige dia",
      url: (params.get("huidige") || "").trim(),
      title: (params.get("ht") || "").trim(),
    },
    {
      key: "vorige",
      badge: "Vorige dia",
      url: (params.get("vorige") || "").trim(),
      title: (params.get("vt") || "").trim(),
    },
    {
      key: "voorvorige",
      badge: "Voorvorige dia",
      url: (params.get("voorvorige") || "").trim(),
      title: (params.get("vvt") || "").trim(),
    },
  ].filter((item) => item.url);

  return (
    <div
      className="boot-install-stage"
      data-font={fontMode}
      style={{
        padding: "28px 16px 0",
        alignItems: "stretch",
        minHeight: "100dvh",
        overflowY: "auto",
        fontFamily: '"Google Sans Flex", "Google Sans", system-ui, sans-serif',
        fontVariationSettings: "'ROND' 100",
      }}
    >
      <div
        style={{
          width: "min(440px, 100%)",
          margin: "0 auto",
          display: "flex",
          flexDirection: "column",
          flex: 1,
          gap: 18,
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            paddingTop: 8,
          }}
        >
          <img src={slidesAppLogo} alt="" style={{ width: 56, height: 56, borderRadius: 16 }} />
          <span style={{ color: "#ffffff", fontSize: 28, fontWeight: 700, letterSpacing: "-0.01em" }}>
            WachtWijs
          </span>
        </div>

        <div
          style={{
            background: "var(--fg, #f4f3ee)",
            color: "var(--box-fg, #181816)",
            borderRadius: "24px 24px 0 0",
            padding: "20px 20px 32px",
            display: "flex",
            flexDirection: "column",
            flex: 1,
            gap: 14,
          }}
        >
          {items.length > 0 ? (
            <div className="m3-settings-list" style={{ gap: 14 }}>
              {items.map((item) => (
                <SettingsSection key={item.key} title={item.badge}>
                  <button
                    type="button"
                    className="m3-row m3-row-interactive"
                    onClick={() => setPendingLink(item)}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      border: "none",
                      background: "transparent",
                      color: "inherit",
                      fontFamily: "inherit",
                      cursor: "pointer",
                    }}
                  >
                    <div className="m3-row-text">
                      <span className="m3-row-title">{item.title || item.url}</span>
                      <span className="m3-row-subtitle" style={{ wordBreak: "break-all" }}>
                        {item.url.replace(/^https?:\/\//, "").slice(0, 48)}
                      </span>
                    </div>
                    <div className="m3-row-End">
                      <span className="material-symbols-rounded" aria-hidden="true">
                        open_in_new
                      </span>
                    </div>
                  </button>
                </SettingsSection>
              ))}
            </div>
          ) : (
            <div className="m3-settings-list">
              <SettingsSection title="Geen links gevonden">
                <SettingsRow
                  title="Geen actieve link"
                  subtitle="Scan de QR-code op het scherm opnieuw."
                />
              </SettingsSection>
            </div>
          )}
        </div>
      </div>

      <BottomSheet
        open={Boolean(pendingLink)}
        onClose={() => setPendingLink(null)}
        title="Externe link openen"
      >
        <div className="m3-settings-list">
          <SettingsSection title="Link">
            <SettingsRow
              title={<span style={{ wordBreak: "break-all" }}>{pendingLink?.url || ""}</span>}
              stacked
            />
          </SettingsSection>
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <button
              type="button"
              className="weather-test-chip"
              style={{ padding: "10px 16px" }}
              onClick={() => setPendingLink(null)}
            >
              Annuleren
            </button>
            <a
              href={pendingLink?.url || "#"}
              target="_blank"
              rel="noopener noreferrer"
              className="weather-test-chip active"
              style={{ padding: "10px 18px", textDecoration: "none" }}
              onClick={() => setPendingLink(null)}
            >
              Openen
            </a>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
