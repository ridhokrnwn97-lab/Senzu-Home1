// Single source of truth for the "minimum lead time before a scheduled booking" rule.
// Schedule date/time are interpreted as WIB (+07:00), matching the rest of the app.

export const BOOKING_LEAD_TIME_MINUTES = 60;

const WIB_OFFSET_MS = 7 * 3600000;

export function isValidScheduleDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const [ys, ms, ds] = date.split('-');
  const y = Number(ys), m = Number(ms), d = Number(ds);
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function isValidScheduleTime(time: string): boolean {
  if (!/^\d{2}:\d{2}$/.test(time)) return false;
  const [hs, ms] = time.split(':');
  const h = Number(hs), m = Number(ms);
  return Number.isInteger(h) && Number.isInteger(m) && h >= 0 && h <= 23 && m >= 0 && m <= 59;
}

/** Epoch ms for a WIB schedule, or null when the date/time pair is invalid. */
export function parseWibScheduleMs(date: string, time: string): number | null {
  if (!isValidScheduleDate(date) || !isValidScheduleTime(time)) return null;
  const stamp = Date.parse(`${date}T${time}:00+07:00`);
  if (!Number.isFinite(stamp) || new Date(stamp + WIB_OFFSET_MS).toISOString().slice(0, 10) !== date) return null;
  return stamp;
}

/** Error message when the schedule is too close (or invalid), otherwise null. */
export function getScheduleLeadTimeError(
  date: string,
  time: string,
  leadMinutes = BOOKING_LEAD_TIME_MINUTES,
  now = Date.now(),
): string | null {
  const stamp = parseWibScheduleMs(date, time);
  if (stamp === null) return 'Tanggal/jam layanan tidak valid.';
  if (stamp < now + leadMinutes * 60000) {
    return `Pemesanan minimal ${leadMinutes} menit sebelum jadwal layanan.`;
  }
  return null;
}

export function isScheduleLeadTimeOk(
  date: string,
  time: string,
  leadMinutes = BOOKING_LEAD_TIME_MINUTES,
  now = Date.now(),
): boolean {
  return getScheduleLeadTimeError(date, time, leadMinutes, now) === null;
}
