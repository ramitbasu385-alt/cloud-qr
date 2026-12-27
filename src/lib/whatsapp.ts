import type { OrderItem, OrderType } from '../types/database';
import { formatCurrency } from './format';

/**
 * Cleans a phone number into digits suitable for wa.me links.
 * If a 10-digit number is supplied without country code, defaults to prefixing `91`.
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

export interface OrderWhatsAppPayload {
  restaurantName: string;
  orderNumber: string;
  orderType: OrderType;
  tableNumber?: string | null;
  customerName: string;
  customerPhone?: string;
  deliveryAddress?: string | null;
  landmark?: string | null;
  notes?: string | null;
  items: OrderItem[];
  subtotal: number;
  discountAmount?: number;
  couponCode?: string | null;
  deliveryFee: number;
  totalAmount: number;
  currencySymbol?: string;
  trackerUrl?: string;
}

/**
 * Builds a clean, itemized WhatsApp order message sent directly by the customer
 * to the restaurant owner's WhatsApp number via free click-to-chat (wa.me).
 */
export function buildOrderWhatsAppUrl(
  restaurantPhone: string,
  payload: OrderWhatsAppPayload
): string {
  const cleanPhone = sanitizePhoneForWhatsApp(restaurantPhone);
  const sym = payload.currencySymbol || '₹';

  const typeLabel =
    payload.orderType === 'dine_in'
      ? `Dine-in (Table #${payload.tableNumber || '?'})`
      : payload.orderType === 'takeaway'
        ? 'Takeaway Pickup'
        : 'Home Delivery';

  const lines: string[] = [
    `*New Order — ${payload.restaurantName}*`,
    `Order #: *${payload.orderNumber}*`,
    `Type: *${typeLabel}*`,
    `Customer: ${payload.customerName}${payload.customerPhone ? ` (${payload.customerPhone})` : ''}`,
  ];

  if (payload.orderType === 'delivery' && payload.deliveryAddress) {
    lines.push(`Address: ${payload.deliveryAddress}`);
    if (payload.landmark) lines.push(`Landmark: ${payload.landmark}`);
  }

  lines.push('', '*Items:*');
  for (const item of payload.items) {
    lines.push(`• ${item.quantity}x ${item.name} — ${formatCurrency(item.total_price, sym)}`);
    const mods: string[] = [];
    if (item.customization?.spice_level) mods.push(`Spice: ${item.customization.spice_level}`);
    if (item.customization?.add_ons?.length) {
      mods.push(`+${item.customization.add_ons.map((a) => a.name).join(', ')}`);
    }
    if (item.customization?.removed_ingredients?.length) {
      mods.push(`No ${item.customization.removed_ingredients.join(', ')}`);
    }
    if (item.customization?.special_notes) mods.push(`"${item.customization.special_notes}"`);
    if (mods.length) lines.push(`   _${mods.join(' | ')}_`);
  }

  lines.push('', `Subtotal: ${formatCurrency(payload.subtotal, sym)}`);
  if (payload.discountAmount && payload.discountAmount > 0) {
    lines.push(
      `Discount${payload.couponCode ? ` (${payload.couponCode})` : ''}: -${formatCurrency(payload.discountAmount, sym)}`
    );
  }
  if (payload.deliveryFee > 0) {
    lines.push(`Delivery Fee: ${formatCurrency(payload.deliveryFee, sym)}`);
  }
  lines.push(`*Total: ${formatCurrency(payload.totalAmount, sym)}*`);

  if (payload.notes) {
    lines.push('', `Note: ${payload.notes}`);
  }

  if (payload.trackerUrl) {
    lines.push('', `Live Tracker: ${payload.trackerUrl}`);
  }

  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(lines.join('\n'))}`;
}
