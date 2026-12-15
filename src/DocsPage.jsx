import React, { useState } from "react";
import slidesAppLogo from "./assets/slides-app-logo.svg";

function FlowDiagram({ steps }) {
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 8,
        padding: "14px 16px",
        borderRadius: 16,
        background: "color-mix(in srgb, var(--box-fg, #000) 5%, transparent)",
        margin: "12px 0 18px",
      }}
    >
      {steps.map((step, i) => (
        <React.Fragment key={step.label}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "8px 12px",
              borderRadius: 12,
              background: "var(--bg, #fff)",
              border: "1px solid rgba(128, 128, 128, 0.18)",
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            <span className="material-symbols-rounded" style={{ fontSize: 18, color: "var(--accent, #2563eb)" }}>
              {step.icon}
            </span>
            <span>{step.label}</span>
          </div>
          {i < steps.length - 1 && (
            <span className="material-symbols-rounded" style={{ fontSize: 18, opacity: 0.45 }}>
              arrow_forward
            </span>
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

function IconExplain({ icon, label, text }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: 12, marginBottom: 12 }}>
      <span
        style={{
          width: 34,
          height: 34,
          borderRadius: "999px",
          background: "color-mix(in srgb, var(--accent, #2563eb) 14%, transparent)",
          color: "var(--accent, #2563eb)",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          marginTop: 2,
        }}
      >
        <span className="material-symbols-rounded" style={{ fontSize: 18 }}>{icon}</span>
      </span>
      <div style={{ fontSize: 14.5, lineHeight: 1.55 }}>
        <strong>{label}</strong> — {text}
      </div>
    </div>
  );
}

const DOC_SECTIONS = [
  {
    id: "overview",
    title: "Hoe WachtWijs werkt",
    subtitle: "Subdomeinen & opbouw",
    icon: "rocket_launch",
    render: () => (
      <>
        <p style={{ fontSize: 15, lineHeight: 1.65, opacity: 0.88, marginTop: 0 }}>
          WachtWijs is een narrowcasting-systeem dat volledig in de browser draait. Het bestaat uit vijf
          gespecialiseerde adressen die samenwerken via één Cloudflare Worker-backend:
        </p>
        <FlowDiagram
          steps={[
            { icon: "edit_square", label: "editor.wachtwijs.app" },
            { icon: "cloud_sync", label: "Cloud (D1 + R2)" },
            { icon: "tv", label: "player.wachtwijs.app" },
            { icon: "qr_code_2", label: "qr.wachtwijs.app" },
          ]}
        />
        <IconExplain
          icon="edit_square"
          label="editor.wachtwijs.app"
          text="De cloud-editor. Hier log je in met een 6-cijferige e-mailcode, beheer je je presentaties, maak je dia's en koppel je schermen."
        />
        <IconExplain
          icon="tv"
          label="player.wachtwijs.app"
          text="Het afspeelscherm voor een TV of monitor. Zonder code toont hij een 6-cijferige koppelcode; met een deelbare link (bijv. /b424bc) start direct de gekoppelde presentatie."
        />
        <IconExplain
          icon="web"
          label="online.wachtwijs.app"
          text="De volledige lokale webversie zonder account. Handig om snel lokaal een presentatie te testen of een .ww-bestand af te spelen."
        />
        <IconExplain
          icon="qr_code_2"
          label="qr.wachtwijs.app"
          text="De mobiele pagina die opent wanneer iemand de QR-code op het scherm scant."
        />
        <IconExplain
          icon="menu_book"
          label="docs.wachtwijs.app"
          text="Deze documentatiepagina."
        />
      </>
    ),
  },
  {
    id: "editor",
    title: "De Editor & Knoppen",
    subtitle: "Overzicht, balken & bewerken",
    icon: "edit_square",
    render: () => (
      <>
        <p style={{ fontSize: 15, lineHeight: 1.65, opacity: 0.88, marginTop: 0 }}>
          Na het inloggen kom je op het overzichtsscherm met links al je WachtWijs-presentaties en onderaan
          de knop <strong>Nieuwe</strong>. Rechts zie je informatie over de gekozen presentatie en open je de editor met <strong>Bewerken</strong>.
        </p>
        <h3 style={{ margin: "20px 0 12px", fontSize: 17 }}>Onderste bewerkbalk</h3>
        <IconExplain icon="chevron_left" label="Vorige / Volgende" text="Blader naar de vorige of volgende dia." />
        <IconExplain icon="reorder" label="Dia volgorde" text="Opent het overzicht waar je dia's kunt slepen, omhoog/omlaag zetten of verbergen." />
        <IconExplain icon="add" label="Dia toevoegen" text="Voegt een nieuwe dia toe direct na de huidige dia." />
        <IconExplain icon="visibility" label="Verbergen (oogje)" text="Verbergt een dia tijdelijk; verborgen dia's worden overgeslagen in de slideshow." />
        <IconExplain icon="edit" label="Dia bewerken (potlood)" text="Opent het bewerkmenu onderin voor tekst, afbeelding, duur, link en per-dia thema." />
        <IconExplain icon="delete" label="Verwijderen" text="Verwijdert de huidige dia uit de presentatie." />
        <IconExplain icon="check" label="Klaar (vinkje)" text="Sluit de bewerkmodus en start direct de slideshow." />
      </>
    ),
  },
  {
    id: "slides",
    title: "Dia's & Markdown",
    subtitle: "Templates, <groet> & opmaak",
    icon: "slideshow",
    render: () => (
      <>
        <p style={{ fontSize: 15, lineHeight: 1.65, opacity: 0.88, marginTop: 0 }}>
          Elke dia heeft een template, eigen duur (standaard 20s) en optioneel een afwijkend thema of lettertype.
        </p>
        <h3 style={{ margin: "18px 0 10px", fontSize: 17 }}>Dynamische groet & Markdown</h3>
        <p style={{ fontSize: 14.5, lineHeight: 1.6, opacity: 0.88 }}>
          Typ <code>&lt;groet&gt;</code> in een titel of tekst om automatisch <em>Goedemorgen</em>, <em>Goedemiddag</em>,{" "}
          <em>Goedenavond</em> of <em>Goedenacht</em> te tonen op basis van het tijdstip.
        </p>
        <div
          style={{
            padding: "12px 16px",
            borderRadius: 14,
            background: "color-mix(in srgb, var(--box-fg, #000) 6%, transparent)",
            fontSize: 13.5,
            lineHeight: 1.7,
            fontFamily: "monospace",
          }}
        >
          **vet** &nbsp; *cursief* &nbsp; ~~doorgestreept~~ &nbsp; ==markeren== &nbsp; `code`<br />
          &gt; Citaat &nbsp;|&nbsp; --- scheidingslijn &nbsp;|&nbsp; - lijstitem &nbsp;|&nbsp; 1. genummerd
        </div>
        <p style={{ fontSize: 14, opacity: 0.78, marginTop: 10 }}>
          Tip: klik met de rechtermuisklik in het tekstveld bij <strong>Titel en tekst</strong> voor het snelle opmaakmenu.
        </p>
      </>
    ),
  },
  {
    id: "sidebar",
    title: "Sidebar & QR-code",
    subtitle: "Klok, weer, logo & qr.wachtwijs.app",
    icon: "dock_to_right",
    render: () => (
      <>
        <p style={{ fontSize: 15, lineHeight: 1.65, opacity: 0.88, marginTop: 0 }}>
          De sidebar past zich automatisch aan de inhoud van je dia aan. De volgorde is altijd vast:
        </p>
        <FlowDiagram
          steps={[
            { icon: "qr_code_2", label: "1. QR-code (bovenaan)" },
            { icon: "schedule", label: "2. Tijd & Weer (1 box)" },
            { icon: "image", label: "3. Eigen logo (zonder QR)" },
          ]}
        />
        <p style={{ fontSize: 14.5, lineHeight: 1.6, opacity: 0.88 }}>
          Zodra een dia een link heeft, verschijnt de QR-code. Bij elke diawissel fade't de QR-code 2 seconden
          naar <strong>“Ook voor de vorige dia”</strong>. Na het scannen opent <code>qr.wachtwijs.app</code> met de
          huidige, vorige en voorvorige link — inclusief waarschuwing voordat een externe site opent.
        </p>
      </>
    ),
  },
  {
    id: "player",
    title: "Player & Koppelen",
    subtitle: "6-cijferige code & deelbare link",
    icon: "tv",
    render: () => (
      <>
        <p style={{ fontSize: 15, lineHeight: 1.65, opacity: 0.88, marginTop: 0 }}>
          In de <strong>Player</strong>-app binnen de editor regel je hoe jouw presentatie op schermen wordt afgespeeld:
        </p>
        <IconExplain
          icon="pin"
          label="Koppelen met 6-cijferige code"
          text="Open player.wachtwijs.app op het scherm. Klik in de Player-app onderaan op Nieuwe en vul de 6 cijfers in."
        />
        <IconExplain
          icon="link"
          label="Deelbare link (max. 1)"
          text="Maak 1 directe URL (player.wachtwijs.app/<code>) aan om het scherm overal te openen zonder code. Verwijderen maakt de oude link direct ongeldig."
        />
        <IconExplain
          icon="refresh"
          label="Herladen & Ontkoppelen"
          text="Herlaad het scherm op afstand (Ctrl+Shift+R) of koppel het apparaat los van je account."
        />
        <IconExplain
          icon="swipe"
          label="Touch & Offline"
          text="Op touchscreens kun je naar links/rechts swipen tussen dia's. Afbeeldingen worden lokaal gecached voor offline weergave."
        />
      </>
    ),
  },
  {
    id: "collab",
    title: "Samenwerken & .ww",
    subtitle: "WebSockets, locks & auto-save",
    icon: "sync",
    render: () => (
      <>
        <p style={{ fontSize: 15, lineHeight: 1.65, opacity: 0.88, marginTop: 0 }}>
          Meerdere mensen kunnen tegelijk met hetzelfde account aan een presentatie werken via een Durable Object WebSocket-verbinding:
        </p>
        <FlowDiagram
          steps={[
            { icon: "person", label: "Gebruiker A bewerkt dia 2" },
            { icon: "lock", label: "Dia 2 vergrendeld voor B" },
            { icon: "sync", label: "Wijziging direct live bij B" },
          ]}
        />
        <IconExplain
          icon="cloud_done"
          label="Automatisch opslaan"
          text="Elke wijziging wordt na 1,5 seconde automatisch naar de cloud opgeslagen en naar gekoppelde players gestuurd."
        />
        <IconExplain
          icon="download"
          label=".ww-bestanden"
          text="Via de topbar kun je altijd een .ww-bestand exporteren als back-up of lokaal inladen."
        />
      </>
    ),
  },
];

export function DocsPage({ fontMode }) {
  const [activeId, setActiveId] = useState("overview");
  const current = DOC_SECTIONS.find((s) => s.id === activeId) || DOC_SECTIONS[0];

  return (
    <div
      className="screen"
      data-font={fontMode}
      style={{
        fontFamily: '"Google Sans Flex", "Google Sans", system-ui, sans-serif',
        fontVariationSettings: "'ROND' 100",
      }}
    >
      <header className="toolbar top-toolbar visible">
        <div className="toolbar-status-group" style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <img src={slidesAppLogo} alt="" style={{ width: 24, height: 24, borderRadius: 6 }} />
          <span style={{ fontWeight: 700, fontSize: 16 }}>WachtWijs Docs</span>
        </div>
        <div className="toolbar-group" />
      </header>

      <div style={{ display: "flex", flex: 1, minHeight: 0, gap: 0, width: "100%" }}>
        <nav className="settings-sidebar m3-sidebar" aria-label="Documentatie menu">
          <div className="m3-sidebar-group">
            {DOC_SECTIONS.map((sec) => (
              <button
                key={sec.id}
                type="button"
                className={`m3-sidebar-card ${sec.id === current.id ? "active" : ""}`}
                onClick={() => setActiveId(sec.id)}
              >
                <span className="m3-sidebar-icon" aria-hidden="true">
                  <span className="material-symbols-rounded">{sec.icon}</span>
                </span>
                <span className="m3-sidebar-text">
                  <span className="m3-sidebar-title">{sec.title}</span>
                  <span className="m3-sidebar-subtitle">{sec.subtitle}</span>
                </span>
              </button>
            ))}
          </div>
        </nav>

        <div className="main-column">
          <div className="content-row">
            <main className="content-box">
              <div className="editor-panel">
                <div className="editor-header">
                  <h2>{current.title}</h2>
                </div>
                <div style={{ maxWidth: 760, padding: "4px 4px 24px" }}>
                  {current.render()}
                </div>
              </div>
            </main>
          </div>
        </div>
      </div>
    </div>
  );
}
