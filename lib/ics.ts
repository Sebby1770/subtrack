import { chargesInWindow } from './cashflow';
import { Subscription, fmt } from './utils';

function escapeIcs(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,');
}

export function buildIcs(subs: Subscription[], days = 90, today = new Date()): string {
  const events = chargesInWindow(subs, days, today);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SubTrack//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  events.forEach(({ date, sub }) => {
    const ymd = date.replace(/-/g, '');
    const description = `${fmt(sub.price, sub.currency)} ${sub.cycle}`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:subtrack-${sub.id}-${date}@subtrack.app`,
      `DTSTART;VALUE=DATE:${ymd}`,
      `SUMMARY:${escapeIcs(sub.name)}`,
      `DESCRIPTION:${escapeIcs(description)}`,
      'END:VEVENT'
    );
  });

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}

export function downloadIcs(filename: string, ics: string) {
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
