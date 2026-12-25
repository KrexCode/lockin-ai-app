import React from 'react';
import { CheckSquare, Flag, ListTodo, X } from 'lucide-react';
import BottomSheetModal from './BottomSheetModal';

export default function QuickPinModal({
  ui,
  isDark,
  open,
  onClose,
  onPickHabit,
  onPickTask,
  onPickChallenge,
}) {
  return (
    <BottomSheetModal open={open} onClose={onClose} maxWidthClass="sm:max-w-2xl" cardClassName={ui.card}>
      <div className={`px-6 py-4 border-b flex items-center justify-between ${ui.border}`}>
        <div>
          <h3 className="text-base font-extrabold">Pin to Your Whiteboard</h3>
          <p className={`font-hand text-base ${ui.textMuted}`}>Choose whether to track a Habit, Task, or Challenge</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className={`w-9 h-9 rounded-full flex items-center justify-center ${ui.textMuted} hover:bg-black/5 dark:hover:bg-white/10`}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => {
            onClose();
            onPickHabit();
          }}
          className={`rounded-2xl border p-4 text-left transition-all active:scale-[0.98] ${
            isDark
              ? 'bg-emerald-500/15 border-emerald-400/35 hover:border-emerald-400'
              : 'bg-[#bbf7d0] border-emerald-300 hover:shadow-md'
          }`}
        >
          <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center mb-3 shadow-sm">
            <CheckSquare className="w-5 h-5" />
          </div>
          <p className="text-sm font-extrabold">Daily Habit</p>
          <p className={`text-xs mt-1 ${isDark ? 'text-emerald-200/80' : 'text-slate-700'}`}>
            Daily recurring ritual with Created Date, streaks &amp; Overview analytics.
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            onClose();
            onPickTask?.();
          }}
          className={`rounded-2xl border p-4 text-left transition-all active:scale-[0.98] ${
            isDark
              ? 'bg-sky-500/15 border-sky-400/35 hover:border-sky-400'
              : 'bg-[#bae6fd] border-sky-300 hover:shadow-md'
          }`}
        >
          <div className="w-10 h-10 rounded-xl bg-sky-500 text-white flex items-center justify-center mb-3 shadow-sm">
            <ListTodo className="w-5 h-5" />
          </div>
          <p className="text-sm font-extrabold">Task</p>
          <p className={`text-xs mt-1 ${isDark ? 'text-sky-200/80' : 'text-slate-700'}`}>
            Single-Day, Daily, Specific Dates, Date Range, Weekly or Monthly to-do.
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            onClose();
            onPickChallenge();
          }}
          className={`rounded-2xl border p-4 text-left transition-all active:scale-[0.98] ${
            isDark
              ? 'bg-violet-500/15 border-violet-400/35 hover:border-violet-400'
              : 'bg-[#e9d5ff] border-purple-300 hover:shadow-md'
          }`}
        >
          <div className="w-10 h-10 rounded-xl bg-violet-600 text-white flex items-center justify-center mb-3 shadow-sm">
            <Flag className="w-5 h-5" />
          </div>
          <p className="text-sm font-extrabold">Timed Challenge</p>
          <p className={`text-xs mt-1 ${isDark ? 'text-violet-200/80' : 'text-slate-700'}`}>
            Day, week, or month sprint that unlocks a Gold Trophy.
          </p>
        </button>
      </div>
    </BottomSheetModal>
  );
}
