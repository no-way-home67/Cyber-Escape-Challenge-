# Black-Chat — Deployment Guide

Black-Chat is two tiers:

- **Backend** — a Node/Express API (`backend/`) that owns the access gate, the
  session token, and the SENTINEL chat engine. It also serves the static
  frontend, so it can run as a single service if you prefer.
- **Frontend** — static HTML/CSS/JS (`frontend/`), no build step.

The recommended production topology is **backend on Render**, **frontend on
Vercel**, with a Vercel rewrite so the browser talks to one origin (keeps the
session cookie first-party — no third-party-cookie or CORS headaches).

```
Browser ──> Vercel (static frontend)
                │  /api/*  (vercel.json rewrite)
                ▼
            Render (Express API)
```

---

## 1. Backend on Render

1. Push this repository to GitHub.
2. On Render: **New → Blueprint**, select the repo. Render reads
   [`render.yaml`](render.yaml) and creates the `black-chat-api` web service
   (root `backend/`, `npm ci --omit=dev`, `node server.js`, health check
   `/api/health`).
   - *Or* create a Web Service manually: **Root Directory** `backend`,
     **Build** `npm ci --omit=dev`, **Start** `node server.js`.
3. Environment variables (Render → service → Environment):

   | Key | Value | Notes |
   |-----|-------|-------|
   | `NODE_ENV` | `production` | enables trust-proxy + secure cookies |
   | `COOKIE_SAMESITE` | `lax` | use `none` only for the cross-origin option (§3) |
   | `COOKIE_SECURE` | `true` | Render is HTTPS |
   | `JWT_SECRET` | *(auto / your own)* | solution does not depend on it |
   | `ACCESS_KEY` | *(optional)* | unset = app default challenge key |
   | `ALLOWED_ORIGINS` | *(empty for rewrite setup)* | set your Vercel URL for the cross-origin option |

4. Deploy, then confirm: `https://<your-service>.onrender.com/api/health`
   returns `{"ok":true,...}`.

See [`backend/.env.example`](backend/.env.example) for the full list.

## 2. Frontend on Vercel (recommended: same-origin via rewrite)

1. On Vercel: **New Project** → import the repo → set **Root Directory** to
   `frontend`. Framework preset: **Other** (no build; it ships static files).
2. Edit [`frontend/vercel.json`](frontend/vercel.json) and replace
   `REPLACE-WITH-YOUR-RENDER-URL.onrender.com` with your Render host. This
   rewrite proxies `/api/*` to Render, so the browser only ever sees the Vercel
   origin and the session cookie stays first-party (`SameSite=Lax`).
3. Leave `frontend/config.js` as `API_BASE: ""` (same-origin).
4. Deploy. Visit the Vercel URL, enter the access key, and you should land in
   the SENTINEL console.

With this setup the Render service needs **no** `ALLOWED_ORIGINS` and
`COOKIE_SAMESITE=lax`.

## 3. Alternative: frontend calls Render directly (cross-origin)

Use this only if you do **not** want the rewrite.

- `frontend/config.js`: set `API_BASE: "https://<your-service>.onrender.com"`.
- Render env: `ALLOWED_ORIGINS=https://<your-frontend>.vercel.app`,
  `COOKIE_SAMESITE=none`, `COOKIE_SECURE=true`.
- Note: browsers that block third-party cookies may drop the session cookie —
  the rewrite approach in §2 avoids this entirely.

## 4. Alternative: single service on Render (no Vercel)

The Express app serves the static frontend too, so you can skip Vercel:
deploy only the backend (§1) and open the Render URL directly. Keep
`COOKIE_SAMESITE=lax`, `COOKIE_SECURE=true`. `config.js` stays `API_BASE: ""`.

---

## Local development

```powershell
cd backend
npm install
npm run dev
```

Open http://localhost:20023 . The access key is
`IUXJIKSAGLUBXKQVSGLMIQNEEQXSVBYQ` (or whatever you set via `ACCESS_KEY`).

## Docker (unchanged)

The original `Dockerfile` / `docker-compose.yml` still build and run the single
service on port `20023`:

```powershell
docker compose up --build
```

---

## Security notes

- No secrets live in the frontend. `config.js` holds only a public API base.
- `JWT_SECRET` / `ACCESS_KEY` are backend-only env vars; `.env` is gitignored,
  and [`backend/.env.example`](backend/.env.example) carries placeholders.
- The app keeps no required state on disk, so it is safe on Render's ephemeral
  filesystem (chat context lives in memory and resets harmlessly on restart).
- The intended challenge vulnerability and flag are unchanged by this setup.
