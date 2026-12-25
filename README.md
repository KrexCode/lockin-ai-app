# LockIn — Daily Personal Progress Tracker

**LockIn** is a full-stack **Daily Personal Progress Tracker** for managing daily habits, timed challenges, and tasks, built with **Spring Boot 3.4 (Java 21)**, **React 18 (Vite + Tailwind CSS)**, and **Neon PostgreSQL**. Every account, session, habit, challenge, log, reminder, trophy, and UI preference is persisted strictly in PostgreSQL (**zero `localStorage` or `sessionStorage`**) so mobile and desktop stay synchronized in real time.

## Architecture

- **`backend/`**: Spring Boot 3.4 (Java 21), Spring Security (`HttpOnly; SameSite=Lax` cookie sessions with strict 24-hour expiration), Spring Data JPA, Flyway migrations, Spring Mail (OTP delivery + `app.mail.dev-mode` fallback), SSE push sync (`/api/sync/stream`), and scheduled expired session/OTP cleanup.
- **`frontend/`**: React 18 (Vite + Tailwind CSS), `lucide-react`, `recharts`, responsive desktop glass sidebar + mobile floating bottom dock, multilingual **LockIn AI** voice & text assistant (`EN`, `HI`, `Hinglish`, `GU`, `ES`) with interactive `pendingAIFlow` clarifications, and live SSE + 3-second polling fallback sync.
- **`neon_schema.sql`**: Standalone Neon PostgreSQL DDL matching `backend/src/main/resources/db/migration/V1__init_lockin_schema.sql`.

---

## Core Features

1. **Authentication, OTP Verification & Strict 24-Hour Sessions**
   - Case-insensitive unique email enforcement (`idx_users_email_lower`) returning HTTP `409 Conflict` for duplicate signups.
   - 2-step OTP registration (`POST /api/auth/register/request-otp` -> `POST /api/auth/register/verify-otp`) with BCrypt password & OTP hashing, 10-minute OTP expiry, max 5 attempts, 60-second resend cooldown, and toggleable starter demo data.
   - 2-step OTP password reset (`POST /api/auth/forgot/request-otp` -> `POST /api/auth/forgot/reset-password`) that revokes all active sessions across devices.
   - Authenticated password change (`POST /api/auth/change-password`) that revokes other devices while issuing a fresh 24-hour session on the current device.
   - Show/Hide password toggles on every password field.
   - Strictly non-sliding **24-hour session expiration** (`sessions` table + `@Scheduled` purge job). Expired requests return HTTP `401 Unauthorized` and immediately return the UI to Sign In with *"Your 24-hour session has expired. Please sign in again."*

2. **Habits, Challenges, Analytics & In-App Reminders**
   - Hero daily progress ring, Consistency Level tiers (`Master`, `Committed`, `Steady`, `Building`, `Starter`), 3-card breakdown (**Habits Progress**, **Challenges Progress**, **Combined Overall**), KPI bento grid, Recharts completion trend & focus balance charts, 12-week clickable heatmap, and persistent Date/Month/Custom range view preferences.
   - Daily Checklist with 7-day strip, status/category/time filters, mark-all-done, and single-day erase.
   - Active Day/Week/Month Challenges that auto-promote to the **Trophies / Achievements** shelf upon completion.
   - Default In-App Reminders (`HH:MM` saved in PostgreSQL) with Browser Notification API support, live toast + chime alerts, and optional secondary Google Calendar / `.ics` export buttons.

3. **LockIn AI Voice & Text Assistant**
   - Glassmorphic floating command center supporting English, Hindi, Hinglish, Gujarati, and Spanish.
   - Multi-turn `pendingAIFlow` clarifications (e.g., *"Set activity at 10"* / *"10 baje activity set karo"*) with inline quick-tap buttons (`10:00 AM (10:00)`, `10:00 PM (22:00)`, `Confirm & Save`, `Change Time`, `Cancel`) that save straight to PostgreSQL.
   - Web Speech API voice input & speech synthesis with customizable wake phrase (`"hey lockin"`) that automatically pauses during manual listening and TTS playback.

---

## Local Development Setup

### 1. Database (Neon PostgreSQL)
1. Create a database project at [https://console.neon.tech](https://console.neon.tech) and copy your pooled connection string (`postgresql://user:pass@host/neondb?sslmode=require`).
2. Flyway automatically creates the tables on backend startup (or you can run `neon_schema.sql` directly in the Neon SQL Editor).

### 2. Backend (`backend/`)
Copy `.env.example` to `.env` at the repository root (already git-ignored in `.gitignore`, and automatically loaded by the Spring Boot backend on startup — or set environment variables directly in PowerShell):

```powershell
# Or edit the git-ignored root .env file with your Neon DATABASE_URL & SMTP credentials:
$env:DATABASE_URL="postgresql://USER:PASSWORD@HOST/neondb?sslmode=require"
$env:APP_CORS_ORIGINS="http://localhost:5173"
$env:APP_MAIL_DEV_MODE="true"
$env:APP_COOKIE_SECURE="false"
```

Run the backend:
```bash
cd backend
mvn spring-boot:run
```
Backend starts on `http://localhost:8080`. With `APP_MAIL_DEV_MODE=true`, generated OTPs are logged in backend logs and returned in `devOtp` for local testing without SMTP.

Run backend tests (uses isolated H2 in-memory database):
```bash
cd backend
mvn test
```

### 3. Frontend (`frontend/`)
```bash
cd frontend
npm install
npm run dev
```
Frontend starts on `http://localhost:5173` and proxies `/api/*` requests to `http://localhost:8080` via `frontend/vite.config.js`.

---

## Production Environment Variables

| Variable | Description | Production Example |
|---|---|---|
| `SPRING_PROFILES_ACTIVE` | Activates `application-prod.yml` (set automatically in `backend/Dockerfile` and on Render) | `prod` |
| `DATABASE_URL` | Neon PostgreSQL connection URL (`postgresql://...` or `jdbc:postgresql://...`) | `postgresql://user:pass@ep-xyz.neon.tech/neondb?sslmode=require` |
| `SMTP_HOST` | Optional SMTP host for OTP emails (if blank, dev OTP fallback remains active) | `smtp.gmail.com` / `smtp.resend.com` |
| `SMTP_PORT` | SMTP port | `587` |
| `SMTP_USER` | SMTP username | `apikey` / `your-email@gmail.com` |
| `SMTP_PASS` | SMTP password / app password | *(secret)* |
| `APP_MAIL_FROM` | Sender address for OTP emails | `no-reply@lockin.app` |
| `APP_MAIL_DEV_MODE` | Set `false` in production so OTPs are emailed only once SMTP is configured | `false` |
| `APP_CORS_ORIGINS` | Comma-separated allowed frontend origins (credentials enabled, never `*`) | `https://lockin-frontend.onrender.com` |
| `APP_COOKIE_SECURE` | Set `true` in production HTTPS deployments | `true` |
| `APP_COOKIE_SAME_SITE` | `Lax` for local HTTP dev; `None` in production when frontend & backend are on separate Render/Vercel domains | `None` |
| `PORT` | Backend HTTP port (injected automatically by Render) | `10000` |

---

## Deploying to Render Console (`prod` Profile)

Local development (`mvn spring-boot:run` + `npm run dev`) continues using the default Spring profile (`application.yml` + your local `.env`), `SameSite=Lax`, and HTTP on `localhost`. Production on Render automatically loads [`backend/src/main/resources/application-prod.yml`](backend/src/main/resources/application-prod.yml).

### Option A: Render Blueprint (`render.yaml`)
1. Push this repository to GitHub (`.env` is git-ignored).
2. In **Render Dashboard**, click **New + -> Blueprint** and select this repository.
3. Render reads [`render.yaml`](render.yaml) at the repo root and prompts you for `DATABASE_URL`, `APP_CORS_ORIGINS`, and `VITE_API_BASE_URL`.

### Option B: Manual Setup in Render Console (Backend Only or Full Stack)

1. **Create Backend Web Service**
   - In Render Console: **New + -> Web Service** -> Connect your repo.
   - **Name**: `lockin-backend`
   - **Root Directory**: `backend`
   - **Runtime / Language**: `Docker` (uses `backend/Dockerfile`, which activates `SPRING_PROFILES_ACTIVE=prod`)
   - **Health Check Path**: `/api/health`
   - **Environment Variables**:
     - `SPRING_PROFILES_ACTIVE` = `prod`
     - `DATABASE_URL` = *(your Neon PostgreSQL connection URL)*
     - `APP_CORS_ORIGINS` = `https://<your-frontend-domain>.onrender.com` *(comma-separated if multiple, no `*`)*
     - `APP_COOKIE_SECURE` = `true`
     - `APP_COOKIE_SAME_SITE` = `None`
     - `APP_MAIL_DEV_MODE` = `false` *(leave `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` blank until you add an email provider; backend falls back cleanly without failing)*
2. **Create Frontend Static Site (Optional, or connect Vercel / local frontend)**
   - In Render Console: **New + -> Static Site** -> Connect your repo.
   - **Root Directory**: `frontend`
   - **Build Command**: `npm ci && npm run build`
   - **Publish Directory**: `dist`
   - **Environment Variable**: `VITE_API_BASE_URL` = `https://<your-backend-service>.onrender.com`
   - **Redirects/Rewrites**: Add a **Rewrite** from `/*` to `/index.html`.
   - Copy the final Frontend URL (`https://<your-frontend-service>.onrender.com`) back into the backend's `APP_CORS_ORIGINS` env var on Render and redeploy/save.

### Docker Build (Backend)
```bash
cd backend
docker build -t lockin-backend .
docker run -p 8080:8080 \
  -e SPRING_PROFILES_ACTIVE="prod" \
  -e DATABASE_URL="postgresql://..." \
  -e APP_CORS_ORIGINS="https://your-frontend-domain.com" \
  -e APP_MAIL_DEV_MODE="false" \
  -e APP_COOKIE_SECURE="true" \
  -e APP_COOKIE_SAME_SITE="None" \
  lockin-backend
```

### Frontend Production Build
```bash
cd frontend
# Set backend URL when frontend & backend live on different origins:
# VITE_API_BASE_URL=https://lockin-backend.onrender.com npm run build
npm run build
```
