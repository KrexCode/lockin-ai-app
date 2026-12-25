export function toISO(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidISODate(iso) {
  return typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(iso);
}

export function fromISO(iso) {
  if (!isValidISODate(iso)) {
    return new Date();
  }
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso, delta) {
  const d = fromISO(iso);
  d.setDate(d.getDate() + delta);
  return toISO(d);
}

export function todayISO() {
  return toISO(new Date());
}

export function isFutureDate(iso, today = todayISO()) {
  return isValidISODate(iso) && iso > today;
}

export function clampToToday(iso, today = todayISO()) {
  if (!isValidISODate(iso)) return today;
  return iso > today ? today : iso;
}

export function daysBetweenInclusive(startIso, endIso) {
  if (!isValidISODate(startIso) || !isValidISODate(endIso) || startIso > endIso) {
    return 0;
  }
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  const sUtc = Date.UTC(sy, sm - 1, sd);
  const eUtc = Date.UTC(ey, em - 1, ed);
  return Math.floor((eUtc - sUtc) / 86400000) + 1;
}

export function currentMonthISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function getMonthDateRange(ym, { capEndToToday = true, today = todayISO() } = {}) {
  if (!ym || !/^\d{4}-\d{2}$/.test(ym)) {
    return { start: addDays(today, -13), end: today };
  }
  const [y, m] = ym.split('-').map(Number);
  const monthStart = toISO(new Date(y, m - 1, 1));
  const monthEnd = toISO(new Date(y, m, 0));
  if (!capEndToToday) {
    return { start: monthStart, end: monthEnd };
  }
  if (monthStart > today) {
    return { start: today, end: today };
  }
  return {
    start: monthStart,
    end: monthEnd > today ? today : monthEnd,
  };
}

export function listDatesBetween(startIso, endIso, { maxDate = todayISO() } = {}) {
  let s = startIso;
  let e = endIso;
  if (!s || !e) {
    const t = maxDate || todayISO();
    return [addDays(t, -13), t];
  }
  if (s > e) {
    const tmp = s;
    s = e;
    e = tmp;
  }
  if (maxDate && isValidISODate(maxDate)) {
    if (s > maxDate) return [];
    if (e > maxDate) e = maxDate;
  }
  const out = [];
  let cursor = s;
  let safety = 0;
  while (cursor <= e && safety < 370) {
    out.push(cursor);
    cursor = addDays(cursor, 1);
    safety++;
  }
  return out;
}

export function formatReadable(iso) {
  return fromISO(iso).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShort(iso) {
  return fromISO(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function formatMonthLabel(ym) {
  if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return ym;
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function unitToDays(count, unit) {
  const n = Math.max(1, Number(count) || 1);
  if (unit === 'week') return n * 7;
  if (unit === 'month') return n * 30;
  return n;
}

export function formatTime12(hhmm) {
  if (!hhmm || !hhmm.includes(':')) return hhmm || '';
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = String(mStr).padStart(2, '0');
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${period} (${hhmm})`;
}

export function formatRemainingSession(expiresAtIso, nowMs = Date.now()) {
  if (!expiresAtIso) return '';
  const diffMs = new Date(expiresAtIso).getTime() - nowMs;
  if (diffMs <= 0) return 'Expired';
  const totalMin = Math.floor(diffMs / 60000);
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return `${hrs}h ${mins}m left`;
}
