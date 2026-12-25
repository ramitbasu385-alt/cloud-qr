/**
 * Cleans a phone number into digits suitable for wa.me links.
 * If a 10-digit number is supplied without country code, defaults to prefixing `91`?
 * We keep digits cleanly and prepend defaultCountryCode only if 10 digits.
 */
export function sanitizePhoneForWhatsApp(phone: string, defaultCountryCode = '91'): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10 && defaultCountryCode) {
    return `${defaultCountryCode}${digits}`;
  }
  return digits;
}

export interface WhatsAppTemplateVars {
  name: string;
  restaurant?: string;
  total?: string;
  orders?: number;
}

/**
 * Builds a free manual WhatsApp click-to-chat URL using https://wa.me/{phone}?text=...
 * No paid WhatsApp Business API or external automation required.
 */
export function buildWhatsAppUrl(
  phone: string,
  template: string,
  vars: WhatsAppTemplateVars
): string {
  const cleanPhone = sanitizePhoneForWhatsApp(phone);
  const rendered = template
    .replace(/\{name\}/gi, vars.name || 'Guest')
    .replace(/\{restaurant\}/gi, vars.restaurant || 'our restaurant')
    .replace(/\{total\}/gi, vars.total || '')
    .replace(/\{orders\}/gi, vars.orders !== undefined ? String(vars.orders) : '');

  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(rendered)}`;
}
