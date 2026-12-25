import { inferCategoryAndIcon } from './aiEngine';
import {
  CATEGORIES,
  CATEGORY_COLORS,
  isHabitCompleted,
  getHabitCreatedDate,
  getChallengeCreatedDate,
} from '../utils/habitMetrics';
import {
  addDays,
  clampToToday,
  formatShort,
  formatTime12,
  fromISO,
  isFutureDate,
  todayISO,
} from '../utils/dateUtils';
import { isTaskCompletedOnDate } from '../utils/taskUtils';

const VALID_TABS = new Set([
  'dashboard',
  'checklist',
  'tasks',
  'challenges',
  'reminders',
  'achievements',
  'matrix',
  'habits',
]);

const TAB_LABELS = {
  dashboard: 'Overview',
  checklist: 'Checklist',
  tasks: 'Tasks',
  challenges: 'Challenges',
  reminders: 'Reminders',
  achievements: 'Trophies',
  matrix: 'Habit Grid',
  habits: 'Data & Sync',
};

const VALID_TIMES = new Set(['Morning', 'Afternoon', 'Evening', 'Anytime']);
const VALID_TASK_FREQS = new Set(['once', 'daily', 'dates', 'range', 'weekly', 'monthly']);
const VALID_CHALLENGE_UNITS = new Set(['day', 'week', 'month']);

/**
 * Validates and normalizes an HH:MM 24-hour reminder string.
 */
export function normalizeReminderTime(raw, fallback = '09:00') {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(trimmed);
  if (!match) return fallback;
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}

/**
 * Validates a YYYY-MM-DD date string against real calendar rollover.
 */
export function normalizeIsoDate(raw, fallback) {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return fallback;
  const d = fromISO(trimmed);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}` === trimmed ? trimmed : fallback;
}

function inferTimeSlotFromHHMM(hhmm) {
  const hour = Number(String(hhmm || '09:00').split(':')[0]);
  if (!Number.isFinite(hour)) return 'Morning';
  if (hour < 12) return 'Morning';
  if (hour < 17) return 'Afternoon';
  return 'Evening';
}

function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const nextDiag = prev[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + cost);
      diag = nextDiag;
    }
  }
  return prev[b.length];
}

function tokenizeWords(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function computeSimilarityScore(queryRaw, labelRaw) {
  const q = String(queryRaw || '').trim().toLowerCase();
  const label = String(labelRaw || '').trim().toLowerCase();
  if (!q || !label) return 0;
  if (q === label) return 100;

  if (label.includes(q)) {
    const ratio = q.length / label.length;
    return ratio >= 0.45 ? 88 : 74;
  }
  if (q.includes(label) && label.length >= 3) {
    return 82;
  }

  const qWords = tokenizeWords(q);
  const lWords = tokenizeWords(label);
  if (!qWords.length || !lWords.length) return 0;

  let bestWordScore = 0;
  let overlapCount = 0;
  for (const qw of qWords) {
    let wordBest = 0;
    for (const lw of lWords) {
      if (qw === lw) {
        wordBest = 1;
      } else if (lw.includes(qw) || qw.includes(lw)) {
        wordBest = Math.max(wordBest, 0.8);
      } else if (qw.length >= 3 && lw.length >= 3) {
        const dist = levenshtein(qw, lw);
        const maxLen = Math.max(qw.length, lw.length);
        const sim = 1 - dist / maxLen;
        if (sim >= 0.5) {
          wordBest = Math.max(wordBest, sim * 0.78);
        }
      }
    }
    if (wordBest >= 0.5) overlapCount += wordBest;
    bestWordScore = Math.max(bestWordScore, wordBest);
  }

  const avgOverlap = overlapCount / Math.max(qWords.length, 1);
  const fullDistRatio = 1 - levenshtein(q, label) / Math.max(q.length, label.length);
  const combined = Math.max(avgOverlap * 68, bestWordScore * 64, fullDistRatio * 68);
  return Math.round(combined);
}

/**
 * Finds ranked similar matches (`exact` | `clear` | `ambiguous` | `fuzzy` | `none`)
 * so partial queries or typos can ask the user to confirm instead of guessing wrong.
 */
export function findSimilarMatches(items, { id, name }, key = 'name') {
  const list = Array.isArray(items) ? items : [];
  if (id) {
    const byId = list.find((item) => item?.id === id);
    if (byId) {
      return {
        status: 'exact',
        match: byId,
        candidates: [{ item: byId, label: String(byId[key] || ''), score: 100 }],
      };
    }
  }

  const needle = String(name || '').trim();
  if (!needle) {
    return { status: 'none', match: null, candidates: [] };
  }

  const scored = list
    .map((item) => {
      const label = String(item?.[key] || '').trim();
      return { item, label, score: computeSimilarityScore(needle, label) };
    })
    .filter((entry) => entry.score >= 34)
    .sort((a, b) => b.score - a.score || a.label.length - b.label.length);

  if (scored.length === 0) {
    return { status: 'none', match: null, candidates: [] };
  }

  const top = scored[0];
  if (top.score === 100) {
    return { status: 'exact', match: top.item, candidates: [top] };
  }

  const closeSecond = scored[1] && top.score - scored[1].score < 16 && scored[1].score >= 45;
  if (closeSecond) {
    return { status: 'ambiguous', match: null, candidates: scored.slice(0, 4) };
  }

  if (top.score >= 72) {
    return { status: 'clear', match: top.item, candidates: [top] };
  }

  return { status: 'fuzzy', match: null, candidates: scored.slice(0, 3) };
}

/**
 * Simple helper retained for backward compatibility when exact/best match is desired.
 */
export function findBestMatch(items, target, key = 'name') {
  const result = findSimilarMatches(items, target, key);
  return result.match || result.candidates[0]?.item || null;
}

/**
 * Builds an intent-scoped, minimal workspace context for /api/ai/chat
 * so simple greetings or creation commands never transmit extra unused user data.
 */
export function buildAiAppContext({
  messageText = '',
  history = [],
  data,
  todayISOVal,
  todayDone,
  todayTotal,
  todayPct,
  completedChallengesCount,
  challengeAvgPct,
  combinedProgressPct,
  activeTab,
  totalPoints,
  todayPoints,
}) {
  const t = todayISOVal || todayISO();
  const recentText = [
    messageText,
    ...(Array.isArray(history) ? history.slice(-2).map((h) => h?.text || '') : []),
  ]
    .join(' ')
    .trim()
    .toLowerCase();

  const ctx = { activeTab };

  const wantsProgress = /\b(progress|score|point|pts|efficien|streak|summary|stat|status|how am i|doing|overview|report|left|remaining|pending|completed today)\b/.test(
    recentText
  );
  if (wantsProgress) {
    ctx.progress = {
      todayDone,
      todayTotal,
      todayPct,
      completedChallengesCount,
      challengeAvgPct,
      combinedProgressPct,
      totalPoints,
      todayPoints,
    };
  }

  const referencesExistingItems = /\b(complete|finish|done|check|uncheck|undo|mark|delete|remove|drop|erase|my habit|my task|my challenge|which|list|show|what|active|pending|all habit|all task|all challenge|similar)\b/.test(
    recentText
  );
  const explicitDemoOnly = /\b(demo|sample)\b/.test(recentText) && /\b(restore|load|reset|experience|try)\b/.test(recentText);

  if (referencesExistingItems && !explicitDemoOnly) {
    const mentionsSpecificType = /\b(habit|task|todo|to-do|challenge|sprint|trophy|trophies)\b/.test(recentText);

    if (!mentionsSpecificType || /\b(habit|all)\b/.test(recentText)) {
      const habitItems = (data?.habits || []).slice(0, 25).map((h) => ({
        name: h.name,
        doneToday: isHabitCompleted(data, h.id, t),
      }));
      if (habitItems.length > 0) ctx.habits = habitItems;
    }

    if (!mentionsSpecificType || /\b(task|todo|to-do|all)\b/.test(recentText)) {
      const taskItems = (data?.tasks || []).slice(0, 25).map((tk) => ({
        title: tk.title,
        doneToday: isTaskCompletedOnDate(tk, t),
      }));
      if (taskItems.length > 0) ctx.tasks = taskItems;
    }

    if (!mentionsSpecificType || /\b(challenge|sprint|trophy|trophies|all)\b/.test(recentText)) {
      const activeChallengeItems = (data?.challenges || [])
        .filter((c) => c.status !== 'completed')
        .slice(0, 15)
        .map((c) => ({
          title: c.title,
          doneDays: (c.completedDates || []).length,
          totalDays: c.totalDays,
          doneToday: (c.completedDates || []).includes(t),
        }));
      if (activeChallengeItems.length > 0) ctx.challenges = activeChallengeItems;
    }
  }

  if (/\b(reminder|alert|notify|notification|check-in time|checkin time)\b/.test(recentText)) {
    ctx.dailyCheckInTime = data?.reminderSettings?.dailyCheckInTime || '20:00';
  }

  return ctx;
}

function buildSimilarClarificationResponse(kindLabel, candidates) {
  const names = candidates.map((c) => `"${c.label}"`).join(', ');
  return {
    executed: false,
    badge: null,
    overrideReply: `I found similar ${kindLabel}(s): ${names}. Which one did you want to update?`,
    quickReplies: candidates.slice(0, 3).map((c) => ({
      label: `Mark "${c.label}" done`,
      prompt: `Mark ${kindLabel} "${c.label}" as done`,
      style: 'primary',
    })),
  };
}

/**
 * Executes a structured action returned by the backend AI service against LockIn state.
 * Strictly allows creating & marking status complete/done, strictly forbids deleting items,
 * and requires confirmation before restoring demo data.
 */
export function executeAiAction({
  actionType,
  actionPayload = {},
  data,
  setData,
  setTheme,
  setVoicePref,
  setActiveTab,
  setSelectedDate,
  todayISOVal,
  toggleHabit,
  markAllForDate,
  addChallengeDirect,
  toggleChallengeCheckIn,
  toggleTask,
  pullFromCloud,
  restoreDemoDataDirect,
  requestResetDemo,
  requestLogout,
  showToast,
}) {
  const type = String(actionType || 'NONE').toUpperCase();
  const payload = actionPayload && typeof actionPayload === 'object' ? actionPayload : {};
  const t = todayISOVal || todayISO();

  if (type === 'NONE' || type === 'ASK_CLARIFICATION') {
    return { executed: false, badge: null };
  }

  // Strictly forbid deletion via AI (even if emitted by a model) and point out similar matches for manual removal
  if (type === 'DELETE_HABIT' || type === 'DELETE_TASK' || type === 'DELETE_CHALLENGE') {
    const queryName = payload.taskTitle || payload.habitName || payload.challengeTitle || payload.title || payload.name || '';
    const isTask = type === 'DELETE_TASK';
    const isHabit = type === 'DELETE_HABIT';
    const pool = isTask ? data?.tasks : isHabit ? data?.habits : data?.challenges;
    const key = isHabit ? 'name' : 'title';
    const tab = isTask ? 'tasks' : isHabit ? 'checklist' : 'challenges';
    const similar = queryName ? findSimilarMatches(pool, { name: queryName }, key) : { candidates: [] };
    const similarNote =
      similar.candidates.length > 0
        ? ` Found similar item(s) in your list: ${similar.candidates.map((c) => `"${c.label}"`).join(', ')}. You can delete them manually in the ${TAB_LABELS[tab]} tab.`
        : '';

    return {
      executed: false,
      badge: 'Delete disabled',
      overrideReply: `No — I do not have permission to delete habits, tasks, or challenges.${similarNote}`,
      quickReplies: [
        {
          label: `Open ${TAB_LABELS[tab]}`,
          prompt: `Open ${tab}`,
          style: 'secondary',
        },
      ],
    };
  }

  if (type === 'RESTORE_DEMO_DATA') {
    if (payload.confirmed === true) {
      if (restoreDemoDataDirect) {
        restoreDemoDataDirect();
      } else {
        requestResetDemo?.();
      }
      return { executed: true, badge: 'Demo data restored' };
    }
    if (requestResetDemo) {
      requestResetDemo();
      return {
        executed: false,
        badge: 'Confirmation required',
        overrideReply:
          'Please confirm in the dialog whether you want to erase all your current data and restore the starter demo data.',
      };
    }
    return {
      executed: false,
      badge: 'Confirmation required',
      overrideReply:
        'Restoring demo data will permanently erase all your current habits, tasks, logs, challenges, and trophies. Would you like to continue?',
      quickReplies: [
        {
          label: 'Confirm Restore Demo Data',
          prompt: 'Yes, I confirm erasing my current data and restoring demo data',
          style: 'primary',
        },
        {
          label: 'Cancel',
          prompt: 'Cancel restoring demo data',
          style: 'ghost',
        },
      ],
    };
  }

  if (type === 'ADD_HABIT') {
    const name = String(payload.name || payload.habitName || payload.title || '').trim();
    if (!name) return { executed: false, badge: null };

    const inferred = inferCategoryAndIcon(name);
    const category = CATEGORIES.includes(payload.category) ? payload.category : inferred.category;
    const reminderTime = normalizeReminderTime(payload.reminderTime, '09:00');
    const time = VALID_TIMES.has(payload.timeOfDay) ? payload.timeOfDay : inferTimeSlotFromHHMM(reminderTime);
    const icon = payload.icon && String(payload.icon).trim() ? String(payload.icon).trim() : inferred.icon;
    const createdDate = clampToToday(normalizeIsoDate(payload.createdDate || payload.date, t), t);
    const newHabit = {
      id: 'h_' + Date.now(),
      name,
      category,
      time,
      icon,
      color: CATEGORY_COLORS[category] || '#6366f1',
      reminderTime,
      reminderEnabled: true,
      note: String(payload.note || '').trim(),
      createdDate,
    };

    setData((prev) => ({
      ...prev,
      habits: [...(prev.habits || []), newHabit],
    }));
    showToast?.(`Habit added: ${name} (${formatTime12(reminderTime)})`, 'success');
    return { executed: true, badge: `Habit added · ${formatTime12(reminderTime)}` };
  }

  if (type === 'COMPLETE_HABIT' || type === 'UNCOMPLETE_HABIT') {
    const matchRes = findSimilarMatches(
      data?.habits,
      { id: payload.habitId, name: payload.habitName || payload.name || payload.title },
      'name'
    );
    if (matchRes.status === 'ambiguous' || matchRes.status === 'fuzzy') {
      return buildSimilarClarificationResponse('habit', matchRes.candidates);
    }
    const habit = matchRes.match;
    if (!habit) {
      return {
        executed: false,
        badge: null,
        overrideReply: 'I could not find a matching habit in your list. Check your habit names or try again.',
      };
    }
    const targetDate = normalizeIsoDate(payload.date, t);
    if (isFutureDate(targetDate, t)) {
      return {
        executed: false,
        badge: null,
        overrideReply: 'Future dates are locked in LockIn — you can only log habits for today or past dates.',
      };
    }
    const created = getHabitCreatedDate(habit, data?.logs, t);
    if (targetDate < created) {
      return {
        executed: false,
        badge: null,
        overrideReply: `"${habit.name}" starts on ${formatShort(created)}, so dates before its created date cannot be updated.`,
      };
    }

    const doneAlready = isHabitCompleted(data, habit.id, targetDate);
    if (type === 'COMPLETE_HABIT') {
      if (!doneAlready) toggleHabit?.(habit.id, targetDate);
      return { executed: true, badge: `Completed · ${habit.name}` };
    }
    if (doneAlready) toggleHabit?.(habit.id, targetDate);
    return { executed: true, badge: `Unmarked · ${habit.name}` };
  }

  if (type === 'COMPLETE_ALL_HABITS') {
    const targetDate = normalizeIsoDate(payload.date, t);
    if (isFutureDate(targetDate, t)) {
      return {
        executed: false,
        badge: null,
        overrideReply: 'Future dates are locked in LockIn — I can only lock in today or past dates.',
      };
    }
    markAllForDate?.(targetDate);
    return {
      executed: true,
      badge: `Locked in · ${targetDate === t ? 'Today' : formatShort(targetDate)}`,
    };
  }

  if (type === 'ADD_TASK') {
    const title = String(payload.title || payload.taskTitle || payload.name || '').trim();
    if (!title) return { executed: false, badge: null };

    const inferred = inferCategoryAndIcon(title);
    const category = CATEGORIES.includes(payload.category)
      ? payload.category
      : inferred.category === 'Lifestyle'
      ? 'Work'
      : inferred.category;
    const icon = payload.icon && String(payload.icon).trim() ? String(payload.icon).trim() : inferred.icon;
    const frequency = VALID_TASK_FREQS.has(payload.frequency) ? payload.frequency : 'once';

    const dueDate = normalizeIsoDate(payload.dueDate || payload.date, t);
    let startDate = frequency === 'once' ? dueDate : normalizeIsoDate(payload.startDate || payload.date, t);
    let endDate = frequency === 'range' ? normalizeIsoDate(payload.endDate, addDays(startDate, 6)) : startDate;
    if (frequency === 'range' && startDate > endDate) {
      const tmp = startDate;
      startDate = endDate;
      endDate = tmp;
    }

    const validCustom = Array.isArray(payload.customDates)
      ? [...new Set(payload.customDates.map((d) => normalizeIsoDate(d, null)).filter(Boolean))].sort()
      : [];
    const customDates = validCustom.length > 0 ? validCustom : [dueDate];

    const anchorDate = fromISO(startDate);
    const validWeekDays = Array.isArray(payload.weekDays)
      ? [...new Set(payload.weekDays.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort()
      : [];
    const weekDays = validWeekDays.length > 0 ? validWeekDays : [anchorDate.getDay()];

    const parsedMonthDay = Number(payload.monthDay);
    const monthDay = Number.isInteger(parsedMonthDay)
      ? Math.min(31, Math.max(1, parsedMonthDay))
      : anchorDate.getDate();

    const reminderTime = normalizeReminderTime(payload.reminderTime, '10:00');
    const createdTask = {
      id: 't_' + Date.now(),
      title,
      category,
      icon,
      color: CATEGORY_COLORS[category] || '#3b82f6',
      frequency,
      dueDate,
      startDate,
      endDate,
      customDates,
      weekDays,
      monthDay,
      reminderTime,
      note: String(payload.note || '').trim(),
      completedDates: [],
      reminderEnabled: true,
      createdDate: t,
    };

    setData((prev) => ({
      ...prev,
      tasks: [createdTask, ...(prev.tasks || [])],
    }));
    showToast?.(`Task added: ${title}`, 'success');
    return { executed: true, badge: `Task added · ${frequency}` };
  }

  if (type === 'COMPLETE_TASK') {
    const matchRes = findSimilarMatches(
      data?.tasks,
      { id: payload.taskId, name: payload.taskTitle || payload.title || payload.name },
      'title'
    );
    if (matchRes.status === 'ambiguous' || matchRes.status === 'fuzzy') {
      return buildSimilarClarificationResponse('task', matchRes.candidates);
    }
    const task = matchRes.match;
    if (!task) {
      return { executed: false, badge: null, overrideReply: 'Could not find a matching task.' };
    }
    const targetDate = task.frequency === 'once' && task.dueDate ? task.dueDate : normalizeIsoDate(payload.date, t);
    if (isFutureDate(targetDate, t)) {
      return {
        executed: false,
        badge: null,
        overrideReply: 'Future task dates are locked until that day arrives.',
      };
    }
    if (!isTaskCompletedOnDate(task, targetDate)) {
      toggleTask?.(task.id, targetDate);
    }
    return { executed: true, badge: `Task done · ${task.title}` };
  }

  if (type === 'ADD_CHALLENGE') {
    const title = String(payload.title || payload.challengeTitle || payload.name || '').trim();
    if (!title) return { executed: false, badge: null };

    const inferred = inferCategoryAndIcon(title);
    const category = CATEGORIES.includes(payload.category) ? payload.category : inferred.category;
    const icon = payload.icon && String(payload.icon).trim() ? String(payload.icon).trim() : inferred.icon;
    const durationUnit = VALID_CHALLENGE_UNITS.has(payload.durationUnit) ? payload.durationUnit : 'day';
    const rawCount = Number(payload.durationCount);
    const durationCount = Number.isFinite(rawCount) ? Math.max(1, Math.min(365, Math.round(rawCount))) : 7;
    const createdDate = clampToToday(normalizeIsoDate(payload.createdDate || payload.date, t), t);
    const reminderTime = normalizeReminderTime(payload.reminderTime, '09:00');

    addChallengeDirect?.({
      title,
      category,
      icon,
      durationCount,
      durationUnit,
      reminderTime,
      note: String(payload.note || '').trim(),
      createdDate,
    });
    return { executed: true, badge: `Challenge · ${durationCount} ${durationUnit}` };
  }

  if (type === 'CHECKIN_CHALLENGE') {
    const matchRes = findSimilarMatches(
      data?.challenges,
      { id: payload.challengeId, name: payload.challengeTitle || payload.title || payload.name },
      'title'
    );
    if (matchRes.status === 'ambiguous' || matchRes.status === 'fuzzy') {
      return buildSimilarClarificationResponse('challenge', matchRes.candidates);
    }
    const ch = matchRes.match;
    if (!ch) {
      return { executed: false, badge: null, overrideReply: 'Could not find a matching challenge.' };
    }
    const targetDate = normalizeIsoDate(payload.date, t);
    if (isFutureDate(targetDate, t)) {
      return {
        executed: false,
        badge: null,
        overrideReply: 'Future dates are locked in LockIn.',
      };
    }
    const created = getChallengeCreatedDate(ch, t);
    if (targetDate < created) {
      return {
        executed: false,
        badge: null,
        overrideReply: `"${ch.title}" starts on ${formatShort(created)}, so dates before its start date cannot be checked in.`,
      };
    }
    if (!(ch.completedDates || []).includes(targetDate)) {
      toggleChallengeCheckIn?.(ch.id, targetDate);
    }
    return { executed: true, badge: `Checked in · ${ch.title}` };
  }

  if (type === 'SET_DAILY_REMINDER') {
    const reminderTime = normalizeReminderTime(payload.reminderTime, null);
    if (!reminderTime) return { executed: false, badge: null };
    setData((prev) => ({
      ...prev,
      reminderSettings: {
        ...(prev.reminderSettings || {}),
        enabled: true,
        dailyCheckInTime: reminderTime,
      },
    }));
    showToast?.(`Daily check-in alert updated to ${formatTime12(reminderTime)}`, 'success');
    return { executed: true, badge: `Daily alert · ${formatTime12(reminderTime)}` };
  }

  if (type === 'NAVIGATE') {
    const tab = String(payload.tab || '').trim().toLowerCase();
    if (!VALID_TABS.has(tab)) return { executed: false, badge: null };
    setActiveTab?.(tab);
    if (payload.date && tab === 'checklist') {
      const targetDate = clampToToday(normalizeIsoDate(payload.date, t), t);
      setSelectedDate?.(targetDate);
    }
    return { executed: true, badge: `Opened ${TAB_LABELS[tab] || tab}` };
  }

  if (type === 'SET_THEME') {
    const nextTheme = payload.theme === 'dark' ? 'dark' : payload.theme === 'light' ? 'light' : null;
    if (!nextTheme) return { executed: false, badge: null };
    setTheme?.(nextTheme);
    showToast?.(`Switched to ${nextTheme === 'dark' ? 'Dark' : 'Light'} mode`, 'info');
    return { executed: true, badge: `${nextTheme === 'dark' ? 'Dark' : 'Light'} mode` };
  }

  if (type === 'SET_VOICE') {
    const updates = {};
    if (payload.gender === 'male' || payload.gender === 'female') {
      updates.gender = payload.gender;
    }
    if (typeof payload.autoSpeak === 'boolean') {
      updates.autoSpeak = payload.autoSpeak;
    }
    if (Object.keys(updates).length === 0) return { executed: false, badge: null };
    setVoicePref?.((prev) => ({ ...prev, ...updates }));
    return { executed: true, badge: 'Voice updated' };
  }

  if (type === 'SYNC_DB') {
    pullFromCloud?.(false);
    return { executed: true, badge: 'Synced PostgreSQL' };
  }

  if (type === 'LOGOUT') {
    requestLogout?.();
    return { executed: true, badge: 'Confirm logout' };
  }

  return { executed: false, badge: null };
}
