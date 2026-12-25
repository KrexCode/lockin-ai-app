import React, { useState } from 'react';
import { KeyRound, X, Eye, EyeOff } from 'lucide-react';
import BottomSheetModal from './BottomSheetModal';

export default function ChangePasswordModal({
  ui,
  open,
  onClose,
  form,
  setForm,
  error,
  success,
  busy,
  onSubmit,
}) {
  const [showCurPwd, setShowCurPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);

  return (
    <BottomSheetModal open={open} onClose={onClose} cardClassName={ui.card}>
      <div className={`px-6 py-4 border-b flex items-center justify-between ${ui.border}`}>
        <h3 className="text-base font-extrabold flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-indigo-400" />
          Change Password
        </h3>
        <button type="button" onClick={onClose} className={`w-9 h-9 rounded-full flex items-center justify-center ${ui.textMuted} hover:text-rose-400`}>
          <X className="w-4 h-4" />
        </button>
      </div>

      <form onSubmit={onSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto">
        <div>
          <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>Current Password</label>
          <div className="relative">
            <input
              type={showCurPwd ? 'text' : 'password'}
              required
              value={form.currentPassword}
              onChange={(e) => setForm((f) => ({ ...f, currentPassword: e.target.value }))}
              placeholder="Enter current password"
              className={`w-full h-11 pl-4 pr-11 rounded-xl border text-base sm:text-sm focus:outline-none ${ui.input}`}
            />
            <button
              type="button"
              onClick={() => setShowCurPwd((v) => !v)}
              aria-label={showCurPwd ? 'Hide current password' : 'Show current password'}
              className={`absolute right-3 top-1/2 -translate-y-1/2 p-1.5 ${ui.textMuted} hover:text-indigo-400`}
            >
              {showCurPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div>
          <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>New Password</label>
          <div className="relative">
            <input
              type={showNewPwd ? 'text' : 'password'}
              required
              minLength={6}
              value={form.newPassword}
              onChange={(e) => setForm((f) => ({ ...f, newPassword: e.target.value }))}
              placeholder="Minimum 6 characters"
              className={`w-full h-11 pl-4 pr-11 rounded-xl border text-base sm:text-sm focus:outline-none ${ui.input}`}
            />
            <button
              type="button"
              onClick={() => setShowNewPwd((v) => !v)}
              aria-label={showNewPwd ? 'Hide new password' : 'Show new password'}
              className={`absolute right-3 top-1/2 -translate-y-1/2 p-1.5 ${ui.textMuted} hover:text-indigo-400`}
            >
              {showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div>
          <label className={`block text-xs font-bold mb-1.5 ${ui.textMuted}`}>Confirm New Password</label>
          <div className="relative">
            <input
              type={showConfirmPwd ? 'text' : 'password'}
              required
              minLength={6}
              value={form.confirmPassword}
              onChange={(e) => setForm((f) => ({ ...f, confirmPassword: e.target.value }))}
              placeholder="Re-enter new password"
              className={`w-full h-11 pl-4 pr-11 rounded-xl border text-base sm:text-sm focus:outline-none ${ui.input}`}
            />
            <button
              type="button"
              onClick={() => setShowConfirmPwd((v) => !v)}
              aria-label={showConfirmPwd ? 'Hide confirm password' : 'Show confirm password'}
              className={`absolute right-3 top-1/2 -translate-y-1/2 p-1.5 ${ui.textMuted} hover:text-indigo-400`}
            >
              {showConfirmPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {success && (
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2.5 text-xs font-semibold text-emerald-400">
            {success}
          </div>
        )}
        {error && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs font-semibold text-rose-400">
            {error}
          </div>
        )}

        <div className="flex items-center gap-2 pt-1">
          <button type="button" onClick={onClose} className={`flex-1 h-11 rounded-xl border text-xs font-bold ${ui.cardSoft}`}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="flex-1 h-11 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-bold shadow-lg disabled:opacity-60"
          >
            {busy ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>
    </BottomSheetModal>
  );
}
