import React from 'react';
import { motion } from 'framer-motion';
import { Lock, Calendar, Bot, Sun, Moon, KeyRound, LogOut, Plus, Menu } from 'lucide-react';
import { formatReadable } from '../utils/dateUtils';

export default function MobileHeader({
  ui,
  isDark,
  theme,
  setTheme,
  today,
  activeTab,
  sidebarOpen = true,
  onToggleSidebar,
  setAiOpen,
  onOpenChangePassword,
  onLogout,
  onNewHabit,
  onNewTask,
  onNewChallenge,
}) {
  return (
    <header
      className={`sticky top-0 z-30 h-16 px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 border-b backdrop-blur-xl ${isDark ? 'bg-[#0e1525]/85 border-white/[0.08]' : 'bg-white/90 border-slate-200/80'
        }`}
    >
      <div className="flex items-center gap-2 lg:hidden min-w-0">
        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white shadow-md shrink-0">
          <Lock className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <span className="block font-extrabold tracking-tight text-sm sm:text-base leading-none truncate">LockIn</span>
          <span className={`block text-[10px] font-medium mt-0.5 truncate ${ui.textMuted}`}>
            Daily Personal Progress Tracker
          </span>
        </div>
      </div>

      <div className="hidden lg:flex items-center gap-3 min-w-0">
        {!sidebarOpen && onToggleSidebar && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={onToggleSidebar}
            aria-label="Open sidebar"
            title="Open sidebar"
            className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 ${ui.cardSoft} ${ui.textMuted} ${
              isDark
                ? 'hover:bg-white/[0.08] hover:text-slate-100 hover:border-white/15'
                : 'hover:bg-slate-200/70 hover:text-slate-800 hover:border-slate-300'
            }`}
          >
            <Menu className="w-4 h-4" />
          </motion.button>
        )}
        {!sidebarOpen && (
          <div className="flex items-center gap-2 pr-2 border-r border-slate-300/40 dark:border-white/10 shrink-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white shadow-sm">
              <Lock className="w-4 h-4" />
            </div>
            <span className="font-extrabold tracking-tight text-sm bg-gradient-to-r from-indigo-400 via-violet-400 to-emerald-400 bg-clip-text text-transparent">
              LockIn
            </span>
          </div>
        )}
        <div className="flex items-center gap-2.5 min-w-0">
          <Calendar className="w-4 h-4 text-indigo-400 shrink-0" />
          <span className={`text-sm font-medium truncate ${ui.textMuted}`}>{formatReadable(today)}</span>
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={() => setAiOpen(true)}
          aria-label="Open LockIn AI"
          className={`h-10 min-w-[40px] px-2.5 sm:px-3 rounded-full border flex items-center justify-center gap-1.5 text-xs font-bold ${ui.card} text-indigo-400`}
        >
          <Bot className="w-4 h-4" />
          <span className="hidden sm:inline">LockIn AI</span>
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          aria-label="Toggle theme"
          className={`w-10 h-10 rounded-full border flex items-center justify-center ${ui.card} ${isDark ? 'text-amber-300' : 'text-indigo-600'
            }`}
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          onClick={onOpenChangePassword}
          aria-label="Change password"
          title="Change password"
          className={`lg:hidden h-10 min-w-[40px] px-2 rounded-full border flex items-center justify-center gap-1 text-xs font-bold text-indigo-400 ${ui.card}`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Password</span>
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          onClick={onLogout}
          aria-label="Logout"
          title="Logout"
          className={`lg:hidden h-10 min-w-[40px] px-2 rounded-full border flex items-center justify-center gap-1 text-xs font-bold text-rose-400 ${ui.card}`}
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Logout</span>
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={() => {
            if (activeTab === 'challenges') onNewChallenge();
            else if (activeTab === 'tasks') onNewTask?.();
            else onNewHabit();
          }}
          className="hidden sm:flex h-10 px-4 rounded-full bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-white text-xs sm:text-sm font-bold items-center gap-1.5 shadow-lg"
        >
          <Plus className="w-4 h-4" />
          <span>{activeTab === 'challenges' ? 'New Challenge' : activeTab === 'tasks' ? 'New Task' : 'New Habit'}</span>
        </motion.button>
      </div>
    </header>
  );
}
