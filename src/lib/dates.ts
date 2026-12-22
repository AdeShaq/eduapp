import {
  addDays,
  differenceInCalendarDays,
  differenceInMinutes,
  format,
  isSameDay,
  isToday,
  isTomorrow,
  startOfDay,
  startOfWeek,
} from 'date-fns';

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const deviceTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

export const time = (iso: string) => format(new Date(iso), 'HH:mm');
export const timeRange = (a: string, b: string) => `${time(a)}–${time(b)}`;

export function dayLabel(d: Date) {
  if (isToday(d)) return 'Today';
  if (isTomorrow(d)) return 'Tomorrow';
  return format(d, 'EEE d MMM');
}

export const dateTime = (iso: string) => `${dayLabel(new Date(iso))}, ${time(iso)}`;

export function relative(iso: string, now = new Date()) {
  const mins = differenceInMinutes(new Date(iso), now);
  if (mins < 0) {
    const ago = -mins;
    if (ago < 60) return `${ago} min ago`;
    if (ago < 60 * 24) return `${Math.round(ago / 60)} h ago`;
    return format(new Date(iso), 'd MMM');
  }
  if (mins < 1) return 'now';
  if (mins < 60) return `in ${mins} min`;
  if (mins < 60 * 24) return `in ${Math.floor(mins / 60)} h ${mins % 60} min`;
  const days = differenceInCalendarDays(new Date(iso), now);
  return `in ${days} day${days === 1 ? '' : 's'}`;
}

export function weekDays(anchor: Date) {
  const start = startOfWeek(anchor, { weekStartsOn: 1 });
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export { addDays, isSameDay, startOfDay };

/** Parses "YYYY-MM-DD" and "HH:MM" typed by the user into a local Date. */
export function parseLocal(date: string, hhmm: string): Date | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  const t = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!d || !t) return null;
  if (+t[1] > 23 || +t[2] > 59) return null;
  const out = new Date(+d[1], +d[2] - 1, +d[3], +t[1], +t[2]);
  // Date rolls 31 February over into March; treat it as a typo instead.
  return out.getMonth() === +d[2] - 1 && out.getDate() === +d[3] ? out : null;
}

export const isoDate = (d: Date) => format(d, 'yyyy-MM-dd');
export const hhmm = (d: Date) => format(d, 'HH:mm');
export const validTime = (s: string) => /^([01]?\d|2[0-3]):[0-5]\d$/.test(s.trim());
/** "9:00" -> "09:00", so typed times compare and store consistently. */
export const padTime = (s: string) => s.trim().padStart(5, '0');
export const validDate = (s: string) => parseLocal(s, '00:00') !== null;
