# LockIn — Date-Aware Created Date, Efficiency, Points & Date-Guard Implementation Plan

## Problem Statement

Currently, LockIn calculates consistency and dashboard percentages as if every habit existed for the entire history (e.g. all 30/84 days) and allows dates beyond today:
1. Adding a new task/habit today immediately lowers past consistency scores and charts because past days divide by the new total habit count (`data.habits.length`), even though that task did not exist yet.
2. **Month** and **Custom** ranges in the Dashboard, plus the 7-day strip and date pickers in the Checklist, allow future dates (`> today`), dragging monthly efficiency down with `0%` future days and permitting future check-ins.
3. Neither tasks/habits nor challenges visibly show their `createdDate`, and there is no dedicated **Tracking Points** system tied strictly to valid active check-ins (`createdDate <= date <= today`).

---

## Standard Industry Approach

Top productivity/habit systems follow a strict **Effective Active Window** lifecycle:

1. **Every Task/Habit & Challenge owns an immutable `createdDate` (`YYYY-MM-DD`)** recorded when added.
2. **Eligible Date Bounds**:
   - **Pre-Creation (`date < item.createdDate`)**: The item did not exist yet. It is excluded from that day's denominator/expectations in Dashboard metrics, Heatmaps, and Grid percentages, and cannot be checked off retroactively for dates before creation.
   - **Active Past & Today (`item.createdDate <= date <= today`)**: Past-date entries and today entries are **fully allowed** for check-ins, edits, and locking in.
   - **Future Dates (`date > today`)**: **Strictly blocked** across all date pickers, check-ins, bulk actions ("Lock All In"), challenge logs, and dashboard range calculations.
3. **True Task-Weighted Efficiency (%)** replaces penalized rolling denominators:
   $$\text{Efficiency \%} = \frac{\sum_{d \in [\text{windowStart} .. \min(\text{windowEnd}, \text{today})]} \text{CompletedEligible}(d)}{\sum_{d \in [\text{windowStart} .. \min(\text{windowEnd}, \text{today})]} \text{ScheduledEligible}(d)} \times 100$$
   - A habit created today has **1 eligible day** (not 30), so completing it today yields **100% Efficiency** instead of `3%`, and adding it today **never lowers** yesterday's or last week's score.
   - Days where zero tasks existed yet are excluded from averages and marked as inactive (`null` / neutral tile) in charts and heatmaps.
4. **Deterministic Tracking Points System** (computed directly from PostgreSQL workspace state — no extra schema drift or sync races):
   - **+10 pts** per completed eligible Habit / Task check-in (`createdDate <= date <= today`)
   - **+15 pts** per completed Challenge daily check-in (`effectiveStart <= date <= today`)
   - **+20 pts** Perfect Day bonus for any past/today date with ≥ 1 eligible task where **100%** of eligible tasks were completed
   - **+50 pts** Trophy Unlock bonus for each completed Challenge
   - Tracked in 3 places on Dashboard: **Total Tracked Points**, **Selected Range Points** (`earned / possible`), and **Today's Points**.

---

## Proposed Changes

### 1. Date & Metric Engines (Frontend Core)

- **Modify `[dateUtils.js](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/utils/dateUtils.js)`**
  - Add `isFutureDate(iso)`, `clampToToday(iso)`, and `capRangeEndToToday(endIso)`.
  - Update `getMonthDateRange(ym)` (defaulting to capping `end` at `todayISO()`) and `listDatesBetween(startIso, endIso)` so active chart/dashboard windows never include future dates `> today`.

- **Modify `[habitMetrics.js](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/utils/habitMetrics.js)`**
  - Add `getHabitCreatedDate(habit, logs)` and `getChallengeCreatedDate(challenge)` with safe fallback resolution.
  - Add `isHabitActiveOnDate(habit, iso, today)` and `getEligibleHabitsForDate(data, iso)` (`createdDate <= iso && iso <= today`).
  - Update `getDayDoneCount`, `getDayScheduledCount`, `getDayRate`, `getHabitRate`, `getHabitStreak`, `getHabitBestStreak`, and `getAvgRate` to evaluate **strictly over `[max(windowStart, createdDate) .. today]`**.
  - Add `getRangeEfficiency(data, dates)` returning `{ done, scheduled, efficiencyPct, activeDays }` using true task-weighted efficiency across eligible days only.
  - Add `calculatePointsSummary(data, activeDates, today)` returning all-time points, range points (`earned` / `maxPossible`), today's points (`earned` / `maxPossible`), and breakdown (`habitPoints`, `challengePoints`, `perfectDayBonusPoints`, `trophyBonusPoints`).

- **Modify `[sampleData.js](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/utils/sampleData.js)`**
  - Add explicit `createdDate` to all sample habits and sample challenges, ensuring demo logs only exist on dates `>= createdDate`.
  - Update `normalizeUserData(raw)` so legacy stored habits without `createdDate` deterministically backfill `createdDate` from their earliest completed log date (or `todayISO()` if never logged), and legacy challenges backfill `createdDate` from `c.createdDate || c.startDate || todayISO()`.

---

### 2. Backend Starter Data Consistency

- **Modify `[SampleDataFactory.java](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/backend/src/main/java/com/lockin/service/SampleDataFactory.java)`**
  - Include `createdDate` on generated sample habits (`today.minusDays(89)`) and challenges (`startDate`), keeping backend-seeded demo workspaces aligned with the frontend model.
  - Note: `[WorkspaceService.java](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/backend/src/main/java/com/lockin/service/WorkspaceService.java)` persists flexible JSONB payloads in PostgreSQL (`user_workspace`), so no SQL Flyway schema migration is needed.

---

### 3. State Mutation Guards & Real-Time Sync Integration

- **Modify `[App.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/App.jsx)`**
  - Attach `createdDate: todayISO()` when creating any new habit (`handleSaveHabit`) or challenge (`addChallengeDirect`).
  - Guard all check-in actions (`toggleHabit`, `toggleChallengeCheckIn`, `moveItemColumn`, `markAllForDate`, `eraseSingleDayData`):
    - Reject `iso > todayISO()` with toast notification (*"Future day entries are locked until that day arrives"*).
    - Reject `iso < item.createdDate` with toast explaining the item's `createdDate`.
    - `markAllForDate(iso)` marks **only** habits eligible on `iso` (`createdDate <= iso`).
  - Clamp Dashboard Month / Custom Range selectors and Checklist `stripDates` so strips end at `<= today` and never select future dates.
  - Compute derived analytics (`consistencyRange`, `consistency30`, `weeklyNow`, `weeklyDelta`, `challengeAvgPct`, `pointsSummary`, `heatmapDays`, `trendData`, `categoryData`) using the new `habitMetrics.js` date-aware efficiency & points helpers.

- **Modify `[aiEngine.js](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/ai/aiEngine.js)`**
  - Add `createdDate: todayISOVal` when creating habits via LockIn AI (`confirmPendingFlow`).
  - Include tracked Efficiency % and Points in AI progress replies.

---

### 4. UI Updates (Created Date Display, Past-Day vs Future-Day UX, Efficiency & Points)

- **Modify `[DashboardView.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/components/DashboardView.jsx)`**
  - Clamp Month (`max={currentMonthISO()}`) and Custom Range date inputs (`max={today}`).
  - Update KPI Bento Grid & Breakdown Row:
    - Rename / clarify **Efficiency** (`efficiencyPct%` over scheduled tasks since each task's `createdDate`, showing `done / scheduled tasks`).
    - Add a **Tracking Points** card/metric displaying **Total Points** + **Range Points** + **Today's Points** (`+10/task`, `+15/challenge`, `+20 perfect day`, `+50 trophy`).
  - Show `Created <date>` and bounded efficiency % in **Today's Pinned Rituals**.
  - Update **Completion Rhythm** chart to treat days before any task existed as `null` (`N/A` gap, `connectNulls={false}`) and display `done / scheduled` in tooltip.
  - Update **12-Week Heatmap** tooltips/tiles to distinguish *"No tasks active yet"* from `0%`.

- **Modify `[ChecklistView.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/components/ChecklistView.jsx)`**
  - Add `max={today}` to `<input type="date">` and disable the `Next Day (>)` button when `selectedDate >= today`.
  - Clamp the 7-day date strip so future days past `today` are never shown/clickable; past days remain clickable for retroactive entries.
  - Filter `allBoardItems` on `selectedDate` to only show habits/challenges where `createdDate <= selectedDate` (and add a subtle banner when tasks created after `selectedDate` are excluded, keeping past-date efficiency fair).

- **Modify `[StickyNoteCard.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/components/StickyNoteCard.jsx)`**
  - Display a clean **`Created <date>`** badge (e.g. `📅 Created Dec 25`) on both Daily Habit and Timed Challenge sticky notes, alongside their since-creation Efficiency %.

- **Modify `[ChallengesView.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/components/ChallengesView.jsx)`, `[AchievementsView.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/components/AchievementsView.jsx)`, `[MatrixView.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/components/MatrixView.jsx)`, and `[DataSyncView.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/components/DataSyncView.jsx)`**
  - **Challenges / Achievements**: Display `Created <date>` (and completed date for trophies), plus challenge efficiency & points earned.
  - **MatrixView (Grid)**: Display `Created <date>` beneath habit titles; render non-clickable neutral `·` cells for dates before `habit.createdDate` (*"Not created yet"*), and show bounded since-creation Efficiency %.
  - **DataSyncView**: Show `Created <date>` and bounded Efficiency % on habit cards.

- **Modify `[HabitModal.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/components/HabitModal.jsx)` & `[ChallengeModal.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/components/ChallengeModal.jsx)`**
  - Show a read-only `Created Date` indicator banner (`Created Today · Dec 25, 2026` when adding; `Created <date>` when editing) clarifying that tracking, efficiency, and points start from this date.

---

### 5. Proper Full-Height Fixed Sidebar & Independent Scrollable Content Layout

- **Root Cause Fixed**: `[App.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/App.jsx)` currently uses `overflow-x-hidden` on the outer page wrapper with `min-h-dvh`, which breaks CSS `position: sticky` on `[Sidebar.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/components/Sidebar.jsx)` and `[MobileHeader.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/components/MobileHeader.jsx)` — causing the sidebar to scroll away and leave blank space at the bottom left when scrolling down long dashboard pages.
- **Modify `[App.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/App.jsx)`**
  - Use a fixed viewport app-shell on desktop (`lg:h-[100dvh] lg:overflow-hidden`) and `overflow-x-clip` on mobile (`< 1024px`) so mobile sticky header (`sticky top-0`) stays pinned without clipping errors.
  - Lock the inner flex wrapper to `lg:h-full lg:overflow-hidden` and keep the right column (`flex-1 flex flex-col min-w-0 lg:h-full lg:overflow-hidden`) holding:
    - Fixed top header (`[MobileHeader.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/components/MobileHeader.jsx)` with `shrink-0`)
    - Independently scrollable main viewport (`<main ref={mainScrollRef}>` with `flex-1 lg:overflow-y-auto overflow-x-clip`) wrapping the centered `max-w-6xl` content container so long pages scroll smoothly inside the right content panel while the sidebar stays pinned full-height edge-to-edge.
  - Automatically scroll `mainScrollRef` to top (`scrollTo({ top: 0 })`) on tab switches (`activeTab`) so changing tabs starts cleanly at the top.
- **Modify `[Sidebar.jsx](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/components/Sidebar.jsx)`**
  - Upgrade `<aside>` to full viewport height inside the fixed desktop shell (`hidden lg:flex flex-col w-[264px] shrink-0 h-full border-r p-5 overflow-hidden`), keeping the LockIn header pinned at the top, navigation links scrollable (`flex-1 overflow-y-auto pr-1`) for shorter viewports, and **LockIn AI Studio** + **User Profile / Session / Password / Logout** card anchored cleanly at the bottom without ever detaching or leaving empty space below.
- **Modify `[index.css](file:///d:/Workspace/AI%20Workspace/lockin-ai-app/frontend/src/index.css)`**
  - Add sleek, theme-compatible thin custom scrollbar styling (`.app-scrollbar`) for the scrollable desktop `<main>` content area and sidebar nav.

---

## Verification Plan

### Automated Unit Tests
- Add `frontend/tests/habitMetrics.test.mjs` covering:
  1. Adding a new habit today (`createdDate = today`) does **not** alter yesterday's or 30-day historical efficiency (`efficiencyPct`) before `createdDate`.
  2. Habits created today start at `100%` (if done today) or `0%` over `1` eligible day (not `1/30`).
  3. Future date check-ins and future range days (`> today`) are excluded from efficiency and points; valid past date entries (`createdDate <= d <= today`) update efficiency and points immediately.
  4. `calculatePointsSummary` accurately computes habit points (`+10`), challenge check-in points (`+15`), trophy bonuses (`+50`), and perfect day bonuses (`+20`).
  5. `normalizeUserData` accurately backfills `createdDate` on legacy habits and challenges.
- Re-run existing `frontend/tests/aiEngine.test.mjs` and `frontend/tests/workspaceSync.test.mjs` (`npm test`).
- Run `npm run build` (`vite build`) in `frontend/`.
- Update and run `backend` tests (`mvn test` including verifying `SampleDataFactory` includes `createdDate`).

### Manual Verification Flow
1. Create a brand-new task today -> verify its sticky note shows `Created Dec 25`, Dashboard Efficiency does **not** drop on past days (Dec 1–24), and only today includes it.
2. Navigate Checklist to tomorrow -> verify future date entry is blocked; navigate to yesterday -> verify past tasks created `<= yesterday` can be marked Done/Pending cleanly and Points + Efficiency update live in PostgreSQL.
3. Scroll down on Desktop Overview / Checklist / Data & Sync -> verify the left sidebar stays locked full-height from top to bottom (no blank gap at bottom-left, brand/profile anchored), the top bar stays fixed, and the right main area scrolls smoothly inside the viewport height.
