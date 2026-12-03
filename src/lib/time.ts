import type { DurationCalculation, TimeParts, TimePeriod } from '../types';

export const HOURS_12: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export const MINUTES_60: readonly number[] = Array.from({ length: 60 }, (_, idx) => idx);

export const PERIODS: readonly TimePeriod[] = ['AM', 'PM'];

export function pad2(n: number): string {
  return String(Math.floor(Math.abs(n))).padStart(2, '0');
}

export function formatTimeParts(parts: TimeParts): string {
  return `${parts.hour}:${pad2(parts.minute)} ${parts.period}`;
}

export function parseTimeString(value: string | null | undefined, fallback: TimeParts): TimeParts {
  if (!value) return fallback;
  const match = value.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return fallback;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  const period = match[3].toUpperCase() as TimePeriod;
  if (hour < 1 || hour > 12 || minute < 0 || minute > 59) return fallback;
  return { hour, minute, period };
}

export function timePartsToMinutes(parts: TimeParts): number {
  let hour24 = parts.hour % 12;
  if (parts.period === 'PM') {
    hour24 += 12;
  }
  return hour24 * 60 + parts.minute;
}

export function formatMinutesAsHoursMins(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hrs === 0) {
    return `${mins} ${mins === 1 ? 'min' : 'mins'}`;
  }
  if (mins === 0) {
    return `${hrs} ${hrs === 1 ? 'hr' : 'hrs'}`;
  }
  return `${hrs} ${hrs === 1 ? 'hr' : 'hrs'} ${mins} ${mins === 1 ? 'min' : 'mins'}`;
}

export function calculateExactDuration(timeIn: TimeParts, timeOut: TimeParts): DurationCalculation {
  const startMins = timePartsToMinutes(timeIn);
  const endMins = timePartsToMinutes(timeOut);
  const diff = endMins - startMins;

  if (diff <= 0) {
    return {
      valid: false,
      exactMinutes: 0,
      exactHours: 0,
      humanLabel: '0 mins',
      error: 'Time Out must be later than Time In.',
    };
  }

  const exactHours = Math.round((diff / 60) * 100) / 100;
  return {
    valid: true,
    exactMinutes: diff,
    exactHours,
    humanLabel: formatMinutesAsHoursMins(diff),
  };
}

export function getManilaTodayIso(date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(date);
}

export function dateToManilaTimeParts(date: Date): TimeParts {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(date);

  const hourRaw = Number(parts.find((p) => p.type === 'hour')?.value ?? '8');
  const minuteRaw = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  const periodRaw = (parts.find((p) => p.type === 'dayPeriod')?.value ?? 'AM').toUpperCase();

  return {
    hour: hourRaw >= 1 && hourRaw <= 12 ? hourRaw : 12,
    minute: minuteRaw >= 0 && minuteRaw <= 59 ? minuteRaw : 0,
    period: periodRaw === 'PM' ? 'PM' : 'AM',
  };
}

export function formatElapsedTimer(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return `${pad2(hrs)}:${pad2(mins)}:${pad2(secs)}`;
}

export function getManilaTimestampNow(): string {
  const formatted = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(new Date());
  return `${formatted} PHT`;
}

export function formatDisplayDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 12, 0, 0));
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatHoursNumber(hours: number): string {
  return Number(hours || 0).toFixed(2);
}

export function getInitials(fullName: string): string {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'PL';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}
