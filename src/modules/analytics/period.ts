import { z } from 'zod';
import { addToDateString, daysBetween, localDateString } from '../../helpers/dates';
import { BadRequestError } from '../../helpers/errors';

export const periodSchema = z.object({
  period: z.enum(['today', 'yesterday', '7d', '30d', 'month', 'last_month', 'year', 'custom']).default('month'),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
});

export interface Period {
  /** Início inclusivo (YYYY-MM-DD, hora de Maputo) */
  from: string;
  /** Fim exclusivo */
  to: string;
  previousFrom: string;
  previousTo: string;
  granularity: 'day' | 'month';
}

/**
 * Resolve o período pedido e o período anterior equivalente (para comparar).
 * Ex: "month" a 13/10 compara 1-13 out com 1-13 set (e não com setembro inteiro).
 */
export function resolvePeriod(input: z.infer<typeof periodSchema>, today = localDateString()): Period {
  const tomorrow = addToDateString(today, { days: 1 });
  const firstOfMonth = `${today.slice(0, 8)}01`;
  let from: string;
  let to: string;
  let previousFrom: string;
  let previousTo: string;

  switch (input.period) {
    case 'today':
      [from, to] = [today, tomorrow];
      break;
    case 'yesterday':
      [from, to] = [addToDateString(today, { days: -1 }), today];
      break;
    case '7d':
      [from, to] = [addToDateString(today, { days: -6 }), tomorrow];
      break;
    case '30d':
      [from, to] = [addToDateString(today, { days: -29 }), tomorrow];
      break;
    case 'month': {
      [from, to] = [firstOfMonth, tomorrow];
      previousFrom = addToDateString(firstOfMonth, { months: -1 });
      const sameDay = addToDateString(previousFrom, { days: daysBetween(from, to) });
      previousTo = sameDay < firstOfMonth ? sameDay : firstOfMonth;
      break;
    }
    case 'last_month':
      from = addToDateString(firstOfMonth, { months: -1 });
      to = firstOfMonth;
      previousFrom = addToDateString(from, { months: -1 });
      previousTo = from;
      break;
    case 'year':
      from = `${today.slice(0, 4)}-01-01`;
      to = tomorrow;
      previousFrom = addToDateString(from, { months: -12 });
      previousTo = addToDateString(to, { months: -12 });
      break;
    case 'custom':
      if (!input.from || !input.to) throw new BadRequestError('Indique as datas de início e fim.');
      if (input.from > input.to) throw new BadRequestError('A data de início deve ser anterior à data de fim.');
      from = input.from;
      to = addToDateString(input.to, { days: 1 });
      if (daysBetween(from, to) > 731) throw new BadRequestError('O período máximo é de 2 anos.');
      break;
  }

  const length = daysBetween(from, to);
  previousFrom ??= addToDateString(from, { days: -length });
  previousTo ??= from;

  return { from, to, previousFrom, previousTo, granularity: length > 62 ? 'month' : 'day' };
}
