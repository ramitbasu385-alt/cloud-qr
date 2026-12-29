import { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Copy,
  Check,
  ExternalLink,
  Printer,
  Download,
  MessageCircle,
  UtensilsCrossed,
  Bike,
  ShoppingBag,
  ShieldCheck,
} from 'lucide-react';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';

type QrModeTab = 'delivery' | 'takeaway' | 'dine_in';

interface RestaurantQRModalProps {
  open: boolean;
  onClose: () => void;
  slug: string;
  restaurantName: string;
  enableDineIn?: boolean;
  enableTakeaway?: boolean;
  enableDelivery?: boolean;
}

export function RestaurantQRModal({
  open,
  onClose,
  slug,
  restaurantName,
  enableDineIn = true,
  enableTakeaway = true,
  enableDelivery = true,
}: RestaurantQRModalProps) {
  const defaultTab: QrModeTab = enableDelivery
    ? 'delivery'
    : enableTakeaway
      ? 'takeaway'
      : 'dine_in';

  const [qrTab, setQrTab] = useState<QrModeTab>(defaultTab);
  const [tableNumber, setTableNumber] = useState('1');
  const [flyerNote, setFlyerNote] = useState(
    'Scan to order direct from our kitchen! Delivery & Takeaway available.'
  );
  const [copied, setCopied] = useState(false);
  const qrWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    if (qrTab === 'dine_in' && !enableDineIn) setQrTab(defaultTab);
    if (qrTab === 'takeaway' && !enableTakeaway) setQrTab(defaultTab);
    if (qrTab === 'delivery' && !enableDelivery) setQrTab(defaultTab);
  }, [open, qrTab, enableDineIn, enableTakeaway, enableDelivery, defaultTab]);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const trimmedTable = tableNumber.trim();

  const menuUrl =
    qrTab === 'dine_in'
      ? trimmedTable
        ? `${origin}/${slug}/menu?table=${encodeURIComponent(trimmedTable)}`
        : `${origin}/${slug}/menu?mode=dine_in`
      : qrTab === 'delivery'
        ? `${origin}/${slug}/menu?mode=delivery`
        : `${origin}/${slug}/menu?mode=takeaway`;

  const shareText =
    qrTab === 'dine_in'
      ? `${restaurantName}${trimmedTable ? ` (Table #${trimmedTable})` : ''} — Scan or tap to view menu & order:\n${menuUrl}`
      : `${restaurantName} — ${flyerNote.trim() || 'Order directly from our menu!'}\n\nOrder now:\n${menuUrl}`;

  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(menuUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownloadPng = () => {
    const svgEl = qrWrapRef.current?.querySelector('svg');
    if (!svgEl) return;

    const svgData = new XMLSerializer().serializeToString(svgEl);
    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();

    img.onload = () => {
      const size = 1024;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size + 220;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 64, 48, size - 128, size - 128);

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 42px Inter, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(restaurantName, size / 2, size - 12);

        ctx.fillStyle = '#ea580c';
        ctx.font = 'bold 28px Inter, Arial, sans-serif';
        const subtitle =
          qrTab === 'dine_in'
            ? trimmedTable
              ? `Table #${trimmedTable} • Dine-in Menu`
              : 'Dine-in QR Menu'
            : qrTab === 'delivery'
              ? 'Order Delivery & Takeaway Direct'
              : 'Scan for Quick Takeaway Pickup';
        ctx.fillText(subtitle, size / 2, size + 40);

        if (qrTab !== 'dine_in' && flyerNote.trim()) {
          ctx.fillStyle = '#475569';
          ctx.font = '22px Inter, Arial, sans-serif';
          const shortNote =
            flyerNote.trim().length > 64
              ? `${flyerNote.trim().slice(0, 61)}...`
              : flyerNote.trim();
          ctx.fillText(shortNote, size / 2, size + 88);
        }

        ctx.fillStyle = '#94a3b8';
        ctx.font = '20px monospace';
        ctx.fillText(menuUrl, size / 2, size + 148);

        const pngUrl = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = pngUrl;
        const suffix =
          qrTab === 'dine_in'
            ? `table-${trimmedTable || 'menu'}`
            : qrTab;
        link.download = `${slug}-${suffix}-qr.png`;
        link.click();
      }
      URL.revokeObjectURL(url);
    };

    img.src = url;
  };

  const tabs: Array<{ id: QrModeTab; label: string; icon: typeof Bike; enabled: boolean }> = [
    { id: 'delivery' as QrModeTab, label: 'Online / Parcel', icon: Bike, enabled: enableDelivery },
    { id: 'takeaway' as QrModeTab, label: 'Takeaway', icon: ShoppingBag, enabled: enableTakeaway },
    { id: 'dine_in' as QrModeTab, label: 'Table (Dine-in)', icon: UtensilsCrossed, enabled: enableDineIn },
  ].filter((t) => t.enabled);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="QR Code & Share Kit"
      subtitle="Share on WhatsApp, Facebook, delivery packaging, or print for café tables."
    >
      <div className="p-5 sm:p-6 space-y-4">
        {/* Mode Tabs */}
        <div
          className={`grid gap-2 ${
            tabs.length === 1 ? 'grid-cols-1' : tabs.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
          }`}
        >
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = qrTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setQrTab(t.id)}
                className={`flex flex-col items-center gap-1 rounded-xl border py-2.5 px-2 text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'border-orange-600 bg-orange-50 text-orange-700 ring-1 ring-orange-600'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Context Banner */}
        {qrTab === 'dine_in' ? (
          <div className="space-y-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Table Number (auto-fills on customer phone)
              </label>
              <input
                type="text"
                value={tableNumber}
                onChange={(e) => setTableNumber(e.target.value)}
                placeholder="e.g. 5"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
              />
            </div>
            <p className="text-[11px] text-slate-500">
              📍 Best for in-store café &amp; restaurant tables. Uses your restaurant GPS geofence
              when customers pick <strong>Dine-in</strong>.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[11px] font-medium text-emerald-900">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
              <span>
                <strong>No 150m GPS block!</strong> Customers anywhere can scan or tap to order{' '}
                <strong>{qrTab === 'delivery' ? 'Delivery' : 'Takeaway'}</strong> immediately.
                Great for WhatsApp, Facebook posts, flyers &amp; parcel boxes.
              </span>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Card / WhatsApp Short Note (Optional)
              </label>
              <input
                type="text"
                maxLength={100}
                value={flyerNote}
                onChange={(e) => setFlyerNote(e.target.value)}
                placeholder="Scan to order direct — fresh from our kitchen!"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
              />
            </div>
          </div>
        )}

        {/* Printable QR Card Preview */}
        <div
          id="cloudqr-printable-card"
          className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 p-5 text-center"
        >
          <div ref={qrWrapRef} className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-slate-200">
            <QRCodeSVG value={menuUrl} size={188} level="H" includeMargin />
          </div>
          <p className="mt-3 text-base font-extrabold text-slate-900">{restaurantName}</p>
          <p className="text-xs font-bold text-orange-600">
            {qrTab === 'dine_in'
              ? trimmedTable
                ? `Table #${trimmedTable} • Scan to Order`
                : 'Dine-in QR Menu'
              : qrTab === 'delivery'
                ? 'Order Delivery & Takeaway Direct'
                : 'Scan for Takeaway Pickup'}
          </p>
          {qrTab !== 'dine_in' && flyerNote.trim() && (
            <p className="mt-1 text-xs text-slate-600 max-w-xs">{flyerNote.trim()}</p>
          )}
          <p className="mt-1.5 text-[10px] font-mono text-slate-400 break-all max-w-xs">
            {menuUrl}
          </p>
        </div>

        {/* Share & Export Actions */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <a
            href={whatsappShareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 transition-colors"
          >
            <MessageCircle className="h-4 w-4" /> WhatsApp
          </a>
          <Button variant="secondary" size="sm" onClick={() => void handleCopy()} className="py-2.5">
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied!' : 'Copy Link'}
          </Button>
          <Button variant="secondary" size="sm" onClick={handleDownloadPng} className="py-2.5">
            <Download className="h-4 w-4" /> PNG
          </Button>
          <Button variant="primary" size="sm" onClick={() => window.print()} className="py-2.5">
            <Printer className="h-4 w-4" /> Print
          </Button>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-slate-500">
          <a
            href={menuUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-orange-600 hover:underline"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Test this QR link
          </a>
          {qrTab === 'delivery' && (
            <span className="text-[10px] text-slate-400 text-right">
              Check partner app policies before adding flyers inside orders.
            </span>
          )}
        </div>
      </div>
    </Modal>
  );
}
