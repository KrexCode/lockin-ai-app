import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';

/**
 * Mobile-first swipe-to-dismiss bottom sheet on phones (<640px)
 * and centered floating glass card on tablet/desktop (>=640px).
 */
export default function BottomSheetModal({ open, onClose, maxWidthClass = 'sm:max-w-md', children, cardClassName = '' }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            key="sheet-panel"
            initial={{ y: 48, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 48, opacity: 0, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32, mass: 0.85 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.45 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 600) {
                onClose?.();
              }
            }}
            onClick={(e) => e.stopPropagation()}
            className={`w-full ${maxWidthClass} rounded-t-[28px] sm:rounded-[28px] border overflow-hidden shadow-2xl sheet-max-h flex flex-col pb-safe sm:pb-0 ${cardClassName}`}
          >
            {/* Touch drag handle on mobile */}
            <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0 cursor-grab active:cursor-grabbing">
              <div className="w-10 h-1.5 rounded-full bg-slate-400/40" />
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
