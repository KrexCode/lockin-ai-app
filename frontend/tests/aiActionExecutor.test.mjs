import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeReminderTime,
  normalizeIsoDate,
  findSimilarMatches,
  buildAiAppContext,
  executeAiAction,
} from '../src/ai/aiActionExecutor.js';

test('normalizeReminderTime & normalizeIsoDate validate boundaries cleanly', () => {
  assert.equal(normalizeReminderTime('8:05'), '08:05');
  assert.equal(normalizeReminderTime('21:30'), '21:30');
  assert.equal(normalizeReminderTime('25:99', '09:00'), '09:00');

  assert.equal(normalizeIsoDate('2026-12-25', '2026-01-01'), '2026-12-25');
  assert.equal(normalizeIsoDate('2026-02-31', '2026-01-01'), '2026-01-01');
});

test('executeAiAction ADD_HABIT adds habit with clamped createdDate and normalized reminder', () => {
  let state = { habits: [], tasks: [], challenges: [], logs: {}, inProgressMap: {} };
  const setData = (updater) => {
    state = typeof updater === 'function' ? updater(state) : updater;
  };

  const res = executeAiAction({
    actionType: 'ADD_HABIT',
    actionPayload: {
      name: 'Morning Run',
      reminderTime: '7:30',
      createdDate: '2099-01-01',
    },
    data: state,
    setData,
    todayISOVal: '2026-12-25',
  });

  assert.equal(res.executed, true);
  assert.equal(state.habits.length, 1);
  assert.equal(state.habits[0].name, 'Morning Run');
  assert.equal(state.habits[0].reminderTime, '07:30');
  assert.equal(state.habits[0].createdDate, '2026-12-25');
  assert.equal(state.habits[0].category, 'Health');
});

test('executeAiAction ADD_TASK normalizes date ranges and keeps Work category', () => {
  let state = { habits: [], tasks: [], challenges: [], logs: {}, inProgressMap: {} };
  const setData = (updater) => {
    state = typeof updater === 'function' ? updater(state) : updater;
  };

  const res = executeAiAction({
    actionType: 'ADD_TASK',
    actionPayload: {
      title: 'Prepare sprint demo',
      category: 'Work',
      frequency: 'range',
      startDate: '2026-12-28',
      endDate: '2026-12-24',
      reminderTime: '14:00',
    },
    data: state,
    setData,
    todayISOVal: '2026-12-25',
  });

  assert.equal(res.executed, true);
  assert.equal(state.tasks.length, 1);
  assert.equal(state.tasks[0].frequency, 'range');
  assert.equal(state.tasks[0].startDate, '2026-12-24');
  assert.equal(state.tasks[0].endDate, '2026-12-28');
  assert.equal(state.tasks[0].category, 'Work');
});

test('executeAiAction COMPLETE_HABIT blocks future dates and pre-createdDate logs', () => {
  const toggled = [];
  const baseData = {
    habits: [{ id: 'h1', name: 'Read 20 pages', createdDate: '2026-12-20' }],
    tasks: [],
    challenges: [],
    logs: {},
  };

  const futureRes = executeAiAction({
    actionType: 'COMPLETE_HABIT',
    actionPayload: { habitName: 'Read 20 pages', date: '2026-12-28' },
    data: baseData,
    todayISOVal: '2026-12-25',
    toggleHabit: (id, d) => toggled.push([id, d]),
  });
  assert.equal(futureRes.executed, false);
  assert.match(futureRes.overrideReply, /Future dates are locked/i);

  const beforeCreatedRes = executeAiAction({
    actionType: 'COMPLETE_HABIT',
    actionPayload: { habitName: 'Read 20 pages', date: '2026-12-19' },
    data: baseData,
    todayISOVal: '2026-12-25',
    toggleHabit: (id, d) => toggled.push([id, d]),
  });
  assert.equal(beforeCreatedRes.executed, false);
  assert.match(beforeCreatedRes.overrideReply, /starts on/i);

  const okRes = executeAiAction({
    actionType: 'COMPLETE_HABIT',
    actionPayload: { habitName: 'Read', date: '2026-12-25' },
    data: baseData,
    todayISOVal: '2026-12-25',
    toggleHabit: (id, d) => toggled.push([id, d]),
  });
  assert.equal(okRes.executed, true);
  assert.deepEqual(toggled, [['h1', '2026-12-25']]);
});

test('executeAiAction NAVIGATE and buildAiAppContext behave consistently', () => {
  let activeTab = 'dashboard';
  const navRes = executeAiAction({
    actionType: 'NAVIGATE',
    actionPayload: { tab: 'matrix' },
    data: { habits: [], tasks: [], challenges: [], logs: {} },
    setActiveTab: (t) => {
      activeTab = t;
    },
    todayISOVal: '2026-12-25',
  });
  assert.equal(navRes.executed, true);
  assert.equal(navRes.badge, 'Opened Habit Grid');
  assert.equal(activeTab, 'matrix');

  const sampleWorkspace = {
    habits: [{ id: 'h1', name: 'Water', category: 'Health', time: 'Morning', createdDate: '2026-12-24' }],
    tasks: [{ id: 't1', title: 'Report', category: 'Work', frequency: 'once', dueDate: '2026-12-25', completedDates: [] }],
    challenges: [],
    logs: { '2026-12-25': ['h1'] },
  };
  const sharedArgs = {
    data: sampleWorkspace,
    todayISOVal: '2026-12-25',
    todayDone: 1,
    todayTotal: 1,
    todayPct: 100,
    completedChallengesCount: 0,
    challengeAvgPct: 0,
    combinedProgressPct: 100,
    activeTab: 'dashboard',
    totalPoints: 20,
    todayPoints: 20,
  };

  // Greetings must send only minimal activeTab (no habits/tasks/challenges/progress dump)
  const greetingCtx = buildAiAppContext({ messageText: 'hii', history: [], ...sharedArgs });
  assert.deepEqual(greetingCtx, { activeTab: 'dashboard' });

  // Progress query sends progress counts only
  const progressCtx = buildAiAppContext({ messageText: 'show my progress', history: [], ...sharedArgs });
  assert.equal(progressCtx.progress.todayPct, 100);
  assert.equal(progressCtx.habits, undefined);

  // Habit completion sends compact habit names + status
  const habitCtx = buildAiAppContext({ messageText: 'complete Water habit', history: [], ...sharedArgs });
  assert.deepEqual(habitCtx.habits, [{ name: 'Water', doneToday: true }]);
  assert.equal(habitCtx.tasks, undefined);
});

test('executeAiAction strictly blocks deletions, asks confirmation on similar items, and gates demo restore', () => {
  const toggledTasks = [];
  let demoModalOpened = 0;
  let demoRestoredDirect = 0;
  const baseData = {
    habits: [{ id: 'h1', name: 'Morning Hydration', createdDate: '2026-12-20' }],
    tasks: [
      { id: 't1', title: 'Specific fix report', frequency: 'once', dueDate: '2026-12-25', completedDates: [] },
      { id: 't2', title: 'Daily review', frequency: 'daily', completedDates: [] },
    ],
    challenges: [],
    logs: {},
  };

  // Delete is strictly refused even with a matching/similar task name
  const delRes = executeAiAction({
    actionType: 'DELETE_TASK',
    actionPayload: { taskTitle: 'specidfixz' },
    data: baseData,
    todayISOVal: '2026-12-25',
  });
  assert.equal(delRes.executed, false);
  assert.equal(delRes.badge, 'Delete disabled');
  assert.match(delRes.overrideReply, /do not have permission to delete/i);
  assert.match(delRes.overrideReply, /Specific fix report/i);

  // Fuzzy task match asks user with quickReplies instead of guessing blindly
  const fuzzyRes = executeAiAction({
    actionType: 'COMPLETE_TASK',
    actionPayload: { taskTitle: 'specidfixz' },
    data: baseData,
    todayISOVal: '2026-12-25',
    toggleTask: (id, d) => toggledTasks.push([id, d]),
  });
  assert.equal(fuzzyRes.executed, false);
  assert.equal(toggledTasks.length, 0);
  assert.match(fuzzyRes.overrideReply, /similar task/i);
  assert.equal(fuzzyRes.quickReplies[0].label, 'Mark "Specific fix report" done');

  // findSimilarMatches matches misspelled queries cleanly
  const sim = findSimilarMatches(baseData.tasks, { name: 'specidfixz' }, 'title');
  assert.equal(sim.status, 'fuzzy');
  assert.equal(sim.candidates[0].label, 'Specific fix report');

  // Demo restore without confirmed: true must not overwrite directly (triggers dialog/confirmation)
  const unconfirmedDemo = executeAiAction({
    actionType: 'RESTORE_DEMO_DATA',
    actionPayload: { confirmed: false },
    data: baseData,
    todayISOVal: '2026-12-25',
    restoreDemoDataDirect: () => {
      demoRestoredDirect += 1;
    },
    requestResetDemo: () => {
      demoModalOpened += 1;
    },
  });
  assert.equal(unconfirmedDemo.executed, false);
  assert.equal(demoRestoredDirect, 0);
  assert.equal(demoModalOpened, 1);

  // Demo restore WITH confirmed: true applies demo restore
  const confirmedDemo = executeAiAction({
    actionType: 'RESTORE_DEMO_DATA',
    actionPayload: { confirmed: true },
    data: baseData,
    todayISOVal: '2026-12-25',
    restoreDemoDataDirect: () => {
      demoRestoredDirect += 1;
    },
    requestResetDemo: () => {
      demoModalOpened += 1;
    },
  });
  assert.equal(confirmedDemo.executed, true);
  assert.equal(demoRestoredDirect, 1);
});
