import { APP_TIMEZONE } from '../services/supabase';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const MONTH_SHORT = [
  'JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
  'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC',
];

export const WEEKDAY_LABELS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

/**
 * Extract { year, month (1-12), day (1-31) } in the configured timezone.
 */
export function getDatePartsInTimeZone(dateInput, timeZone = APP_TIMEZONE) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return null;

  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const parts = formatter.formatToParts(date);
  const year = Number(parts.find((p) => p.type === 'year')?.value);
  const month = Number(parts.find((p) => p.type === 'month')?.value);
  const day = Number(parts.find((p) => p.type === 'day')?.value);
  return { year, month, day };
}

/**
 * Return 'YYYY-MM-DD' date key in the organization's timezone.
 */
export function getDateKeyInTimeZone(dateInput, timeZone = APP_TIMEZONE) {
  const parts = getDatePartsInTimeZone(dateInput, timeZone);
  if (!parts) return '';
  const m = String(parts.month).padStart(2, '0');
  const d = String(parts.day).padStart(2, '0');
  return `${parts.year}-${m}-${d}`;
}

export function getTodayDateKey(timeZone = APP_TIMEZONE) {
  return getDateKeyInTimeZone(new Date(), timeZone);
}

export function getCurrentYearMonth(timeZone = APP_TIMEZONE) {
  const parts = getDatePartsInTimeZone(new Date(), timeZone);
  return {
    year: parts.year,
    month: parts.month - 1, // 0-indexed
  };
}

export function formatDateKey(year, monthIndex, day) {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export function parseDateKey(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return { year: y, month: m, day: d };
}

/**
 * Build a Monday-to-Sunday calendar grid for the given (year, monthIndex 0-11).
 */
export function buildMonthGrid(year, monthIndex) {
  const firstOfMonth = new Date(Date.UTC(year, monthIndex, 1));
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();

  // Convert JS Sunday=0..Saturday=6 into Monday=0..Sunday=6
  const startWeekday = (firstOfMonth.getUTCDay() + 6) % 7;

  const prevMonthDays = new Date(Date.UTC(year, monthIndex, 0)).getUTCDate();
  const prevYear = monthIndex === 0 ? year - 1 : year;
  const prevMonth = monthIndex === 0 ? 11 : monthIndex - 1;

  const nextYear = monthIndex === 11 ? year + 1 : year;
  const nextMonth = monthIndex === 11 ? 0 : monthIndex + 1;

  const cells = [];

  // Leading days from previous month
  for (let i = startWeekday - 1; i >= 0; i -= 1) {
    const day = prevMonthDays - i;
    cells.push({
      dateKey: formatDateKey(prevYear, prevMonth, day),
      day,
      isCurrentMonth: false,
    });
  }

  // Days in current month
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({
      dateKey: formatDateKey(year, monthIndex, day),
      day,
      isCurrentMonth: true,
    });
  }

  // Trailing days from next month to finish the last week cleanly
  const totalCells = cells.length <= 35 ? 35 : 42;
  let nextDay = 1;
  while (cells.length < totalCells) {
    cells.push({
      dateKey: formatDateKey(nextYear, nextMonth, nextDay),
      day: nextDay,
      isCurrentMonth: false,
    });
    nextDay += 1;
  }

  return cells;
}

/**
 * Return every 'YYYY-MM-DD' key spanned by an event (inclusive), in Asia/Kolkata.
 */
export function getEventDateKeys(event, timeZone = APP_TIMEZONE) {
  const startKey = getDateKeyInTimeZone(event.start_date, timeZone);
  const endKey = getDateKeyInTimeZone(event.end_date, timeZone);
  if (!startKey || !endKey) return [];
  if (startKey === endKey) return [startKey];

  const start = parseDateKey(startKey);
  const end = parseDateKey(endKey);
  const cursor = new Date(Date.UTC(start.year, start.month - 1, start.day));
  const limit = new Date(Date.UTC(end.year, end.month - 1, end.day));

  const keys = [];
  let guard = 0;
  while (cursor <= limit && guard < 366) {
    keys.push(
      formatDateKey(cursor.getUTCFullYear(), cursor.getUTCMonth(), cursor.getUTCDate())
    );
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    guard += 1;
  }
  return keys;
}

export function eventOccursOnDate(event, dateKey, timeZone = APP_TIMEZONE) {
  const startKey = getDateKeyInTimeZone(event.start_date, timeZone);
  const endKey = getDateKeyInTimeZone(event.end_date, timeZone);
  if (!startKey || !endKey) return false;
  return dateKey >= startKey && dateKey <= endKey;
}

export function eventOverlapsMonth(event, year, monthIndex, timeZone = APP_TIMEZONE) {
  const startKey = getDateKeyInTimeZone(event.start_date, timeZone);
  const endKey = getDateKeyInTimeZone(event.end_date, timeZone);
  if (!startKey || !endKey) return false;

  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const monthStart = formatDateKey(year, monthIndex, 1);
  const monthEnd = formatDateKey(year, monthIndex, daysInMonth);

  return startKey <= monthEnd && endKey >= monthStart;
}

export function formatMonthYear(year, monthIndex) {
  return `${MONTH_NAMES[monthIndex]} ${year}`;
}

export function formatSingleDateLong(dateKey) {
  const { year, month, day } = parseDateKey(dateKey);
  return `${day} ${MONTH_NAMES[month - 1]} ${year}`;
}

export function formatFullDateRange(event, timeZone = APP_TIMEZONE) {
  const startKey = getDateKeyInTimeZone(event.start_date, timeZone);
  const endKey = getDateKeyInTimeZone(event.end_date, timeZone);
  if (!startKey) return '';
  if (!endKey || startKey === endKey) {
    return formatSingleDateLong(startKey);
  }
  return `${formatSingleDateLong(startKey)} to ${formatSingleDateLong(endKey)}`;
}

export function formatBadgeDate(event, timeZone = APP_TIMEZONE) {
  const start = getDatePartsInTimeZone(event.start_date, timeZone);
  const end = getDatePartsInTimeZone(event.end_date, timeZone);
  if (!start) return { primary: '--', month: '---' };

  const startMonth = MONTH_SHORT[start.month - 1];
  if (!end || (start.year === end.year && start.month === end.month && start.day === end.day)) {
    return { primary: String(start.day), month: startMonth };
  }

  if (start.year === end.year && start.month === end.month) {
    return { primary: `${start.day}–${end.day}`, month: startMonth };
  }

  const endMonth = MONTH_SHORT[end.month - 1];
  return { primary: `${start.day}–${end.day}`, month: `${startMonth}–${endMonth}` };
}

export function formatTimeInTimeZone(dateInput, timeZone = APP_TIMEZONE) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';

  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

/**
 * Combine a local IST date ('YYYY-MM-DD') and time ('HH:mm') into an ISO-8601
 * string with explicit +05:30 offset for Asia/Kolkata storage in TIMESTAMPTZ.
 */
export function combineIstDateTimeToIso(dateStr, timeStr = '09:00') {
  if (!dateStr) return null;
  const cleanTime = timeStr && /^\d{2}:\d{2}$/.test(timeStr) ? timeStr : '09:00';
  return `${dateStr}T${cleanTime}:00+05:30`;
}

/**
 * Extract { date: 'YYYY-MM-DD', time: 'HH:mm' } in Asia/Kolkata for form inputs.
 */
export function extractIstDateAndTime(isoString, timeZone = APP_TIMEZONE) {
  if (!isoString) return { date: '', time: '09:00' };
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return { date: '', time: '09:00' };

  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type)?.value || '';
  const hour = get('hour') === '24' ? '00' : get('hour');
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    time: `${hour}:${get('minute')}`,
  };
}

