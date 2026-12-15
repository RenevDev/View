import React, { useEffect, useState } from "react";
import { BottomSheet } from "./ui";
import { apiFetch } from "./cloud";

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
  githubOwner,
  setGithubOwner,
  githubRepo,
  setGithubRepo,
  githubToken,
  setGithubToken,
  authError,
  authBusy,
  onSubmit,
}) {
  const isSetup = needsSetup === true;
  const [setupStep, setSetupStep] = useState(1);
  const [localError, setLocalError] = useState("");
  const [domainCheck, setDomainCheck] = useState(null);
  const [domainChecking, setDomainChecking] = useState(false);

  async function runDomainCheck() {
    setDomainChecking(true);
    try {
      const res = await apiFetch("/api/setup/check-domains");
      setDomainCheck(res);
    } catch {
      setDomainCheck(null);
    } finally {
      setDomainChecking(false);
    }
  }

  useEffect(() => {
    if (isSetup && setupStep === 2 && !domainCheck && !domainChecking) {
      void runDomainCheck();
    }
  }, [isSetup, setupStep]);

  function handleNextStep(e) {
    e.preventDefault();
    setLocalError("");
    const email = (authEmail || "").trim();
    if (!email || !email.includes("@")) {
      setLocalError("Vul een geldig e-mailadres in.");
      return;
    }
    if ((authPassword || "").length < 8) {
      setLocalError("Wachtwoord moet minimaal 8 tekens bevatten.");
      return;
    }
    if (authPassword !== authPasswordConfirm) {
      setLocalError("Wachtwoorden komen niet overeen.");
      return;
    }
    setSetupStep(2);
  }

  const headerAction = isSetup ? (
    setupStep === 1 ? (
      <button
        type="submit"
        form="editor-auth-form"
        style={{ ...pillBtnStyle, cursor: "pointer" }}
      >
        <span>Volgende</span>
      </button>
    ) : (
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <button
          type="button"
          onClick={() => {
            setLocalError("");
            setSetupStep(1);
          }}
          style={{
            ...pillBtnStyle,
            background: "rgba(0, 0, 0, 0.08)",
            color: "var(--box-fg, #000000)",
            cursor: "pointer",
          }}
        >
          <span>Terug</span>
        </button>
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
          <span>{authBusy ? "Bezig..." : "Voltooien"}</span>
        </button>
      </div>
    )
  ) : (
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

  const displayedError = localError || authError;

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
        title={
          isSetup
            ? setupStep === 1
              ? "WachtWijs instellen (1/2)"
              : "WachtWijs instellen (2/2)"
            : "Inloggen"
        }
        headerAction={headerAction}
      >
        <form
          id="editor-auth-form"
          onSubmit={isSetup && setupStep === 1 ? handleNextStep : onSubmit}
          className="m3-settings-list"
        >
          {(!isSetup || setupStep === 1) && (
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
          )}

          {isSetup && setupStep === 2 && (
            <>
              <div className="m3-section">
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    paddingRight: 4,
                  }}
                >
                  <span className="m3-section-title">Domeinen</span>
                  <button
                    type="button"
                    onClick={() => void runDomainCheck()}
                    disabled={domainChecking}
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "inherit",
                      fontFamily: "inherit",
                      fontSize: 12,
                      fontWeight: 600,
                      opacity: domainChecking ? 0.5 : 0.75,
                      cursor: "pointer",
                      padding: 0,
                    }}
                  >
                    {domainChecking ? "Controleren..." : "Opnieuw controleren"}
                  </button>
                </div>
                <div className="m3-group">
                  {["editor", "player", "qr"].map((key) => {
                    const item = domainCheck?.domains?.[key];
                    const ok = Boolean(item?.ok);
                    const label =
                      key === "editor" ? "Editor" : key === "player" ? "Player" : "QR-pagina";
                    return (
                      <div
                        key={key}
                        className="m3-row"
                        style={{ justifyContent: "space-between", gap: 12 }}
                      >
                        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                          <span className="m3-row-title">{label}</span>
                          <span style={{ fontSize: 12, opacity: 0.65 }}>
                            {item?.host || `${key}.*`}
                          </span>
                        </div>
                        <span
                          className="material-symbols-rounded"
                          style={{
                            fontSize: 20,
                            color: domainChecking
                              ? "inherit"
                              : ok
                              ? "#2e7d32"
                              : "#d32f2f",
                            opacity: domainChecking ? 0.4 : 1,
                          }}
                          title={ok ? "Bereikbaar" : "Niet gekoppeld"}
                        >
                          {domainChecking ? "sync" : ok ? "check_circle" : "error"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="m3-section">
                <span className="m3-section-title">Automatische updates (optioneel)</span>
                <div className="m3-group">
                  <div className="m3-row" style={rowColStyle}>
                    <span style={{ fontSize: 12, lineHeight: 1.45, opacity: 0.72 }}>
                      Vul dit in als je WachtWijs via een GitHub-fork hebt gedeployed. De Worker
                      controleert dan elke nacht (en via de update-knop in de editor) of er een
                      nieuwe versie is en werkt je fork automatisch bij. Maak op GitHub een
                      Fine-grained Personal Access Token aan met{" "}
                      <strong>Contents: Read &amp; Write</strong> voor jouw fork.
                    </span>
                  </div>
                  <div className="m3-row" style={rowColStyle}>
                    <span className="m3-row-title">GitHub gebruiker (owner)</span>
                    <input
                      type="text"
                      placeholder="bijv. jouw-naam"
                      value={githubOwner}
                      onChange={(e) => setGithubOwner(e.target.value)}
                      style={sheetInputStyle}
                    />
                  </div>
                  <div className="m3-row" style={rowColStyle}>
                    <span className="m3-row-title">GitHub repository</span>
                    <input
                      type="text"
                      placeholder="bijv. wachtwijs"
                      value={githubRepo}
                      onChange={(e) => setGithubRepo(e.target.value)}
                      style={sheetInputStyle}
                    />
                  </div>
                  <div className="m3-row" style={rowColStyle}>
                    <span className="m3-row-title">GitHub Token (PAT)</span>
                    <input
                      type="password"
                      placeholder="github_pat_..."
                      value={githubToken}
                      onChange={(e) => setGithubToken(e.target.value)}
                      style={sheetInputStyle}
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {displayedError && (
            <p style={{ color: "#d32f2f", fontSize: 13, margin: "0 4px" }}>{displayedError}</p>
          )}
        </form>
      </BottomSheet>
    </div>
  );
}
