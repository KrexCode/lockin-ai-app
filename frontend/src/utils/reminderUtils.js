export function playNotificationChime() {
  if (typeof window === 'undefined') return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5 soft chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      gain.gain.setValueAtTime(0.001, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.09, now + idx * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.09 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.3);
    });
    setTimeout(() => {
      try {
        ctx.close();
      } catch {
        // ignore
      }
    }, 800);
  } catch {
    // Audio playback blocked before user gesture
  }
}

export function buildGoogleCalendarUrl({ title, timeHHMM = '08:00', details = '', repeatDays = 30 }) {
  const [hh, mm] = (timeHHMM || '08:00').split(':').map((v) => String(Number(v) || 0).padStart(2, '0'));
  const t = new Date();
  const y = t.getFullYear();
  const mo = String(t.getMonth() + 1).padStart(2, '0');
  const da = String(t.getDate()).padStart(2, '0');
  const startStr = `${y}${mo}${da}T${hh}${mm}00`;
  const endHour = String(Number(hh) % 24).padStart(2, '0');
  const endMin = String(Math.min(59, Number(mm) + 20)).padStart(2, '0');
  const endStr = `${y}${mo}${da}T${endHour}${endMin}00`;
  const recur = repeatDays > 1 ? `&recur=RRULE:FREQ=DAILY;COUNT=${Math.min(365, repeatDays)}` : '';
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `LockIn Reminder: ${title}`,
    dates: `${startStr}/${endStr}`,
    details: details || 'Check off your habit or challenge in LockIn.',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}${recur}`;
}

export function downloadICSReminder({ title, timeHHMM = '08:00', details = '', repeatDays = 30 }) {
  const [hh, mm] = (timeHHMM || '08:00').split(':').map((v) => String(Number(v) || 0).padStart(2, '0'));
  const t = new Date();
  const y = t.getFullYear();
  const mo = String(t.getMonth() + 1).padStart(2, '0');
  const da = String(t.getDate()).padStart(2, '0');
  const dtStart = `${y}${mo}${da}T${hh}${mm}00`;
  const uid = `lockin-${Date.now()}@lockin.app`;
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//LockIn Daily Personal Progress Tracker//EN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTART:${dtStart}`,
    `RRULE:FREQ=DAILY;COUNT=${Math.min(365, Math.max(1, repeatDays))}`,
    `SUMMARY:LockIn: ${title}`,
    `DESCRIPTION:${(details || 'Daily reminder to update your LockIn tracker.').replace(/\n/g, ' ')}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT0M',
    'ACTION:DISPLAY',
    `DESCRIPTION:Reminder: ${title}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `lockin-reminder-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}
