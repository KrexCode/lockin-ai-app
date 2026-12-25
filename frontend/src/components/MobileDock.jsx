import React from 'react';
import { motion } from 'framer-motion';

export default function MobileDock({ isDark, ui, navItems, activeTab, setActiveTab }) {
  return (
    <div className="lg:hidden fixed bottom-dock-offset inset-x-2 z-40 flex justify-center pointer-events-none">
      <nav
        className={`pointer-events-auto flex items-center gap-1 p-1.5 rounded-full border backdrop-blur-2xl shadow-2xl overflow-x-auto no-scrollbar max-w-full ${
          isDark ? 'bg-[#0f1320]/95 border-white/10' : 'bg-white/95 border-slate-200/90'
        }`}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <motion.button
              key={item.id}
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => setActiveTab(item.id)}
              aria-label={item.label}
              className={`relative min-w-[44px] min-h-[44px] flex items-center justify-center gap-1.5 px-3 rounded-full text-[11px] font-bold shrink-0 transition-colors ${
                active ? 'text-white' : ui.textMuted
              }`}
            >
              {active && (
                <motion.span
                  layoutId="activeNavMobile"
                  transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 shadow-md"
                />
              )}
              <Icon className="relative z-10 w-4 h-4 shrink-0" />
              {active && <span className="relative z-10 whitespace-nowrap">{item.label}</span>}
            </motion.button>
          );
        })}
      </nav>
    </div>
  );
}
