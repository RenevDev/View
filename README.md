# Renev View

**Renev View** (`v0.0.4`) is een smart-display- en desktop-applicatie gebouwd met **React**, **Vite** en **Tauri 2**. De app combineert een aanpasbaar startscherm met pagina's en widgets, een ingebouwde app-store voor web-apps en directe **Home Assistant**-integratie in een frameloos desktopvenster.

---

## Installeren op Windows

Download het nieuwste `.exe`-installatiebestand via [GitHub Releases](https://github.com/RenevDev/View/releases).

### Automatische updates
Renev View controleert automatisch bij het opstarten (en handmatig via **Instellingen → Updates**) of er een nieuwe release of pre-release op GitHub beschikbaar is. Updates worden cryptografisch geverifieerd via `tauri-plugin-updater` en direct vanuit de app gedownload en geïnstalleerd.

---

## Functies

### Startscherm & Pagina's
- **Veegbaar hoofdscherm**: Navigeer tussen pagina's door te vegen of via de navigatiepunten onderin.
- **Direct bewerken**: Houd het scherm ingedrukt (*long-press*) om de bewerkmodus te openen voor het toevoegen, bewerken, verbergen, verwijderen en herschikken van pagina's.
- **11 paginasjablonen**:
  - **Tekst**: Megatiteldia, Titeldia, Titel en tekst (met Markdown en optionele afbeelding)
  - **Afbeelding**: Afbeelding, Diavoorstelling (meerdere foto's met automatische wisseling)
  - **Klok & Widgets**: Foto met tijd, Klok & Weer, Analoge klok, Kalender, Widgets (2×2 widget-overzicht)
  - **Weer**: Uitgebreid actueel weerbericht via Open-Meteo (temperatuur, zonsondergang, wind en luchtvochtigheid)
- **Automatisch terugkeren**: Optionele inactiviteitstimer (30 sec t/m 10 min) om automatisch terug te keren naar pagina 1.

### App-menu & Widgets
- Open het app-overzicht via de **Apps**-knop linksonder of door vanaf de onderkant omhoog te vegen.
- Voeg **2×2 widgets** toe (digitale klok, analoge klok, datum, weer, kalender, notitie en Home Assistant-acties) en herschik apps en widgets met drag-and-drop.

### Store & Web-apps
- **Ingebouwde app-catalogus** verdeeld in categorieën:
  - *Smart Home*: Home Assistant
  - *Media*: Spotify, YouTube, YouTube Music, Nederland.fm
  - *Productiviteit*: Google Agenda, Notion, Excalidraw
  - *Nieuws & Info*: NOS, Buienradar, 9292, Wikipedia
- **Eigen web-apps**: Voeg elke gewenste website of lokale netwerk-URL toe met eigen naam en categorie.
- **Native WebView**: In de Tauri-app openen web-apps in een ingebouwde native child WebView met bediening in de onderste balk (terug, vernieuwen en instellingen).

### Home Assistant
- Koppel je eigen Home Assistant-server via URL en optioneel een *Long-Lived Access Token*.
- Ingebouwde lokale Rust-proxy in de Tauri-backend voor directe weergave van je Home Assistant-dashboard en voor het schakelen van apparaten en scènes vanuit Home Assistant-widgets.

### Instellingen & Vensterbeheer
- **Thema**: Pas achtergrond-, tekst- en accentkleuren aan en kies tussen *Google Sans Flex* en *DM Sans*.
- **Weer**: Stel locatie (stad/land) en eenheid (°C of °F) in.
- **Updates**: Controleer op nieuwe versies en pre-releases op GitHub en installeer updates direct vanuit de desktop-app.
- **Frameloos venster**: Venster zonder standaard titelbalk, met een automatisch verschijnende bovenbalk voor slepen, volledig scherm, minimaliseren, maximaliseren en sluiten.

---

## Aan de slag

### Vereisten
- [Node.js](https://nodejs.org/) (inclusief `npm`)
- Voor de desktop-app: [Rust & Cargo](https://www.rust-lang.org/tools/install) en de [Tauri 2 platformvereisten](https://v2.tauri.app/start/prerequisites/) (zoals WebView2 op Windows of WebKitGTK op Linux)

### 1. Dependencies installeren
```bash
npm install
```

### 2. Lokaal ontwikkelen
- **Als desktop-app (Tauri + Vite):**
  ```bash
  npm run tauri:dev
  ```
- **Alleen web-frontend (Vite op `http://localhost:5173`):**
  ```bash
  npm run dev
  ```

### 3. Productie-build maken
- **Desktop-applicatie / installer (Tauri):**
  ```bash
  npm run tauri:build
  ```
- **Alleen web-frontend (`dist/`):**
  ```bash
  npm run build
  ```

### 4. Windows release publiceren (GitHub Actions)
De workflow `.github/workflows/release.yml` bouwt automatisch een gesigneerde Windows NSIS `.exe` installer en `latest.json` voor de updater:
- Push een tag zoals `v0.0.5` (tags met `-` worden automatisch als pre-release gemarkeerd), of
- Start de workflow handmatig via **Actions → Release Windows → Run workflow** (met optie om als pre-release te markeren).

---

## Projectstructuur
- `src/` — React-frontend (hoofdscherm, app-menu, Store, Home Assistant, instellingen en paginasjablonen in `src/templates/`)
- `src-tauri/` — Tauri 2 Rust-backend (vensterbeheer in `src/lib.rs`, GitHub auto-updater in `src/updater.rs`, lokale Home Assistant-proxy in `src/ha_proxy.rs` en native child WebView in `src/web_view.rs`)
- `.github/workflows/release.yml` — GitHub Actions workflow voor Windows `.exe` builds en updater-manifesten
- `public/` — Statische bestanden (favicon en service worker)

---

## Licentie
Dit project valt onder de **GNU Affero General Public License v3.0 (AGPL-3.0)** — zie [LICENSE](LICENSE).
