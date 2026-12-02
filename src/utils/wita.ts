import { FaseCode } from '../types';

export const WITA_TIMEZONE = 'Asia/Makassar';

export function nowIso(): string {
  return new Date().toISOString();
}

export function formatWitaDateTime(isoOrDate?: string | Date): string {
  const date = isoOrDate ? new Date(isoOrDate) : new Date();
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: WITA_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date) + ' WITA';
}

export function formatWitaDateLong(isoOrDate?: string | Date): string {
  const date = isoOrDate ? new Date(isoOrDate) : new Date();
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: WITA_TIMEZONE,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function todayWitaDateInput(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: WITA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '12';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function mapGradeToFase(gradeLevel: number): FaseCode {
  if (gradeLevel <= 2) return 'A';
  if (gradeLevel <= 4) return 'B';
  return 'C';
}

export function getFaseLabel(fase: FaseCode): string {
  if (fase === 'A') return 'Fase A (Kelas 1–2)';
  if (fase === 'B') return 'Fase B (Kelas 3–4)';
  return 'Fase C (Kelas 5–6)';
}
