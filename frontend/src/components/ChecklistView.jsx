import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  useDroppable,
} from '@dnd-kit/core';
import { ChevronLeft, ChevronRight, Columns3, LayoutGrid, Plus, Sparkles } from 'lucide-react';
import { addDays, formatReadable, formatShort, fromISO } from '../utils/dateUtils';
import {
  CATEGORIES,
  getDayStats,
  getHabitRate,
  getHabitStreak,
  getChallengeEfficiency,
  isChallengeActiveOnDate,
  isHabitActiveOnDate,
  isHabitCompleted,
} from '../utils/habitMetrics';
import StickyNoteCard from './StickyNoteCard';
import QuickPinNoteSlot from './QuickPinNoteSlot';
import { fireTrophyConfetti } from '../utils/confettiHelper';

function DroppableColumn({ id, title, badgeCount, accentClass, isDark, ui, children }) {
  const { isOver, setNodeRef } = useDroppable({ id });

  return (
    <div
      ref={setNodeRef}
      className={`rounded-3xl border p-3.5 sm:p-4 flex flex-col gap-3.5 min-h-[280px] transition-colors ${isOver
        ? isDark
          ? 'bg-indigo-500/15 border-indigo-400/50'
          : 'bg-indigo-50/90 border-indigo-400'
        : isDark
          ? 'bg-white/[0.025] border-white/[0.07]'
          : 'bg-white/65 border-slate-200/80'
        }`}
    >
      <div className={`flex items-center justify-between px-1 pb-2 border-b ${ui.border}`}>
        <div className="flex items-center gap-2">
          <span className={`w-2.5 h-2.5 rounded-full ${accentClass}`} />
          <h3 className="text-xs font-extrabold uppercase tracking-wider">{title}</h3>
        </div>
        <span className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full ${ui.cardSoft}`}>
          {badgeCount}
        </span>
      </div>
      <div className="space-y-4 flex-1">{children}</div>
    </div>
  );
}

const MAGNETIC_FILTERS = [
  { id: 'all', label: 'All', dot: 'bg-indigo-500' },
  { id: 'habits', label: 'Habits', dot: 'bg-emerald-500' },
  { id: 'challenges', label: 'Challenges', dot: 'bg-violet-500' },
  { id: 'pending', label: 'Pending', dot: 'bg-amber-500' },
  { id: 'completed', label: 'Done', dot: 'bg-teal-500' },
  { id: 'Morning', label: 'Morning', dot: 'bg-sky-500' },
  { id: 'Evening', label: 'Evening', dot: 'bg-rose-500' },
];

export default function ChecklistView({
  ui,
  isDark,
  data,
  today,
  selectedDate,
  setSelectedDate,
  stripDates,
  categoryFilter,
  setCategoryFilter,
  toggleHabit,
  toggleChallengeCheckIn,
  onToggleHabitReminder,
  onToggleChallengeReminder,
  onMoveItemColumn,
  markAllForDate,
  eraseSingleDayData,
  setConfirmState,
  openEditModal,
  requestDeleteHabit,
  requestDeleteChallenge,
  onOpenQuickPin,
}) {
  const [viewMode, setViewMode] = useState('wall'); // 'wall' | 'board'
  const [magneticFilter, setMagneticFilter] = useState('all');
  const [goldCelebratingId, setGoldCelebratingId] = useState(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } })
  );

  const inProgressForDate = useMemo(
    () => (Array.isArray(data?.inProgressMap?.[selectedDate]) ? data.inProgressMap[selectedDate] : []),
    [data?.inProgressMap, selectedDate]
  );

  // Combine daily habits + active challenges eligible on selectedDate (createdDate <= selectedDate <= today)
  const { allBoardItems, excludedFutureCreatedCount } = useMemo(() => {
    const rawHabits = data.habits || [];
    const eligibleHabits = rawHabits.filter((h) =>
      isHabitActiveOnDate(h, selectedDate, today, data.logs)
    );
    const hiddenHabits = rawHabits.length - eligibleHabits.length;

    const habitItems = eligibleHabits.map((h) => ({
      uid: `habit:${h.id}`,
      id: h.id,
      kind: 'habit',
      raw: h,
      done: isHabitCompleted(data, h.id, selectedDate),
      inProgress: inProgressForDate.includes(`habit:${h.id}`) && !isHabitCompleted(data, h.id, selectedDate),
      category: h.category,
      time: h.time || 'Anytime',
      streak: getHabitStreak(data, h.id, today),
      rate: getHabitRate(data, h.id, 30, today),
    }));

    const rawChallenges = data.challenges || [];
    const eligibleChallenges = rawChallenges.filter((c) =>
      isChallengeActiveOnDate(c, selectedDate, today)
    );
    const hiddenChallenges = rawChallenges.filter((c) => c.status !== 'completed').length -
      eligibleChallenges.filter((c) => c.status !== 'completed').length;

    const challengeItems = eligibleChallenges.map((c) => {
      const eff = getChallengeEfficiency(c, today);
      const doneOnDate = eff.validDoneDates.includes(selectedDate);
      return {
        uid: `challenge:${c.id}`,
        id: c.id,
        kind: 'challenge',
        raw: c,
        done: doneOnDate,
        inProgress: inProgressForDate.includes(`challenge:${c.id}`) && !doneOnDate,
        category: c.category || 'Health',
        time: 'Anytime',
        challengeProgress: {
          doneDays: eff.doneCount,
          totalDays: eff.totalDays,
          pct: eff.completionPct,
          completed: c.status === 'completed',
        },
      };
    });

    return {
      allBoardItems: [...habitItems, ...challengeItems],
      excludedFutureCreatedCount: Math.max(0, hiddenHabits + Math.max(0, hiddenChallenges)),
    };
  }, [data, selectedDate, today, inProgressForDate]);

  const filteredItems = useMemo(() => {
    return allBoardItems.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (magneticFilter === 'habits' && item.kind !== 'habit') return false;
      if (magneticFilter === 'challenges' && item.kind !== 'challenge') return false;
      if (magneticFilter === 'pending' && item.done) return false;
      if (magneticFilter === 'completed' && !item.done) return false;
      if ((magneticFilter === 'Morning' || magneticFilter === 'Evening') && item.time !== magneticFilter) return false;
      return true;
    });
  }, [allBoardItems, categoryFilter, magneticFilter]);

  const todoItems = useMemo(() => filteredItems.filter((x) => !x.done && !x.inProgress), [filteredItems]);
  const inProgressItems = useMemo(() => filteredItems.filter((x) => !x.done && x.inProgress), [filteredItems]);
  const doneItems = useMemo(() => filteredItems.filter((x) => x.done), [filteredItems]);

  const totalBoardCount = allBoardItems.length;
  const lockedInCount = allBoardItems.filter((x) => x.done).length;
  const boardPct = totalBoardCount > 0 ? Math.round((lockedInCount / totalBoardCount) * 100) : 0;

  const handleToggleItemComplete = (entry) => {
    if (entry.kind === 'habit') {
      toggleHabit(entry.id, selectedDate);
    } else {
      const c = entry.raw;
      const dates = c.completedDates || [];
      const willCompleteChallenge = !dates.includes(selectedDate) && dates.length + 1 >= Math.max(1, c.totalDays || 1);
      if (willCompleteChallenge) {
        setGoldCelebratingId(c.id);
        fireTrophyConfetti();
        setTimeout(() => {
          setGoldCelebratingId(null);
          toggleChallengeCheckIn(c.id, selectedDate);
        }, 620);
      } else {
        toggleChallengeCheckIn(c.id, selectedDate);
      }
    }
  };

  const handleMoveColumn = (entry, targetCol) => {
    if (targetCol === 'done' && entry.kind === 'challenge') {
      const c = entry.raw;
      const dates = c.completedDates || [];
      if (!dates.includes(selectedDate) && dates.length + 1 >= Math.max(1, c.totalDays || 1)) {
        setGoldCelebratingId(c.id);
        fireTrophyConfetti();
        setTimeout(() => {
          setGoldCelebratingId(null);
          onMoveItemColumn(entry, targetCol, selectedDate);
        }, 620);
        return;
      }
    }
    onMoveItemColumn(entry, targetCol, selectedDate);
  };

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (!over) return;
    const entry = allBoardItems.find((x) => x.uid === active.id);
    if (!entry) return;
    handleMoveColumn(entry, String(over.id));
  };

  const renderStickyCard = (entry, index, columnMode = false) => (
    <StickyNoteCard
      key={entry.uid}
      item={entry.raw}
      kind={entry.kind}
      isDark={isDark}
      done={entry.done}
      inProgress={entry.inProgress}
      streak={entry.streak || 0}
      rate={entry.rate || 0}
      challengeProgress={entry.challengeProgress || null}
      columnMode={columnMode}
      draggableId={columnMode ? entry.uid : null}
      index={index}
      goldCelebration={entry.kind === 'challenge' && goldCelebratingId === entry.id}
      onToggleComplete={() => handleToggleItemComplete(entry)}
      onMoveColumn={(col) => handleMoveColumn(entry, col)}
      onEdit={entry.kind === 'habit' ? () => openEditModal(entry.raw) : null}
      onToggleReminder={() =>
        entry.kind === 'habit' ? onToggleHabitReminder(entry.id) : onToggleChallengeReminder(entry.id)
      }
      onDelete={() =>
        entry.kind === 'habit' ? requestDeleteHabit(entry.raw) : requestDeleteChallenge(entry.raw)
      }
    />
  );

  return (
    <div className="space-y-5">
      {/* Header + Date Picker + View Toggle */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className={`font-hand text-xl font-bold leading-none ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`}>
            Whiteboard · Daily Habits &amp; Challenges
          </p>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">
            {selectedDate === today ? `Today · ${formatShort(selectedDate)}` : formatReadable(selectedDate)}
          </h2>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Board / Wall View Switch */}
          <div className={`inline-flex p-1 rounded-full border ${ui.cardSoft}`}>
            <button
              type="button"
              onClick={() => setViewMode('wall')}
              className={`h-9 px-3 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all ${viewMode === 'wall' ? 'bg-indigo-600 text-white shadow-sm' : ui.textMuted
                }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" /> Wall
            </button>
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`h-9 px-3 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all ${viewMode === 'board' ? 'bg-indigo-600 text-white shadow-sm' : ui.textMuted
                }`}
            >
              <Columns3 className="w-3.5 h-3.5" /> Board
            </button>
          </div>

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
            title={selectedDate >= today ? 'Future day entries are locked' : 'Next day'}
            className={`w-10 h-10 rounded-full border flex items-center justify-center ${ui.card} ${
              selectedDate >= today ? 'opacity-40 cursor-not-allowed' : ''
            }`}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setSelectedDate(today)}
            className={`h-10 px-3.5 rounded-full text-xs font-bold ${isDark ? 'bg-indigo-500/15 text-indigo-400' : 'bg-indigo-100 text-indigo-700'
              }`}
          >
            Today
          </button>
        </div>
      </div>

      {/* 7-Day Snap Strip (past days through today; future days locked out) */}
      <div className="flex sm:grid sm:grid-cols-7 gap-2 overflow-x-auto snap-x no-scrollbar pb-1">
        {stripDates.map((iso) => {
          const d = fromISO(iso);
          const stats = getDayStats(data, iso, today);
          const selected = iso === selectedDate;
          return (
            <motion.button
              key={iso}
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => setSelectedDate(iso)}
              className={`snap-start shrink-0 min-w-[60px] sm:min-w-0 flex flex-col items-center py-2.5 px-2 rounded-2xl border transition-colors ${selected
                ? 'bg-gradient-to-b from-indigo-600 to-violet-600 text-white border-indigo-400/50 shadow-lg'
                : ui.card
                }`}
            >
              <span className={`text-[10px] font-bold uppercase ${selected ? 'text-indigo-100' : ui.textMuted}`}>
                {d.toLocaleDateString('en-US', { weekday: 'short' })}
              </span>
              <span className="text-base font-extrabold mt-0.5">{d.getDate()}</span>
              <span
                className={`mt-1.5 w-2 h-2 rounded-full ${selected
                  ? 'bg-white'
                  : stats.hasScheduled && stats.rate === 100
                    ? 'bg-emerald-400'
                    : stats.hasScheduled && stats.rate > 0
                      ? 'bg-indigo-400'
                      : isDark
                        ? 'bg-white/15'
                        : 'bg-slate-300'
                  }`}
              />
            </motion.button>
          );
        })}
      </div>

      {/* Past-date / Created-date notice banner when viewing an earlier date */}
      {(selectedDate < today || excludedFutureCreatedCount > 0) && (
        <div
          className={`rounded-2xl border px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 ${
            isDark ? 'bg-indigo-500/10 border-indigo-400/25 text-indigo-200' : 'bg-indigo-50 border-indigo-200 text-indigo-800'
          }`}
        >
          <span>
            {selectedDate < today
              ? `Viewing past day (${formatShort(selectedDate)}) — check-ins apply to active notes created on or before this date.`
              : `Notes created after ${formatShort(selectedDate)} do not count against this day.`}
          </span>
          {excludedFutureCreatedCount > 0 && (
            <span className="font-bold opacity-85">
              {excludedFutureCreatedCount} item(s) created after {formatShort(selectedDate)} hidden
            </span>
          )}
        </div>
      )}

      {/* Whiteboard Progress Marker Strip */}
      <div className={`rounded-3xl border p-4 sm:p-5 space-y-3 ${ui.card}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
            <span className="font-hand text-xl sm:text-2xl font-bold tracking-wide">
              {selectedDate === today ? "Today's Sticky Notes:" : 'Sticky Notes:'}{' '}
              <span className={isDark ? 'text-emerald-400' : 'text-emerald-600'}>
                {lockedInCount} / {totalBoardCount} Locked In
              </span>
            </span>
            <span className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full ${ui.cardSoft}`}>
              {boardPct}%
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onOpenQuickPin}
              className={`h-9 px-3.5 rounded-full text-xs font-bold flex items-center gap-1 ${isDark ? 'bg-indigo-500/15 text-indigo-400' : 'bg-indigo-100 text-indigo-700'
                }`}
            >
              <Plus className="w-3.5 h-3.5" /> Pin Note
            </button>
            <button
              type="button"
              onClick={() => markAllForDate(selectedDate)}
              className={`h-9 px-3.5 rounded-full text-xs font-bold ${isDark ? 'bg-emerald-500/15 text-emerald-400' : 'bg-emerald-100 text-emerald-700'
                }`}
            >
              Lock All In
            </button>
            <button
              type="button"
              onClick={() =>
                setConfirmState({
                  title: `Erase ${formatShort(selectedDate)}?`,
                  message: `Clear all habit & challenge check-ins on ${formatReadable(selectedDate)}?`,
                  onConfirm: () => eraseSingleDayData(selectedDate),
                })
              }
              className={`h-9 px-3.5 rounded-full text-xs font-bold ${isDark ? 'bg-rose-500/15 text-rose-400' : 'bg-rose-100 text-rose-700'
                }`}
            >
              Erase Day
            </button>
          </div>
        </div>

        {/* Marker-style animated progress bar */}
        <div className={`h-3 rounded-full overflow-hidden relative ${isDark ? 'bg-white/10' : 'bg-slate-200/80'}`}>
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${boardPct}%` }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-400 relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer" />
          </motion.div>
        </div>

        {/* Magnetic Filter Strip */}
        <div className={`pt-2 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${ui.border}`}>
          <div className="flex items-center gap-1.5 overflow-x-auto snap-x no-scrollbar py-0.5">
            {MAGNETIC_FILTERS.map((f) => {
              const active = magneticFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setMagneticFilter(f.id)}
                  className={`snap-start shrink-0 h-9 px-3.5 rounded-full text-xs font-bold border flex items-center gap-1.5 transition-all ${active
                    ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white border-transparent shadow-md'
                    : `${ui.cardSoft} ${ui.textMuted} hover:border-indigo-400/40`
                    }`}
                >
                  <span className={`w-2 h-2 rounded-full ${active ? 'bg-white' : f.dot}`} />
                  {f.label}
                </button>
              );
            })}
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className={`h-9 px-3 rounded-full border text-base sm:text-xs font-semibold focus:outline-none shrink-0 ${ui.input}`}
          >
            <option value="all">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      {/* WALL VIEW: Free-flowing pinned sticky note grid */}
      {viewMode === 'wall' ? (
        <div className="grid grid-cols-1 min-[390px]:grid-cols-2 lg:grid-cols-3 gap-5 pt-2">
          {filteredItems.map((entry, idx) => renderStickyCard(entry, idx, false))}
          <QuickPinNoteSlot
            isDark={isDark}
            label="+ Pin a new habit or challenge"
            sub="Daily rituals or timed sprints"
            onClick={onOpenQuickPin}
          />
        </div>
      ) : (
        /* BOARD VIEW: 3 Interactive Drag-and-Drop Whiteboard Columns */
        <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-1">
            <DroppableColumn
              id="todo"
              title="Pinned / To Do"
              badgeCount={todoItems.length}
              accentClass="bg-amber-400"
              isDark={isDark}
              ui={ui}
            >
              {todoItems.map((entry, idx) => renderStickyCard(entry, idx, true))}
              <QuickPinNoteSlot
                isDark={isDark}
                label="+ Pin new note"
                sub="Add habit or challenge"
                onClick={onOpenQuickPin}
              />
            </DroppableColumn>

            <DroppableColumn
              id="in_progress"
              title="In Progress"
              badgeCount={inProgressItems.length}
              accentClass="bg-indigo-500"
              isDark={isDark}
              ui={ui}
            >
              {inProgressItems.length === 0 ? (
                <p className={`font-hand text-lg text-center py-10 ${ui.textMuted}`}>
                  Drag a sticky note here or tap Start!
                </p>
              ) : (
                inProgressItems.map((entry, idx) => renderStickyCard(entry, idx, true))
              )}
            </DroppableColumn>

            <DroppableColumn
              id="done"
              title="Locked In / Done"
              badgeCount={doneItems.length}
              accentClass="bg-emerald-500"
              isDark={isDark}
              ui={ui}
            >
              {doneItems.length === 0 ? (
                <p className={`font-hand text-lg text-center py-10 ${ui.textMuted}`}>
                  Drop completed notes here to lock them in!
                </p>
              ) : (
                doneItems.map((entry, idx) => renderStickyCard(entry, idx, true))
              )}
            </DroppableColumn>
          </div>
        </DndContext>
      )}
    </div>
  );
}
