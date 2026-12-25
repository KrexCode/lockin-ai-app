import { addDays, daysBetweenInclusive, isValidISODate, todayISO } from './dateUtils.js';

export const POINTS_CONFIG = {
  HABIT_CHECKIN: 10,
  CHALLENGE_CHECKIN: 15,
  PERFECT_DAY_BONUS: 20,
  TROPHY_BONUS: 50,
};

export const CONSISTENCY_TIERS = [
  {
    name: 'Master',
    min: 90,
    max: 100,
    emoji: '👑',
    color: '#10b981',
    gradient: 'from-emerald-400 to-teal-500',
    lightBg: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    darkBg: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25',
  },
  {
    name: 'Committed',
    min: 80,
    max: 89,
    emoji: '🔥',
    color: '#6366f1',
    gradient: 'from-indigo-400 to-violet-500',
    lightBg: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
    darkBg: 'bg-indigo-500/15 text-indigo-300 border-indigo-400/25',
  },
  {
    name: 'Steady',
    min: 65,
    max: 79,
    emoji: '⚡',
    color: '#0ea5e9',
    gradient: 'from-sky-400 to-cyan-500',
    lightBg: 'bg-sky-50 text-sky-700 border-sky-200/80',
    darkBg: 'bg-sky-500/15 text-sky-300 border-sky-400/25',
  },
  {
    name: 'Building',
    min: 40,
    max: 64,
    emoji: '🌱',
    color: '#f59e0b',
    gradient: 'from-amber-400 to-orange-500',
    lightBg: 'bg-amber-50 text-amber-700 border-amber-200/80',
    darkBg: 'bg-amber-500/15 text-amber-300 border-amber-400/25',
  },
  {
    name: 'Starter',
    min: 0,
    max: 39,
    emoji: '✨',
    color: '#64748b',
    gradient: 'from-slate-400 to-slate-500',
    lightBg: 'bg-slate-100 text-slate-600 border-slate-200',
    darkBg: 'bg-white/5 text-slate-300 border-white/10',
  },
];

export const CATEGORIES = ['Health', 'Work', 'Focus', 'Mindfulness', 'Learning', 'Lifestyle'];
export const TIMES = ['Morning', 'Afternoon', 'Evening', 'Anytime'];
export const ICONS = ['💧', '🏃', '🎯', '💼', '📚', '🧘', '✍️', '🌙', '🥗', '💻', '🎸', '🚶', '🧠'];
export const ACCENTS = [
  { label: 'Indigo', value: '#6366f1' },
  { label: 'Emerald', value: '#10b981' },
  { label: 'Sky', value: '#0ea5e9' },
  { label: 'Violet', value: '#8b5cf6' },
  { label: 'Amber', value: '#f59e0b' },
  { label: 'Rose', value: '#f43f5e' },
];
export const CATEGORY_COLORS = {
  Health: '#10b981',
  Work: '#3b82f6',
  Focus: '#6366f1',
  Mindfulness: '#a855f7',
  Learning: '#0ea5e9',
  Lifestyle: '#f59e0b',
};

export function getTier(rate) {
  return CONSISTENCY_TIERS.find((t) => rate >= t.min) || CONSISTENCY_TIERS[CONSISTENCY_TIERS.length - 1];
}

export function getNextTier(rate) {
  const asc = [...CONSISTENCY_TIERS].reverse();
  return asc.find((t) => t.min > rate) || null;
}

export function getHabitCreatedDate(habit, logs = {}, fallbackDate = todayISO()) {
  if (isValidISODate(habit?.createdDate)) {
    return habit.createdDate > fallbackDate ? fallbackDate : habit.createdDate;
  }
  if (habit?.id && logs && typeof logs === 'object') {
    const loggedDates = Object.keys(logs)
      .filter((d) => isValidISODate(d) && d <= fallbackDate && Array.isArray(logs[d]) && logs[d].includes(habit.id))
      .sort();
    if (loggedDates.length > 0) {
      return loggedDates[0];
    }
  }
  return fallbackDate;
}

export function getChallengeCreatedDate(challenge, fallbackDate = todayISO()) {
  const candidate = isValidISODate(challenge?.createdDate)
    ? challenge.createdDate
    : isValidISODate(challenge?.startDate)
    ? challenge.startDate
    : fallbackDate;
  return candidate > fallbackDate ? fallbackDate : candidate;
}

export function isHabitActiveOnDate(habit, iso, today = todayISO(), logs = {}) {
  if (!habit || !isValidISODate(iso) || iso > today) return false;
  const created = getHabitCreatedDate(habit, logs, today);
  return created <= iso;
}

export function isChallengeActiveOnDate(challenge, iso, today = todayISO()) {
  if (!challenge || !isValidISODate(iso) || iso > today) return false;
  const start = getChallengeCreatedDate(challenge, today);
  if (iso < start) return false;
  if (challenge.status !== 'completed') return true;
  return Array.isArray(challenge.completedDates) && challenge.completedDates.includes(iso);
}

export function getEligibleHabitsForDate(data, iso, today = todayISO()) {
  if (!isValidISODate(iso) || iso > today) return [];
  const logs = data?.logs || {};
  return (data?.habits || []).filter((h) => isHabitActiveOnDate(h, iso, today, logs));
}

export function isHabitCompleted(data, habitId, iso) {
  const arr = data?.logs?.[iso];
  return Array.isArray(arr) && arr.includes(habitId);
}

export function getDayDoneCount(data, iso, today = todayISO()) {
  if (!isValidISODate(iso) || iso > today) return 0;
  const eligible = getEligibleHabitsForDate(data, iso, today);
  const arr = data?.logs?.[iso];
  if (!Array.isArray(arr)) return 0;
  return eligible.filter((h) => arr.includes(h.id)).length;
}

export function getDayScheduledCount(data, iso, today = todayISO()) {
  return getEligibleHabitsForDate(data, iso, today).length;
}

export function getDayStats(data, iso, today = todayISO()) {
  const scheduled = getDayScheduledCount(data, iso, today);
  const done = scheduled > 0 ? getDayDoneCount(data, iso, today) : 0;
  const hasScheduled = scheduled > 0;
  const rate = hasScheduled ? Math.round((done / scheduled) * 100) : null;
  return { done, scheduled, rate, hasScheduled };
}

export function getDayRate(data, iso, today = todayISO()) {
  const stats = getDayStats(data, iso, today);
  return stats.rate ?? 0;
}

export function getHabitEfficiency(data, habitOrId, datesOrDays = 30, today = todayISO()) {
  const habit =
    typeof habitOrId === 'string'
      ? (data?.habits || []).find((h) => h.id === habitOrId)
      : habitOrId;
  if (!habit) return { done: 0, scheduled: 0, rate: 0, createdDate: today };

  const logs = data?.logs || {};
  const created = getHabitCreatedDate(habit, logs, today);
  let done = 0;
  let scheduled = 0;

  if (Array.isArray(datesOrDays)) {
    for (const iso of datesOrDays) {
      if (isValidISODate(iso) && iso <= today && iso >= created) {
        scheduled++;
        if (isHabitCompleted(data, habit.id, iso)) done++;
      }
    }
  } else {
    const days = Math.max(0, Number(datesOrDays) || 0);
    if (days > 0) {
      const windowStart = addDays(today, -(days - 1));
      const effectiveStart = created > windowStart ? created : windowStart;
      if (effectiveStart <= today) {
        scheduled = daysBetweenInclusive(effectiveStart, today);
        let cursor = effectiveStart;
        let safety = 0;
        while (cursor <= today && safety < 400) {
          if (isHabitCompleted(data, habit.id, cursor)) done++;
          cursor = addDays(cursor, 1);
          safety++;
        }
      }
    }
  }

  return {
    done,
    scheduled,
    rate: scheduled > 0 ? Math.round((done / scheduled) * 100) : 0,
    createdDate: created,
  };
}

export function getHabitRate(data, habitId, days = 30, today = todayISO()) {
  return getHabitEfficiency(data, habitId, days, today).rate;
}

export function getHabitStreak(data, habitId, today = todayISO()) {
  const habit = (data?.habits || []).find((h) => h.id === habitId);
  const created = getHabitCreatedDate(habit || { id: habitId }, data?.logs || {}, today);
  if (created > today) return 0;

  let streak = 0;
  let cursor = isHabitCompleted(data, habitId, today) ? today : addDays(today, -1);
  for (let i = 0; i < 1000 && cursor >= created; i++) {
    if (isHabitCompleted(data, habitId, cursor)) {
      streak++;
      cursor = addDays(cursor, -1);
    } else {
      break;
    }
  }
  return streak;
}

export function getHabitBestStreak(data, habitId, today = todayISO()) {
  const habit = (data?.habits || []).find((h) => h.id === habitId);
  const created = getHabitCreatedDate(habit || { id: habitId }, data?.logs || {}, today);
  if (created > today) return 0;

  const floor = addDays(today, -365);
  const start = created > floor ? created : floor;
  let best = 0;
  let run = 0;
  let cursor = start;
  let safety = 0;
  while (cursor <= today && safety < 400) {
    if (isHabitCompleted(data, habitId, cursor)) {
      run++;
      if (run > best) best = run;
    } else {
      run = 0;
    }
    cursor = addDays(cursor, 1);
    safety++;
  }
  return best;
}

export function getRangeEfficiency(data, dates, today = todayISO()) {
  const list = Array.isArray(dates) ? dates : [];
  let done = 0;
  let scheduled = 0;
  let activeDays = 0;

  for (const iso of list) {
    if (!isValidISODate(iso) || iso > today) continue;
    const stats = getDayStats(data, iso, today);
    if (stats.hasScheduled) {
      activeDays++;
      done += stats.done;
      scheduled += stats.scheduled;
    }
  }

  return {
    done,
    scheduled,
    activeDays,
    efficiencyPct: scheduled > 0 ? Math.round((done / scheduled) * 100) : 0,
  };
}

export function getAvgRate(data, days, offset = 0, today = todayISO()) {
  if (!data?.habits?.length || days <= 0) return 0;
  const end = addDays(today, -offset);
  const windowDates = [];
  for (let i = days - 1; i >= 0; i--) {
    windowDates.push(addDays(end, -i));
  }
  return getRangeEfficiency(data, windowDates, today).efficiencyPct;
}

export function getValidChallengeDates(challenge, today = todayISO()) {
  const start = getChallengeCreatedDate(challenge, today);
  const raw = Array.isArray(challenge?.completedDates) ? challenge.completedDates : [];
  const unique = new Set();
  for (const d of raw) {
    if (isValidISODate(d) && d >= start && d <= today) {
      unique.add(d);
    }
  }
  return [...unique].sort();
}

export function getChallengeEfficiency(challenge, today = todayISO()) {
  const start = getChallengeCreatedDate(challenge, today);
  const totalDays = Math.max(1, Number(challenge?.totalDays) || 1);
  const validDoneDates = getValidChallengeDates(challenge, today);
  const doneCount = challenge?.status === 'completed' ? totalDays : validDoneDates.length;
  const completionPct = Math.min(100, Math.round((doneCount / totalDays) * 100));
  const elapsedDays = start <= today ? Math.min(totalDays, daysBetweenInclusive(start, today)) : 0;
  const pacePct =
    challenge?.status === 'completed'
      ? 100
      : elapsedDays > 0
      ? Math.min(100, Math.round((validDoneDates.length / elapsedDays) * 100))
      : 0;

  return {
    createdDate: start,
    totalDays,
    validDoneDates,
    doneCount,
    completionPct,
    elapsedDays,
    pacePct,
  };
}

export function calculatePointsSummary(data, activeDates = [], today = todayISO()) {
  const logs = data?.logs || {};
  const habits = data?.habits || [];
  const challenges = data?.challenges || [];

  let habitPoints = 0;
  let perfectDayBonusPoints = 0;
  let perfectDaysCount = 0;
  let allTimeDone = 0;
  let allTimeScheduled = 0;

  const candidateDates = new Set(
    Object.keys(logs).filter((d) => isValidISODate(d) && d <= today)
  );
  if (habits.some((h) => getHabitCreatedDate(h, logs, today) <= today)) {
    let earliest = today;
    habits.forEach((h) => {
      const c = getHabitCreatedDate(h, logs, today);
      if (c < earliest) earliest = c;
    });
    const span = daysBetweenInclusive(earliest, today);
    if (span <= 400) {
      let cursor = earliest;
      let guard = 0;
      while (cursor <= today && guard < 405) {
        candidateDates.add(cursor);
        cursor = addDays(cursor, 1);
        guard++;
      }
    } else {
      candidateDates.add(today);
    }
  }

  for (const iso of candidateDates) {
    const stats = getDayStats(data, iso, today);
    if (!stats.hasScheduled) continue;
    allTimeDone += stats.done;
    allTimeScheduled += stats.scheduled;
    habitPoints += stats.done * POINTS_CONFIG.HABIT_CHECKIN;
    if (stats.done === stats.scheduled) {
      perfectDayBonusPoints += POINTS_CONFIG.PERFECT_DAY_BONUS;
      perfectDaysCount++;
    }
  }

  let challengePoints = 0;
  let trophyBonusPoints = 0;
  challenges.forEach((c) => {
    const info = getChallengeEfficiency(c, today);
    challengePoints += info.validDoneDates.length * POINTS_CONFIG.CHALLENGE_CHECKIN;
    if (c.status === 'completed') {
      trophyBonusPoints += POINTS_CONFIG.TROPHY_BONUS;
    }
  });

  const totalPoints = habitPoints + challengePoints + perfectDayBonusPoints + trophyBonusPoints;

  // Today's points
  const tStats = getDayStats(data, today, today);
  const activeChallengesToday = challenges.filter(
    (c) => c.status !== 'completed' && getChallengeCreatedDate(c, today) <= today
  );
  const todayChallengeDoneCount = challenges.filter((c) =>
    getValidChallengeDates(c, today).includes(today)
  ).length;
  const todayPoints =
    tStats.done * POINTS_CONFIG.HABIT_CHECKIN +
    (tStats.hasScheduled && tStats.done === tStats.scheduled ? POINTS_CONFIG.PERFECT_DAY_BONUS : 0) +
    todayChallengeDoneCount * POINTS_CONFIG.CHALLENGE_CHECKIN;
  const todayMaxPoints =
    tStats.scheduled * POINTS_CONFIG.HABIT_CHECKIN +
    (tStats.hasScheduled ? POINTS_CONFIG.PERFECT_DAY_BONUS : 0) +
    activeChallengesToday.length * POINTS_CONFIG.CHALLENGE_CHECKIN;

  // Range points & efficiency
  const validRangeDates = (activeDates || []).filter((d) => isValidISODate(d) && d <= today);
  const rangeDateSet = new Set(validRangeDates);
  let rangePoints = 0;
  let rangeMaxPoints = 0;
  let rangeDone = 0;
  let rangeScheduled = 0;

  for (const iso of validRangeDates) {
    const stats = getDayStats(data, iso, today);
    if (stats.hasScheduled) {
      rangeDone += stats.done;
      rangeScheduled += stats.scheduled;
      rangePoints +=
        stats.done * POINTS_CONFIG.HABIT_CHECKIN +
        (stats.done === stats.scheduled ? POINTS_CONFIG.PERFECT_DAY_BONUS : 0);
      rangeMaxPoints +=
        stats.scheduled * POINTS_CONFIG.HABIT_CHECKIN + POINTS_CONFIG.PERFECT_DAY_BONUS;
    }
  }

  challenges.forEach((c) => {
    const validDates = getValidChallengeDates(c, today);
    const inRange = validDates.filter((d) => rangeDateSet.has(d)).length;
    rangePoints += inRange * POINTS_CONFIG.CHALLENGE_CHECKIN;

    const cStart = getChallengeCreatedDate(c, today);
    const possibleInRange = validRangeDates.filter((d) => d >= cStart).length;
    const capDays = Math.min(possibleInRange, Math.max(1, Number(c.totalDays) || 1));
    rangeMaxPoints += capDays * POINTS_CONFIG.CHALLENGE_CHECKIN;

    if (c.status === 'completed' && isValidISODate(c.completedAt) && rangeDateSet.has(c.completedAt)) {
      rangePoints += POINTS_CONFIG.TROPHY_BONUS;
      rangeMaxPoints += POINTS_CONFIG.TROPHY_BONUS;
    }
  });

  return {
    totalPoints,
    habitPoints,
    challengePoints,
    perfectDayBonusPoints,
    trophyBonusPoints,
    perfectDaysCount,
    todayPoints,
    todayMaxPoints,
    rangePoints,
    rangeMaxPoints,
    rangeDone,
    rangeScheduled,
    rangeEfficiencyPct: rangeScheduled > 0 ? Math.round((rangeDone / rangeScheduled) * 100) : 0,
    allTimeEfficiencyPct: allTimeScheduled > 0 ? Math.round((allTimeDone / allTimeScheduled) * 100) : 0,
  };
}
