# LockIn — Full-Stack Implementation Walkthrough (Backend & Frontend)

**LockIn (Daily Personal Progress Tracker)** is a full-stack productivity workspace for tracking daily **Habits / Tasks** and timed **Challenges**. All account, session, workspace, analytics, and preference state is stored in **Neon PostgreSQL** with **zero browser `localStorage` or `sessionStorage`**, keeping mobile and desktop devices synchronized in real time.

---

## 1. End-to-End Architecture

```mermaid
flowchart LR
    UI["React 18 Frontend (Vite + Tailwind)"] -->|"credentials: include + Cache-Control: no-store"| API["Spring Boot 3.4 API (Java 21)"]
    UI -->|"EventSource SSE (/api/sync/stream) + 3s poll"| API
    API -->|"Spring Security + SessionAuthenticationFilter"| AUTH["24h DB Session + BCrypt OTP"]
    API -->|"Spring Data JPA + Flyway + HikariCP"| DB[("Neon PostgreSQL (JSONB + Auth Tables)")]
    API -->|"JavaMailSender / devOtp fallback"| MAIL["SMTP or Dev Mode"]
```

### Folder Structure
- **Root Deployment & Config**: [render.yaml](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/render.yaml), [README.md](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/README.md), [.env.example](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/.env.example)
- **Backend (`backend/`)**: [pom.xml](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/backend/pom.xml), [Dockerfile](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/backend/Dockerfile), [LockInApplication.java](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/backend/src/main/java/com/lockin/LockInApplication.java)
- **Frontend (`frontend/`)**: [package.json](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/package.json), [vite.config.js](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/vite.config.js), [App.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/App.jsx)

---

## 2. Backend Walkthrough (`Spring Boot 3.4 · Java 21`)

### 2.1 Environment Loading & Neon Database Auto-Configuration
- **[DatabaseUrlEnvironmentPostProcessor.java](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/backend/src/main/java/com/lockin/config/DatabaseUrlEnvironmentPostProcessor.java)**:
  - Reads git-ignored root `.env` during local development without overriding real OS/container environment variables.
  - Parses libpq/Neon connection strings (`DATABASE_URL=postgresql://user:pass@host/db?sslmode=require`) into Spring `spring.datasource.*` JDBC properties automatically.
  - Automatically activates the `prod` profile when `RENDER=true` and `SPRING_PROFILES_ACTIVE` is unset.
- **Profiles**:
  - **Local Default**: [application.yml](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/backend/src/main/resources/application.yml) enables `app.mail.dev-mode=true`, HTTP cookie defaults (`APP_COOKIE_SECURE=false`, `SameSite=Lax`), Hikari pool tuning, and `forward-headers-strategy: framework`.
  - **Production (Render)**: [application-prod.yml](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/backend/src/main/resources/application-prod.yml) disables error stacktrace leakage, disables mail dev mode (`APP_MAIL_DEV_MODE=false`), and configures cross-origin HTTPS cookies (`SameSite=None`, `Secure=true`).
- **[AppProperties.java](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/backend/src/main/java/com/lockin/config/AppProperties.java)**: Strongly typed config under `app.*` (CORS origins, mail settings, 24h session TTL & cookie attributes, 10m OTP TTL / 5 max attempts / 60s resend cooldown).

### 2.2 PostgreSQL Schema & Flyway Migrations
Managed cleanly via Flyway SQL migrations on startup:
- **[V1__init_lockin_schema.sql](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/backend/src/main/resources/db/migration/V1__init_lockin_schema.sql)** & **[V2__upgrade_cadence_schema.sql](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/backend/src/main/resources/db/migration/V2__upgrade_cadence_schema.sql)**:
  - `users`: Primary user record with case-insensitive unique email index `idx_users_email_lower ON users (LOWER(email))`.
  - `otp_verifications`: Stores BCrypt-hashed 6-digit OTPs (`purpose IN ('REGISTER', 'RESET_PASSWORD')`), pending signup credentials, attempt count, `expires_at`, and `used` flag.
  - `sessions`: Server-side opaque tokens (`token` PK, `user_id` FK `ON DELETE CASCADE`, `expires_at`, `created_at`).
  - `user_workspace`: Stores per-user JSONB document (`user_id` PK, `payload JSONB`, `updated_at TIMESTAMPTZ`), avoiding rigid schema migrations when frontend notes/preferences evolve.

### 2.3 Authentication, OTP Flow & Strict 24-Hour Session Enforcement
- **[SecurityConfig.java](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/backend/src/main/java/com/lockin/config/SecurityConfig.java)**:
  - Stateless Spring Security with `BCryptPasswordEncoder(12)` and custom `SessionAuthenticationFilter`.
  - Explicit origin CORS configuration (trailing slashes stripped, wildcard `*` excluded, `allowCredentials = true`).
  - Public endpoints limited to `/`, `/api/health`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/register/*`, and `/api/auth/forgot/*`.
  - Unauthenticated or expired requests receive structured JSON `401 Unauthorized` payloads (indicating 24-hour expiry when applicable).
- **[AuthController.java](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/backend/src/main/java/com/lockin/controller/AuthController.java)** & **[AuthService.java](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/backend/src/main/java/com/lockin/service/AuthService.java)**:
  - **2-Step Registration**: `POST /api/auth/register/request-otp` checks duplicate email (`409 Conflict`), hashes pending password, generates a 6-digit OTP via [OtpService.java](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/backend/src/main/java/com/lockin/service/OtpService.java), and sends or dev-logs it via [MailService.java](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/backend/src/main/java/com/lockin/service/MailService.java) (if SMTP is not configured or `devMode=true`, returns `devOtp` cleanly without crashing). `POST /api/auth/register/verify-otp` activates the account, seeds workspace via [SampleDataFactory.java](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/backend/src/main/java/com/lockin/service/SampleDataFactory.java), and sets the `HttpOnly` cookie.
  - **Strict Non-Sliding 24h Sessions**: [SessionService.java](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/backend/src/main/java/com/lockin/service/SessionService.java) sets `expiresAt = now + 24h` once on login/creation and never extends it on reads (`SessionAuthenticationFilter` deletes expired sessions on lookup). `@EnableScheduling` on `LockInApplication` runs periodic cleanup.
  - **Password Reset & Change**: Reset password revokes **all** sessions across all devices; authenticated change password verifies current password, revokes other devices, and rotates a fresh 24h session on the current device.

### 2.4 Real-Time Workspace Persistence, Push Stream & Health
- **[WorkspaceController.java](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/backend/src/main/java/com/lockin/controller/WorkspaceController.java)** & **[WorkspaceService.java](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/backend/src/main/java/com/lockin/service/WorkspaceService.java)**:
  - `GET /api/workspace` (`Cache-Control: no-store`) loads the user's JSONB workspace + `updatedAt`.
  - `PUT /api/workspace` saves JSONB immediately via `saveAndFlush`, stamps `updatedAt`, and calls `SyncStreamService.broadcastWorkspaceUpdated(...)`.
- **[SampleDataFactory.java](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/backend/src/main/java/com/lockin/service/SampleDataFactory.java)**: Generates initial sample habits & challenges (each stamped with `createdDate`) when `seedDemoData=true`, `schemaVersion: 4`.
- **[SyncController.java](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/backend/src/main/java/com/lockin/controller/SyncController.java)** & **[SyncStreamService.java](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/backend/src/main/java/com/lockin/service/SyncStreamService.java)**: Exposes `GET /api/sync/stream` (`text/event-stream` with `X-Accel-Buffering: no`) to notify other open tabs/devices when `workspace-updated` fires.
- **[HealthController.java](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/backend/src/main/java/com/lockin/controller/HealthController.java)**: Exposes `GET /` and `GET /api/health` for Render container health checks.

---

## 3. Frontend Walkthrough (`React 18 · Vite · Tailwind CSS`)

### 3.1 API Layer & Immediate Real-Time CRUD Sync
```mermaid
sequenceDiagram
    participant User as User CRUD Action
    participant App as App.jsx setData/setTheme
    participant Ctrl as workspaceSync.js Controller
    participant API as PUT /api/workspace
    participant SSE as GET /api/sync/stream + Poll

    User->>App: Add / Edit / Toggle / Delete
    App->>Ctrl: markLocalChange(nextData, uiPrefs)
    Ctrl->>Ctrl: Increment localRevision
    Ctrl->>API: Immediate PUT (serialized queue)
    API-->>Ctrl: { savedAt } -> savedRevision = targetRevision
    API-->>SSE: Broadcast workspace-updated (excluding TAB_CLIENT_ID)
    SSE->>Ctrl: Other tabs pull() when localRevision == savedRevision
```

- **[apiClient.js](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/services/apiClient.js)**:
  - Normalizes `VITE_API_BASE_URL` (uses Vite `/api` proxy in dev via [vite.config.js](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/vite.config.js)).
  - Sends every request with `credentials: 'include'` and `cache: 'no-store'`.
  - Triggers `sessionExpiredHandler` immediately on `401` responses so the UI clears state and redirects to [AuthScreen.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/components/AuthScreen.jsx).
- **[workspaceSync.js](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/utils/workspaceSync.js)**:
  - `createWorkspaceSyncController` eliminates debounce drops by immediately executing a serialized `while (localRevision > savedRevision)` save loop on every local edit (`setData`, `setTheme`, `setVoicePref`, `saveCurrentAsDefault`).
  - Uses revision tracking (`revAtStart` + `pollCooldownMs`) so background 3-second polls, `focus`/`online` pulls, or SSE pushes never overwrite newer in-flight local edits.

### 3.2 Layout, Navigation & Whiteboard Sticky Notes UI
- **Fixed Desktop Shell & Scrollable Content** ([App.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/App.jsx), [Sidebar.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/components/Sidebar.jsx), [index.css](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/index.css)):
  - Desktop uses `lg:h-[100dvh] lg:overflow-hidden` so `<Sidebar />` fills 100% height (`h-full overflow-hidden`) with the top bar pinned cleanly and `<main ref={mainScrollRef}>` scrolling independently (`lg:overflow-y-auto app-scrollbar`), scrolling back to top on tab switch.
  - Mobile uses `overflow-x-clip` so [MobileHeader.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/components/MobileHeader.jsx) stays sticky at the top alongside the floating [MobileDock.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/components/MobileDock.jsx).
  - Manual cloud sync and copy/paste sync-code buttons are hidden/removed from the header/sidebar/data panel since DB sync happens automatically on every action (copy/paste code buttons commented in [DataSyncView.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/components/DataSyncView.jsx)).
- **Sticky Notes & Themes** ([StickyNoteCard.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/components/StickyNoteCard.jsx), [stickyTheme.js](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/utils/stickyTheme.js)):
  - Renders static pastel gradients in Light mode (`.wb-light-dotgrid`) and tinted glass cards in Dark mode (`.wb-dark-dotgrid`) with push-pin details, drag-and-drop columns (`Wall` / `Board`), confetti bursts (`canvas-confetti`), category tags (`Health`, `Work`, `Focus`, `Mindfulness`, `Learning`, `Lifestyle`), and a `Created <date>` pill.

### 3.3 Created-Date Lifecycle, Future/Past Guards, Efficiency & Points System
- **[dateUtils.js](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/utils/dateUtils.js)** & **[habitMetrics.js](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/utils/habitMetrics.js)**:
  - **Created Date (`createdDate`)**: Every new habit/task or challenge stores `createdDate = todayISO()`. Legacy items without `createdDate` backfill safely in [sampleData.js](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/utils/sampleData.js) (`normalizeUserData`) from earliest logged completion or `todayISO()`.
  - **Pre-Creation & Future Date Rules**:
    - Dates before `item.createdDate` are excluded from expected denominators in dashboard charts, heatmaps, and consistency/efficiency metrics so newly added tasks never retroactively lower historical efficiency.
    - Future dates (`> today`) are blocked across pickers (`max={today}` / `max={maxMonth}`), disabled Next-Day buttons, clamped 7-day strips, month/custom date ranges, and check-in/column-move handlers, while valid past dates (`createdDate <= date <= today`) remain editable.
  - **Task-Weighted Efficiency & Tracking Points**:
    - Efficiency measures `totalDone / totalScheduled` across active days `[createdDate .. today]`.
    - `calculatePointsSummary` awards `+10` per eligible habit check-in, `+15` per valid challenge check-in, `+20` Perfect Day bonus (`100%` of active tasks completed on a day), and `+50` per Trophy earned.
- **Screen Highlights**:
  - **[DashboardView.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/components/DashboardView.jsx)**: Hero ring + today points pill, **Efficiency** and **Tracking Points** KPI bento cards, 3-card Habits/Challenges/Combined breakdown row, **Completion Rhythm** chart (leaving pre-creation dates as gaps), **Focus Balance** bar chart (including `Work`), **Today's Pinned Rituals** (`Created <date>` + bounded efficiency), Consistency Levels, and 12-week heatmap.
  - **[ChecklistView.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/components/ChecklistView.jsx)**: Shows only items active on `selectedDate`, displays past-date and hidden-later-items notices, and supports Wall & 3-column Drag-and-Drop Board views.
  - **[ChallengesView.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/components/ChallengesView.jsx)** & **[AchievementsView.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/components/AchievementsView.jsx)**: Pinned timed challenges that promote to the Trophy Hall of Fame on completion with `Created` & `Completed` dates and `+50 pts` badge.
  - **[MatrixView.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/components/MatrixView.jsx)**: Multi-day grid showing `Created <date>`, non-clickable `·` cells prior to creation, bounded `Eff %`, streak, and tier.
  - **[HabitModal.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/components/HabitModal.jsx)** & **[ChallengeModal.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/components/ChallengeModal.jsx)**: Category selector (`Work` included) and Created Date tracking notice.

### 3.4 Reminders & LockIn AI Assistant
- **[RemindersView.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/components/RemindersView.jsx)**: Default in-app `HH:MM` alerts with browser notifications + audio chime (no forced external redirects; optional secondary Google Calendar & `.ics` exports).
- **[aiEngine.js](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/ai/aiEngine.js)**: Multilingual intent parser (`EN`, `HI`, `Hinglish`, `GU`, `ES`) supporting `pendingAIFlow` time/name clarifications, category inference (including `Work`), `createdDate` tagging, progress summaries (with efficiency & points), and Web Speech API voice input/TTS.

---

## 4. Verification & Run Commands

### Automated Test Suites in Repository
- **Frontend Unit Tests**:
  - [habitMetrics.test.mjs](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/tests/habitMetrics.test.mjs): Created-date efficiency isolation, future-date blocking, past-date entry math, tracking points calculation, challenge pace/completion, and legacy backfill.
  - [workspaceSync.test.mjs](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/tests/workspaceSync.test.mjs): Immediate push on local mutation, rapid-edit coalescing, stale background `GET` protection, and session reset behavior.
  - [aiEngine.test.mjs](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/tests/aiEngine.test.mjs): Multilingual time extraction, category inference, and sticky palette/tilt helpers.
- **Backend Integration & Unit Tests**:
  - [AuthFlowIntegrationTest.java](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/backend/src/test/java/com/lockin/AuthFlowIntegrationTest.java), [CookieHelperTest.java](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/backend/src/test/java/com/lockin/CookieHelperTest.java), [DatabaseUrlEnvironmentPostProcessorTest.java](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/backend/src/test/java/com/lockin/DatabaseUrlEnvironmentPostProcessorTest.java).

> [!NOTE]
> The automated test and build commands have **not** been executed after the latest edits in this IDE session because the session's command runner working directory remained bound to the pre-rename `cadence-ai-app` path.

Run the following commands inside `D:\Workspace\AI Workspace\lockin-ai-app` to verify and launch both apps locally:

```powershell
# 1. Frontend tests, production build & dev server
cd "D:\Workspace\AI Workspace\lockin-ai-app\frontend"
npm test
npm run build
npm run dev

# 2. Backend tests & Spring Boot local server
cd "D:\Workspace\AI Workspace\lockin-ai-app\backend"
.\mvnw.cmd test
.\mvnw.cmd spring-boot:run
```
