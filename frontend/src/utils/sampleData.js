import { addDays, currentMonthISO, fromISO, isValidISODate, todayISO } from './dateUtils.js';
import { getChallengeCreatedDate, getHabitCreatedDate } from './habitMetrics.js';
import { normalizeTasks } from './taskUtils.js';

export function defaultDashPref() {
  return {
    mode: 'preset',
    days: 14,
    month: currentMonthISO(),
    start: addDays(todayISO(), -13),
    end: todayISO(),
  };
}

export function defaultVoicePref() {
  return {
    gender: 'female',
    autoSpeak: true,
    wakePhrase: 'hey lockin',
    wakeEnabled: false,
  };
}

export function createSampleChallenges() {
  const t = todayISO();
  return [
    {
      id: 'c_active_1',
      title: '7-Day Digital Detox',
      category: 'Lifestyle',
      icon: '📵',
      durationCount: 7,
      durationUnit: 'day',
      totalDays: 7,
      createdDate: addDays(t, -2),
      startDate: addDays(t, -2),
      completedDates: [addDays(t, -2), addDays(t, -1)],
      status: 'active',
      completedAt: null,
      reminderTime: '21:00',
      note: 'Zero social media scrolling after 9 PM',
    },
    {
      id: 'c_active_2',
      title: '2-Day Hydration Reset',
      category: 'Health',
      icon: '💧',
      durationCount: 2,
      durationUnit: 'day',
      totalDays: 2,
      createdDate: t,
      startDate: t,
      completedDates: [],
      status: 'active',
      completedAt: null,
      reminderTime: '10:00',
      note: 'Hit 3L of water each day',
    },
    {
      id: 'c_done_1',
      title: '5-Day Morning Walk Streak',
      category: 'Health',
      icon: '🚶',
      durationCount: 5,
      durationUnit: 'day',
      totalDays: 5,
      createdDate: addDays(t, -15),
      startDate: addDays(t, -15),
      completedDates: [
        addDays(t, -15),
        addDays(t, -14),
        addDays(t, -13),
        addDays(t, -12),
        addDays(t, -11),
      ],
      status: 'completed',
      completedAt: addDays(t, -11),
      reminderTime: '07:00',
      note: 'Brisk 20-minute sunlight walk before breakfast',
    },
    {
      id: 'c_done_2',
      title: '1-Week No Added Sugar',
      category: 'Health',
      icon: '🥗',
      durationCount: 1,
      durationUnit: 'week',
      totalDays: 7,
      createdDate: addDays(t, -28),
      startDate: addDays(t, -28),
      completedDates: [
        addDays(t, -28),
        addDays(t, -27),
        addDays(t, -26),
        addDays(t, -25),
        addDays(t, -24),
        addDays(t, -23),
        addDays(t, -22),
      ],
      status: 'completed',
      completedAt: addDays(t, -22),
      reminderTime: '13:00',
      note: 'Swapped sweets for fresh fruit and herbal tea',
    },
  ];
}

export function createSampleData() {
  const t = todayISO();
  const sampleCreated = addDays(t, -89);
  const habits = [
    { id: 'h1', name: 'Morning Hydration', category: 'Health', time: 'Morning', icon: '💧', color: '#0ea5e9', reminderTime: '07:30', note: '500ml water right after waking up', createdDate: sampleCreated },
    { id: 'h2', name: '30-Min Workout', category: 'Health', time: 'Morning', icon: '🏃', color: '#10b981', reminderTime: '08:00', note: 'Strength, run, or mobility flow', createdDate: sampleCreated },
    { id: 'h3', name: 'Deep Work Sprint', category: 'Focus', time: 'Morning', icon: '🎯', color: '#6366f1', reminderTime: '10:00', note: '90 mins focused on #1 priority', createdDate: sampleCreated },
    { id: 'h4', name: 'Read 25 Pages', category: 'Learning', time: 'Afternoon', icon: '📚', color: '#8b5cf6', reminderTime: '17:00', note: 'Non-fiction or skill building', createdDate: sampleCreated },
    { id: 'h5', name: 'Mindful Meditation', category: 'Mindfulness', time: 'Evening', icon: '🧘', color: '#f43f5e', reminderTime: '20:30', note: '10 minutes breathing practice', createdDate: sampleCreated },
    { id: 'h6', name: 'Evening Journal', category: 'Mindfulness', time: 'Evening', icon: '✍️', color: '#f59e0b', reminderTime: '21:30', note: '3 wins & tomorrow’s top task', createdDate: sampleCreated },
    { id: 'h7', name: 'No Late Screens', category: 'Lifestyle', time: 'Evening', icon: '🌙', color: '#6366f1', reminderTime: '22:15', note: 'Phone away 45 mins before bed', createdDate: sampleCreated },
  ];

  let seed = 7331;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const prob = { h1: 0.94, h2: 0.82, h3: 0.85, h4: 0.72, h5: 0.66, h6: 0.58, h7: 0.49 };
  const logs = {};

  for (let offset = 89; offset >= 0; offset--) {
    const iso = addDays(t, -offset);
    const done = [];
    habits.forEach((h) => {
      if (offset === 0) {
        if (['h1', 'h2', 'h3'].includes(h.id)) done.push(h.id);
      } else if (rand() < Math.min(0.97, prob[h.id] + (offset < 21 ? 0.06 : 0))) {
        done.push(h.id);
      }
    });
    logs[iso] = done;
  }

  return {
    habits,
    logs,
    challenges: createSampleChallenges(),
    tasks: [
      {
        id: 't_sample_1',
        title: 'Clear Weekly Work Inbox',
        category: 'Work',
        icon: '💼',
        color: '#3b82f6',
        frequency: 'weekly',
        dueDate: t,
        startDate: addDays(t, -7),
        weekDays: [fromISO(t).getDay()],
        monthDay: fromISO(t).getDate(),
        completedDates: [],
        reminderTime: '11:00',
        reminderEnabled: true,
        note: 'Review open tasks & reply to pending threads',
        createdDate: addDays(t, -7),
      },
      {
        id: 't_sample_2',
        title: 'Plan Today Top 3 Priorities',
        category: 'Focus',
        icon: '🎯',
        color: '#6366f1',
        frequency: 'once',
        dueDate: t,
        startDate: t,
        weekDays: [fromISO(t).getDay()],
        monthDay: fromISO(t).getDate(),
        completedDates: [],
        reminderTime: '09:30',
        reminderEnabled: true,
        note: 'Single-day task for today',
        createdDate: t,
      },
    ],
    reminderSettings: {
      enabled: true,
      dailyCheckInTime: '20:00',
      lastFiredMap: {},
    },
    inProgressMap: {},
    schemaVersion: 5,
  };
}

export function createEmptyData() {
  return {
    habits: [],
    logs: {},
    challenges: [],
    tasks: [],
    reminderSettings: {
      enabled: true,
      dailyCheckInTime: '20:00',
      lastFiredMap: {},
    },
    inProgressMap: {},
    schemaVersion: 5,
  };
}

export function normalizeUserData(raw, fallbackDate = todayISO()) {
  if (raw && typeof raw === 'object' && Array.isArray(raw.habits) && raw.logs && typeof raw.logs === 'object') {
    const habits = raw.habits.map((h) => ({
      ...h,
      createdDate: getHabitCreatedDate(h, raw.logs, fallbackDate),
    }));
    const challenges = Array.isArray(raw.challenges)
      ? raw.challenges.map((c) => {
          const createdDate = getChallengeCreatedDate(c, fallbackDate);
          const startDate = isValidISODate(c?.startDate) ? c.startDate : createdDate;
          return {
            ...c,
            createdDate,
            startDate: startDate > createdDate ? createdDate : startDate,
          };
        })
      : [];

    return {
      habits,
      logs: raw.logs,
      challenges,
      tasks: normalizeTasks(raw.tasks, fallbackDate),
      reminderSettings: raw.reminderSettings || { enabled: true, dailyCheckInTime: '20:00', lastFiredMap: {} },
      inProgressMap: raw.inProgressMap && typeof raw.inProgressMap === 'object' ? raw.inProgressMap : {},
      uiPrefs: raw.uiPrefs && typeof raw.uiPrefs === 'object' ? raw.uiPrefs : undefined,
      schemaVersion: 5,
    };
  }
  return createEmptyData();
}
