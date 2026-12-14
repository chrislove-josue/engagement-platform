import type { TimestampLike } from './types';

export function asDate(value: TimestampLike | null | undefined): Date | null {
  if (!value) return null;
  if (typeof value.toDate === 'function') return value.toDate();
  return new Date(value.seconds * 1000);
}

const pointsFormatter = new Intl.NumberFormat('fr-FR');

export function formatPoints(points: number): string {
  return pointsFormatter.format(points);
}

const longDateFormatter = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const shortDateFormatter = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const timeFormatter = new Intl.DateTimeFormat('fr-FR', {
  hour: '2-digit',
  minute: '2-digit',
});

export function formatLongDate(date: Date): string {
  return longDateFormatter.format(date);
}

export function formatShortDate(date: Date): string {
  return shortDateFormatter.format(date);
}

export function formatDateTime(date: Date): string {
  return `${shortDateFormatter.format(date)} à ${timeFormatter.format(date)}`;
}

export function formatDayNumber(date: Date): string {
  return `${date.getDate()}`.padStart(2, '0');
}

export function formatMonthShort(date: Date): string {
  return new Intl.DateTimeFormat('fr-FR', { month: 'short' })
    .format(date)
    .replace('.', '')
    .toUpperCase();
}

export function initials(nom: string): string {
  return nom
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}
