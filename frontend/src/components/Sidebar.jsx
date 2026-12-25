import React from 'react';
import { motion } from 'framer-motion';
import { Lock, Bot, KeyRound, LogOut, Clock, Menu } from 'lucide-react';
import { formatRemainingSession } from '../utils/dateUtils';

export default function Sidebar({
  open = true,
  onToggleSidebar,
  ui,
  isDark,
  navItems,
  activeTab,
  setActiveTab,
  activeChallengesCount,
  completedChallengesCount,
  pendingTasksTodayCount = 0,
  voicePref,
  setAiOpen,
  session,
  onOpenChangePassword,
  onLogout,
}) {
  if (!open) return null;
  const sessionTimeLeft = formatRemainingSession(session?.expiresAt);

  return (
    <aside className={`hidden lg:flex flex-col w-[292px] shrink-0 border-r h-full overflow-hidden p-4 ${ui.sidebar}`}>
      <div className="flex items-center justify-between gap-2 px-1 mb-5 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 flex items-center justify-center text-white shadow-[0_10px_25px_-6px_rgba(99,102,241,0.55)] shrink-0">
            <Lock className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-extrabold tracking-tight leading-none bg-gradient-to-r from-indigo-400 via-violet-400 to-emerald-400 bg-clip-text text-transparent">
              LockIn
            </h1>
            <p className={`text-[11px] font-medium leading-tight whitespace-nowrap tracking-[-0.015em] mt-1 ${ui.textMuted}`}>
              Daily Personal Progress Tracker
            </p>
          </div>
        </div>
        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label="Hide sidebar"
            title="Hide sidebar"
            className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 ${ui.cardSoft} ${ui.textMuted} ${
              isDark
                ? 'hover:bg-white/[0.08] hover:text-slate-100 hover:border-white/15'
                : 'hover:bg-slate-200/70 hover:text-slate-800 hover:border-slate-300'
            }`}
          >
            <Menu className="w-4 h-4" />
          </button>
        )}
      </div>

      <nav className="space-y-1 flex-1 min-h-0 overflow-y-auto pr-1 app-scrollbar">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`relative w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition-colors ${active
                  ? 'text-white'
                  : `${ui.textMuted} ${isDark ? 'hover:bg-white/[0.05] hover:text-white' : 'hover:bg-slate-200/60 hover:text-slate-900'}`
                }`}
            >
              {active && (
                <motion.span
                  layoutId="activeNavDesktop"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-600 shadow-[0_8px_22px_-6px_rgba(99,102,241,0.55)]"
                />
              )}
              <div className="relative z-10 flex items-center gap-3">
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </div>
              {item.id === 'tasks' && pendingTasksTodayCount > 0 && (
                <span
                  className={`relative z-10 text-[10px] font-bold px-1.5 py-0.5 rounded-full ${active
                      ? 'bg-white/25 text-white'
                      : isDark
                        ? 'bg-sky-500/20 text-sky-400'
                        : 'bg-sky-100 text-sky-700'
                    }`}
                >
                  {pendingTasksTodayCount}
                </span>
              )}
              {item.id === 'challenges' && activeChallengesCount > 0 && (
                <span
                  className={`relative z-10 text-[10px] font-bold px-1.5 py-0.5 rounded-full ${active
                      ? 'bg-white/25 text-white'
                      : isDark
                        ? 'bg-indigo-500/20 text-indigo-400'
                        : 'bg-indigo-100 text-indigo-700'
                    }`}
                >
                  {activeChallengesCount}
                </span>
              )}
              {item.id === 'achievements' && completedChallengesCount > 0 && (
                <span
                  className={`relative z-10 text-[10px] font-bold px-1.5 py-0.5 rounded-full ${active
                      ? 'bg-white/25 text-white'
                      : isDark
                        ? 'bg-emerald-500/20 text-emerald-400'
                        : 'bg-emerald-100 text-emerald-700'
                    }`}
                >
                  {completedChallengesCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <motion.button
        whileTap={{ scale: 0.97 }}
        onClick={() => setAiOpen(true)}
        className={`mb-3 w-full rounded-2xl p-3 border flex items-center gap-3 text-left transition-all ${isDark
            ? 'bg-gradient-to-r from-violet-600/20 via-indigo-600/20 to-fuchsia-600/20 border-indigo-400/30 hover:border-indigo-400/60'
            : 'bg-gradient-to-r from-indigo-50 via-violet-50 to-fuchsia-50 border-indigo-200/90 hover:border-indigo-400'
          }`}
      >
        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-fuchsia-500 flex items-center justify-center text-white shrink-0">
          <Bot className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-extrabold">LockIn AI Studio</p>
          <p className={`text-[10px] truncate ${ui.textMuted}`}>
            {voicePref.wakeEnabled ? `Listening: "${voicePref.wakePhrase}"` : `Say "${voicePref.wakePhrase}"`}
          </p>
        </div>
        {voicePref.wakeEnabled && <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />}
      </motion.button>

      <div className={`rounded-2xl border p-3 space-y-2.5 ${ui.cardSoft}`}>
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center text-xs font-extrabold shrink-0">
            {(session?.user?.fullName || 'U').charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold truncate">{session?.user?.fullName || 'User'}</p>
            <p className={`text-[10px] truncate ${ui.textMuted}`}>{session?.user?.email}</p>
          </div>
        </div>

        {sessionTimeLeft && (
          <div className="flex items-center text-[10px]">
            <span className={`flex items-center gap-1 ${ui.textMuted}`} title="Strict 24-hour session lifetime">
              <Clock className="w-3 h-3" /> {sessionTimeLeft}
            </span>
          </div>
        )}

        <div className={`grid grid-cols-2 gap-1.5 pt-2 border-t ${ui.border}`}>
          <button
            type="button"
            onClick={onOpenChangePassword}
            className={`h-8 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1 ${ui.cardSoft} hover:text-indigo-400`}
          >
            <KeyRound className="w-3 h-3" /> Password
          </button>
          <button
            type="button"
            onClick={onLogout}
            className={`h-8 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1 ${ui.cardSoft} text-rose-400 hover:bg-rose-500/10`}
          >
            <LogOut className="w-3 h-3" /> Logout
          </button>
        </div>
      </div>
    </aside>
  );
}
