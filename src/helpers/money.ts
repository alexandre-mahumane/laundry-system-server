/** Formata valores em Meticais: 1 250,00 MT */
export function formatMzn(value: number | string | null | undefined): string {
  const amount = Number(value ?? 0);
  return `${new Intl.NumberFormat('pt-MZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount)} MT`;
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}
