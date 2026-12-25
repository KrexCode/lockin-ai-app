import React, { useState } from 'react';
import { Bot, Plus, Flag } from 'lucide-react';
import StickyNoteCard from './StickyNoteCard';
import QuickPinNoteSlot from './QuickPinNoteSlot';
import { fireTrophyConfetti } from '../utils/confettiHelper';
import { getChallengeEfficiency } from '../utils/habitMetrics';

export default function ChallengesView({
  ui,
  isDark,
  today,
  activeChallenges,
  setAiOpen,
  setChallengeModalOpen,
  requestDeleteChallenge,
  toggleChallengeCheckIn,
  onToggleChallengeReminder,
}) {
  const [goldCelebratingId, setGoldCelebratingId] = useState(null);

  const handleChallengeCheckIn = (challenge) => {
    const dates = challenge.completedDates || [];
    const willComplete = !dates.includes(today) && dates.length + 1 >= Math.max(1, challenge.totalDays || 1);
    if (willComplete) {
      setGoldCelebratingId(challenge.id);
      fireTrophyConfetti();
      setTimeout(() => {
        setGoldCelebratingId(null);
        toggleChallengeCheckIn(challenge.id, today);
      }, 650);
    } else {
      toggleChallengeCheckIn(challenge.id, today);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className={`font-hand text-xl font-bold leading-none ${isDark ? 'text-violet-400' : 'text-violet-600'}`}>
            Day / Week / Month Sprints
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">
            Pinned Challenge Board
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setAiOpen(true)}
            className={`h-10 px-4 rounded-full border text-xs font-bold flex items-center gap-1.5 ${ui.card} ${
              isDark ? 'text-indigo-400' : 'text-indigo-600'
            }`}
          >
            <Bot className="w-4 h-4" /> Ask LockIn AI
          </button>
          <button
            onClick={() => setChallengeModalOpen(true)}
            className="h-10 px-4 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-md active:scale-95 transition-transform"
          >
            <Plus className="w-4 h-4" /> New Challenge
          </button>
        </div>
      </div>

      {activeChallenges.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <div className={`rounded-3xl border border-dashed p-10 text-center flex flex-col items-center justify-center ${ui.border} ${ui.card}`}>
            <Flag className="w-8 h-8 text-indigo-400 mb-2" />
            <p className="text-sm font-bold">No active challenges</p>
            <p className={`font-hand text-lg mt-1 ${ui.textMuted}`}>Pin a timed challenge to unlock a Trophy!</p>
          </div>
          <QuickPinNoteSlot
            isDark={isDark}
            label="+ Pin a new timed challenge"
            sub="7-day sprint, 2-week goal, or 30-day streak"
            onClick={() => setChallengeModalOpen(true)}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 min-[390px]:grid-cols-2 lg:grid-cols-3 gap-5 pt-2">
          {activeChallenges.map((c, idx) => {
            const eff = getChallengeEfficiency(c, today);
            const doneToday = eff.validDoneDates.includes(today);

            return (
              <StickyNoteCard
                key={c.id}
                item={c}
                kind="challenge"
                isDark={isDark}
                done={doneToday}
                index={idx}
                goldCelebration={goldCelebratingId === c.id}
                challengeProgress={{
                  doneDays: eff.doneCount,
                  totalDays: eff.totalDays,
                  pct: eff.completionPct,
                  completed: c.status === 'completed',
                }}
                onToggleComplete={() => handleChallengeCheckIn(c)}
                onToggleReminder={() => onToggleChallengeReminder?.(c.id)}
                onDelete={() => requestDeleteChallenge(c)}
              />
            );
          })}

          <QuickPinNoteSlot
            isDark={isDark}
            label="+ Pin a new timed challenge"
            sub="Completing 100% unlocks a Gold Trophy"
            onClick={() => setChallengeModalOpen(true)}
          />
        </div>
      )}
    </div>
  );
}
