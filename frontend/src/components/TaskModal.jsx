import React, { useState, useEffect } from 'react';
import { Plus, X } from 'lucide-react';
import { CATEGORIES, ICONS, ACCENTS } from '../utils/habitMetrics';
import { TASK_FREQUENCIES, WEEKDAY_OPTIONS } from '../utils/taskUtils';
import { daysBetweenInclusive, formatShort, isValidISODate, todayISO } from '../utils/dateUtils';
import BottomSheetModal from './BottomSheetModal';

export default function TaskModal({
  ui,
  isDark,
  open,
  onClose,
  today = todayISO(),
  editingTask,
  taskForm,
  setTaskForm,
  onSubmit,
}) {
  const freq = taskForm.frequency || 'once';
  const weekDays = Array.isArray(taskForm.weekDays) ? taskForm.weekDays : [];
  const customDates = Array.isArray(taskForm.customDates) ? taskForm.customDates : [];
  const [dateDraft, setDateDraft] = useState(today);

  useEffect(() => {
    if (open) {
      setDateDraft(taskForm.dueDate || today);
    }
  }, [open, taskForm.dueDate, today]);

  const toggleWeekday = (dayVal) => {
    setTaskForm((prev) => {
      const current = Array.isArray(prev.weekDays) ? prev.weekDays : [];
      if (current.includes(dayVal)) {
        if (current.length <= 1) return prev;
        return { ...prev, weekDays: current.filter((d) => d !== dayVal) };
      }
      return { ...prev, weekDays: [...current, dayVal].sort((a, b) => a - b) };
    });
  };

  const addSpecificDate = (isoCandidate) => {
    const iso = (isoCandidate || dateDraft || '').trim();
    if (!isValidISODate(iso)) return;
    setTaskForm((prev) => {
      const existing = Array.isArray(prev.customDates) ? prev.customDates : [];
      if (existing.includes(iso)) return prev;
      return { ...prev, customDates: [...existing, iso].sort() };
    });
  };

  const removeSpecificDate = (iso) => {
    setTaskForm((prev) => {
      const existing = Array.isArray(prev.customDates) ? prev.customDates : [];
      if (existing.length <= 1) return prev;
      return { ...prev, customDates: existing.filter((d) => d !== iso) };
    });
  };

  const rangeStart = taskForm.startDate || today;
  const rangeEnd = taskForm.endDate || rangeStart;
  const normStart = rangeStart <= rangeEnd ? rangeStart : rangeEnd;
  const normEnd = rangeStart <= rangeEnd ? rangeEnd : rangeStart;
  const rangeDaysCount = daysBetweenInclusive(normStart, normEnd);

  return (
    <BottomSheetModal open={open} onClose={onClose} cardClassName={ui.card}>
      <div className={`px-6 py-4 border-b flex items-center justify-between ${ui.border}`}>
        <div>
          <h3 className="text-base font-extrabold">{editingTask ? 'Edit Task' : 'Create New Task'}</h3>
          <p className={`font-hand text-lg ${ui.textMuted}`}>
            Single-Day, Daily, Specific Dates, Date Range, Weekly or Monthly
          </p>
        </div>
        <button type="button" onClick={onClose} className={`w-9 h-9 rounded-full flex items-center justify-center ${ui.textMuted}`}>
          <X className="w-4 h-4" />
        </button>
      </div>

      <form onSubmit={onSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto">
        <div>
          <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>Task Name</label>
          <input
            type="text"
            required
            maxLength={70}
            value={taskForm.title}
            onChange={(e) => setTaskForm((s) => ({ ...s, title: e.target.value }))}
            placeholder="e.g., Daily standup, Client delivery sprint, Pay rent..."
            className={`w-full h-11 px-3.5 rounded-xl border text-base sm:text-sm focus:outline-none ${ui.input}`}
          />
        </div>

        {/* Schedule Type Switcher */}
        <div>
          <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>Task Schedule</label>
          <div className={`grid grid-cols-2 sm:grid-cols-3 gap-1.5 p-1.5 rounded-2xl border ${ui.cardSoft}`}>
            {TASK_FREQUENCIES.map((opt) => {
              const active = freq === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTaskForm((s) => ({ ...s, frequency: opt.id }))}
                  className={`h-9 px-2 rounded-xl text-xs font-bold transition-all ${
                    active
                      ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow-sm'
                      : `${ui.textMuted} hover:opacity-80`
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Conditional Schedule Controls */}
        {freq === 'once' && (
          <div>
            <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>Task Date (Single Day)</label>
            <input
              type="date"
              required
              value={taskForm.dueDate || today}
              onChange={(e) => setTaskForm((s) => ({ ...s, dueDate: e.target.value || today }))}
              className={`w-full h-11 px-3 rounded-xl border text-base sm:text-sm font-semibold focus:outline-none ${ui.input}`}
            />
          </div>
        )}

        {freq === 'daily' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div>
              <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>Starts From Date</label>
              <input
                type="date"
                required
                value={taskForm.startDate || today}
                onChange={(e) => setTaskForm((s) => ({ ...s, startDate: e.target.value || today }))}
                className={`w-full h-11 px-3 rounded-xl border text-base sm:text-sm font-semibold focus:outline-none ${ui.input}`}
              />
            </div>
            <p className={`text-[11px] leading-snug pb-1 ${ui.textMuted}`}>
              Repeats every day from this date onward (separate from Overview habit analytics).
            </p>
          </div>
        )}

        {freq === 'dates' && (
          <div className="space-y-2.5">
            <label className={`block text-xs font-bold ${ui.textMuted}`}>
              Pick Specific Dates ({customDates.length} selected)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={dateDraft}
                onChange={(e) => {
                  if (e.target.value) setDateDraft(e.target.value);
                }}
                className={`flex-1 h-11 px-3 rounded-xl border text-base sm:text-sm font-semibold focus:outline-none ${ui.input}`}
              />
              <button
                type="button"
                onClick={() => addSpecificDate(dateDraft)}
                className="h-11 px-3.5 rounded-xl bg-indigo-600 text-white text-xs font-bold flex items-center gap-1 shrink-0 active:scale-95 transition-transform"
              >
                <Plus className="w-3.5 h-3.5" /> Add Date
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {customDates.map((iso) => (
                <span
                  key={iso}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border ${
                    isDark
                      ? 'bg-indigo-500/20 border-indigo-400/35 text-indigo-200'
                      : 'bg-indigo-50 border-indigo-200 text-indigo-700'
                  }`}
                >
                  {formatShort(iso)}
                  {customDates.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeSpecificDate(iso)}
                      aria-label={`Remove ${iso}`}
                      className="hover:text-rose-500 ml-0.5"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              ))}
            </div>
          </div>
        )}

        {freq === 'range' && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>Start Date</label>
                <input
                  type="date"
                  required
                  value={taskForm.startDate || today}
                  onChange={(e) => setTaskForm((s) => ({ ...s, startDate: e.target.value || today }))}
                  className={`w-full h-11 px-3 rounded-xl border text-base sm:text-sm font-semibold focus:outline-none ${ui.input}`}
                />
              </div>
              <div>
                <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>End Date</label>
                <input
                  type="date"
                  required
                  value={taskForm.endDate || taskForm.startDate || today}
                  onChange={(e) => setTaskForm((s) => ({ ...s, endDate: e.target.value || today }))}
                  className={`w-full h-11 px-3 rounded-xl border text-base sm:text-sm font-semibold focus:outline-none ${ui.input}`}
                />
              </div>
            </div>
            <p className={`text-[11px] ${ui.textMuted}`}>
              Active every day from {formatShort(normStart)} to {formatShort(normEnd)} ({rangeDaysCount} day{rangeDaysCount === 1 ? '' : 's'}).
            </p>
          </div>
        )}

        {freq === 'weekly' && (
          <div className="space-y-3">
            <div>
              <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>Repeat On Day(s)</label>
              <div className="grid grid-cols-7 gap-1.5">
                {WEEKDAY_OPTIONS.map((day) => {
                  const selected = weekDays.includes(day.value);
                  return (
                    <button
                      key={day.value}
                      type="button"
                      onClick={() => toggleWeekday(day.value)}
                      className={`h-9 rounded-xl text-[11px] font-bold border transition-all ${
                        selected
                          ? 'bg-indigo-600 border-indigo-500 text-white shadow-sm'
                          : `${ui.cardSoft} ${ui.textMuted}`
                      }`}
                    >
                      {day.short}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>Starts From Date</label>
              <input
                type="date"
                required
                value={taskForm.startDate || today}
                onChange={(e) => setTaskForm((s) => ({ ...s, startDate: e.target.value || today }))}
                className={`w-full h-11 px-3 rounded-xl border text-base sm:text-sm font-semibold focus:outline-none ${ui.input}`}
              />
            </div>
          </div>
        )}

        {freq === 'monthly' && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>Day of Month (1–31)</label>
              <input
                type="number"
                min="1"
                max="31"
                required
                value={taskForm.monthDay ?? 1}
                onChange={(e) =>
                  setTaskForm((s) => ({
                    ...s,
                    monthDay: Math.min(31, Math.max(1, Number(e.target.value) || 1)),
                  }))
                }
                className={`w-full h-11 px-3 rounded-xl border text-base sm:text-sm font-semibold focus:outline-none ${ui.input}`}
              />
            </div>
            <div>
              <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>Starts From Date</label>
              <input
                type="date"
                required
                value={taskForm.startDate || today}
                onChange={(e) => setTaskForm((s) => ({ ...s, startDate: e.target.value || today }))}
                className={`w-full h-11 px-3 rounded-xl border text-base sm:text-sm font-semibold focus:outline-none ${ui.input}`}
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>Category</label>
            <select
              value={taskForm.category}
              onChange={(e) => setTaskForm((s) => ({ ...s, category: e.target.value }))}
              className={`w-full h-11 px-3 rounded-xl border text-base sm:text-sm focus:outline-none ${ui.input}`}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>Reminder</label>
            <input
              type="time"
              value={taskForm.reminderTime}
              onChange={(e) => setTaskForm((s) => ({ ...s, reminderTime: e.target.value }))}
              className={`w-full h-11 px-3 rounded-xl border text-base sm:text-sm focus:outline-none ${ui.input}`}
            />
          </div>
          <div>
            <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>Icon</label>
            <select
              value={taskForm.icon}
              onChange={(e) => setTaskForm((s) => ({ ...s, icon: e.target.value }))}
              className={`w-full h-11 px-3 rounded-xl border text-base sm:text-sm focus:outline-none ${ui.input}`}
            >
              {ICONS.map((ic) => (
                <option key={ic} value={ic}>{ic}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>Note Color</label>
            <select
              value={taskForm.color}
              onChange={(e) => setTaskForm((s) => ({ ...s, color: e.target.value }))}
              className={`w-full h-11 px-3 rounded-xl border text-base sm:text-sm focus:outline-none ${ui.input}`}
            >
              {ACCENTS.map((a) => (
                <option key={a.value} value={a.value}>{a.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>Note / Details (optional)</label>
          <input
            type="text"
            maxLength={100}
            value={taskForm.note}
            onChange={(e) => setTaskForm((s) => ({ ...s, note: e.target.value }))}
            placeholder="Optional checklist note or details..."
            className={`w-full h-11 px-3.5 rounded-xl border text-base sm:text-sm focus:outline-none ${ui.input}`}
          />
        </div>

        <p className={`text-[11px] rounded-xl border px-3 py-2 ${ui.cardSoft} ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
          Tasks stay cleanly separated from Habits &amp; Challenges so they do not clutter your Overview analytics.
        </p>

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className={`h-11 px-4 rounded-full text-sm font-semibold ${ui.textMuted}`}>
            Cancel
          </button>
          <button type="submit" className="h-11 px-6 rounded-full bg-gradient-to-r from-sky-500 via-indigo-600 to-violet-600 text-white text-sm font-bold shadow-lg active:scale-95 transition-transform">
            {editingTask ? 'Update Task' : 'Add Task'}
          </button>
        </div>
      </form>
    </BottomSheetModal>
  );
}
