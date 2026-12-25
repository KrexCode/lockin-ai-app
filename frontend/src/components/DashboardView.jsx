import React from 'react';
import { motion } from 'framer-motion';
import {
  Sliders,
  ChevronRight,
  Bell,
  Target,
  Flame,
  TrendingUp,
  Zap,
  AlertTriangle,
  CheckSquare,
  Flag,
  Trophy,
  Check,
  Award,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  Cell,
} from 'recharts';
import ProgressRing from './ProgressRing';
import AnimatedNumber from './AnimatedNumber';
import {
  CONSISTENCY_TIERS,
  POINTS_CONFIG,
  getTier,
  getHabitCreatedDate,
  getHabitRate,
  getHabitStreak,
  isHabitCompleted,
} from '../utils/habitMetrics';
import { clampToToday, currentMonthISO, formatReadable, formatShort, fromISO } from '../utils/dateUtils';
import { fireNoteConfetti } from '../utils/confettiHelper';

export default function DashboardView({
  ui,
  isDark,
  data,
  today,
  rangeMode,
  setRangeMode,
  presetDays,
  setPresetDays,
  selectedMonth,
  setSelectedMonth,
  customStart,
  setCustomStart,
  customEnd,
  setCustomEnd,
  activeDates,
  activeRangeLabel,
  saveCurrentAsDefault,
  resetToDefaultView,
  todayDone,
  todayTotal,
  todayPct,
  currentTier,
  consistency30,
  tierProgressPct,
  consistencyRange,
  totalScheduledRange = 0,
  activeRangeDaysCount = 0,
  pointsSummary = {},
  topStreak,
  bestEver,
  topStreakHabit,
  weeklyNow,
  weeklyDelta,
  totalCheckInsRange,
  syncStatus,
  syncErrorMsg,
  pullFromCloud,
  challengeAvgPct,
  completedChallenges,
  totalChallengesCount,
  activeChallengesCount,
  combinedProgressPct,
  trendData,
  categoryData,
  last7Dates,
  heatmapDays,
  toggleHabit,
  setActiveTab,
  setSelectedDate,
}) {
  const getTierBadgeClass = (tier) => (isDark ? tier.darkBg : tier.lightBg);

  const heroMessage =
    todayPct === 100
      ? 'Perfect day locked in. Incredible discipline!'
      : todayPct >= 70
        ? 'Strong momentum — finish the last few!'
        : todayPct >= 40
          ? 'Halfway there. Keep your streak alive.'
          : 'Start with one small win right now.';

  const maxMonth = currentMonthISO();
  const safePoints = {
    totalPoints: pointsSummary.totalPoints || 0,
    todayPoints: pointsSummary.todayPoints || 0,
    todayMaxPoints: pointsSummary.todayMaxPoints || 0,
    rangePoints: pointsSummary.rangePoints || 0,
    rangeMaxPoints: pointsSummary.rangeMaxPoints || 0,
    perfectDaysCount: pointsSummary.perfectDaysCount || 0,
  };

  const activeHeatmapCells = heatmapDays.filter((c) => c.hasScheduled);
  const perfect12W = activeHeatmapCells.filter((c) => c.rate === 100).length;
  const strong12W = activeHeatmapCells.filter((c) => c.rate >= 70 && c.rate < 100).length;
  const partial12W = activeHeatmapCells.filter((c) => c.rate > 0 && c.rate < 70).length;
  const missed12W = activeHeatmapCells.filter((c) => c.rate === 0).length;
  const done12W = activeHeatmapCells.reduce((acc, c) => acc + c.done, 0);
  const scheduled12W = activeHeatmapCells.reduce((acc, c) => acc + c.total, 0);
  const eff12W = scheduled12W > 0 ? Math.round((done12W / scheduled12W) * 100) : 0;
  const totalActive12W = Math.max(1, activeHeatmapCells.length);
  const rowWeekdays = heatmapDays
    .slice(0, 7)
    .map((c) => fromISO(c.iso).toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 2));

  return (
    <>
      {/* Dashboard Range / Month Picker & Default View Bar */}
      <div className={`rounded-3xl border p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${ui.card}`}>
        <div className="flex items-center gap-2 overflow-x-auto snap-x no-scrollbar pb-0.5">
          <Sliders className="w-4 h-4 text-indigo-400 shrink-0" />
          <span className="text-xs font-extrabold mr-1 shrink-0">View Range:</span>
          {[7, 14, 30].map((d) => (
            <button
              key={d}
              onClick={() => {
                setRangeMode('preset');
                setPresetDays(d);
              }}
              className={`snap-start shrink-0 px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
                rangeMode === 'preset' && presetDays === d
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : `${ui.cardSoft} ${ui.textMuted} border`
              }`}
            >
              {d}D
            </button>
          ))}
          <button
            onClick={() => setRangeMode('month')}
            className={`snap-start shrink-0 px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
              rangeMode === 'month' ? 'bg-indigo-600 text-white' : `${ui.cardSoft} ${ui.textMuted} border`
            }`}
          >
            Month
          </button>
          <button
            onClick={() => setRangeMode('custom')}
            className={`snap-start shrink-0 px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
              rangeMode === 'custom' ? 'bg-indigo-600 text-white' : `${ui.cardSoft} ${ui.textMuted} border`
            }`}
          >
            Custom Range
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {rangeMode === 'month' && (
            <input
              type="month"
              max={maxMonth}
              value={selectedMonth}
              onChange={(e) => {
                const v = e.target.value;
                if (v) setSelectedMonth(v > maxMonth ? maxMonth : v);
              }}
              className={`h-9 px-3 rounded-full border text-base sm:text-xs font-semibold focus:outline-none ${ui.input}`}
            />
          )}
          {rangeMode === 'custom' && (
            <>
              <input
                type="date"
                max={today}
                value={clampToToday(customStart, today)}
                onChange={(e) => e.target.value && setCustomStart(clampToToday(e.target.value, today))}
                className={`h-9 px-2.5 rounded-full border text-base sm:text-xs font-semibold focus:outline-none ${ui.input}`}
              />
              <span className={`text-xs ${ui.textMuted}`}>to</span>
              <input
                type="date"
                max={today}
                value={clampToToday(customEnd, today)}
                onChange={(e) => e.target.value && setCustomEnd(clampToToday(e.target.value, today))}
                className={`h-9 px-2.5 rounded-full border text-base sm:text-xs font-semibold focus:outline-none ${ui.input}`}
              />
            </>
          )}
          <button
            onClick={saveCurrentAsDefault}
            className="h-9 px-3 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-500 dark:text-emerald-400 hover:bg-emerald-500/25 transition-colors"
            title="Save this range as your default dashboard view in PostgreSQL"
          >
            Set Default
          </button>
          <button
            onClick={resetToDefaultView}
            className={`h-9 px-3 rounded-full text-[11px] font-bold border ${ui.cardSoft} ${ui.textMuted}`}
            title="Jump back to your saved default view"
          >
            Default View
          </button>
        </div>
      </div>

      {/* Hero Ring + 2x2 KPIs */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className={`xl:col-span-5 rounded-3xl border p-6 flex flex-col sm:flex-row items-center gap-6 relative overflow-hidden ${ui.card}`}
        >
          <div className={`pointer-events-none absolute -right-12 -top-12 w-48 h-48 rounded-full blur-3xl ${isDark ? 'bg-indigo-500/20' : 'bg-indigo-300/35'}`} />
          <ProgressRing percent={todayPct} size={146} stroke={12} isDark={isDark} />
          <div className="text-center sm:text-left relative z-10 min-w-0">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-2.5">
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${getTierBadgeClass(currentTier)}`}>
                {currentTier.emoji} {currentTier.name} Tier
              </span>
              <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${ui.cardSoft}`}>
                ⭐ {safePoints.todayPoints}/{safePoints.todayMaxPoints} pts today
              </span>
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight leading-tight">
              <AnimatedNumber value={todayDone} /> of {todayTotal} done
            </h2>
            <p className={`font-hand text-lg mt-1 leading-snug ${ui.textMuted}`}>{heroMessage}</p>
            <div className="mt-4 flex flex-wrap justify-center sm:justify-start gap-3">
              <button onClick={() => setActiveTab('checklist')} className="text-xs font-bold text-indigo-500 dark:text-indigo-400 hover:underline flex items-center gap-1">
                Whiteboard <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => setActiveTab('reminders')} className="text-xs font-bold text-amber-500 dark:text-amber-400 hover:underline flex items-center gap-1">
                Reminders <Bell className="w-3 h-3" />
              </button>
            </div>
          </div>
        </motion.div>

        <div className="xl:col-span-7 grid grid-cols-2 gap-4">
          <motion.div
            whileHover={{ y: -2 }}
            className={`rounded-3xl border p-5 flex flex-col justify-between ${ui.card}`}
          >
            <div className="flex items-center justify-between">
              <span className={`text-[11px] font-bold uppercase tracking-wider ${ui.textMuted}`}>Efficiency</span>
              <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-500 dark:text-emerald-400 flex items-center justify-center"><Target className="w-4 h-4" /></div>
            </div>
            <div className="mt-3">
              <span className="text-3xl font-extrabold">
                <AnimatedNumber value={consistencyRange} suffix="%" />
              </span>
              <p className={`text-[11px] mt-1 truncate ${ui.textMuted}`}>
                {totalCheckInsRange}/{totalScheduledRange} active tasks · {activeRangeLabel}
              </p>
            </div>
          </motion.div>

          <motion.div
            whileHover={{ y: -2 }}
            className={`rounded-3xl border p-5 flex flex-col justify-between ${ui.card}`}
          >
            <div className="flex items-center justify-between">
              <span className={`text-[11px] font-bold uppercase tracking-wider ${ui.textMuted}`}>Best Streak</span>
              <motion.div
                animate={topStreak > 0 ? { scale: [1, 1.15, 1] } : undefined}
                transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-500 dark:text-amber-400 flex items-center justify-center"
              >
                <Flame className="w-4 h-4" />
              </motion.div>
            </div>
            <div className="mt-3">
              <div className="flex items-baseline gap-1.5">
                <span className="text-3xl font-extrabold">
                  <AnimatedNumber value={topStreak} suffix="d" />
                </span>
                <span className="text-[11px] font-bold text-amber-500 dark:text-amber-400">Best {bestEver}d</span>
              </div>
              <p className={`text-[11px] mt-1 truncate ${ui.textMuted}`}>{topStreakHabit}</p>
            </div>
          </motion.div>

          <motion.div
            whileHover={{ y: -2 }}
            className={`rounded-3xl border p-5 flex flex-col justify-between ${ui.card}`}
          >
            <div className="flex items-center justify-between">
              <span className={`text-[11px] font-bold uppercase tracking-wider ${ui.textMuted}`}>Momentum</span>
              <div className="w-8 h-8 rounded-xl bg-violet-500/15 text-violet-500 dark:text-violet-400 flex items-center justify-center"><TrendingUp className="w-4 h-4" /></div>
            </div>
            <div className="mt-3 flex items-baseline gap-2 flex-wrap">
              <span className="text-3xl font-extrabold">
                <AnimatedNumber value={weeklyNow} suffix="%" />
              </span>
              <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${weeklyDelta > 0 ? 'bg-emerald-500/15 text-emerald-500 dark:text-emerald-400' : weeklyDelta < 0 ? 'bg-rose-500/15 text-rose-500 dark:text-rose-400' : 'bg-slate-500/15 text-slate-400'}`}>
                {weeklyDelta >= 0 ? '+' : ''}{weeklyDelta}%
              </span>
            </div>
          </motion.div>

          <motion.div
            whileHover={{ y: -2 }}
            title={`+${POINTS_CONFIG.HABIT_CHECKIN} per task · +${POINTS_CONFIG.CHALLENGE_CHECKIN} per challenge day · +${POINTS_CONFIG.PERFECT_DAY_BONUS} perfect day · +${POINTS_CONFIG.TROPHY_BONUS} trophy`}
            className={`rounded-3xl border p-5 flex flex-col justify-between ${ui.card}`}
          >
            <div className="flex items-center justify-between">
              <span className={`text-[11px] font-bold uppercase tracking-wider ${ui.textMuted}`}>Tracking Points</span>
              <div className="w-8 h-8 rounded-xl bg-sky-500/15 text-sky-500 dark:text-sky-400 flex items-center justify-center"><Zap className="w-4 h-4" /></div>
            </div>
            <div className="mt-3">
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="text-3xl font-extrabold">
                  <AnimatedNumber value={safePoints.totalPoints} />
                </span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 dark:text-emerald-400">
                  +{safePoints.todayPoints} today
                </span>
              </div>
              <p className={`text-[11px] mt-1 truncate ${ui.textMuted}`}>
                {totalCheckInsRange} check-ins · Range {safePoints.rangePoints}/{safePoints.rangeMaxPoints} pts
              </p>
            </div>
          </motion.div>
        </div>
      </div>

      {/* DB Connection Warning Banner */}
      {syncStatus === 'error' && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-rose-400">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{syncErrorMsg || 'Could not reach PostgreSQL backend. Changes cannot sync until reconnected.'}</span>
          </div>
          <button onClick={() => pullFromCloud(false)} className="px-3 py-1 rounded-full bg-rose-500 text-white text-xs font-bold shrink-0">
            Retry
          </button>
        </div>
      )}

      {/* 3-Card Progress Breakdown Row with Shimmer Progress Bars */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className={`rounded-3xl border p-5 flex flex-col justify-between gap-3 ${ui.card}`}>
          <div className="flex items-center justify-between">
            <div>
              <p className={`text-[11px] font-bold uppercase tracking-wider ${ui.textMuted}`}>Habits Progress</p>
              <p className="text-2xl font-extrabold mt-1">
                <AnimatedNumber value={todayPct} suffix="%" />
              </p>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-500 dark:text-emerald-400 flex items-center justify-center">
              <CheckSquare className="w-5 h-5" />
            </div>
          </div>
          <div>
            <div className={`h-2.5 rounded-full overflow-hidden ${isDark ? 'bg-white/10' : 'bg-slate-200'}`}>
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${todayPct}%` }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 relative overflow-hidden"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer" />
              </motion.div>
            </div>
            <div className="flex items-center justify-between mt-2 text-[11px]">
              <span className={ui.textMuted}>{todayDone} / {todayTotal} done today</span>
              <button onClick={() => setActiveTab('checklist')} className="font-bold text-emerald-500 dark:text-emerald-400 hover:underline">Open</button>
            </div>
          </div>
        </div>

        <div className={`rounded-3xl border p-5 flex flex-col justify-between gap-3 ${ui.card}`}>
          <div className="flex items-center justify-between">
            <div>
              <p className={`text-[11px] font-bold uppercase tracking-wider ${ui.textMuted}`}>Challenges Progress</p>
              <p className="text-2xl font-extrabold mt-1">
                <AnimatedNumber value={challengeAvgPct} suffix="%" />
              </p>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-violet-500/15 text-violet-500 dark:text-violet-400 flex items-center justify-center">
              <Flag className="w-5 h-5" />
            </div>
          </div>
          <div>
            <div className={`h-2.5 rounded-full overflow-hidden ${isDark ? 'bg-white/10' : 'bg-slate-200'}`}>
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${challengeAvgPct}%` }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-400 relative overflow-hidden"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer" />
              </motion.div>
            </div>
            <div className="flex items-center justify-between mt-2 text-[11px]">
              <span className={ui.textMuted}>{completedChallenges.length} / {totalChallengesCount} trophies ({activeChallengesCount} active)</span>
              <button onClick={() => setActiveTab('challenges')} className="font-bold text-violet-500 dark:text-violet-400 hover:underline">Open</button>
            </div>
          </div>
        </div>

        <div className={`rounded-3xl border p-5 flex flex-col justify-between gap-3 sm:col-span-2 lg:col-span-1 ${ui.card}`}>
          <div className="flex items-center justify-between">
            <div>
              <p className={`text-[11px] font-bold uppercase tracking-wider ${ui.textMuted}`}>Combined Overall</p>
              <p className="text-2xl font-extrabold mt-1">
                <AnimatedNumber value={combinedProgressPct} suffix="%" />
              </p>
            </div>
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/15 text-indigo-500 dark:text-indigo-400 flex items-center justify-center">
              <Trophy className="w-5 h-5" />
            </div>
          </div>
          <div>
            <div className={`h-2.5 rounded-full overflow-hidden flex ${isDark ? 'bg-white/10' : 'bg-slate-200'}`}>
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.round(todayPct / 2)}%` }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                className="h-full bg-emerald-400 relative overflow-hidden"
                title={`Habits: ${todayPct}%`}
              >
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer" />
              </motion.div>
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.round(challengeAvgPct / 2)}%` }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                className="h-full bg-violet-500 relative overflow-hidden"
                title={`Challenges: ${challengeAvgPct}%`}
              >
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer" />
              </motion.div>
            </div>
            <div className="flex items-center justify-between mt-2 text-[11px]">
              <span className={ui.textMuted}>Habits + Challenges score</span>
              <button onClick={() => setActiveTab('achievements')} className="font-bold text-indigo-500 dark:text-indigo-400 hover:underline">Trophies</button>
            </div>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className={`lg:col-span-2 rounded-3xl border p-5 sm:p-6 ${ui.card}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h3 className="text-base font-extrabold tracking-tight">Completion Rhythm</h3>
              <p className={`text-xs ${ui.textMuted}`}>{activeRangeLabel} · Only days since created date</p>
            </div>
            <span className={`text-xs font-bold px-3 py-1 rounded-full border ${ui.cardSoft}`}>
              Efficiency: {consistencyRange}% · {activeRangeDaysCount}d active
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="lockinAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.42} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={ui.chartGrid} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: ui.chartText, fontSize: 11 }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                <YAxis domain={[0, 100]} tick={{ fill: ui.chartText, fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} />
                <Tooltip
                  contentStyle={{ backgroundColor: ui.tooltipBg, borderColor: ui.tooltipBorder, borderRadius: 14, fontSize: 12 }}
                  formatter={(val, _name, item) =>
                    val === null || val === undefined
                      ? ['No active tasks', 'Status']
                      : [`${val}% (${item?.payload?.done || 0}/${item?.payload?.scheduled || 0})`, 'Efficiency']
                  }
                />
                <Area
                  type="monotone"
                  dataKey="rate"
                  stroke="#8b5cf6"
                  strokeWidth={3}
                  fill="url(#lockinAreaGrad)"
                  connectNulls={false}
                  activeDot={{ r: 5, fill: '#a855f7', strokeWidth: 0 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className={`rounded-3xl border p-5 sm:p-6 ${ui.card}`}>
          <div className="mb-5">
            <h3 className="text-base font-extrabold tracking-tight">Focus Balance</h3>
            <p className={`text-xs ${ui.textMuted}`}>By category ({activeRangeLabel})</p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryData} layout="vertical" margin={{ top: 4, right: 16, left: 6, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={ui.chartGrid} horizontal={false} />
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="name" width={82} tick={{ fill: ui.chartText, fontSize: 11, fontWeight: 600 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: ui.tooltipBg, borderColor: ui.tooltipBorder, borderRadius: 14, fontSize: 12 }} />
                <Bar dataKey="value" radius={[0, 10, 10, 0]} barSize={22}>
                  {categoryData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Today's Rituals + Consistency Tiers */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <div className={`lg:col-span-3 rounded-3xl border p-5 sm:p-6 ${ui.card}`}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-extrabold tracking-tight">Today&apos;s Pinned Rituals</h3>
              <p className={`text-xs ${ui.textMuted}`}>Tap to lock in · bars show last 7 days</p>
            </div>
            <button onClick={() => setActiveTab('checklist')} className="text-xs font-bold text-indigo-500 dark:text-indigo-400 hover:underline flex items-center gap-1">
              Open Whiteboard <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-2.5">
            {data.habits.length === 0 ? (
              <div className={`p-8 text-center rounded-2xl border border-dashed ${ui.border} ${ui.textMuted} text-xs`}>
                No habits yet. Tap <strong>+</strong> to pin your first sticky note!
              </div>
            ) : (
              data.habits.map((h) => {
                const created = getHabitCreatedDate(h, data.logs, today);
                const done = isHabitCompleted(data, h.id, today);
                const streak = getHabitStreak(data, h.id, today);
                const rate = getHabitRate(data, h.id, 30, today);
                return (
                  <motion.button
                    key={h.id}
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    onClick={(e) => {
                      if (!done) fireNoteConfetti(e.currentTarget);
                      toggleHabit(h.id, today);
                    }}
                    className={`w-full text-left flex items-center justify-between gap-3 p-3.5 rounded-2xl border transition-all ${done
                      ? isDark
                        ? 'bg-emerald-500/[0.08] border-emerald-400/25'
                        : 'bg-emerald-50/75 border-emerald-200/80'
                      : `${ui.cardSoft} hover:border-indigo-400/40`
                      }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center border-2 shrink-0 ${done ? 'bg-gradient-to-br from-emerald-400 to-teal-500 border-transparent text-white' : isDark ? 'border-white/20' : 'border-slate-300 bg-white'
                          }`}
                      >
                        {done && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>
                      <div className="w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0" style={{ backgroundColor: `${h.color}22` }}>
                        {h.icon}
                      </div>
                      <div className="min-w-0">
                        <p className={`text-sm font-bold truncate ${done ? `line-through ${ui.textMuted}` : ''}`}>{h.name}</p>
                        <p className={`text-[11px] ${ui.textMuted}`}>
                          {h.category} · {rate}% eff · Created {formatShort(created)} · ⏰ {h.reminderTime || '08:00'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="hidden sm:flex items-center gap-1">
                        {last7Dates.map((iso) => {
                          const eligible = iso >= created && iso <= today;
                          const doneOnDay = eligible && isHabitCompleted(data, h.id, iso);
                          return (
                            <span
                              key={iso}
                              title={!eligible ? 'Before created date' : `${formatShort(iso)}: ${doneOnDay ? 'Done' : 'Missed'}`}
                              className={`w-1.5 h-4 rounded-full ${
                                !eligible
                                  ? isDark
                                    ? 'bg-white/[0.04]'
                                    : 'bg-slate-200/45'
                                  : doneOnDay
                                  ? 'bg-emerald-400'
                                  : isDark
                                  ? 'bg-white/15'
                                  : 'bg-slate-300'
                              }`}
                            />
                          );
                        })}
                      </div>
                      <span className={`text-xs font-extrabold min-w-[36px] text-right ${streak > 0 ? 'text-amber-500 dark:text-amber-400' : ui.textMuted}`}>
                        🔥 {streak}
                      </span>
                    </div>
                  </motion.button>
                );
              })
            )}
          </div>
        </div>

        <div className={`lg:col-span-2 rounded-3xl border p-5 sm:p-6 space-y-4 ${ui.card}`}>
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-base font-extrabold tracking-tight">Consistency Levels</h3>
              <p className={`text-xs ${ui.textMuted}`}>30-day rolling mastery tiers</p>
            </div>
            <Award className="w-5 h-5 text-violet-400" />
          </div>
          <div className={`rounded-2xl p-4 border ${isDark ? 'bg-gradient-to-br from-indigo-600/20 via-violet-600/15 to-fuchsia-600/15 border-white/10' : 'bg-gradient-to-br from-indigo-50 via-violet-50 to-fuchsia-50/60 border-indigo-200/70'}`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">{currentTier.emoji}</span>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-indigo-500 dark:text-indigo-400">Current Tier</p>
                  <p className="text-lg font-extrabold">{currentTier.name}</p>
                </div>
              </div>
              <span className="text-2xl font-extrabold text-indigo-500 dark:text-indigo-400">{consistency30}%</span>
            </div>
            <div className={`mt-3 h-2 rounded-full overflow-hidden ${isDark ? 'bg-white/10' : 'bg-white'}`}>
              <div className={`h-full rounded-full bg-gradient-to-r ${currentTier.gradient}`} style={{ width: `${tierProgressPct}%` }} />
            </div>
          </div>
          <div className="space-y-2">
            {CONSISTENCY_TIERS.map((tier) => {
              const count = data.habits.filter((h) => getTier(getHabitRate(data, h.id, 30, today)).name === tier.name).length;
              const active = tier.name === currentTier.name;
              return (
                <div
                  key={tier.name}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl border ${active ? (isDark ? 'border-indigo-400/40 bg-indigo-500/10' : 'border-indigo-300 bg-indigo-50/70') : ui.cardSoft
                    }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span>{tier.emoji}</span>
                    <span className="text-xs font-bold">{tier.name}</span>
                    <span className={`text-[10px] ${ui.textMuted}`}>{tier.min}–{tier.max}%</span>
                  </div>
                  <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${getTierBadgeClass(tier)}`}>{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 12-Week Consistency Heatmap */}
      <div className={`rounded-3xl border p-5 sm:p-6 space-y-5 ${ui.card}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold tracking-tight">12-Week Consistency Heatmap</h3>
            <p className={`text-xs ${ui.textMuted}`}>
              Tap any tile to jump to that day · {heatmapDays[0] ? formatShort(heatmapDays[0].iso) : ''} – Today ({formatShort(today)})
            </p>
          </div>
          <div className={`flex items-center gap-1.5 text-[11px] font-medium ${ui.textMuted}`}>
            <span>Less</span>
            <span className={`w-3 h-3 rounded-sm ${isDark ? 'bg-white/[0.06]' : 'bg-slate-200/80'}`} />
            <span className={`w-3 h-3 rounded-sm ${isDark ? 'bg-indigo-900' : 'bg-indigo-200'}`} />
            <span className={`w-3 h-3 rounded-sm ${isDark ? 'bg-indigo-600' : 'bg-indigo-400'}`} />
            <span className="w-3 h-3 rounded-sm bg-violet-500" />
            <span className="w-3 h-3 rounded-sm bg-emerald-400" />
            <span>More</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Full-width 12x7 Heatmap Matrix */}
          <div className="lg:col-span-7 flex flex-col justify-between gap-2 min-w-0">
            <div className="overflow-x-auto pb-1">
              <div className="flex items-stretch gap-2 min-w-[320px] w-full">
                <div className={`grid grid-rows-7 gap-1.5 sm:gap-2 py-0.5 text-[10px] font-bold shrink-0 ${ui.textMuted}`}>
                  {rowWeekdays.map((wd, idx) => (
                    <span key={idx} className="h-6 sm:h-7 flex items-center justify-end pr-1">
                      {wd}
                    </span>
                  ))}
                </div>
                <div className="flex-1 grid grid-rows-7 grid-flow-col gap-1.5 sm:gap-2">
                  {heatmapDays.map((cell) => {
                    let cls = isDark ? 'bg-white/[0.04]' : 'bg-slate-200/50';
                    if (cell.hasScheduled) {
                      cls = isDark ? 'bg-white/[0.08]' : 'bg-slate-200/85';
                      if (cell.rate === 100) cls = 'bg-emerald-400';
                      else if (cell.rate >= 70) cls = 'bg-violet-500';
                      else if (cell.rate >= 40) cls = isDark ? 'bg-indigo-600' : 'bg-indigo-400';
                      else if (cell.rate > 0) cls = isDark ? 'bg-indigo-900' : 'bg-indigo-200';
                    }
                    const isTodayCell = cell.iso === today;
                    return (
                      <button
                        key={cell.iso}
                        type="button"
                        onClick={() => {
                          setSelectedDate(cell.iso);
                          setActiveTab('checklist');
                        }}
                        title={
                          cell.hasScheduled
                            ? `${formatReadable(cell.iso)}: ${cell.done}/${cell.total} (${cell.rate}%)`
                            : `${formatReadable(cell.iso)}: No habits active yet`
                        }
                        className={`w-full min-w-[18px] h-6 sm:h-7 rounded-md sm:rounded-lg transition-transform hover:scale-105 ${cls} ${
                          isTodayCell ? 'ring-2 ring-indigo-400 ring-offset-1 ring-offset-transparent' : ''
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
            </div>
            <div className={`flex items-center justify-between text-[11px] pl-7 ${ui.textMuted}`}>
              <span>{heatmapDays[0] ? formatShort(heatmapDays[0].iso) : ''}</span>
              <span>6 weeks ago</span>
              <span className="font-bold text-indigo-400">Today · {formatShort(today)}</span>
            </div>
          </div>

          {/* 12-Week Insights Panel */}
          <div className={`lg:col-span-5 rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-4 ${ui.cardSoft}`}>
            <div className="flex items-center justify-between">
              <div>
                <p className={`text-[11px] font-bold uppercase tracking-wider ${ui.textMuted}`}>12-Week Breakdown</p>
                <p className="text-sm font-extrabold mt-0.5">{activeHeatmapCells.length} active days tracked</p>
              </div>
              <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-indigo-500/15 text-indigo-400">
                {eff12W}% eff
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className={`rounded-xl border p-3 ${ui.card}`}>
                <p className={`text-[10px] font-bold uppercase ${ui.textMuted}`}>Perfect Days</p>
                <p className="text-xl font-extrabold text-emerald-400 mt-0.5">{perfect12W}</p>
                <p className={`text-[10px] ${ui.textMuted}`}>100% locked in</p>
              </div>
              <div className={`rounded-xl border p-3 ${ui.card}`}>
                <p className={`text-[10px] font-bold uppercase ${ui.textMuted}`}>Strong Days</p>
                <p className="text-xl font-extrabold text-violet-400 mt-0.5">{strong12W}</p>
                <p className={`text-[10px] ${ui.textMuted}`}>70–99% completed</p>
              </div>
              <div className={`rounded-xl border p-3 ${ui.card}`}>
                <p className={`text-[10px] font-bold uppercase ${ui.textMuted}`}>Check-Ins</p>
                <p className="text-xl font-extrabold mt-0.5">{done12W}</p>
                <p className={`text-[10px] ${ui.textMuted}`}>of {scheduled12W} scheduled</p>
              </div>
              <div className={`rounded-xl border p-3 ${ui.card}`}>
                <p className={`text-[10px] font-bold uppercase ${ui.textMuted}`}>Partial / Zero</p>
                <p className="text-xl font-extrabold mt-0.5">{partial12W} / {missed12W}</p>
                <p className={`text-[10px] ${ui.textMuted}`}>room to grow</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className={`h-2.5 rounded-full overflow-hidden flex ${isDark ? 'bg-white/10' : 'bg-slate-200'}`}>
                <div style={{ width: `${Math.round((perfect12W / totalActive12W) * 100)}%` }} className="bg-emerald-400" title={`Perfect: ${perfect12W}d`} />
                <div style={{ width: `${Math.round((strong12W / totalActive12W) * 100)}%` }} className="bg-violet-500" title={`Strong: ${strong12W}d`} />
                <div style={{ width: `${Math.round((partial12W / totalActive12W) * 100)}%` }} className="bg-indigo-400" title={`Partial: ${partial12W}d`} />
              </div>
              <div className={`flex items-center justify-between text-[10px] ${ui.textMuted}`}>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400" /> Perfect</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-violet-500" /> Strong</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-indigo-400" /> Partial</span>
                <span className="flex items-center gap-1"><span className={`w-2 h-2 rounded-full ${isDark ? 'bg-white/20' : 'bg-slate-300'}`} /> Missed</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
