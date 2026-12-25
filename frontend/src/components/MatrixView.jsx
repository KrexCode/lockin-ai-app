import React from 'react';
import { Check } from 'lucide-react';
import { formatShort, fromISO } from '../utils/dateUtils';
import {
  getHabitCreatedDate,
  getHabitRate,
  getHabitStreak,
  getTier,
  isHabitCompleted,
} from '../utils/habitMetrics';

export default function MatrixView({
  ui,
  isDark,
  data,
  today,
  matrixDays,
  setMatrixDays,
  matrixDates,
  toggleHabit,
}) {
  const getTierBadgeClass = (tier) => (isDark ? tier.darkBg : tier.lightBg);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-indigo-400">Multi-Day Matrix</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5">Habit Grid</h2>
        </div>
        <div className={`inline-flex p-1 rounded-full border self-start ${ui.cardSoft}`}>
          {[7, 14].map((d) => (
            <button
              key={d}
              onClick={() => setMatrixDays(d)}
              className={`px-3.5 py-1 rounded-full text-xs font-bold ${matrixDays === d ? 'bg-indigo-600 text-white' : ui.textMuted}`}
            >
              {d} Days
            </button>
          ))}
        </div>
      </div>

      <div className={`rounded-3xl border overflow-hidden ${ui.card}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className={`border-b ${ui.border} ${isDark ? 'bg-white/[0.03]' : 'bg-slate-50'}`}>
              <tr>
                <th className={`px-5 py-3.5 text-xs font-bold sticky left-0 z-10 min-w-[190px] ${isDark ? 'bg-[#0f1320]' : 'bg-slate-50'}`}>
                  Habit
                </th>
                {matrixDates.map((iso) => {
                  const d = fromISO(iso);
                  const isT = iso === today;
                  return (
                    <th key={iso} className="px-1.5 py-3 text-center min-w-[44px]">
                      <div className={`text-[10px] font-bold uppercase ${isT ? 'text-indigo-400' : ui.textMuted}`}>
                        {d.toLocaleDateString('en-US', { weekday: 'narrow' })}
                      </div>
                      <div className={`text-xs font-extrabold mt-0.5 ${isT ? 'text-indigo-400' : ''}`}>{d.getDate()}</div>
                    </th>
                  );
                })}
                <th className="px-3 py-3.5 text-xs font-bold text-center">Streak</th>
                <th className="px-3 py-3.5 text-xs font-bold text-center">Eff %</th>
                <th className="px-5 py-3.5 text-xs font-bold text-right">Tier</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? 'divide-white/[0.05]' : 'divide-slate-100'}`}>
              {data.habits.map((h) => {
                const created = getHabitCreatedDate(h, data.logs, today);
                const rate = getHabitRate(data, h.id, 30, today);
                const streak = getHabitStreak(data, h.id, today);
                const tier = getTier(rate);
                return (
                  <tr key={h.id} className={ui.hoverRow}>
                    <td className={`px-5 py-3.5 sticky left-0 z-10 ${isDark ? 'bg-[#0f1320]' : 'bg-white'}`}>
                      <div className="flex items-center gap-3">
                        <span className="w-8 h-8 rounded-xl flex items-center justify-center text-base shrink-0" style={{ backgroundColor: `${h.color}22` }}>
                          {h.icon}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-bold truncate max-w-[145px]">{h.name}</p>
                          <p className={`text-[10px] ${ui.textMuted}`}>{h.category} · Created {formatShort(created)}</p>
                        </div>
                      </div>
                    </td>
                    {matrixDates.map((iso) => {
                      const beforeCreated = iso < created;
                      if (beforeCreated) {
                        return (
                          <td key={iso} className="px-1 py-2 text-center">
                            <span
                              title={`Not active yet (Created ${formatShort(created)})`}
                              className={`w-7 h-7 mx-auto rounded-lg flex items-center justify-center text-xs font-bold select-none ${
                                isDark ? 'text-slate-600' : 'text-slate-300'
                              }`}
                            >
                              ·
                            </span>
                          </td>
                        );
                      }
                      const done = isHabitCompleted(data, h.id, iso);
                      return (
                        <td key={iso} className="px-1 py-2 text-center">
                          <button
                            type="button"
                            onClick={() => toggleHabit(h.id, iso)}
                            className={`w-7 h-7 mx-auto rounded-lg border flex items-center justify-center ${
                              done ? 'bg-gradient-to-br from-emerald-400 to-teal-500 border-transparent text-white' : isDark ? 'bg-white/[0.03] border-white/10' : 'bg-slate-50 border-slate-200'
                            }`}
                          >
                            {done && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          </button>
                        </td>
                      );
                    })}
                    <td className="px-3 py-3 text-center text-xs font-extrabold text-amber-400">🔥 {streak}</td>
                    <td className="px-3 py-3 text-center text-xs font-extrabold">{rate}%</td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getTierBadgeClass(tier)}`}>
                        {tier.emoji} {tier.name}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
