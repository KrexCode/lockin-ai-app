import React, { useMemo, useState } from 'react';
import { Bell, BellOff, CalendarDays, ChevronLeft, ChevronRight, ListTodo, Pencil, Plus, Trash2 } from 'lucide-react';
import { addDays, formatReadable, formatShort, formatTime12 } from '../utils/dateUtils';
import { CATEGORIES } from '../utils/habitMetrics';
import { resolveNotePalette, getNoteTilt } from '../utils/stickyTheme';
import {
  TASK_FREQUENCIES,
  VALID_TASK_FREQUENCIES,
  getNormalizedCustomDates,
  getNormalizedRangeDates,
  getTaskScheduleLabel,
  isTaskCompletedOnDate,
  isTaskScheduledOnDate,
} from '../utils/taskUtils';
import QuickPinNoteSlot from './QuickPinNoteSlot';
import { fireNoteConfetti } from '../utils/confettiHelper';

const TYPE_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'once', label: 'Single Day' },
  { id: 'daily', label: 'Daily' },
  { id: 'dates', label: 'Specific Dates' },
  { id: 'range', label: 'Date Range' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'pending', label: 'Pending' },
  { id: 'done', label: 'Done' },
];

export default function TasksView({
  ui,
  isDark,
  tasks = [],
  today,
  selectedDate,
  setSelectedDate,
  onOpenNewTask,
  onOpenEditTask,
  onToggleTask,
  onToggleTaskReminder,
  onDeleteTask,
}) {
  const [scope, setScope] = useState('date'); // 'date' | 'all'
  const [typeFilter, setTypeFilter] = useState('all');
  const [catFilter, setCatFilter] = useState('all');

  const baseTasks = useMemo(() => {
    if (scope === 'all') return tasks;
    return tasks.filter((t) => isTaskScheduledOnDate(t, selectedDate));
  }, [tasks, scope, selectedDate]);

  const checkDateForTask = (task) => {
    if (scope !== 'all') return selectedDate;
    const freq = task.frequency || 'once';
    if (freq === 'once' && task.dueDate) return task.dueDate;
    if (freq === 'dates') {
      const list = getNormalizedCustomDates(task, today);
      if (list.includes(today)) return today;
      const past = list.filter((d) => d <= today);
      return past.length ? past[past.length - 1] : list[0];
    }
    if (freq === 'range') {
      const { start, end } = getNormalizedRangeDates(task, today);
      if (today < start) return start;
      if (today > end) return end;
      return today;
    }
    return selectedDate;
  };

  const filteredTasks = useMemo(() => {
    return baseTasks.filter((t) => {
      if (catFilter !== 'all' && t.category !== catFilter) return false;
      const done = isTaskCompletedOnDate(t, checkDateForTask(t));
      if (VALID_TASK_FREQUENCIES.has(typeFilter)) {
        return (t.frequency || 'once') === typeFilter;
      }
      if (typeFilter === 'pending') return !done;
      if (typeFilter === 'done') return done;
      return true;
    });
  }, [baseTasks, catFilter, typeFilter, scope, selectedDate, today]);

  const doneCount = baseTasks.filter((t) => isTaskCompletedOnDate(t, checkDateForTask(t))).length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className={`font-hand text-xl font-bold leading-none ${isDark ? 'text-sky-400' : 'text-sky-600'}`}>
            Single-Day, Daily, Date Range &amp; Recurring To-Dos
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">
            {scope === 'all'
              ? `All Tasks (${tasks.length})`
              : selectedDate === today
                ? `Tasks · Today (${formatShort(selectedDate)})`
                : `Tasks · ${formatReadable(selectedDate)}`}
          </h2>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className={`inline-flex p-1 rounded-full border ${ui.cardSoft}`}>
            <button
              type="button"
              onClick={() => setScope('date')}
              className={`h-9 px-3 rounded-full text-xs font-bold transition-all ${
                scope === 'date' ? 'bg-indigo-600 text-white shadow-sm' : ui.textMuted
              }`}
            >
              By Date
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`h-9 px-3 rounded-full text-xs font-bold transition-all ${
                scope === 'all' ? 'bg-indigo-600 text-white shadow-sm' : ui.textMuted
              }`}
            >
              All Tasks
            </button>
          </div>

          {scope === 'date' && (
            <>
              <button
                type="button"
                onClick={() => setSelectedDate(addDays(selectedDate, -1))}
                aria-label="Previous day"
                className={`w-10 h-10 rounded-full border flex items-center justify-center ${ui.card}`}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <input
                type="date"
                max={today}
                value={selectedDate}
                onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                className={`h-10 px-3 rounded-full border text-base sm:text-xs font-semibold focus:outline-none ${ui.input}`}
              />
              <button
                type="button"
                disabled={selectedDate >= today}
                onClick={() => selectedDate < today && setSelectedDate(addDays(selectedDate, 1))}
                aria-label="Next day"
                className={`w-10 h-10 rounded-full border flex items-center justify-center ${ui.card} ${
                  selectedDate >= today ? 'opacity-40 cursor-not-allowed' : ''
                }`}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedDate(today)}
                className={`h-10 px-3.5 rounded-full text-xs font-bold ${
                  isDark ? 'bg-indigo-500/15 text-indigo-400' : 'bg-indigo-100 text-indigo-700'
                }`}
              >
                Today
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onOpenNewTask}
            className="h-10 px-4 rounded-full bg-gradient-to-r from-sky-500 via-indigo-600 to-violet-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-md active:scale-95 transition-transform"
          >
            <Plus className="w-4 h-4" /> New Task
          </button>
        </div>
      </div>

      {/* Filter & Summary Bar */}
      <div className={`rounded-3xl border p-4 sm:p-5 space-y-3 ${ui.card}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ListTodo className="w-4 h-4 text-sky-500" />
            <span className="text-xs font-bold">
              {baseTasks.length === 0
                ? 'No tasks scheduled for this view'
                : `${doneCount} / ${baseTasks.length} completed`}
            </span>
          </div>
          <span className={`text-[11px] font-medium ${ui.textMuted}`}>
            Tasks live separately from Overview habit &amp; challenge metrics
          </span>
        </div>

        <div className={`pt-2 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${ui.border}`}>
          <div className="flex items-center gap-1.5 overflow-x-auto snap-x no-scrollbar py-0.5">
            {TYPE_FILTERS.map((f) => {
              const active = typeFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTypeFilter(f.id)}
                  className={`snap-start shrink-0 h-9 px-3.5 rounded-full text-xs font-bold border transition-all ${
                    active
                      ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white border-transparent shadow-md'
                      : `${ui.cardSoft} ${ui.textMuted} hover:border-indigo-400/40`
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className={`h-9 px-3 rounded-full border text-base sm:text-xs font-semibold focus:outline-none shrink-0 ${ui.input}`}
          >
            <option value="all">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Task Sticky Note Cards */}
      <div className="grid grid-cols-1 min-[390px]:grid-cols-2 lg:grid-cols-3 gap-5 pt-2">
        {filteredTasks.map((task) => {
          const targetDate = checkDateForTask(task);
          const done = isTaskCompletedOnDate(task, targetDate);
          const isFutureTarget = targetDate > today;
          const palette = resolveNotePalette(task);
          const tilt = getNoteTilt(task.id);
          const reminderActive = task.reminderEnabled !== false;
          const freqMeta = TASK_FREQUENCIES.find((x) => x.id === (task.frequency || 'once')) || TASK_FREQUENCIES[0];
          const timeDisplay = formatTime12(task.reminderTime || '09:00').replace(/\s*\([^)]*\)/, '');
          const subTextClass = isDark ? palette.darkSub : palette.lightSub;
          const tagClass = isDark ? palette.darkTag : palette.lightTag;

          return (
            <div
              key={task.id}
              style={{
                transform: `rotate(${tilt}deg)`,
                backgroundImage: isDark ? palette.darkGradient : palette.lightGradient,
              }}
              className={`relative rounded-2xl border p-4 pt-5 flex flex-col justify-between gap-3 select-none ${
                isDark
                  ? `${palette.darkBorder} ${palette.darkText} backdrop-blur-md sticky-paper-shadow-dark`
                  : `${palette.lightBorder} ${palette.lightText} sticky-paper-shadow-light`
              } ${done ? 'opacity-85' : ''}`}
            >
              {/* Push pin */}
              <div className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center">
                <div
                  className="w-4 h-4 rounded-full relative flex items-center justify-center shadow-[0_5px_8px_rgba(15,23,42,0.42)]"
                  style={{
                    background: `radial-gradient(circle at 35% 30%, ${palette.pinHighlight}, ${palette.pinColor} 68%, #0f172a 140%)`,
                  }}
                >
                  <div className="w-1.5 h-1.5 rounded-full bg-white/80 absolute top-1 left-1" />
                </div>
                <div className="w-1 h-1.5 -mt-0.5 rounded-b-full bg-slate-600/70" />
              </div>

              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                  <span className={`font-hand text-base font-bold leading-none ${subTextClass}`}>
                    {freqMeta.shortLabel}
                  </span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${tagClass}`}>
                    {task.category}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={isFutureTarget}
                  onClick={(e) => {
                    if (!done && !isFutureTarget) fireNoteConfetti(e.currentTarget);
                    onToggleTask(task.id, targetDate);
                  }}
                  aria-label={done ? `Mark ${task.title} pending` : `Mark ${task.title} done`}
                  title={isFutureTarget ? `Future date (${targetDate}) unlocks on that day` : undefined}
                  className={`w-9 h-9 rounded-full border-2 flex items-center justify-center transition-colors shrink-0 ${
                    isFutureTarget
                      ? 'opacity-40 cursor-not-allowed border-slate-400/40'
                      : done
                      ? 'bg-emerald-500 border-emerald-500 text-white shadow-md shadow-emerald-500/30'
                      : isDark
                      ? 'border-white/30 bg-white/5 hover:border-emerald-400'
                      : 'border-slate-700/30 bg-white/60 hover:border-emerald-600'
                  }`}
                >
                  {done ? (
                    <svg viewBox="0 0 24 24" className="w-4 h-4 text-white" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    <span className="w-2 h-2 rounded-full bg-current opacity-20" />
                  )}
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-start gap-2.5">
                  <span className="text-2xl leading-none shrink-0 mt-0.5">{task.icon || '📌'}</span>
                  <div className="min-w-0 flex-1">
                    <h4 className={`text-[15px] font-extrabold leading-snug break-words ${done ? 'line-through opacity-65' : ''}`}>
                      {task.title}
                    </h4>
                    {task.note && (
                      <p className={`font-hand text-[19px] sm:text-xl leading-snug mt-0.5 line-clamp-2 ${subTextClass}`}>
                        {task.note}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border flex items-center gap-1 ${tagClass}`}>
                  <CalendarDays className="w-3 h-3" /> {getTaskScheduleLabel(task)}
                </span>
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${tagClass}`}>
                  ⏰ {timeDisplay}
                </span>
                {task.createdDate && (
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${tagClass}`}>
                    Created {formatShort(task.createdDate)}
                  </span>
                )}
              </div>

              <div className={`pt-2 border-t flex items-center justify-between gap-1.5 ${isDark ? 'border-white/10' : 'border-black/10'}`}>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onOpenEditTask(task)}
                    aria-label={`Edit ${task.title}`}
                    className={`min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center transition-colors ${subTextClass} hover:bg-black/5 dark:hover:bg-white/10`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleTaskReminder(task.id)}
                    aria-label={reminderActive ? 'Mute reminder' : 'Enable reminder'}
                    className={`min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center transition-colors ${
                      reminderActive
                        ? isDark
                          ? 'text-indigo-300'
                          : 'text-indigo-700'
                        : `${subTextClass} opacity-50`
                    } hover:bg-black/5 dark:hover:bg-white/10`}
                  >
                    {reminderActive ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task)}
                    aria-label={`Delete ${task.title}`}
                    className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center transition-colors text-rose-500 hover:bg-rose-500/15"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {isFutureTarget && (
                  <span className={`text-[10px] font-bold ${subTextClass}`}>
                    Unlocks {formatShort(targetDate)}
                  </span>
                )}
              </div>
            </div>
          );
        })}

        <QuickPinNoteSlot
          isDark={isDark}
          label="+ Create a task"
          sub="Single-day, daily, specific dates, range, weekly or monthly"
          onClick={onOpenNewTask}
        />
      </div>
    </div>
  );
}
