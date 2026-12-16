import React from "react";
import { BottomSheet } from "./ui";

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

const rowColStyle = {
  flexDirection: "column",
  alignItems: "stretch",
  gap: 6,
};

const pillBtnStyle = {
  height: 36,
  padding: "0 16px",
  borderRadius: "999px",
  border: "none",
  background: "#141414",
  color: "#ffffff",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  fontFamily: "inherit",
  fontSize: 13,
  fontWeight: 600,
  flexShrink: 0,
};

export function EditorAuthGate({
  fontMode,
  needsSetup,
  authEmail,
  setAuthEmail,
  authPassword,
  setAuthPassword,
  authPasswordConfirm,
  setAuthPasswordConfirm,
  setupEditorDomain = "",
  setSetupEditorDomain,
  setupPlayerDomain = "",
  setSetupPlayerDomain,
  authError,
  authBusy,
  onSubmit,
}) {
  const isSetup = needsSetup === true;

  const headerAction = (
    <button
      type="submit"
      form="editor-auth-form"
      disabled={authBusy}
      style={{
        ...pillBtnStyle,
        cursor: authBusy ? "wait" : "pointer",
        opacity: authBusy ? 0.6 : 1,
      }}
    >
      <span>{authBusy ? "Bezig..." : "Doorgaan"}</span>
    </button>
  );

  return (
    <div className="boot-install-stage" data-font={fontMode}>
      <div className="boot-install-content">
        <div className="boot-brand-wordmark">Wachtwijs</div>
        {needsSetup === null && (
          <p className="boot-install-note" style={{ opacity: 0.7 }}>
            Laden...
          </p>
        )}
      </div>

      <BottomSheet
        open={needsSetup !== null}
        onClose={() => {}}
        title={isSetup ? "WachtWijs instellen" : "Inloggen"}
        headerAction={headerAction}
      >
        <form id="editor-auth-form" onSubmit={onSubmit} className="m3-settings-list">
          <div className="m3-section">
            <span className="m3-section-title">
              {isSetup ? "Beheerdersaccount" : "Account"}
            </span>
            <div className="m3-group">
              <div className="m3-row" style={rowColStyle}>
                <span className="m3-row-title">E-mailadres</span>
                <input
                  type="email"
                  placeholder="naam@voorbeeld.nl"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  required
                  autoFocus
                  autoComplete="email"
                  style={sheetInputStyle}
                />
              </div>

              <div className="m3-row" style={rowColStyle}>
                <span className="m3-row-title">
                  {isSetup ? "Wachtwoord (min. 8 tekens)" : "Wachtwoord"}
                </span>
                <input
                  type="password"
                  placeholder="••••••••"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  required
                  minLength={isSetup ? 8 : 1}
                  autoComplete={isSetup ? "new-password" : "current-password"}
                  style={sheetInputStyle}
                />
              </div>

              {isSetup && (
                <div className="m3-row" style={rowColStyle}>
                  <span className="m3-row-title">Bevestig wachtwoord</span>
                  <input
                    type="password"
                    placeholder="••••••••"
                    value={authPasswordConfirm}
                    onChange={(e) => setAuthPasswordConfirm(e.target.value)}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    style={sheetInputStyle}
                  />
                </div>
              )}
            </div>
          </div>

          {isSetup && (
            <div className="m3-section">
              <span className="m3-section-title">Domeinen (optioneel)</span>
              <div className="m3-group">
                <div className="m3-row" style={rowColStyle}>
                  <span className="m3-row-title">Editor domein</span>
                  <input
                    type="text"
                    placeholder="bijv. editor.jouwdomein.nl of editor-..."
                    value={setupEditorDomain}
                    onChange={(e) => setSetupEditorDomain?.(e.target.value)}
                    style={sheetInputStyle}
                  />
                </div>
                <div className="m3-row" style={rowColStyle}>
                  <span className="m3-row-title">Player domein</span>
                  <input
                    type="text"
                    placeholder="bijv. player.jouwdomein.nl of player-..."
                    value={setupPlayerDomain}
                    onChange={(e) => setSetupPlayerDomain?.(e.target.value)}
                    style={sheetInputStyle}
                  />
                </div>
              </div>
            </div>
          )}

          {authError && (
            <p style={{ color: "#d32f2f", fontSize: 13, margin: "0 4px" }}>{authError}</p>
          )}
        </form>
      </BottomSheet>
    </div>
  );
}
