import React from 'react';
import { motion } from 'framer-motion';
import { Plus } from 'lucide-react';

export default function QuickPinNoteSlot({ isDark, label = '+ Pin a new task or challenge', sub = 'Tap to stick onto your board', onClick }) {
  return (
    <motion.button
      type="button"
      whileHover={{ y: -3, scale: 1.01 }}
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      className={`min-h-[175px] rounded-2xl border-2 border-dashed p-5 flex flex-col items-center justify-center text-center gap-2 transition-colors ${
        isDark
          ? 'border-white/15 bg-white/[0.02] hover:border-indigo-400/50 hover:bg-indigo-500/10 text-slate-300'
          : 'border-slate-300 bg-white/60 hover:border-indigo-400 hover:bg-indigo-50/60 text-slate-700'
      }`}
    >
      <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shadow-md">
        <Plus className="w-5 h-5" />
      </div>
      <p className="text-sm font-extrabold">{label}</p>
      <p className={`font-hand text-base ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{sub}</p>
    </motion.button>
  );
}
