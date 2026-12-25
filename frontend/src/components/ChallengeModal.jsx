import React from 'react';
import { X } from 'lucide-react';
import { CATEGORIES } from '../utils/habitMetrics';
import { clampToToday, todayISO } from '../utils/dateUtils';
import BottomSheetModal from './BottomSheetModal';

export default function ChallengeModal({
  ui,
  open,
  onClose,
  today = todayISO(),
  challengeForm,
  setChallengeForm,
  onSubmit,
}) {
  const safeCreatedValue = clampToToday(challengeForm.createdDate || today, today);
  return (
    <BottomSheetModal open={open} onClose={onClose} cardClassName={ui.card}>
      <div className={`px-6 py-4 border-b flex items-center justify-between ${ui.border}`}>
        <div>
          <h3 className="text-base font-extrabold">Pin New Timed Challenge</h3>
          <p className={`font-hand text-base ${ui.textMuted}`}>Day, week, or month sprint for your trophy shelf</p>
        </div>
        <button type="button" onClick={onClose} className={`w-9 h-9 rounded-full flex items-center justify-center ${ui.textMuted}`}>
          <X className="w-4 h-4" />
        </button>
      </div>
      <form onSubmit={onSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto">
        <div>
          <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>Challenge Name</label>
          <input
            type="text"
            required
            maxLength={60}
            value={challengeForm.title}
            onChange={(e) => setChallengeForm((s) => ({ ...s, title: e.target.value }))}
            placeholder="e.g., 7-Day Zero Sugar Sprint"
            className={`w-full h-11 px-3.5 rounded-xl border text-base sm:text-sm focus:outline-none ${ui.input}`}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>Duration</label>
            <input
              type="number"
              min="1"
              max="365"
              required
              value={challengeForm.durationCount}
              onChange={(e) => setChallengeForm((s) => ({ ...s, durationCount: e.target.value }))}
              className={`w-full h-11 px-3 rounded-xl border text-base sm:text-sm focus:outline-none ${ui.input}`}
            />
          </div>
          <div>
            <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>Unit</label>
            <select
              value={challengeForm.durationUnit}
              onChange={(e) => setChallengeForm((s) => ({ ...s, durationUnit: e.target.value }))}
              className={`w-full h-11 px-3 rounded-xl border text-base sm:text-sm focus:outline-none ${ui.input}`}
            >
              <option value="day">Day(s)</option>
              <option value="week">Week(s)</option>
              <option value="month">Month(s)</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>Category</label>
            <select
              value={challengeForm.category}
              onChange={(e) => setChallengeForm((s) => ({ ...s, category: e.target.value }))}
              className={`w-full h-11 px-3 rounded-xl border text-base sm:text-sm focus:outline-none ${ui.input}`}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>In-App Reminder Time</label>
            <input
              type="time"
              value={challengeForm.reminderTime}
              onChange={(e) => setChallengeForm((s) => ({ ...s, reminderTime: e.target.value }))}
              className={`w-full h-11 px-3 rounded-xl border text-base sm:text-sm focus:outline-none ${ui.input}`}
            />
          </div>
        </div>
        <div>
          <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>Note (optional)</label>
          <input
            type="text"
            maxLength={100}
            value={challengeForm.note}
            onChange={(e) => setChallengeForm((s) => ({ ...s, note: e.target.value }))}
            placeholder="e.g., No desserts or sugary drinks"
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
                setChallengeForm((s) => ({
                  ...s,
                  createdDate: clampToToday(e.target.value || today, today),
                }))
              }
              className={`w-full h-11 px-3 rounded-xl border text-base sm:text-sm font-semibold focus:outline-none ${ui.input}`}
            />
          </div>
          <p className={`text-[11px] leading-snug pb-1 ${ui.textMuted}`}>
            Pick today or any past date. Challenge progress &amp; points track from this date.
          </p>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className={`h-11 px-4 rounded-full text-sm font-semibold ${ui.textMuted}`}>
            Cancel
          </button>
          <button type="submit" className="h-11 px-6 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-sm font-bold shadow-lg active:scale-95 transition-transform">
            Pin Challenge
          </button>
        </div>
      </form>
    </BottomSheetModal>
  );
}
