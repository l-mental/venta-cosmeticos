export function formatBs(amount: number): string {
  return `Bs ${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function normalizeWhatsappNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 8 && (digits.startsWith('6') || digits.startsWith('7'))) {
    return `591${digits}`;
  }
  return digits;
}

export function buildWhatsappUrl(phone: string, message: string): string {
  const clean = normalizeWhatsappNumber(phone);
  const encoded = encodeURIComponent(message);
  return clean ? `https://wa.me/${clean}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}
