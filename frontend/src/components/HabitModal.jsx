import React from 'react';
import { X } from 'lucide-react';
import { CATEGORIES, ICONS, ACCENTS, TIMES } from '../utils/habitMetrics';
import { clampToToday, todayISO } from '../utils/dateUtils';
import BottomSheetModal from './BottomSheetModal';

export default function HabitModal({
  ui,
  open,
  onClose,
  today = todayISO(),
  editingHabit,
  formState,
  setFormState,
  onSubmit,
}) {
  const safeCreatedValue = clampToToday(
    formState.createdDate || (editingHabit ? editingHabit.createdDate : today) || today,
    today
  );
  return (
    <BottomSheetModal open={open} onClose={onClose} cardClassName={ui.card}>
      <div className={`px-6 py-4 border-b flex items-center justify-between ${ui.border}`}>
        <div>
          <h3 className="text-base font-extrabold">{editingHabit ? 'Edit Daily Habit' : 'Pin New Daily Habit'}</h3>
          <p className={`font-hand text-base ${ui.textMuted}`}>Daily ritual tracked in Overview &amp; Streaks</p>
        </div>
        <button type="button" onClick={onClose} className={`w-9 h-9 rounded-full flex items-center justify-center ${ui.textMuted}`}>
          <X className="w-4 h-4" />
        </button>
      </div>
      <form onSubmit={onSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto">
        <div>
          <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>Daily Habit Name</label>
          <input
            type="text"
            required
            maxLength={60}
            value={formState.name}
            onChange={(e) => setFormState((s) => ({ ...s, name: e.target.value }))}
            placeholder="e.g., Morning Walk (30m)"
            className={`w-full h-11 px-3.5 rounded-xl border text-base sm:text-sm focus:outline-none ${ui.input}`}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>Category</label>
            <select
              value={formState.category}
              onChange={(e) => setFormState((s) => ({ ...s, category: e.target.value }))}
              className={`w-full h-11 px-3 rounded-xl border text-base sm:text-sm focus:outline-none ${ui.input}`}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>Time of Day</label>
            <select
              value={formState.time || 'Morning'}
              onChange={(e) => setFormState((s) => ({ ...s, time: e.target.value }))}
              className={`w-full h-11 px-3 rounded-xl border text-base sm:text-sm focus:outline-none ${ui.input}`}
            >
              {TIMES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>Reminder</label>
            <input
              type="time"
              value={formState.reminderTime}
              onChange={(e) => setFormState((s) => ({ ...s, reminderTime: e.target.value }))}
              className={`w-full h-11 px-2.5 rounded-xl border text-base sm:text-sm focus:outline-none ${ui.input}`}
            />
          </div>
          <div>
            <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>Icon</label>
            <select
              value={formState.icon}
              onChange={(e) => setFormState((s) => ({ ...s, icon: e.target.value }))}
              className={`w-full h-11 px-2.5 rounded-xl border text-base sm:text-sm focus:outline-none ${ui.input}`}
            >
              {ICONS.map((ic) => (
                <option key={ic} value={ic}>{ic}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>Note Color</label>
            <select
              value={formState.color}
              onChange={(e) => setFormState((s) => ({ ...s, color: e.target.value }))}
              className={`w-full h-11 px-2.5 rounded-xl border text-base sm:text-sm focus:outline-none ${ui.input}`}
            >
              {ACCENTS.map((a) => (
                <option key={a.value} value={a.value}>{a.label}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>Handwritten Note / Target (optional)</label>
          <input
            type="text"
            maxLength={100}
            value={formState.note}
            onChange={(e) => setFormState((s) => ({ ...s, note: e.target.value }))}
            placeholder="e.g., 500ml water right after waking up"
            className={`w-full h-11 px-3.5 rounded-xl border text-base sm:text-sm focus:outline-none ${ui.input}`}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
          <div>
            <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>
              Created Date (Defaults to Today)
            </label>
            <input
              type="date"
              required
              max={today}
              value={safeCreatedValue}
              onChange={(e) =>
                setFormState((s) => ({
                  ...s,
                  createdDate: clampToToday(e.target.value || today, today),
                }))
              }
              className={`w-full h-11 px-3 rounded-xl border text-base sm:text-sm font-semibold focus:outline-none ${ui.input}`}
            />
          </div>
          <p className={`text-[11px] leading-snug pb-1 ${ui.textMuted}`}>
            Pick today or any past date to track earlier entries. Efficiency &amp; points count from this date onward.
          </p>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className={`h-11 px-4 rounded-full text-sm font-semibold ${ui.textMuted}`}>
            Cancel
          </button>
          <button type="submit" className="h-11 px-6 rounded-full bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-white text-sm font-bold shadow-lg active:scale-95 transition-transform">
            {editingHabit ? 'Update Note' : 'Pin to Board'}
          </button>
        </div>
      </form>
    </BottomSheetModal>
  );
}
