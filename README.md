# WhatIf AI — Smart Day Planner MVP

A runnable implementation of the supplied WhatIf AI problem statement. The MVP focuses on the **Smart Day Planner** and includes six specialised agent roles, a central orchestrator, live geocoding/routing integrations, deterministic schedule calculations, conflict checks, what-if replanning, an execution trace, and a user-approval boundary.

## What is implemented

- React + Vite + Tailwind frontend
- Node.js + Express backend
- Gemini API integration on the backend (never exposed to the browser)
- Six modular agent roles:
  1. Scenario Builder
  2. Constraint Analyst
  3. Availability
  4. Simulation
  5. Critic
  6. Recommendation
- Central orchestrator with structured agent outputs and a bounded critic/revision pass
- OpenStreetMap Nominatim geocoding
- OSRM routing matrix for estimated driving distance and duration
- Deterministic scheduling and permutation evaluation (LLMs do not perform arithmetic)
- Visible execution trace containing actual tool observations and failures
- What-if replanning by editing the inputs and running the plan again
- JWT authentication endpoints with bcrypt password hashing and SQLite persistence
- Booking approval UI boundary; no booking is claimed or executed without an authorised provider integration

## Important honesty boundaries

- Nominatim provides geocoding, not appointment availability.
- OSRM provides route estimates, not guaranteed real-world travel times.
- The Availability Agent explicitly reports that no authorised hospital/salon provider API is configured. It never invents slots.
- The MVP prepares a plan only. It does not book, pay, message providers, or create calendar events.
- If Gemini is not configured, the app uses a deterministic parser so the end-to-end planner can still be tested. The trace identifies this fallback.
- Nominatim requests are made by the backend, serialized with at least 1.1 seconds between requests, and successful address lookups are cached in memory (up to 1,000 entries) for the lifetime of the process. The configured `NOMINATIM_USER_AGENT` identifies the application; include a contact address as shown below. Public Nominatim/OSRM endpoints have usage policies and are not production SLAs. Multi-instance deployments should use a provider or shared rate-limiting/cache strategy appropriate to their scale, and review privacy requirements.

## Requirements

- Node.js 20+
- npm
- Gemini API key (optional for fallback mode; recommended for natural-language extraction)

## Run locally

Open a terminal in this project folder.

### 1. Backend

```bash
cd backend
cp .env.example .env
npm install
# Add GEMINI_API_KEY to .env if available
npm run dev
```

Backend runs at `http://localhost:5000`.

### 2. Frontend

In another terminal:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`).

## Environment variables

Backend (`backend/.env`):

```env
PORT=5000
JWT_SECRET=replace-with-a-long-random-secret
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash
FRONTEND_ORIGIN=http://localhost:5173
NOMINATIM_USER_AGENT=WhatIfAI-Hackathon/1.0 (contact: your-email@example.com)
```

Frontend (`frontend/.env`):

```env
VITE_API_URL=http://localhost:5000
```

Never put `GEMINI_API_KEY` in a `VITE_` variable or frontend source code.

## Input format

The planner accepts natural language and can also use an explicit activity list. One activity per line:

```text
Hospital | Apollo Hospitals Jubilee Hills, Hyderabad | 60
Salon | Banjara Hills, Hyderabad, India | 90
Shopping | Inorbit Mall, Hyderabad | 120
```

Format: `Activity name | specific place/address | duration in minutes`

If a location is omitted, the backend attempts to geocode the activity name with the starting area appended. Specific venue names and city/area improve geocoding accuracy.

## API

- `GET /api/health` — health check
- `POST /api/auth/register` — `{ "email": "...", "password": "..." }`
- `POST /api/auth/login` — `{ "email": "...", "password": "..." }`
- `POST /api/plan` — plan generation and re-planning

Example `/api/plan` body:

```json
{
  "goal": "Visit a hospital, salon and shopping mall. Minimise travel time.",
  "startLocation": "Gachibowli, Hyderabad, India",
  "date": "2026-12-09",
  "startTime": "09:00",
  "endTime": "18:00",
  "priority": "min_travel",
  "activitiesText": "Hospital | Apollo Hospitals Jubilee Hills, Hyderabad | 60\nSalon | Toni&Guy Banjara Hills, Hyderabad | 90\nShopping | Inorbit Mall, Hyderabad | 120"
}
```

The response contains `plan`, `alternatives`, `trace`, `warnings`, and `assumptions`.

## Deployment

### Backend — Render

1. Create a new Web Service from this repository.
2. Set **Root Directory** to `backend`.
3. Build command: `npm install`
4. Start command: `npm start`
5. Add environment variables from `backend/.env.example`.
6. Set `FRONTEND_ORIGIN` to your deployed frontend URL. The backend also permits this project's Vercel preview URLs.
7. For persistent SQLite on Render, attach a persistent disk and set `DB_PATH` to a path on that disk (for example `/var/data/whatif.sqlite`). Without a persistent disk, local filesystem data may be lost on redeploy/restart.

### Frontend — Vercel

1. Import the repository into Vercel.
2. Set **Root Directory** to `frontend`.
3. Framework preset: Vite.
4. Add `VITE_API_URL` pointing to the deployed Render backend, e.g. `https://your-api.onrender.com`.
5. Deploy.

### Production hardening still required

- Replace public routing/geocoding endpoints with a provider and operational limits appropriate for production.
- Add request rate limiting, structured logging, monitoring, API timeouts, and persistent managed database.
- Add real authorised appointment provider integrations before showing availability as verified.
- Add integration tests and user consent/privacy disclosures for location data.
- Review the applicable terms for Nominatim, OSRM, Gemini, and hosting providers.

## Suggested hackathon demo

1. Start location: `Gachibowli, Hyderabad, India`
2. Add 3 concrete venues using the example above.
3. Select `Minimise travel`.
4. Generate plan and show the execution trace.
5. Change end time or remove an activity and re-run to demonstrate what-if replanning.
6. Point out that appointment availability is explicitly unverified and bookings require a future authorised integration.

## Project structure

```text
whatif-ai-mvp/
  backend/
    src/
      agents/
      services/
      db.js
      orchestrator.js
      server.js
    package.json
    .env.example
  frontend/
    src/
      App.jsx
      main.jsx
      index.css
    index.html
    package.json
    vite.config.js
    tailwind.config.js
    postcss.config.js
    .env.example
```
