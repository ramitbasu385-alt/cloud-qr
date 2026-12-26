import { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowLeft,
  Check,
  Copy,
  CreditCard,
  MessageCircle,
  Sparkles,
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  Smartphone,
  ShieldCheck,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { SAAS_CONFIG } from '../lib/config';
import type {
  PaymentRequest,
  PlanType,
  PlatformSettings,
  Restaurant,
} from '../types/database';
import { formatDateOnly, formatDateTime, isSubscriptionExpired } from '../lib/format';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Spinner } from '../components/ui/Spinner';

export function BillingPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { user, isSuperAdmin } = useAuth();

  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [requests, setRequests] = useState<PaymentRequest[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedPlan, setSelectedPlan] = useState<PlanType>('pro');
  const [utrNumber, setUtrNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [lastSubmittedUtr, setLastSubmittedUtr] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!slug) return;
    setLoading(true);

    const [restRes, settingsRes] = await Promise.all([
      supabase.from('restaurants').select('*').eq('slug', slug).maybeSingle(),
      supabase.from('platform_settings').select('*').eq('id', 1).maybeSingle(),
    ]);

    if (restRes.data) {
      const r = restRes.data as Restaurant;
      setRestaurant(r);
      const { data: reqs } = await supabase
        .from('payment_requests')
        .select('*')
        .eq('restaurant_id', r.id)
        .order('created_at', { ascending: false });
      setRequests((reqs ?? []) as PaymentRequest[]);
    }

    if (settingsRes.data) {
      setSettings(settingsRes.data as PlatformSettings);
    }

    setLoading(false);
  }, [slug]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const basicPrice = Number(settings?.basic_price ?? 599);
  const proPrice = Number(settings?.pro_price ?? 1000);
  const activeAmount = selectedPlan === 'pro' ? proPrice : basicPrice;
  const upiId = (settings?.upi_id ?? '').trim();
  const payeeName = (settings?.payee_name ?? 'Cloud QR').trim() || 'Cloud QR';
  const customQrUrl = (settings?.qr_image_url ?? '').trim();

  const upiUri = upiId
    ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
        payeeName
      )}&am=${encodeURIComponent(String(activeAmount))}&cu=INR&tn=${encodeURIComponent(
        `CloudQR ${selectedPlan.toUpperCase()} ${restaurant?.slug ?? ''}`
      )}`
    : '';

  const copyUpi = async () => {
    if (!upiId) return;
    try {
      await navigator.clipboard.writeText(upiId);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 1800);
    } catch {
      // Ignore
    }
  };

  const handleSubmitProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurant) return;
    setFeedback(null);

    const cleanUtr = utrNumber.trim();
    if (cleanUtr.length < 4) {
      setFeedback({ type: 'err', msg: 'Please enter a valid UPI Transaction ID / UTR number.' });
      return;
    }

    setSubmitting(true);
    const { data, error } = await supabase
      .from('payment_requests')
      .insert({
        restaurant_id: restaurant.id,
        plan_type: selectedPlan,
        amount: activeAmount,
        utr_number: cleanUtr,
      })
      .select('*')
      .single();

    if (error) {
      setFeedback({ type: 'err', msg: error.message });
    } else {
      setRequests((prev) => [data as PaymentRequest, ...prev]);
      setLastSubmittedUtr(cleanUtr);
      setUtrNumber('');
      setFeedback({
        type: 'ok',
        msg: 'Payment proof submitted! Once the Cloud QR owner verifies and approves your payment, your plan will activate instantly.',
      });
    }
    setSubmitting(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Spinner label="Loading billing & UPI payment..." />
      </div>
    );
  }

  if (!restaurant) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="max-w-md w-full rounded-2xl bg-white p-8 border border-slate-200 text-center">
          <p className="font-bold text-slate-900">Restaurant not found</p>
          <Link to="/" className="mt-4 inline-block text-sm text-orange-600 font-semibold">
            ← Back Home
          </Link>
        </div>
      </div>
    );
  }

  const isAuthorized = Boolean(
    user && (isSuperAdmin || (restaurant.owner_id && restaurant.owner_id === user.id))
  );

  if (!isAuthorized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="max-w-md w-full rounded-2xl bg-white p-8 border border-slate-200 text-center">
          <p className="font-bold text-slate-900">Not authorized to manage billing for this restaurant.</p>
          <Link to="/" className="mt-4 inline-block text-sm text-orange-600 font-semibold">
            ← Back Home
          </Link>
        </div>
      </div>
    );
  }

  const expired = isSubscriptionExpired(restaurant.subscription_end_date);
  const isActive = restaurant.subscription_active && !expired;
  const waProofText = `Hi! I have paid ₹${activeAmount} via UPI for Cloud QR ${selectedPlan.toUpperCase()} plan.\nRestaurant: ${restaurant.name} (${restaurant.slug})\nUTR/Ref: ${lastSubmittedUtr || utrNumber.trim() || 'Pending'}\nPlease approve & activate my account!`;
  const waProofUrl = SAAS_CONFIG.salesWhatsApp
    ? `https://wa.me/${SAAS_CONFIG.salesWhatsApp}?text=${encodeURIComponent(waProofText)}`
    : null;

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 gap-3">
          <div className="flex items-center gap-3">
            <Link
              to={`/${restaurant.slug}/admin`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" /> Admin
            </Link>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900">
                Subscription &amp; UPI Payment
              </h1>
              <p className="text-xs text-slate-500">{restaurant.name}</p>
            </div>
          </div>

          {isActive ? (
            <Badge tone="emerald">
              <CheckCircle2 className="h-3.5 w-3.5" /> {restaurant.plan_type.toUpperCase()} ACTIVE
            </Badge>
          ) : (
            <Badge tone="rose">
              <XCircle className="h-3.5 w-3.5" /> {expired ? 'EXPIRED' : 'INACTIVE'}
            </Badge>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 space-y-6">
        {/* Current Status Banner */}
        <div
          className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
            isActive
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-amber-200 bg-amber-50 text-amber-950'
          }`}
        >
          <div className="flex items-center gap-3">
            <CreditCard className={`h-5 w-5 ${isActive ? 'text-emerald-600' : 'text-amber-600'}`} />
            <div>
              <p className="text-sm font-bold">
                {isActive
                  ? `Active ${restaurant.plan_type.toUpperCase()} Plan`
                  : 'Subscription Pending Activation'}
              </p>
              <p className="text-xs opacity-80">
                {isActive
                  ? `Valid until ${formatDateOnly(restaurant.subscription_end_date)}. Pay early to extend +30 days.`
                  : 'Complete the UPI payment below and submit your UTR number. Once approved by the owner, your restaurant goes live instantly!'}
              </p>
            </div>
          </div>
        </div>

        {/* Plan Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => setSelectedPlan('basic')}
            className={`text-left rounded-2xl border-2 p-5 transition-all cursor-pointer ${
              selectedPlan === 'basic'
                ? 'border-slate-900 bg-white shadow-md'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-base font-extrabold text-slate-900">Basic Plan</span>
              {selectedPlan === 'basic' && <Badge tone="slate">Selected</Badge>}
            </div>
            <p className="mt-2 text-3xl font-extrabold text-slate-900">
              ₹{basicPrice}
              <span className="text-xs font-medium text-slate-500"> / 30 days</span>
            </p>
            <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
              <li className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-600" /> QR Menu, GPS Dine-in, Takeaway &amp; Delivery
              </li>
              <li className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-600" /> Private Real-Time Kitchen KDS
              </li>
              <li className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-600" /> Live Order Tracker &amp; Menu CRUD
              </li>
            </ul>
          </button>

          <button
            type="button"
            onClick={() => setSelectedPlan('pro')}
            className={`text-left rounded-2xl border-2 p-5 transition-all cursor-pointer ${
              selectedPlan === 'pro'
                ? 'border-orange-600 bg-gradient-to-br from-orange-50 via-white to-amber-50 shadow-md'
                : 'border-slate-200 bg-white hover:border-orange-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-base font-extrabold text-slate-900">
                Pro Plan <Sparkles className="h-4 w-4 text-orange-600" />
              </span>
              {selectedPlan === 'pro' && <Badge tone="orange">Selected</Badge>}
            </div>
            <p className="mt-2 text-3xl font-extrabold text-slate-900">
              ₹{proPrice}
              <span className="text-xs font-medium text-slate-500"> / 30 days</span>
            </p>
            <ul className="mt-3 space-y-1.5 text-xs text-slate-700">
              <li className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-orange-600" /> Everything in Basic
              </li>
              <li className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-orange-600" /> Repeat Customers CRM &amp; 1-Click WhatsApp
              </li>
              <li className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-orange-600" /> Orders &amp; Customers CSV Exports
              </li>
            </ul>
          </button>
        </div>

        {/* UPI QR + Submit UTR Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: QR Code Display */}
          <div className="lg:col-span-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs flex flex-col items-center text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1 text-[11px] font-bold text-orange-700">
              <ShieldCheck className="h-3.5 w-3.5" /> Pay ₹{activeAmount} via UPI
            </span>
            <p className="mt-2 text-xs text-slate-500">
              Scan with PhonePe, Google Pay, Paytm, or BHIM
            </p>

            {customQrUrl ? (
              <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                <img
                  src={customQrUrl}
                  alt="UPI Payment QR"
                  className="h-52 w-52 object-contain mx-auto"
                />
              </div>
            ) : upiId ? (
              <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <QRCodeSVG value={upiUri} size={192} level="H" includeMargin />
              </div>
            ) : (
              <div className="mt-4 rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50 p-6 text-xs text-amber-900">
                Owner UPI ID is not configured yet. Please click the WhatsApp button to request
                payment details.
              </div>
            )}

            {upiId && (
              <div className="mt-4 w-full space-y-2">
                <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                  <span className="font-mono text-xs font-bold text-slate-800 truncate">
                    {upiId}
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyUpi()}
                    className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 hover:underline shrink-0 cursor-pointer"
                  >
                    {copiedUpi ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedUpi ? 'Copied' : 'Copy'}
                  </button>
                </div>

                <a
                  href={upiUri}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 transition-colors"
                >
                  <Smartphone className="h-4 w-4" /> Open UPI App &amp; Pay ₹{activeAmount}
                </a>
              </div>
            )}

            <p className="mt-3 text-[11px] text-slate-400">
              Payee: <span className="font-semibold text-slate-600">{payeeName}</span>
            </p>
          </div>

          {/* Right: Submit UTR Form */}
          <div className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs flex flex-col justify-between space-y-5">
            <form onSubmit={(e) => void handleSubmitProof(e)} className="space-y-4">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Step 2: Submit Payment Proof (UTR)
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  After paying <strong>₹{activeAmount}</strong> for the{' '}
                  <strong>{selectedPlan.toUpperCase()}</strong> plan, enter your 12-digit UPI
                  Transaction / UTR Reference Number below.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  UPI Transaction ID / UTR Number *
                </label>
                <input
                  type="text"
                  required
                  value={utrNumber}
                  onChange={(e) => setUtrNumber(e.target.value)}
                  placeholder="e.g. 436128945612"
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 font-mono text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
                />
              </div>

              {feedback && (
                <div
                  className={`flex items-start gap-2 rounded-xl border p-3 text-xs font-medium ${
                    feedback.type === 'ok'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-rose-200 bg-rose-50 text-rose-800'
                  }`}
                >
                  {feedback.type === 'ok' ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
                  )}
                  <span>{feedback.msg}</span>
                </div>
              )}

              <Button type="submit" variant="primary" size="lg" loading={submitting} className="w-full">
                Submit ₹{activeAmount} {selectedPlan.toUpperCase()} Payment for Approval
              </Button>
            </form>

            {waProofUrl && (
              <div className="border-t border-slate-100 pt-4">
                <a
                  href={waProofUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-xs hover:bg-emerald-700 transition-colors"
                >
                  <MessageCircle className="h-4 w-4" /> Send Payment Screenshot on WhatsApp
                </a>
                <p className="mt-1.5 text-center text-[11px] text-slate-400">
                  Optional: ping the Cloud QR owner directly for faster approval.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Payment Request History */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-bold text-slate-900">Payment History</h2>
          </div>

          {requests.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No payment requests submitted yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Plan</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">UTR / Ref</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {requests.map((req) => (
                    <tr key={req.id}>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {formatDateTime(req.created_at)}
                      </td>
                      <td className="px-4 py-3 font-bold uppercase text-xs text-slate-900">
                        {req.plan_type}
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-900">₹{req.amount}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">
                        {req.utr_number}
                      </td>
                      <td className="px-4 py-3">
                        {req.status === 'pending' && (
                          <Badge tone="amber">
                            <Clock className="h-3 w-3" /> Pending Approval
                          </Badge>
                        )}
                        {req.status === 'approved' && (
                          <Badge tone="emerald">
                            <CheckCircle2 className="h-3 w-3" /> Approved
                          </Badge>
                        )}
                        {req.status === 'rejected' && (
                          <div>
                            <Badge tone="rose">
                              <XCircle className="h-3 w-3" /> Rejected
                            </Badge>
                            {req.admin_note && (
                              <p className="mt-0.5 text-[11px] text-rose-600">{req.admin_note}</p>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
