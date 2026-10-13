import { sql, SQL } from 'drizzle-orm';
import { APP_TIMEZONE } from '../config/env';

const TZ = sql.raw(`'${APP_TIMEZONE}'`);

/** Data local (YYYY-MM-DD) em Maputo. */
export function localDateString(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/** Soma dias/meses a uma data YYYY-MM-DD (aritmética de calendário, sem fuso). */
export function addToDateString(date: string, { days = 0, months = 0 }: { days?: number; months?: number }) {
  const [y, m, d] = date.split('-').map(Number);
  const result = new Date(Date.UTC(y, m - 1 + months, d + days));
  return result.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  const day = result.getDate();
  result.setMonth(result.getMonth() + months);
  // 31 jan + 1 mês = 28/29 fev, não 3 de março
  if (result.getDate() < day) result.setDate(0);
  return result;
}

/** Início do dia local (Maputo) como timestamptz. */
export const localDayStart = (date: string): SQL => sql`(${date}::date::timestamp AT TIME ZONE ${TZ})`;

/** Converte timestamptz para data local de Maputo. */
export const toLocalDate = (column: SQL | unknown): SQL => sql`((${column}) AT TIME ZONE ${TZ})::date`;
