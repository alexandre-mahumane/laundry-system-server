// Números moçambicanos são guardados sem indicativo: 9 dígitos (ex: 841234567).
export function normalizePhone(input: string): string {
  let digits = String(input ?? '').replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.length === 12 && digits.startsWith('258')) digits = digits.slice(3);
  return digits;
}

// Telemóvel moçambicano: 82, 83, 84, 85, 86, 87
export function isMozambicanMobile(phone: string): boolean {
  return /^8[2-7]\d{7}$/.test(normalizePhone(phone));
}

export function toInternational(phone: string): string {
  const normalized = normalizePhone(phone);
  return normalized.length === 9 ? `258${normalized}` : normalized;
}
