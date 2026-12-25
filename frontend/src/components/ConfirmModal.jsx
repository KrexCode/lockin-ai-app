import React from 'react';
import { AlertTriangle } from 'lucide-react';
import BottomSheetModal from './BottomSheetModal';

export default function ConfirmModal({ ui, confirmState, onClose }) {
  return (
    <BottomSheetModal open={Boolean(confirmState)} onClose={onClose} maxWidthClass="sm:max-w-sm" cardClassName={ui.card}>
      {confirmState && (
        <div className="p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-500/15 text-rose-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-extrabold">{confirmState.title}</h4>
              <p className={`text-xs mt-1 ${ui.textMuted}`}>{confirmState.message}</p>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={onClose} className={`h-10 px-4 rounded-full text-xs font-bold ${ui.textMuted}`}>
              Cancel
            </button>
            <button
              onClick={() => {
                confirmState.onConfirm();
                onClose();
              }}
              className="h-10 px-5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold active:scale-95 transition-transform"
            >
              {confirmState.confirmLabel || 'Confirm'}
            </button>
          </div>
        </div>
      )}
    </BottomSheetModal>
  );
}
