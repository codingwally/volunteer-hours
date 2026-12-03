import type { HourLogWithParticipant } from '../types';
import { CATEGORY_LABELS, TRACK_LABELS } from '../types';

/**
 * Formats a Date into an ISO-8601 Asia/Manila timestamp (+08:00).
 */
export function formatManilaIso(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const get = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((p) => p.type === type)?.value ?? '00';

  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')}+08:00`;
}

/**
 * Formats an Asia/Manila ISO string into a crisp scannable ledger display.
 * Example: "Dec 02, 2026 · 04:18 PM PHT"
 */
export function formatManilaDisplay(isoOrManila: string): string {
  const parsed = new Date(isoOrManila);
  if (Number.isNaN(parsed.getTime())) {
    return isoOrManila;
  }

  const datePart = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  }).format(parsed);

  const timePart = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(parsed);

  return `${datePart} · ${timePart} PHT`;
}

export function formatActivityDate(dateStr: string): string {
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return dateStr;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

export function getTodayManilaDate(): string {
  return formatManilaIso(new Date()).slice(0, 10);
}

export function formatHours(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? `${rounded}.0` : rounded.toFixed(2).replace(/0$/, '');
}

export function computeHoursFromRange(start: string, end: string): number | null {
  if (!start || !end) return null;
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return null;
  const diffMin = eh * 60 + em - (sh * 60 + sm);
  if (diffMin <= 0 || diffMin > 24 * 60) return null;
  return Math.round((diffMin / 60) * 100) / 100;
}

export function detectClientDeviceSummary(ua: string = navigator.userAgent): string {
  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';

  let os = 'Desktop';
  if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Linux/i.test(ua)) os = 'Linux';

  return `${browser} on ${os}`;
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const raw = String(value ?? '');
  if (/[",\n\r]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

export function exportLogsToCsv(logs: HourLogWithParticipant[], filenamePrefix: string): void {
  const headers = [
    'Log ID',
    'Participant',
    'Email',
    'Student / Roll No.',
    'Track',
    'School / IBP Chapter',
    'Activity Date',
    'Hours',
    'Category',
    'Clinic / Site',
    'Supervising Lawyer',
    'Status',
    'Description',
    'Evidence Ref',
    'Consent Recorded',
    'Manila Timestamp',
    'Captured IP',
    'Device Summary',
    'Review Notes',
  ];

  const rows = logs.map((log) => [
    log.id,
    log.participant.full_name,
    log.participant.email,
    log.participant.student_or_roll_number ?? '',
    TRACK_LABELS[log.program_track].short,
    log.participant.school_or_chapter,
    log.activity_date,
    log.hours,
    CATEGORY_LABELS[log.category],
    log.clinic_or_site,
    log.supervising_lawyer,
    log.status.toUpperCase(),
    log.description,
    log.evidence_reference ?? '',
    log.consent_recorded ? `YES (${log.consent_version})` : 'NO',
    log.submitted_at_manila,
    log.submitted_ip ?? '',
    log.submitted_device_summary ?? '',
    log.review_notes ?? '',
  ]);

  const csvContent = [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenamePrefix}-${getTodayManilaDate()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
