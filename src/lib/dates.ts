const TIMEZONE = 'Asia/Novosibirsk';

const RU_MONTHS_GENITIVE = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
];

const RU_MONTHS_NOMINATIVE = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
];

const RU_WEEKDAYS_SHORT = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
const RU_WEEKDAYS_FULL = [
  'Воскресенье',
  'Понедельник',
  'Вторник',
  'Среда',
  'Четверг',
  'Пятница',
  'Суббота',
];

/** Returns current date in YYYY-MM-DD in Asia/Novosibirsk timezone. */
export function todayIso(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/** Returns current minutes from midnight (0..1439) in Asia/Novosibirsk. */
export function nowMinutes(now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0') % 24;
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  return hour * 60 + minute;
}

export function parseIsoDate(iso: string): { year: number; month: number; day: number } {
  const [y = 2026, m = 1, d = 1] = iso.split('-').map(Number);
  return { year: y, month: m, day: d };
}

export function addDays(iso: string, days: number): string {
  const { year, month, day } = parseIsoDate(iso);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return dt.toISOString().slice(0, 10);
}

/** Day of week 0 (Sun) .. 6 (Sat) for YYYY-MM-DD */
export function getDayOfWeek(iso: string): number {
  const { year, month, day } = parseIsoDate(iso);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** Friday (5), Saturday (6), Sunday (0) are weekend tariffs? Usually Sat & Sun, or Fri evening/Sat/Sun. Standard: Sat (6) & Sun (0) + Fri (5) or Sat/Sun. Let's treat Sat (6) & Sun (0) & Fri (5) or strictly Sat/Sun. Let's use Fri (5)? No, classic banya weekend is Sat & Sun (and holidays). Let's make Sat (6) & Sun (0) weekend. */
export function isWeekend(iso: string): boolean {
  const dow = getDayOfWeek(iso);
  return dow === 0 || dow === 6;
}

export function formatDateRu(iso: string): string {
  const { year, month, day } = parseIsoDate(iso);
  const dow = getDayOfWeek(iso);
  return `${day} ${RU_MONTHS_GENITIVE[month - 1] ?? ''}, ${RU_WEEKDAYS_SHORT[dow] ?? ''} (${year})`;
}

export function formatShortDateRu(iso: string): string {
  const { month, day } = parseIsoDate(iso);
  const dow = getDayOfWeek(iso);
  return `${day} ${RU_MONTHS_GENITIVE[month - 1] ?? ''}, ${RU_WEEKDAYS_SHORT[dow] ?? ''}`;
}

export function formatMonthTitleRu(yearMonth: string): string {
  const [y = 2026, m = 1] = yearMonth.split('-').map(Number);
  return `${RU_MONTHS_NOMINATIVE[m - 1] ?? ''} ${y}`;
}

export function getWeekdayShortRu(iso: string): string {
  return RU_WEEKDAYS_SHORT[getDayOfWeek(iso)] ?? '';
}

export function getWeekdayFullRu(iso: string): string {
  return RU_WEEKDAYS_FULL[getDayOfWeek(iso)] ?? '';
}

export function minutesToTime(minutes: number): string {
  const normalized = ((minutes % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function pluralRu(n: number, forms: [string, string, string]): string {
  const abs = Math.abs(n) % 100;
  const n1 = abs % 10;
  if (abs > 10 && abs < 20) return forms[2];
  if (n1 > 1 && n1 < 5) return forms[1];
  if (n1 === 1) return forms[0];
  return forms[2];
}

export function formatRelativeDayLabel(iso: string, today: string = todayIso()): string {
  if (iso === today) return 'Сегодня';
  if (iso === addDays(today, 1)) return 'Завтра';
  return formatShortDateRu(iso);
}

/** Builds an RFC 5545 .ics calendar file content for a booking. */
export function generateIcs(params: {
  code: string;
  date: string;
  startMinute: number;
  endMinute: number;
  brandName: string;
  address: string;
  contactPhone: string;
  guestsCount: number;
  grandTotal: number;
}): string {
  const { year, month, day } = parseIsoDate(params.date);
  const pad = (n: number) => String(n).padStart(2, '0');
  const formatDt = (totalMin: number) => {
    const dayOffset = Math.floor(totalMin / 1440);
    const minInDay = totalMin % 1440;
    const h = Math.floor(minInDay / 60);
    const m = minInDay % 60;
    const d = new Date(Date.UTC(year, month - 1, day + dayOffset));
    return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(h)}${pad(m)}00`;
  };

  const dtStart = formatDt(params.startMinute);
  const dtEnd = formatDt(params.endMinute);
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SMOLA Banya//Booking//RU',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${params.code}@smola.banya`,
    `DTSTAMP:${stamp}`,
    `DTSTART;TZID=Asia/Novosibirsk:${dtStart}`,
    `DTEND;TZID=Asia/Novosibirsk:${dtEnd}`,
    `SUMMARY:Баня ${params.brandName} · Бронь #${params.code}`,
    `LOCATION:${params.address}`,
    `DESCRIPTION:Приватная баня на дровах ${params.brandName}. Гостей: ${params.guestsCount}. Итого: ${params.grandTotal} RUB. Телефон: ${params.contactPhone}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}
