import React from 'react';
import { BellRing, CalendarPlus, Download, Flag, ExternalLink, Clock, ListTodo } from 'lucide-react';
import { buildGoogleCalendarUrl, downloadICSReminder } from '../utils/reminderUtils';
import { getTaskScheduleLabel } from '../utils/taskUtils';

export default function RemindersView({
  ui,
  data,
  setData,
  activeChallenges,
  notifPerm,
  requestNotificationPermission,
  triggerNotification,
}) {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-amber-400">Default In-App Alerts</p>
        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5">Reminders &amp; Notifications</h2>
      </div>

      {/* Permission & Daily Check-In Card */}
      <div className={`rounded-3xl border p-5 sm:p-6 space-y-5 ${ui.card}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-extrabold flex items-center gap-2">
              <BellRing className="w-5 h-5 text-amber-400" />
              In-App &amp; Browser Notification Center
            </h3>
            <p className={`text-xs mt-1 leading-relaxed ${ui.textMuted}`}>
              All reminders are saved as <strong>default in-app alerts directly in PostgreSQL</strong> — no forced Google
              Calendar or Google Alerts redirects. Enable browser notifications below for live pop-ups + sound chimes.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              onClick={requestNotificationPermission}
              className="h-9 px-4 rounded-full bg-gradient-to-r from-indigo-600 to-violet-600 text-white text-xs font-bold shadow-md"
            >
              {notifPerm === 'granted' ? 'Alerts Enabled ✓' : 'Enable Browser Alerts'}
            </button>
            <button
              onClick={() => triggerNotification('LockIn Test Alert', 'Your in-app chime and notification alerts are working!')}
              className={`h-9 px-3.5 rounded-full border text-xs font-bold ${ui.cardSoft}`}
            >
              Test Alert
            </button>
          </div>
        </div>

        <div className={`pt-4 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${ui.border}`}>
          <div>
            <p className="text-sm font-bold">Daily App Check-In Reminder</p>
            <p className={`text-xs ${ui.textMuted}`}>Alerts you once per day in-app if any habits remain unchecked</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <input
              type="time"
              value={data.reminderSettings?.dailyCheckInTime || '20:00'}
              onChange={(e) =>
                setData((prev) => ({
                  ...prev,
                  reminderSettings: { ...(prev.reminderSettings || {}), enabled: true, dailyCheckInTime: e.target.value },
                }))
              }
              className={`h-9 px-3 rounded-full border text-base sm:text-xs font-bold focus:outline-none ${ui.input}`}
            />
            <a
              href={buildGoogleCalendarUrl({
                title: 'Daily Habit Check-In',
                timeHHMM: data.reminderSettings?.dailyCheckInTime || '20:00',
                details: 'Open LockIn to check off today’s habits and challenges.',
                repeatDays: 60,
              })}
              target="_blank"
              rel="noopener noreferrer"
              className="h-9 px-3.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-400/30 text-xs font-bold flex items-center gap-1.5 hover:bg-emerald-500/25"
            >
              <CalendarPlus className="w-3.5 h-3.5" /> Google Calendar
            </a>
            <button
              onClick={() =>
                downloadICSReminder({
                  title: 'Daily Habit Check-In',
                  timeHHMM: data.reminderSettings?.dailyCheckInTime || '20:00',
                  details: 'Open LockIn to update today’s habits.',
                  repeatDays: 60,
                })
              }
              className={`h-9 px-3 rounded-full border text-xs font-bold flex items-center gap-1.5 ${ui.cardSoft}`}
            >
              <Download className="w-3.5 h-3.5" /> .ics
            </button>
          </div>
        </div>
      </div>

      {/* Challenge Reminders */}
      <div className={`rounded-3xl border p-5 sm:p-6 space-y-3 ${ui.card}`}>
        <h3 className="text-base font-extrabold flex items-center gap-2">
          <Flag className="w-4 h-4 text-indigo-400" />
          Challenge Reminders ({activeChallenges.length})
        </h3>
        {activeChallenges.length === 0 ? (
          <p className={`text-xs ${ui.textMuted}`}>No active challenges.</p>
        ) : (
          activeChallenges.map((c) => (
            <div key={c.id} className={`rounded-2xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${ui.cardSoft}`}>
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-xl">{c.icon}</span>
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate">{c.title}</p>
                  <p className={`text-[11px] ${ui.textMuted}`}>{c.totalDays}-day goal</p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <input
                  type="time"
                  value={c.reminderTime || '09:00'}
                  onChange={(e) =>
                    setData((prev) => ({
                      ...prev,
                      challenges: prev.challenges.map((x) => (x.id === c.id ? { ...x, reminderTime: e.target.value } : x)),
                    }))
                  }
                  className={`h-8 px-2.5 rounded-full border text-base sm:text-xs font-bold focus:outline-none ${ui.input}`}
                />
                <a
                  href={buildGoogleCalendarUrl({ title: c.title, timeHHMM: c.reminderTime || '09:00', details: c.note, repeatDays: c.totalDays })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 px-3 rounded-full bg-indigo-500/15 text-indigo-400 text-xs font-bold flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3" /> Google Calendar
                </a>
                <button
                  onClick={() => downloadICSReminder({ title: c.title, timeHHMM: c.reminderTime || '09:00', details: c.note, repeatDays: c.totalDays })}
                  className={`h-8 px-2.5 rounded-full border text-xs font-bold ${ui.card}`}
                >
                  .ics
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Habit Reminders */}
      <div className={`rounded-3xl border p-5 sm:p-6 space-y-3 ${ui.card}`}>
        <h3 className="text-base font-extrabold flex items-center gap-2">
          <Clock className="w-4 h-4 text-emerald-400" />
          Daily Habit Reminders ({data.habits.length})
        </h3>
        {data.habits.length === 0 ? (
          <p className={`text-xs ${ui.textMuted}`}>No habits created yet.</p>
        ) : (
          data.habits.map((h) => (
            <div key={h.id} className={`rounded-2xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${ui.cardSoft}`}>
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-xl">{h.icon}</span>
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate">{h.name}</p>
                  <p className={`text-[11px] ${ui.textMuted}`}>{h.category} · {h.time}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <input
                  type="time"
                  value={h.reminderTime || '08:00'}
                  onChange={(e) =>
                    setData((prev) => ({
                      ...prev,
                      habits: prev.habits.map((x) => (x.id === h.id ? { ...x, reminderTime: e.target.value } : x)),
                    }))
                  }
                  className={`h-8 px-2.5 rounded-full border text-base sm:text-xs font-bold focus:outline-none ${ui.input}`}
                />
                <a
                  href={buildGoogleCalendarUrl({ title: h.name, timeHHMM: h.reminderTime || '08:00', details: h.note, repeatDays: 90 })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 px-3 rounded-full bg-emerald-500/15 text-emerald-400 text-xs font-bold flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3" /> Google Calendar
                </a>
                <button
                  onClick={() => downloadICSReminder({ title: h.name, timeHHMM: h.reminderTime || '08:00', details: h.note, repeatDays: 90 })}
                  className={`h-8 px-2.5 rounded-full border text-xs font-bold ${ui.card}`}
                >
                  .ics
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Task Reminders */}
      <div className={`rounded-3xl border p-5 sm:p-6 space-y-3 ${ui.card}`}>
        <h3 className="text-base font-extrabold flex items-center gap-2">
          <ListTodo className="w-4 h-4 text-sky-400" />
          Task Reminders ({(data.tasks || []).length})
        </h3>
        {(data.tasks || []).length === 0 ? (
          <p className={`text-xs ${ui.textMuted}`}>No tasks created yet.</p>
        ) : (
          (data.tasks || []).map((tItem) => (
            <div key={tItem.id} className={`rounded-2xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${ui.cardSoft}`}>
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-xl">{tItem.icon || '📌'}</span>
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate">{tItem.title}</p>
                  <p className={`text-[11px] ${ui.textMuted}`}>
                    {tItem.category} · {getTaskScheduleLabel(tItem)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <input
                  type="time"
                  value={tItem.reminderTime || '09:00'}
                  onChange={(e) =>
                    setData((prev) => ({
                      ...prev,
                      tasks: (prev.tasks || []).map((x) =>
                        x.id === tItem.id ? { ...x, reminderTime: e.target.value } : x
                      ),
                    }))
                  }
                  className={`h-8 px-2.5 rounded-full border text-base sm:text-xs font-bold focus:outline-none ${ui.input}`}
                />
                <a
                  href={buildGoogleCalendarUrl({
                    title: tItem.title,
                    timeHHMM: tItem.reminderTime || '09:00',
                    details: tItem.note,
                    repeatDays: tItem.frequency === 'once' ? 1 : 60,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 px-3 rounded-full bg-sky-500/15 text-sky-400 text-xs font-bold flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3" /> Google Calendar
                </a>
                <button
                  onClick={() =>
                    downloadICSReminder({
                      title: tItem.title,
                      timeHHMM: tItem.reminderTime || '09:00',
                      details: tItem.note,
                      repeatDays: tItem.frequency === 'once' ? 1 : 60,
                    })
                  }
                  className={`h-8 px-2.5 rounded-full border text-xs font-bold ${ui.card}`}
                >
                  .ics
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
