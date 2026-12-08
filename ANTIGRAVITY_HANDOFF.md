# Antigravity / VS Code Handoff — WhatIf AI

You are working inside an existing implementation of the WhatIf AI Smart Day Planner MVP. First inspect the repository and README. Preserve the supplied product scope and architecture. Do not replace real integrations with mocked data or create fake agent trace events.

## Required behaviour
- React + Vite + Tailwind frontend; Express backend.
- Six specialised agent modules coordinated by `backend/src/orchestrator.js`.
- Gemini API key must remain backend-only. If no key is configured, clearly identify deterministic fallback behaviour.
- Use Nominatim for geocoding and OSRM for driving estimates. Respect public service usage policies.
- Perform schedule arithmetic and permutation scoring in deterministic JavaScript, never in an LLM prompt.
- Appointment availability is unverified unless an authorised provider integration is implemented. Do not invent slots.
- Do not execute booking, payment, messaging, or calendar actions. Require explicit user approval and provider confirmation in any future implementation.
- Keep trace observations tied to actual code execution and actual tool responses.

## Before changing code
1. Read `README.md` and all files under `backend/src/agents`.
2. Run `npm install` in `backend` and `frontend`.
3. Run the backend and frontend using the README instructions.
4. Check `/api/health`, then generate a plan using the prefilled UI example.
5. Fix actual runtime/build errors before adding features.

## Deployment
- Frontend: Vercel, root directory `frontend`, build command `npm run build`, output directory `dist`, env `VITE_API_URL`.
- Backend: Render, root directory `backend`, build command `npm install`, start command `npm start`. Configure `JWT_SECRET`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `FRONTEND_ORIGIN`, `NOMINATIM_USER_AGENT`, and persistent `DB_PATH`.
- Never put secrets in frontend variables or commit `.env` files.

## Definition of done
- `npm run build` succeeds in frontend.
- Backend starts and `/api/health` returns `{"status":"ok"}`.
- A valid planner request returns a schedule, alternatives, warnings, and a real execution trace.
- A failed geocoding/routing call is shown as a failure or explicitly labelled fallback, never disguised as verified data.
- What-if changes cause a fresh planning run with recalculated results.
