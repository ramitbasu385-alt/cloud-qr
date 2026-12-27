import type { Order, Restaurant } from '../types/database';
import { formatCurrency, formatDateTime } from './format';

function escapeHtml(text: unknown): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Opens a clean 58mm/80mm thermal-printer-friendly receipt window
 * for either Kitchen Order Ticket (KOT) or Customer Bill (zero API cost).
 */
export function printOrderReceipt(
  restaurant: Restaurant,
  order: Order,
  mode: 'kot' | 'bill'
): void {
  const sym = restaurant.currency_symbol || '₹';
  const typeLabel =
    order.order_type === 'dine_in'
      ? `DINE-IN · TABLE #${order.table_number || '?'}`
      : order.order_type === 'takeaway'
        ? 'TAKEAWAY PICKUP'
        : 'HOME DELIVERY';

  const itemsHtml = (order.items ?? [])
    .map((item) => {
      const mods: string[] = [];
      if (item.customization?.spice_level) mods.push(`Spice: ${item.customization.spice_level}`);
      if (item.customization?.add_ons?.length) {
        mods.push(`+${item.customization.add_ons.map((a) => a.name).join(', ')}`);
      }
      if (item.customization?.removed_ingredients?.length) {
        mods.push(`NO ${item.customization.removed_ingredients.join(', ')}`);
      }
      if (item.customization?.special_notes) {
        mods.push(`Note: ${item.customization.special_notes}`);
      }

      if (mode === 'kot') {
        return `
          <div class="item">
            <div class="row bold lg">
              <span>${escapeHtml(item.quantity)}x ${escapeHtml(item.name)}</span>
            </div>
            ${mods.length ? `<div class="mods">${escapeHtml(mods.join(' | '))}</div>` : ''}
          </div>
        `;
      }

      return `
        <div class="item">
          <div class="row">
            <span>${escapeHtml(item.quantity)}x ${escapeHtml(item.name)}</span>
            <span class="bold">${escapeHtml(formatCurrency(item.total_price, sym))}</span>
          </div>
          ${mods.length ? `<div class="mods">${escapeHtml(mods.join(' | '))}</div>` : ''}
        </div>
      `;
    })
    .join('');

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${mode === 'kot' ? 'KOT' : 'Bill'} - ${escapeHtml(order.order_number)}</title>
  <style>
    @page { size: 80mm auto; margin: 4mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Courier New', monospace;
      font-size: 12px;
      color: #000;
      margin: 0 auto;
      padding: 6px;
      width: 72mm;
    }
    .center { text-align: center; }
    .bold { font-weight: 700; }
    .lg { font-size: 14px; }
    .xl { font-size: 18px; }
    .hr { border-top: 1px dashed #000; margin: 6px 0; }
    .row { display: flex; justify-content: space-between; gap: 6px; align-items: flex-start; }
    .item { padding: 3px 0; }
    .mods { font-size: 10.5px; padding-left: 10px; margin-top: 1px; }
    .badge {
      display: inline-block;
      border: 1px solid #000;
      padding: 2px 6px;
      font-weight: 700;
      margin-top: 4px;
    }
  </style>
</head>
<body>
  <div class="center">
    <div class="bold lg">${escapeHtml(restaurant.name)}</div>
    <div class="bold">${mode === 'kot' ? '*** KITCHEN ORDER TICKET ***' : 'TAX / ORDER RECEIPT'}</div>
    <div class="badge">${escapeHtml(typeLabel)}</div>
  </div>
  <div class="hr"></div>
  <div class="row"><span>Order #:</span><span class="bold">${escapeHtml(order.order_number)}</span></div>
  <div class="row"><span>Time:</span><span>${escapeHtml(formatDateTime(order.created_at))}</span></div>
  <div class="row"><span>Customer:</span><span>${escapeHtml(order.customer_name)}</span></div>
  ${mode === 'bill' ? `<div class="row"><span>Phone:</span><span>${escapeHtml(order.customer_phone)}</span></div>` : ''}
  ${
    order.order_type === 'delivery' && order.delivery_address
      ? `<div class="mods">Addr: ${escapeHtml(order.delivery_address)}${
          order.landmark ? ` (Near: ${escapeHtml(order.landmark)})` : ''
        }</div>`
      : ''
  }
  <div class="hr"></div>
  ${itemsHtml}
  ${order.notes ? `<div class="hr"></div><div class="bold">ORDER NOTE: ${escapeHtml(order.notes)}</div>` : ''}
  ${
    mode === 'bill'
      ? `
      <div class="hr"></div>
      <div class="row"><span>Subtotal</span><span>${escapeHtml(formatCurrency(order.subtotal, sym))}</span></div>
      ${
        Number(order.discount_amount) > 0
          ? `<div class="row"><span>Discount ${order.coupon_code ? `(${escapeHtml(order.coupon_code)})` : ''}</span><span>-${escapeHtml(formatCurrency(order.discount_amount, sym))}</span></div>`
          : ''
      }
      ${
        Number(order.delivery_fee) > 0
          ? `<div class="row"><span>Delivery Fee</span><span>${escapeHtml(formatCurrency(order.delivery_fee, sym))}</span></div>`
          : ''
      }
      <div class="hr"></div>
      <div class="row bold xl"><span>TOTAL</span><span>${escapeHtml(formatCurrency(order.total_amount, sym))}</span></div>
      <div class="center" style="margin-top:6px;">
        Payment: <b>${escapeHtml((order.payment_status || 'unpaid').toUpperCase())}</b> (${escapeHtml((order.payment_method || 'cod').toUpperCase())})
      </div>
      <div class="hr"></div>
      <div class="center">Thank you for ordering!</div>
      `
      : `<div class="hr"></div><div class="center bold">--- END OF KOT ---</div>`
  }
  <script>
    window.onload = function() {
      window.focus();
      window.print();
    };
  </script>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=360,height=640');
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
}
