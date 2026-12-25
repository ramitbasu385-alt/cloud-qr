import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Copy, Check, ExternalLink, Printer } from 'lucide-react';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';

export function RestaurantQRModal({
  open,
  onClose,
  slug,
  restaurantName,
}: {
  open: boolean;
  onClose: () => void;
  slug: string;
  restaurantName: string;
}) {
  const [tableNumber, setTableNumber] = useState('1');
  const [copied, setCopied] = useState(false);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const trimmedTable = tableNumber.trim();
  const menuUrl = trimmedTable
    ? `${origin}/${slug}/menu?table=${encodeURIComponent(trimmedTable)}`
    : `${origin}/${slug}/menu`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(menuUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Table QR Code Generator"
      subtitle="Print and place QR codes on tables to auto-fill dine-in table numbers."
    >
      <div className="p-6 space-y-5">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Table Number (leave blank for general menu QR)
          </label>
          <input
            type="text"
            value={tableNumber}
            onChange={(e) => setTableNumber(e.target.value)}
            placeholder="e.g. 5"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
          />
        </div>

        <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 p-6 print:border-0">
          <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
            <QRCodeSVG value={menuUrl} size={196} level="H" includeMargin />
          </div>
          <p className="mt-3 text-base font-bold text-slate-900">{restaurantName}</p>
          {trimmedTable ? (
            <p className="text-sm font-semibold text-orange-600">Table #{trimmedTable}</p>
          ) : (
            <p className="text-sm text-slate-500">Scan to Order</p>
          )}
          <p className="mt-1 text-[11px] text-slate-400 break-all text-center max-w-xs">
            {menuUrl}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 justify-end">
          <Button variant="secondary" size="sm" onClick={handleCopy}>
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied!' : 'Copy Link'}
          </Button>
          <a href={menuUrl} target="_blank" rel="noreferrer">
            <Button variant="secondary" size="sm" type="button">
              <ExternalLink className="h-4 w-4" /> Open Menu
            </Button>
          </a>
          <Button variant="primary" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Print QR
          </Button>
        </div>
      </div>
    </Modal>
  );
}
