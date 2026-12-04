export function formatRub(amount: number): string {
  const rounded = Math.round(amount);
  return `${rounded.toLocaleString('ru-RU')} ₽`;
}

export function formatCompactPrice(amount: number): string {
  if (amount >= 1000 && amount % 100 === 0) {
    const k = amount / 1000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}к`;
  }
  return `${Math.round(amount)}`;
}

/** Normalizes Russian phone inputs to +7XXXXXXXXXX (12 chars). */
export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 11 && (digits.startsWith('7') || digits.startsWith('8'))) {
    return `+7${digits.slice(1)}`;
  }
  if (digits.length === 10 && digits.startsWith('9')) {
    return `+7${digits}`;
  }
  if (digits.length >= 11 && digits.startsWith('7')) {
    return `+${digits.slice(0, 11)}`;
  }
  return `+${digits}`;
}

export function isValidRuPhone(raw: string): boolean {
  return /^\+7\d{10}$/.test(normalizePhone(raw));
}

export function formatPhoneDisplay(phone: string): string {
  const normalized = normalizePhone(phone);
  const m = /^\+7(\d{3})(\d{3})(\d{2})(\d{2})$/.exec(normalized);
  if (!m) return phone;
  return `+7 (${m[1]}) ${m[2]}-${m[3]}-${m[4]}`;
}

export function formatPhoneInputMask(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('8') || digits.startsWith('7')) {
    digits = digits.slice(1);
  }
  digits = digits.slice(0, 10);
  let out = '+7';
  if (digits.length > 0) out += ` (${digits.slice(0, 3)}`;
  if (digits.length >= 3) out += ')';
  if (digits.length > 3) out += ` ${digits.slice(3, 6)}`;
  if (digits.length > 6) out += `-${digits.slice(6, 8)}`;
  if (digits.length > 8) out += `-${digits.slice(8, 10)}`;
  return out;
}
