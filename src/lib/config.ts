/**
 * Central Cloud QR SaaS pricing & sales contact configuration.
 * Override anytime via Vite environment variables:
 *   VITE_BASIC_PRICE, VITE_PRO_PRICE, VITE_SALES_WHATSAPP (digits with country code, e.g. 919876543210)
 */
export const SAAS_CONFIG = {
  brandName: 'Cloud QR',
  basicPrice: (import.meta.env.VITE_BASIC_PRICE as string | undefined) || '₹599',
  proPrice: (import.meta.env.VITE_PRO_PRICE as string | undefined) || '₹1,000',
  billingPeriod: '/month',
  /** Sales WhatsApp number (digits only with country code). */
  salesWhatsApp: ((import.meta.env.VITE_SALES_WHATSAPP as string | undefined) || '919007603299').replace(
    /\D/g,
    ''
  ),
  /** Privacy / Grievance / Support contact email. */
  supportEmail: (import.meta.env.VITE_SUPPORT_EMAIL as string | undefined) || 'ramitbasu385@gmail.com',
};

/**
 * Builds a pre-filled WhatsApp inquiry link for Basic/Pro UPI upgrades.
 * If no specific sales number is configured yet, returns null so callers can route cleanly to /login.
 */
export function buildSalesWhatsAppUrl(plan: 'Basic' | 'Pro' | 'Demo'): string | null {
  if (!SAAS_CONFIG.salesWhatsApp) return null;
  const price =
    plan === 'Basic'
      ? `${SAAS_CONFIG.basicPrice}${SAAS_CONFIG.billingPeriod}`
      : plan === 'Pro'
        ? `${SAAS_CONFIG.proPrice}${SAAS_CONFIG.billingPeriod}`
        : 'pricing & demo';

  const message =
    plan === 'Demo'
      ? `Hi! I'm interested in Cloud QR for my restaurant / cloud kitchen. Please share a quick live demo.`
      : `Hi! I'd like to activate the Cloud QR ${plan} plan (${price}) via UPI for my restaurant / cloud kitchen.`;

  return `https://wa.me/${SAAS_CONFIG.salesWhatsApp}?text=${encodeURIComponent(message)}`;
}
