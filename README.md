# Wachtwijs (v1.0.0)

WachtWijs is een narrowcasting / wachtkamerscherm-applicatie met een ingebouwde **Editor** en **Player**, gebouwd met React + Vite en gehost op **Cloudflare Workers** met **D1** (database) en **R2** (opslag voor presentaties).

[![Deploy to Cloudflare Workers](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/RenevDev/WachtWijs)

---

## Wat zit erin?
- **Editor (`/editor` of `editor.<jouw-domein>`)**: Bij het eerste bezoek stel je eenmalig je e-mailadres en wachtwoord in (min. 8 tekens, versleuteld met PBKDF2-SHA256). Daarna log je in met wachtwoord (beveiligd met rate-limiting: max. 5 pogingen, daarna 15 min blokkade). Sla wijzigingen expliciet op met de **Opslaan**-knop (`Ctrl+S` / `Cmd+S`).
- **Player (`/`, `/player` of `player.<jouw-domein>`)**: Toont direct de opgeslagen presentatie zonder koppelcode en synchroniseert automatisch elke 15 seconden.
- **QR-pagina (`/qr` of `qr.<jouw-domein>`)**: Ingebouwde landingspagina voor QR-codes.
- **Cloudflare Worker (`worker/index.ts`)**: API voor authenticatie, presentatie-opslag in R2 (`presentation.ww.json`), en static asset serving vanuit `dist/`.

---

## Installatie & Deployen

### 1. Dependencies installeren
```bash
npm install
```

### 2. Database schema initialiseren (eenmalig na deploy)
```bash
npm run db:init
```
Voor lokale ontwikkeling:
```bash
npm run db:init:local
```

### 3. Lokaal ontwikkelen
- **Alleen frontend (Vite):**
  ```bash
  npm run dev
  ```
- **Volledige Worker + Frontend lokaal:**
  ```bash
  npm run worker:dev
  ```

### 4. Handmatig deployen naar Cloudflare Workers
```bash
npm run deploy
```

---

## Optionele configuratie
- **Pixabay-zoekfunctie**: Voeg optioneel `PIXABAY_API_KEY` toe als secret/variabele in Cloudflare Workers.
