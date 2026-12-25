import { daysBetweenInclusive, formatShort, fromISO, isValidISODate, todayISO } from './dateUtils.js';

export const TASK_FREQUENCIES = [
  { id: 'once', label: 'Single Day', shortLabel: 'Single-Day Task' },
  { id: 'daily', label: 'Daily', shortLabel: 'Daily Task' },
  { id: 'dates', label: 'Specific Dates', shortLabel: 'Specific-Dates Task' },
  { id: 'range', label: 'Date Range', shortLabel: 'Date-Range Task' },
  { id: 'weekly', label: 'Weekly', shortLabel: 'Weekly Task' },
  { id: 'monthly', label: 'Monthly', shortLabel: 'Monthly Task' },
];

export const VALID_TASK_FREQUENCIES = new Set(TASK_FREQUENCIES.map((f) => f.id));

export const WEEKDAY_OPTIONS = [
  { value: 0, short: 'Sun', label: 'Sunday' },
  { value: 1, short: 'Mon', label: 'Monday' },
  { value: 2, short: 'Tue', label: 'Tuesday' },
  { value: 3, short: 'Wed', label: 'Wednesday' },
  { value: 4, short: 'Thu', label: 'Thursday' },
  { value: 5, short: 'Fri', label: 'Friday' },
  { value: 6, short: 'Sat', label: 'Saturday' },
];

export function getTaskCreatedDate(task, fallbackDate = todayISO()) {
  if (isValidISODate(task?.createdDate)) {
    return task.createdDate > fallbackDate ? fallbackDate : task.createdDate;
  }
  return fallbackDate;
}

export function getNormalizedCustomDates(task, fallbackDate = todayISO()) {
  const raw = Array.isArray(task?.customDates) ? task.customDates.filter(isValidISODate) : [];
  if (raw.length > 0) {
    return [...new Set(raw)].sort();
  }
  if (isValidISODate(task?.dueDate)) return [task.dueDate];
  return [getTaskCreatedDate(task, fallbackDate)];
}

export function getNormalizedRangeDates(task, fallbackDate = todayISO()) {
  let s = isValidISODate(task?.startDate)
    ? task.startDate
    : isValidISODate(task?.dueDate)
    ? task.dueDate
    : getTaskCreatedDate(task, fallbackDate);
  let e = isValidISODate(task?.endDate) ? task.endDate : s;
  if (s > e) {
    const tmp = s;
    s = e;
    e = tmp;
  }
  return { start: s, end: e };
}

export function getTaskStartDate(task, fallbackDate = todayISO()) {
  if (task?.frequency === 'once' && isValidISODate(task?.dueDate)) {
    return task.dueDate;
  }
  if (task?.frequency === 'dates') {
    return getNormalizedCustomDates(task, fallbackDate)[0];
  }
  if (task?.frequency === 'range') {
    return getNormalizedRangeDates(task, fallbackDate).start;
  }
  if (isValidISODate(task?.startDate)) {
    return task.startDate;
  }
  if (isValidISODate(task?.dueDate)) {
    return task.dueDate;
  }
  return getTaskCreatedDate(task, fallbackDate);
}

export function isTaskScheduledOnDate(task, iso) {
  if (!task || !isValidISODate(iso)) return false;
  const freq = task.frequency || 'once';

  if (freq === 'once') {
    const due = isValidISODate(task.dueDate) ? task.dueDate : getTaskCreatedDate(task, iso);
    return iso === due;
  }

  if (freq === 'dates') {
    return getNormalizedCustomDates(task, iso).includes(iso);
  }

  if (freq === 'range') {
    const { start, end } = getNormalizedRangeDates(task, iso);
    return iso >= start && iso <= end;
  }

  const start = getTaskStartDate(task, iso);
  if (iso < start) return false;

  if (freq === 'daily') {
    if (isValidISODate(task.endDate) && iso > task.endDate) return false;
    return true;
  }

  if (freq === 'weekly') {
    const dow = fromISO(iso).getDay();
    const defaultDow = fromISO(start).getDay();
    const days =
      Array.isArray(task.weekDays) && task.weekDays.length > 0
        ? task.weekDays.map(Number).filter((n) => n >= 0 && n <= 6)
        : [defaultDow];
    return days.includes(dow);
  }

  if (freq === 'monthly') {
    const [y, m, d] = iso.split('-').map(Number);
    const daysInMonth = new Date(y, m, 0).getDate();
    const defaultDom = fromISO(start).getDate();
    const targetDom = Math.min(31, Math.max(1, Number(task.monthDay) || defaultDom));
    const effectiveDom = Math.min(targetDom, daysInMonth);
    return d === effectiveDom;
  }

  return false;
}

export function isTaskCompletedOnDate(task, iso) {
  if (!task || !isValidISODate(iso)) return false;
  const dates = Array.isArray(task.completedDates) ? task.completedDates : [];
  if (task.frequency === 'once') {
    const due = isValidISODate(task.dueDate) ? task.dueDate : null;
    if (due && dates.includes(due)) return true;
  }
  return dates.includes(iso);
}

export function getTaskScheduleLabel(task) {
  const freq = task?.frequency || 'once';
  if (freq === 'once') {
    const due = isValidISODate(task?.dueDate) ? task.dueDate : getTaskCreatedDate(task);
    return `Single Day · ${formatShort(due)}`;
  }
  if (freq === 'daily') {
    const start = getTaskStartDate(task);
    return `Daily · Since ${formatShort(start)}`;
  }
  if (freq === 'dates') {
    const list = getNormalizedCustomDates(task);
    if (list.length <= 2) {
      return `Dates: ${list.map(formatShort).join(', ')}`;
    }
    return `${list.length} dates (${formatShort(list[0])}–${formatShort(list[list.length - 1])})`;
  }
  if (freq === 'range') {
    const { start, end } = getNormalizedRangeDates(task);
    const days = daysBetweenInclusive(start, end);
    return `${formatShort(start)} – ${formatShort(end)} (${days}d)`;
  }
  if (freq === 'weekly') {
    const start = getTaskStartDate(task);
    const defaultDow = fromISO(start).getDay();
    const days =
      Array.isArray(task?.weekDays) && task.weekDays.length > 0
        ? [...new Set(task.weekDays.map(Number).filter((n) => n >= 0 && n <= 6))].sort((a, b) => a - b)
        : [defaultDow];
    const names = days.map((d) => WEEKDAY_OPTIONS[d]?.short || '').filter(Boolean);
    return `Weekly · ${names.join(', ')}`;
  }
  if (freq === 'monthly') {
    const start = getTaskStartDate(task);
    const dom = Math.min(31, Math.max(1, Number(task?.monthDay) || fromISO(start).getDate()));
    return `Monthly · Day ${dom}`;
  }
  return 'Task';
}

export function normalizeTasks(rawTasks, fallbackDate = todayISO()) {
  if (!Array.isArray(rawTasks)) return [];
  return rawTasks.map((t) => {
    const freq = VALID_TASK_FREQUENCIES.has(t?.frequency) ? t.frequency : 'once';
    const createdDate = getTaskCreatedDate(t, fallbackDate);
    const dueDate = isValidISODate(t?.dueDate) ? t.dueDate : createdDate;
    let startDate = isValidISODate(t?.startDate) ? t.startDate : dueDate;
    let endDate = isValidISODate(t?.endDate) ? t.endDate : startDate;
    if (freq === 'range' && startDate > endDate) {
      const tmp = startDate;
      startDate = endDate;
      endDate = tmp;
    }
    const customDates = getNormalizedCustomDates({ ...t, dueDate, createdDate }, fallbackDate);
    const defaultDow = fromISO(startDate).getDay();
    const weekDays =
      Array.isArray(t?.weekDays) && t.weekDays.length > 0
        ? [...new Set(t.weekDays.map(Number).filter((n) => n >= 0 && n <= 6))].sort((a, b) => a - b)
        : [defaultDow];
    const monthDay = Math.min(31, Math.max(1, Number(t?.monthDay) || fromISO(startDate).getDate()));
    return {
      ...t,
      frequency: freq,
      createdDate,
      dueDate,
      startDate,
      endDate,
      customDates,
      weekDays,
      monthDay,
      completedDates: Array.isArray(t?.completedDates) ? t.completedDates.filter(isValidISODate) : [],
    };
  });
}
