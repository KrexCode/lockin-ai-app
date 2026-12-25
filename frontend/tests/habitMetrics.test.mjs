import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  clampToToday,
  daysBetweenInclusive,
  getMonthDateRange,
  isFutureDate,
  listDatesBetween,
} from '../src/utils/dateUtils.js';
import {
  POINTS_CONFIG,
  calculatePointsSummary,
  getAvgRate,
  getChallengeEfficiency,
  getDayDoneCount,
  getDayScheduledCount,
  getDayStats,
  getHabitBestStreak,
  getHabitCreatedDate,
  getHabitEfficiency,
  getHabitRate,
  getHabitStreak,
  getRangeEfficiency,
  isHabitActiveOnDate,
} from '../src/utils/habitMetrics.js';
import { normalizeUserData } from '../src/utils/sampleData.js';

test('new habit created today does not penalize past dashboard efficiency or inflate 30D denominator', () => {
  const today = '2026-12-25';
  const h1 = { id: 'h1', name: 'Old Habit', createdDate: '2026-12-20' };
  const h2 = { id: 'h2', name: 'Added Today', createdDate: today };

  // h1 was completed every day from Dec 20..Dec 24 (5 days) and today Dec 25; h2 added today and completed today
  const data = {
    habits: [h1, h2],
    logs: {
      '2026-12-20': ['h1'],
      '2026-12-21': ['h1'],
      '2026-12-22': ['h1'],
      '2026-12-23': ['h1'],
      '2026-12-24': ['h1'],
      '2026-12-25': ['h1', 'h2'],
    },
    challenges: [],
  };

  // Dec 20..24 had only h1 active (1 scheduled each day), NOT h2
  assert.equal(getDayScheduledCount(data, '2026-12-22', today), 1);
  assert.equal(getDayDoneCount(data, '2026-12-22', today), 1);
  assert.equal(getDayStats(data, '2026-12-22', today).rate, 100);

  // Days before h1 existed have 0 scheduled tasks and null rate
  const beforeAny = getDayStats(data, '2026-12-19', today);
  assert.equal(beforeAny.hasScheduled, false);
  assert.equal(beforeAny.rate, null);

  // h2 created today has 1 eligible day -> 100% rate (not 1/30 = 3%)
  assert.equal(getHabitRate(data, 'h2', 30, today), 100);
  const h2Eff = getHabitEfficiency(data, h2, 30, today);
  assert.deepEqual({ done: h2Eff.done, scheduled: h2Eff.scheduled, rate: h2Eff.rate }, {
    done: 1,
    scheduled: 1,
    rate: 100,
  });

  // 14-day & 30-day efficiency stay 100% instead of dropping for days before h1/h2 existed
  assert.equal(getAvgRate(data, 14, 0, today), 100);
  assert.equal(getAvgRate(data, 30, 0, today), 100);
});

test('future dates are strictly blocked from efficiency, date ranges, and check-in stats', () => {
  const today = '2026-12-25';
  const monthRange = getMonthDateRange('2026-12', { capEndToToday: true, today });
  assert.deepEqual(monthRange, { start: '2026-12-01', end: '2026-12-25' });

  const futureMonth = getMonthDateRange('2027-02', { capEndToToday: true, today });
  assert.deepEqual(futureMonth, { start: today, end: today });

  const customDates = listDatesBetween('2026-12-23', '2026-12-31', { maxDate: today });
  assert.deepEqual(customDates, ['2026-12-23', '2026-12-24', '2026-12-25']);

  assert.equal(isFutureDate('2026-12-26', today), true);
  assert.equal(isFutureDate('2026-12-25', today), false);
  assert.equal(clampToToday('2026-12-29', today), today);

  const data = {
    habits: [{ id: 'h1', name: 'Read', createdDate: '2026-12-23' }],
    logs: {
      '2026-12-23': ['h1'],
      '2026-12-24': [],
      '2026-12-25': ['h1'],
      '2026-12-26': ['h1'], // stray future log must be ignored
    },
    challenges: [],
  };

  assert.equal(isHabitActiveOnDate(data.habits[0], '2026-12-26', today, data.logs), false);
  assert.equal(isHabitActiveOnDate(data.habits[0], '2026-12-22', today, data.logs), false);
  assert.equal(isHabitActiveOnDate(data.habits[0], '2026-12-24', today, data.logs), true);
  assert.equal(getDayDoneCount(data, '2026-12-26', today), 0);

  const rangeEff = getRangeEfficiency(data, ['2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26'], today);
  assert.deepEqual(rangeEff, {
    done: 2,
    scheduled: 3,
    activeDays: 3,
    efficiencyPct: 67,
  });
});

test('past date entries within createdDate..today update efficiency, streaks, and tracking points accurately', () => {
  const today = '2026-12-25';
  const data = {
    habits: [
      { id: 'h1', name: 'Workout', createdDate: '2026-12-23' },
      { id: 'h2', name: 'Journal', createdDate: '2026-12-24' },
    ],
    logs: {
      '2026-12-22': ['h1'], // pre-creation log ignored in efficiency & points
      '2026-12-23': ['h1'], // 1/1 -> Perfect Day (+10 + 20 = 30)
      '2026-12-24': ['h1'], // 1/2 -> +10 (missed h2)
      '2026-12-25': ['h1', 'h2'], // 2/2 -> Perfect Day (+20 + 20 = 40)
      '2026-12-27': ['h1', 'h2'], // future ignored
    },
    challenges: [
      {
        id: 'c1',
        title: '3-Day Sprint',
        createdDate: '2026-12-23',
        startDate: '2026-12-23',
        totalDays: 3,
        completedDates: ['2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26'],
        status: 'completed',
        completedAt: '2026-12-25',
      },
    ],
  };

  assert.equal(getHabitStreak(data, 'h1', today), 3);
  assert.equal(getHabitBestStreak(data, 'h1', today), 3);
  assert.equal(daysBetweenInclusive('2026-12-23', '2026-12-25'), 3);

  const chEff = getChallengeEfficiency(data.challenges[0], today);
  assert.deepEqual(chEff.validDoneDates, ['2026-12-23', '2026-12-24', '2026-12-25']);
  assert.equal(chEff.completionPct, 100);
  assert.equal(chEff.pacePct, 100);

  const summary = calculatePointsSummary(data, ['2026-12-23', '2026-12-24', '2026-12-25'], today);
  // Habits: 4 valid checkins * 10 = 40; Perfect days: Dec 23 + Dec 25 (2 * 20 = 40);
  // Challenge: 3 valid days * 15 = 45; Trophy: 1 * 50 = 50 -> Total = 175
  assert.equal(summary.habitPoints, 4 * POINTS_CONFIG.HABIT_CHECKIN);
  assert.equal(summary.perfectDayBonusPoints, 2 * POINTS_CONFIG.PERFECT_DAY_BONUS);
  assert.equal(summary.challengePoints, 3 * POINTS_CONFIG.CHALLENGE_CHECKIN);
  assert.equal(summary.trophyBonusPoints, POINTS_CONFIG.TROPHY_BONUS);
  assert.equal(summary.totalPoints, 175);
  assert.equal(summary.rangeEfficiencyPct, Math.round((4 / 5) * 100));
  assert.equal(summary.todayPoints, 2 * 10 + 20 + 15);
});

test('normalizeUserData backfills createdDate safely for legacy habits and challenges', () => {
  const today = '2026-12-25';
  const legacy = {
    habits: [
      { id: 'legacy_logged', name: 'Logged Before' },
      { id: 'legacy_fresh', name: 'Never Logged' },
    ],
    logs: {
      [addDays(today, -4)]: ['legacy_logged'],
      [addDays(today, -1)]: ['legacy_logged'],
    },
    challenges: [{ id: 'ch_old', title: 'Old', startDate: '2026-12-20', completedDates: [] }],
  };

  const normalized = normalizeUserData(legacy, today);
  assert.equal(normalized.habits[0].createdDate, '2026-12-21');
  assert.equal(normalized.habits[1].createdDate, today);
  assert.equal(normalized.challenges[0].createdDate, '2026-12-20');
  assert.equal(getHabitCreatedDate({ id: 'x', createdDate: '2027-01-01' }, {}, today), today);
});
