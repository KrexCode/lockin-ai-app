import React from 'react';
import { motion } from 'framer-motion';
import { Trophy } from 'lucide-react';
import { formatShort } from '../utils/dateUtils';
import { POINTS_CONFIG } from '../utils/habitMetrics';

export default function AchievementsView({ ui, isDark, completedChallenges }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="font-hand text-xl font-bold text-amber-400 leading-none">Hall of Fame</p>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">Achievements &amp; Trophies</h2>
        </div>
        <div className={`px-4 py-2 rounded-full border text-xs font-bold flex items-center gap-2 self-start ${ui.card}`}>
          <Trophy className="w-4 h-4 text-amber-400" /> {completedChallenges.length} Completed
        </div>
      </div>

      {completedChallenges.length === 0 ? (
        <div className={`rounded-3xl border border-dashed p-12 text-center ${ui.border} ${ui.card}`}>
          No trophies yet. Lock in a challenge to 100% to earn one!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {completedChallenges.map((c, idx) => (
            <motion.div
              key={c.id}
              initial={{ opacity: 0, y: 18, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 320, damping: 24, delay: idx * 0.05 }}
              whileHover={{ y: -4, scale: 1.015 }}
              className={`rounded-3xl border p-5 relative overflow-hidden ${
                isDark
                  ? 'bg-gradient-to-br from-amber-500/15 via-[#0f1320] to-emerald-500/15 border-amber-400/35'
                  : 'bg-gradient-to-br from-amber-100/90 via-yellow-50 to-emerald-50 border-amber-300 shadow-sm'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center text-2xl shadow-lg">
                  {c.icon}
                </div>
                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-500 dark:text-emerald-300 border border-emerald-400/30">
                  🏆 Locked In
                </span>
              </div>
              <h3 className="text-base font-extrabold mt-4">{c.title}</h3>
              {c.note && <p className={`font-hand text-[19px] sm:text-xl leading-snug mt-1 ${ui.textMuted}`}>{c.note}</p>}
              <div className={`mt-4 pt-3 border-t flex items-center justify-between gap-2 flex-wrap text-[11px] font-semibold ${ui.border}`}>
                <span className={ui.textMuted}>
                  Created {formatShort(c.createdDate || c.startDate)} · {c.totalDays}d goal · +{POINTS_CONFIG.TROPHY_BONUS} pts
                </span>
                <span className="text-amber-500 font-bold">{c.completedAt ? formatShort(c.completedAt) : 'Earned'}</span>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
