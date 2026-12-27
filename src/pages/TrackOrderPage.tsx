import { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  CheckCircle2,
  ChefHat,
  BellRing,
  UtensilsCrossed,
  ArrowLeft,
  Radio,
  MapPin,
  ShoppingBag,
  Bike,
  Receipt,
  MessageCircle,
  Smartphone,
  Star,
  ExternalLink,
  X,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import type {
  OrderItem,
  OrderStatus,
  OrderType,
  PaymentMethod,
  PaymentStatus,
  Restaurant,
} from '../types/database';
import { formatCurrency, formatDateTime } from '../lib/format';
import { buildOrderWhatsAppUrl } from '../lib/whatsapp';
import { Spinner } from '../components/ui/Spinner';
import { Badge } from '../components/ui/Badge';

interface TrackedOrder {
  id: string;
  restaurant_id: string;
  order_number: string;
  customer_name: string;
  order_type: OrderType;
  table_number: string | null;
  delivery_address: string | null;
  landmark: string | null;
  items: OrderItem[];
  subtotal: number;
  discount_amount: number;
  coupon_code: string | null;
  delivery_fee: number;
  total_amount: number;
  notes: string | null;
  status: OrderStatus;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  payment_utr: string | null;
  created_at: string;
  updated_at: string;
}

const STEPS: Array<{
  status: OrderStatus;
  label: string;
  desc: string;
  icon: typeof Receipt;
}> = [
  {
    status: 'received',
    label: 'Received',
    desc: 'Order sent directly to the kitchen.',
    icon: Receipt,
  },
  {
    status: 'preparing',
    label: 'Preparing',
    desc: 'Our chefs are freshly cooking your dishes.',
    icon: ChefHat,
  },
  {
    status: 'ready',
    label: 'Ready',
    desc: 'Packed and ready to serve or pick up!',
    icon: BellRing,
  },
  {
    status: 'served',
    label: 'Served',
    desc: 'Enjoy your meal. Thank you for ordering!',
    icon: CheckCircle2,
  },
];

export function TrackOrderPage() {
  const { slug = '', orderNumber = '' } = useParams<{
    slug: string;
    orderNumber: string;
  }>();

  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [liveConnected, setLiveConnected] = useState(false);
  const [showReviewPopup, setShowReviewPopup] = useState(false);

  const fetchTrackedOrder = useCallback(async () => {
    const { data, error: rpcErr } = await supabase.rpc('get_order_tracking', {
      p_restaurant_slug: slug,
      p_order_number: orderNumber,
    });
    if (rpcErr) return { data: null, error: rpcErr.message };
    const row = Array.isArray(data) ? (data[0] as TrackedOrder | undefined) : undefined;
    return { data: row ?? null, error: null };
  }, [slug, orderNumber]);

  useEffect(() => {
    if (!slug || !orderNumber) return;
    let active = true;

    async function load() {
      setLoading(true);
      setError(null);

      const { data: rest, error: restErr } = await supabase
        .from('restaurants')
        .select('*')
        .eq('slug', slug)
        .maybeSingle();

      if (!active) return;

      if (restErr || !rest) {
        setError(restErr?.message ?? 'Restaurant not found.');
        setLoading(false);
        return;
      }

      setRestaurant(rest as Restaurant);

      const { data: ord, error: ordErr } = await fetchTrackedOrder();
      if (!active) return;

      if (ordErr || !ord) {
        setError(ordErr ?? `Order "${orderNumber}" could not be found.`);
      } else {
        setOrder(ord);
        setLiveConnected(true);
      }
      setLoading(false);
    }

    void load();
    return () => {
      active = false;
    };
  }, [slug, orderNumber, fetchTrackedOrder]);

  // Secure live polling via single-order RPC (no public SELECT exposed on orders table)
  useEffect(() => {
    if (!order?.id || order.status === 'served') return;

    const timer = window.setInterval(() => {
      void fetchTrackedOrder().then(({ data }) => {
        if (data) {
          setOrder(data);
          setLiveConnected(true);
        } else {
          setLiveConnected(false);
        }
      });
    }, 4000);

    return () => window.clearInterval(timer);
  }, [order?.id, order?.status, fetchTrackedOrder]);

  // Show Google Review popup once when order is marked Served
  const validReviewUrl =
    restaurant?.google_review_url && /^https?:\/\//i.test(restaurant.google_review_url.trim())
      ? restaurant.google_review_url.trim()
      : '';

  useEffect(() => {
    if (!order || order.status !== 'served' || !validReviewUrl) return;
    const key = `cloudqr_review_seen_${slug}_${order.order_number}`;
    try {
      if (localStorage.getItem(key) === '1') return;
    } catch {
      // Ignore storage errors
    }
    const timer = window.setTimeout(() => {
      setShowReviewPopup(true);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [order?.status, order?.order_number, validReviewUrl, slug]);

  const dismissReviewPopup = () => {
    setShowReviewPopup(false);
    if (order) {
      try {
        localStorage.setItem(`cloudqr_review_seen_${slug}_${order.order_number}`, '1');
      } catch {
        // Ignore storage errors
      }
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Spinner label="Connecting to live order tracker..." />
      </div>
    );
  }

  if (error || !order || !restaurant) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="max-w-md w-full rounded-2xl bg-white p-8 shadow-sm border border-slate-200 text-center">
          <Receipt className="mx-auto h-10 w-10 text-slate-300" />
          <h1 className="mt-4 text-lg font-bold text-slate-900">Order Not Found</h1>
          <p className="mt-1 text-sm text-slate-500">{error ?? 'Check your order link.'}</p>
          <Link
            to={`/${slug}/menu`}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-700"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Menu
          </Link>
        </div>
      </div>
    );
  }

  const currentIdx = STEPS.findIndex((s) => s.status === order.status);
  const symbol = restaurant.currency_symbol || '₹';

  return (
    <div className="min-h-screen bg-slate-50 py-6 px-4">
      <div className="mx-auto max-w-xl space-y-4">
        {/* Top Navigation */}
        <div className="flex items-center justify-between">
          <Link
            to={`/${slug}/menu`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-orange-600"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Menu
          </Link>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
              liveConnected
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                : 'bg-slate-100 text-slate-500'
            }`}
          >
            <Radio className={`h-3 w-3 ${liveConnected ? 'animate-pulse text-emerald-600' : ''}`} />
            {liveConnected ? 'LIVE UPDATES ON' : 'SYNCING...'}
          </span>
        </div>

        {/* Hero Status Card */}
        <div className="rounded-3xl bg-white border border-slate-200 shadow-sm overflow-hidden">
          <div className="bg-gradient-to-r from-orange-600 to-amber-500 px-6 py-5 text-white">
            <p className="text-xs font-semibold uppercase tracking-wider text-orange-100">
              {restaurant.name}
            </p>
            <div className="mt-1 flex items-center justify-between gap-2 flex-wrap">
              <h1 className="text-2xl font-extrabold tracking-tight">{order.order_number}</h1>
              <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold capitalize backdrop-blur-sm">
                {STEPS[currentIdx]?.label ?? order.status}
              </span>
            </div>
            <p className="mt-1 text-xs text-orange-100">
              Placed on {formatDateTime(order.created_at)}
            </p>
          </div>

          {/* Stepper Timeline */}
          <div className="p-6">
            <ol className="relative space-y-6">
              {STEPS.map((step, idx) => {
                const Icon = step.icon;
                const done = idx < currentIdx;
                const active = idx === currentIdx;
                const isLast = idx === STEPS.length - 1;

                return (
                  <li key={step.status} className="relative flex gap-4">
                    {!isLast && (
                      <span
                        className={`absolute left-5 top-10 -bottom-6 w-0.5 ${
                          idx < currentIdx ? 'bg-orange-500' : 'bg-slate-200'
                        }`}
                      />
                    )}
                    <div
                      className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 transition-all ${
                        done
                          ? 'border-orange-600 bg-orange-600 text-white'
                          : active
                            ? 'border-orange-600 bg-orange-50 text-orange-600 ring-4 ring-orange-100'
                            : 'border-slate-200 bg-white text-slate-400'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="pt-1">
                      <p
                        className={`text-sm font-bold ${
                          done || active ? 'text-slate-900' : 'text-slate-400'
                        }`}
                      >
                        {step.label}
                        {active && (
                          <span className="ml-2 inline-block rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold uppercase text-orange-700">
                            Current
                          </span>
                        )}
                      </p>
                      <p
                        className={`mt-0.5 text-xs ${
                          done || active ? 'text-slate-600' : 'text-slate-400'
                        }`}
                      >
                        {step.desc}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>

        {/* Order Served Google Review Card */}
        {order.status === 'served' && validReviewUrl && (
          <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 via-white to-orange-50 p-5 shadow-xs text-center space-y-3">
            <div className="inline-flex items-center justify-center gap-1 text-amber-500">
              {[0, 1, 2, 3, 4].map((i) => (
                <Star key={i} className="h-5 w-5 fill-amber-400 text-amber-400" />
              ))}
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Enjoyed your meal at {restaurant.name}?
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                A quick Google review helps our local team grow. It takes less than 20 seconds!
              </p>
            </div>
            <a
              href={validReviewUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={dismissReviewPopup}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3 text-sm font-extrabold text-slate-950 shadow-xs hover:bg-amber-400 transition-colors"
            >
              <Star className="h-4 w-4 fill-slate-950" /> Rate Us on Google
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>
        )}

        {/* Order Meta & Address */}
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-sm font-bold text-slate-900">Order Details</h2>
            {order.order_type === 'dine_in' && (
              <Badge tone="orange">
                <UtensilsCrossed className="h-3 w-3" /> Dine-in • Table #{order.table_number}
              </Badge>
            )}
            {order.order_type === 'takeaway' && (
              <Badge tone="sky">
                <ShoppingBag className="h-3 w-3" /> Takeaway
              </Badge>
            )}
            {order.order_type === 'delivery' && (
              <Badge tone="violet">
                <Bike className="h-3 w-3" /> Delivery
              </Badge>
            )}
          </div>

          <div className="text-xs text-slate-600 space-y-1">
            <p>
              <span className="font-semibold text-slate-800">Customer:</span>{' '}
              {order.customer_name}
            </p>
            {order.order_type === 'delivery' && (
              <p className="flex items-start gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-violet-600 mt-0.5 shrink-0" />
                <span>
                  {order.delivery_address}
                  {order.landmark ? ` (Landmark: ${order.landmark})` : ''}
                </span>
              </p>
            )}
            {order.notes && (
              <p>
                <span className="font-semibold text-slate-800">Note:</span> {order.notes}
              </p>
            )}
            <div className="pt-1 flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-slate-800">Payment:</span>
              {order.payment_status === 'paid' ? (
                <Badge tone="emerald">
                  <CheckCircle2 className="h-3 w-3" /> Paid ({(order.payment_method || 'cod').toUpperCase()})
                </Badge>
              ) : (
                <Badge tone="amber">
                  Unpaid ({(order.payment_method || 'cod').toUpperCase()})
                </Badge>
              )}
              {order.payment_utr && (
                <span className="font-mono text-[10px] text-slate-500">
                  UTR: {order.payment_utr}
                </span>
              )}
            </div>
          </div>

          {order.payment_method === 'upi' &&
            order.payment_status === 'unpaid' &&
            restaurant.upi_id && (
              <div className="mt-2 rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 text-center space-y-2.5">
                <p className="text-xs font-bold text-indigo-950">
                  Complete your UPI payment of {formatCurrency(order.total_amount, symbol)}
                </p>
                <div className="inline-block rounded-xl bg-white p-2.5 border border-indigo-100 shadow-xs">
                  <QRCodeSVG
                    value={`upi://pay?pa=${encodeURIComponent(
                      restaurant.upi_id
                    )}&pn=${encodeURIComponent(
                      restaurant.upi_payee_name || restaurant.name
                    )}&am=${encodeURIComponent(
                      Number(order.total_amount).toFixed(2)
                    )}&cu=INR&tn=${encodeURIComponent(order.order_number)}`}
                    size={140}
                    level="H"
                    includeMargin
                  />
                </div>
                <a
                  href={`upi://pay?pa=${encodeURIComponent(
                    restaurant.upi_id
                  )}&pn=${encodeURIComponent(
                    restaurant.upi_payee_name || restaurant.name
                  )}&am=${encodeURIComponent(
                    Number(order.total_amount).toFixed(2)
                  )}&cu=INR&tn=${encodeURIComponent(order.order_number)}`}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                >
                  <Smartphone className="h-3.5 w-3.5" /> Open UPI App &amp; Pay
                </a>
              </div>
            )}
        </div>

        {/* Itemized Receipt */}
        <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs">
          <h2 className="text-sm font-bold text-slate-900 mb-3">Items Ordered</h2>
          <div className="divide-y divide-slate-100">
            {(order.items ?? []).map((item, idx) => (
              <div key={idx} className="py-2.5 flex justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">
                    {item.quantity} × {item.name}
                  </p>
                  <div className="text-[11px] text-slate-500 space-x-2">
                    {item.customization?.spice_level && (
                      <span>Spice: {item.customization.spice_level}</span>
                    )}
                    {(item.customization?.add_ons?.length ?? 0) > 0 && (
                      <span>+{item.customization.add_ons.map((a) => a.name).join(', ')}</span>
                    )}
                    {(item.customization?.removed_ingredients?.length ?? 0) > 0 && (
                      <span className="text-rose-600">
                        No {item.customization.removed_ingredients.join(', ')}
                      </span>
                    )}
                  </div>
                  {item.customization?.special_notes && (
                    <p className="text-[11px] italic text-slate-500">
                      "{item.customization.special_notes}"
                    </p>
                  )}
                </div>
                <span className="font-semibold text-slate-900 shrink-0">
                  {formatCurrency(item.total_price, symbol)}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-3 border-t border-slate-200 pt-3 space-y-1 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span>{formatCurrency(order.subtotal, symbol)}</span>
            </div>
            {Number(order.discount_amount) > 0 && (
              <div className="flex justify-between font-semibold text-emerald-700">
                <span>Discount {order.coupon_code ? `(${order.coupon_code})` : ''}</span>
                <span>-{formatCurrency(order.discount_amount, symbol)}</span>
              </div>
            )}
            {Number(order.delivery_fee) > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Delivery Fee</span>
                <span>{formatCurrency(order.delivery_fee, symbol)}</span>
              </div>
            )}
            <div className="flex justify-between pt-1.5 text-base font-extrabold text-slate-900">
              <span>Total</span>
              <span>{formatCurrency(order.total_amount, symbol)}</span>
            </div>
          </div>

          {restaurant.order_whatsapp_number &&
            restaurant.order_whatsapp_number.replace(/\D/g, '').length >= 8 && (
              <a
                href={buildOrderWhatsAppUrl(restaurant.order_whatsapp_number, {
                  restaurantName: restaurant.name,
                  orderNumber: order.order_number,
                  orderType: order.order_type,
                  tableNumber: order.table_number,
                  customerName: order.customer_name,
                  deliveryAddress: order.delivery_address,
                  landmark: order.landmark,
                  notes: order.notes,
                  items: order.items ?? [],
                  subtotal: Number(order.subtotal),
                  discountAmount: Number(order.discount_amount),
                  couponCode: order.coupon_code,
                  deliveryFee: Number(order.delivery_fee),
                  totalAmount: Number(order.total_amount),
                  currencySymbol: symbol,
                  trackerUrl: window.location.href,
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-xs hover:bg-emerald-700 transition-colors"
              >
                <MessageCircle className="h-4 w-4" /> Send Order on WhatsApp
              </a>
            )}
        </div>
      </div>

      {/* Celebratory Google Review Popup (shown once when Served) */}
      {showReviewPopup && validReviewUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="google-review-popup-title"
        >
          <div className="relative w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl border border-amber-100 space-y-4">
            <button
              type="button"
              onClick={dismissReviewPopup}
              aria-label="Close review popup"
              className="absolute right-3.5 top-3.5 rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-500">
              <Star className="h-8 w-8 fill-amber-400 text-amber-500" />
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                Order Served • Thank You!
              </p>
              <h2
                id="google-review-popup-title"
                className="text-xl font-extrabold text-slate-900"
              >
                Loved your food?
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Please spare 20 seconds to rate <span className="font-semibold text-slate-900">{restaurant.name}</span> on Google — it means the world to us!
              </p>
            </div>

            <div className="flex justify-center gap-1 py-1">
              {[0, 1, 2, 3, 4].map((i) => (
                <Star key={i} className="h-6 w-6 fill-amber-400 text-amber-400" />
              ))}
            </div>

            <div className="space-y-2 pt-1">
              <a
                href={validReviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={dismissReviewPopup}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3 text-sm font-extrabold text-slate-950 shadow-sm hover:bg-amber-400 transition-colors"
              >
                <Star className="h-4 w-4 fill-slate-950" /> Leave a Google Review
                <ExternalLink className="h-4 w-4" />
              </a>
              <button
                type="button"
                onClick={dismissReviewPopup}
                className="w-full rounded-xl py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                Maybe Later
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
