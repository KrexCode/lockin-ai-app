import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getTaskScheduleLabel,
  isTaskCompletedOnDate,
  isTaskScheduledOnDate,
  normalizeTasks,
} from '../src/utils/taskUtils.js';
import { getRangeEfficiency } from '../src/utils/habitMetrics.js';
import { normalizeUserData } from '../src/utils/sampleData.js';

test('single-day task only schedules on its dueDate', () => {
  const task = {
    id: 't1',
    title: 'File Tax Form',
    frequency: 'once',
    dueDate: '2026-12-25',
    createdDate: '2026-12-25',
    completedDates: [],
  };

  assert.equal(isTaskScheduledOnDate(task, '2026-12-24'), false);
  assert.equal(isTaskScheduledOnDate(task, '2026-12-25'), true);
  assert.equal(isTaskScheduledOnDate(task, '2026-12-26'), false);
  assert.equal(getTaskScheduleLabel(task), 'Single Day · Dec 25');
});

test('daily task schedules every day from startDate onward', () => {
  const task = {
    id: 't_daily',
    title: 'Daily Inbox Zero',
    frequency: 'daily',
    startDate: '2026-12-23',
    completedDates: ['2026-12-23', '2026-12-25'],
  };

  assert.equal(isTaskScheduledOnDate(task, '2026-12-22'), false);
  assert.equal(isTaskScheduledOnDate(task, '2026-12-23'), true);
  assert.equal(isTaskScheduledOnDate(task, '2026-12-24'), true);
  assert.equal(isTaskScheduledOnDate(task, '2026-12-30'), true);
  assert.equal(isTaskCompletedOnDate(task, '2026-12-25'), true);
  assert.equal(getTaskScheduleLabel(task), 'Daily · Since Dec 23');
});

test('specific-dates task only triggers on exact chosen dates', () => {
  const task = {
    id: 't_dates',
    title: 'Deploy Hotfix Windows',
    frequency: 'dates',
    customDates: ['2026-12-24', '2026-12-27', '2026-12-24'],
    completedDates: ['2026-12-24'],
  };

  assert.equal(isTaskScheduledOnDate(task, '2026-12-23'), false);
  assert.equal(isTaskScheduledOnDate(task, '2026-12-24'), true);
  assert.equal(isTaskScheduledOnDate(task, '2026-12-25'), false);
  assert.equal(isTaskScheduledOnDate(task, '2026-12-27'), true);
  assert.equal(isTaskCompletedOnDate(task, '2026-12-24'), true);
  assert.equal(getTaskScheduleLabel(task), 'Dates: Dec 24, Dec 27');
});

test('date-range task activates cleanly across inclusive start..end bounds', () => {
  const task = {
    id: 't_range',
    title: 'Year-End Audit Window',
    frequency: 'range',
    startDate: '2026-12-28',
    endDate: '2026-12-23', // intentionally reversed to verify safe swap normalization
    completedDates: [],
  };

  assert.equal(isTaskScheduledOnDate(task, '2026-12-22'), false);
  assert.equal(isTaskScheduledOnDate(task, '2026-12-23'), true);
  assert.equal(isTaskScheduledOnDate(task, '2026-12-25'), true);
  assert.equal(isTaskScheduledOnDate(task, '2026-12-28'), true);
  assert.equal(isTaskScheduledOnDate(task, '2026-12-29'), false);
  assert.equal(getTaskScheduleLabel(task), 'Dec 23 – Dec 28 (6d)');

  const normalized = normalizeTasks([task], '2026-12-25');
  assert.equal(normalized[0].startDate, '2026-12-23');
  assert.equal(normalized[0].endDate, '2026-12-28');
});

test('weekly task respects selected weekdays and startDate', () => {
  // 2026-12-25 is Friday (dow = 5), 2026-12-21 is Monday (dow = 1)
  const task = {
    id: 't2',
    title: 'Weekly Team Sync',
    frequency: 'weekly',
    startDate: '2026-12-21',
    weekDays: [1, 5],
    completedDates: ['2026-12-25'],
  };

  assert.equal(isTaskScheduledOnDate(task, '2026-12-18'), false);
  assert.equal(isTaskScheduledOnDate(task, '2026-12-21'), true);
  assert.equal(isTaskScheduledOnDate(task, '2026-12-22'), false);
  assert.equal(isTaskScheduledOnDate(task, '2026-12-25'), true);
  assert.equal(isTaskCompletedOnDate(task, '2026-12-25'), true);
  assert.equal(isTaskCompletedOnDate(task, '2026-12-21'), false);
  assert.equal(getTaskScheduleLabel(task), 'Weekly · Mon, Fri');
});

test('monthly task respects monthDay, startDate, and short-month clamping', () => {
  const task = {
    id: 't3',
    title: 'Month-End Reconciliation',
    frequency: 'monthly',
    startDate: '2026-01-31',
    monthDay: 31,
    completedDates: [],
  };

  assert.equal(isTaskScheduledOnDate(task, '2026-01-31'), true);
  assert.equal(isTaskScheduledOnDate(task, '2026-02-28'), true);
  assert.equal(isTaskScheduledOnDate(task, '2026-02-27'), false);
  assert.equal(isTaskScheduledOnDate(task, '2026-04-30'), true);
  assert.equal(getTaskScheduleLabel(task), 'Monthly · Day 31');
});

test('tasks remain completely separate from habit efficiency metrics and normalize cleanly', () => {
  const today = '2026-12-25';
  const normalized = normalizeUserData(
    {
      habits: [{ id: 'h1', name: 'Meditation', createdDate: today }],
      logs: { [today]: ['h1'] },
      challenges: [],
      tasks: [{ id: 't1', title: 'Single Day Task', frequency: 'once', dueDate: today }],
    },
    today
  );

  assert.equal(normalized.tasks.length, 1);
  assert.equal(normalized.tasks[0].dueDate, today);

  const eff = getRangeEfficiency(normalized, [today], today);
  assert.deepEqual(eff, { done: 1, scheduled: 1, activeDays: 1, efficiencyPct: 100 });
  assert.equal(normalizeTasks(null, today).length, 0);
});
