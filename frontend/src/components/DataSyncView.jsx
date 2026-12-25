import React from 'react';
import { Sparkles, Download, Upload, Copy, Check, ShieldCheck, RotateCcw, Trash2 } from 'lucide-react';
import { clampToToday, formatReadable, formatShort, todayISO } from '../utils/dateUtils';
import { getHabitCreatedDate, getHabitRate, getTier } from '../utils/habitMetrics';

export default function DataSyncView({
  ui,
  isDark,
  data,
  today = todayISO(),
  handleExportJSON,
  fileInputRef,
  handleImportFile,
  handleCopySyncCode,
  copiedCode,
  pasteCodeOpen,
  setPasteCodeOpen,
  pasteCodeValue,
  setPasteCodeValue,
  handleApplySyncCode,
  eraseDayDate,
  setEraseDayDate,
  setConfirmState,
  eraseSingleDayData,
  requestResetDemo,
  requestEraseAllData,
  openEditModal,
  requestDeleteHabit,
}) {
  const getTierBadgeClass = (tier) => (isDark ? tier.darkBg : tier.lightBg);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-indigo-400">Neon PostgreSQL Sync</p>
        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5">Data, Backup &amp; Habits</h2>
      </div>

      <div className={`rounded-3xl border p-5 sm:p-6 space-y-4 ${ui.card}`}>
        <h3 className="text-base font-extrabold flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-violet-400" />
          Export, Import &amp; Snapshot Transfer
        </h3>
        <p className={`text-xs leading-relaxed ${ui.textMuted}`}>
          Every edit, check-in, challenge, and preference syncs automatically to Neon PostgreSQL across your phone and PC
          (zero localStorage). You can also download or restore JSON backups anytime.
        </p>
        <div className="flex flex-wrap gap-2">
          <button onClick={handleExportJSON} className="h-9 px-4 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-md">
            <Download className="w-3.5 h-3.5" /> Download JSON Backup
          </button>
          <button onClick={() => fileInputRef.current?.click()} className={`h-9 px-4 rounded-full border text-xs font-bold flex items-center gap-1.5 ${ui.cardSoft}`}>
            <Upload className="w-3.5 h-3.5" /> Upload JSON Backup
          </button>
          <input ref={fileInputRef} type="file" accept=".json" onChange={handleImportFile} className="hidden" />
          {/* <button onClick={handleCopySyncCode} className={`h-9 px-4 rounded-full border text-xs font-bold flex items-center gap-1.5 ${ui.cardSoft}`}>
            {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedCode ? 'Copied!' : 'Copy Sync Code'}
          </button>
          <button onClick={() => setPasteCodeOpen((v) => !v)} className={`h-9 px-4 rounded-full border text-xs font-bold ${ui.cardSoft}`}>
            Paste Sync Code
          </button> */}
        </div>
        {/* {pasteCodeOpen && (
          <div className="pt-2 space-y-2">
            <textarea
              rows={3}
              value={pasteCodeValue}
              onChange={(e) => setPasteCodeValue(e.target.value)}
              placeholder="Paste your sync code here..."
              className={`w-full p-3 rounded-2xl border text-base sm:text-xs font-mono focus:outline-none ${ui.input}`}
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => { setPasteCodeOpen(false); setPasteCodeValue(''); }} className={`px-3 py-1.5 rounded-full text-xs font-semibold ${ui.textMuted}`}>
                Cancel
              </button>
              <button onClick={handleApplySyncCode} className="px-4 py-1.5 rounded-full bg-emerald-500 text-white text-xs font-bold">
                Restore
              </button>
            </div>
          </div>
        )} */}
      </div>

      <div className={`rounded-3xl border p-5 sm:p-6 space-y-4 ${ui.card}`}>
        <h3 className="text-base font-extrabold flex items-center gap-2 text-rose-400">
          <ShieldCheck className="w-4 h-4" /> User-Controlled Data Deletion
        </h3>
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <input
              type="date"
              max={today}
              value={clampToToday(eraseDayDate, today)}
              onChange={(e) => e.target.value && setEraseDayDate(clampToToday(e.target.value, today))}
              className={`h-9 px-3 rounded-full border text-base sm:text-xs font-semibold focus:outline-none ${ui.input}`}
            />
            <button
              onClick={() =>
                setConfirmState({
                  title: `Erase ${formatShort(eraseDayDate)}`,
                  message: `Permanently delete logs on ${formatReadable(eraseDayDate)} from PostgreSQL?`,
                  onConfirm: () => eraseSingleDayData(eraseDayDate),
                })
              }
              className="h-9 px-4 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30 text-xs font-bold"
            >
              Erase Selected Day
            </button>
          </div>
          <button onClick={requestResetDemo} className={`h-9 px-4 rounded-full border text-xs font-bold flex items-center gap-1.5 ${ui.cardSoft}`}>
            <RotateCcw className="w-3.5 h-3.5" /> Restore Demo Data
          </button>
          <button onClick={requestEraseAllData} className="h-9 px-4 rounded-full bg-rose-600/15 text-rose-400 border border-rose-500/30 text-xs font-bold flex items-center gap-1.5">
            <Trash2 className="w-3.5 h-3.5" /> Erase ALL Data
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {data.habits.map((h) => {
          const created = getHabitCreatedDate(h, data.logs, today);
          const rate = getHabitRate(data, h.id, 30, today);
          const tier = getTier(rate);
          return (
            <div key={h.id} className={`rounded-3xl border p-5 flex flex-col justify-between gap-4 ${ui.card}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl flex items-center justify-center text-2xl shrink-0" style={{ backgroundColor: `${h.color}22` }}>
                    {h.icon}
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-sm font-extrabold truncate">{h.name}</h4>
                    <p className={`text-[11px] ${ui.textMuted}`}>
                      {h.category} · Created {formatShort(created)} · ⏰ {h.reminderTime || '08:00'}
                    </p>
                  </div>
                </div>
                <span className={`shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full border ${getTierBadgeClass(tier)}`}>
                  {tier.emoji} {rate}%
                </span>
              </div>
              <div className={`pt-3 border-t flex justify-end gap-2 ${ui.border}`}>
                <button onClick={() => openEditModal(h)} className={`px-3 py-1.5 rounded-full text-xs font-bold border ${ui.cardSoft}`}>
                  Edit
                </button>
                <button onClick={() => requestDeleteHabit(h)} className="px-3 py-1.5 rounded-full text-xs font-bold bg-rose-500/10 text-rose-400">
                  Delete
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
