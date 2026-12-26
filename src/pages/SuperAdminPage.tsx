import { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Crown,
  CalendarPlus,
  Search,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ArrowLeft,
  Store,
  Sparkles,
  LogOut,
  CreditCard,
  Clock,
  Save,
  QrCode,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import type {
  PaymentRequest,
  PlanType,
  PlatformSettings,
  Restaurant,
} from '../types/database';
import { formatDateOnly, formatDateTime, isProActive, isSubscriptionExpired } from '../lib/format';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Spinner } from '../components/ui/Spinner';

export function SuperAdminPage() {
  const { user, signOut } = useAuth();
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [requests, setRequests] = useState<PaymentRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Platform UPI settings
  const [upiForm, setUpiForm] = useState({
    upi_id: '',
    payee_name: 'Cloud QR',
    basic_price: '599',
    pro_price: '1000',
    qr_image_url: '',
  });
  const [savingUpi, setSavingUpi] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    const [restRes, reqRes, settingsRes] = await Promise.all([
      supabase.from('restaurants').select('*').order('created_at', { ascending: false }),
      supabase
        .from('payment_requests')
        .select('*, restaurants(name, slug)')
        .order('created_at', { ascending: false })
        .limit(100),
      supabase.from('platform_settings').select('*').eq('id', 1).maybeSingle(),
    ]);

    if (restRes.error) {
      setFeedback({ type: 'err', msg: restRes.error.message });
    } else {
      setRestaurants((restRes.data ?? []) as Restaurant[]);
    }

    if (reqRes.data) {
      setRequests(reqRes.data as PaymentRequest[]);
    }

    if (settingsRes.data) {
      const s = settingsRes.data as PlatformSettings;
      setUpiForm({
        upi_id: s.upi_id ?? '',
        payee_name: s.payee_name || 'Cloud QR',
        basic_price: String(s.basic_price ?? 599),
        pro_price: String(s.pro_price ?? 1000),
        qr_image_url: s.qr_image_url ?? '',
      });
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const showToast = (type: 'ok' | 'err', msg: string) => {
    setFeedback({ type, msg });
    setTimeout(() => setFeedback(null), 4500);
  };

  const saveUpiSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingUpi(true);
    const { error } = await supabase.from('platform_settings').upsert({
      id: 1,
      upi_id: upiForm.upi_id.trim(),
      payee_name: upiForm.payee_name.trim() || 'Cloud QR',
      basic_price: Math.max(0, Number(upiForm.basic_price) || 599),
      pro_price: Math.max(0, Number(upiForm.pro_price) || 1000),
      qr_image_url: upiForm.qr_image_url.trim(),
      updated_at: new Date().toISOString(),
    });
    if (error) {
      showToast('err', `Failed to save UPI settings: ${error.message}`);
    } else {
      showToast('ok', 'UPI payment settings saved! All restaurant billing pages updated instantly.');
    }
    setSavingUpi(false);
  };

  const approveRequest = async (req: PaymentRequest) => {
    setBusyId(req.id);
    const { data, error } = await supabase.rpc('approve_payment_request', {
      p_request_id: req.id,
    });
    if (error) {
      showToast('err', error.message);
    } else {
      const updatedRest = data as Restaurant;
      setRestaurants((prev) =>
        prev.map((r) => (r.id === updatedRest.id ? updatedRest : r))
      );
      setRequests((prev) =>
        prev.map((p) =>
          p.id === req.id
            ? { ...p, status: 'approved', reviewed_at: new Date().toISOString() }
            : p
        )
      );
      showToast(
        'ok',
        `Approved ₹${req.amount} (${req.plan_type.toUpperCase()}) for ${updatedRest.name}! Active until ${formatDateOnly(updatedRest.subscription_end_date)}.`
      );
    }
    setBusyId(null);
  };

  const rejectRequest = async (req: PaymentRequest) => {
    const note = window.prompt('Optional reason for rejecting this payment (e.g. UTR not found):');
    if (note === null) return;
    setBusyId(req.id);
    const { error } = await supabase.rpc('reject_payment_request', {
      p_request_id: req.id,
      p_note: note,
    });
    if (error) {
      showToast('err', error.message);
    } else {
      setRequests((prev) =>
        prev.map((p) =>
          p.id === req.id
            ? { ...p, status: 'rejected', admin_note: note || null, reviewed_at: new Date().toISOString() }
            : p
        )
      );
      showToast('ok', `Rejected payment request ${req.utr_number}.`);
    }
    setBusyId(null);
  };

  const toggleSubscription = async (rest: Restaurant) => {
    setBusyId(rest.id);
    const nextActive = !rest.subscription_active;
    const { data, error } = await supabase
      .from('restaurants')
      .update({ subscription_active: nextActive })
      .eq('id', rest.id)
      .select('*')
      .single();

    if (error) {
      showToast('err', `Failed to update ${rest.name}: ${error.message}`);
    } else {
      setRestaurants((prev) =>
        prev.map((r) => (r.id === rest.id ? (data as Restaurant) : r))
      );
      showToast(
        'ok',
        `${rest.name} subscription turned ${nextActive ? 'ON' : 'OFF'} instantly.`
      );
    }
    setBusyId(null);
  };

  const switchPlan = async (rest: Restaurant, plan: PlanType) => {
    if (rest.plan_type === plan) return;
    setBusyId(rest.id);
    const { data, error } = await supabase
      .from('restaurants')
      .update({ plan_type: plan })
      .eq('id', rest.id)
      .select('*')
      .single();

    if (error) {
      showToast('err', `Failed to change plan: ${error.message}`);
    } else {
      setRestaurants((prev) =>
        prev.map((r) => (r.id === rest.id ? (data as Restaurant) : r))
      );
      showToast('ok', `${rest.name} switched to ${plan.toUpperCase()} plan.`);
    }
    setBusyId(null);
  };

  const extend30Days = async (rest: Restaurant) => {
    setBusyId(rest.id);
    const { data: rpcData, error: rpcErr } = await supabase.rpc(
      'extend_restaurant_subscription',
      {
        p_restaurant_id: rest.id,
        p_days: 30,
      }
    );

    if (!rpcErr && rpcData) {
      const updated = rpcData as Restaurant;
      setRestaurants((prev) => prev.map((r) => (r.id === rest.id ? updated : r)));
      showToast(
        'ok',
        `Extended ${rest.name} by +30 days (new expiry: ${formatDateOnly(updated.subscription_end_date)}).`
      );
    } else {
      showToast('err', rpcErr?.message ?? 'Failed to extend subscription.');
    }
    setBusyId(null);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return restaurants;
    return restaurants.filter(
      (r) => r.name.toLowerCase().includes(q) || r.slug.toLowerCase().includes(q)
    );
  }, [restaurants, search]);

  const pendingRequests = useMemo(
    () => requests.filter((r) => r.status === 'pending'),
    [requests]
  );

  const stats = useMemo(() => {
    const total = restaurants.length;
    const active = restaurants.filter((r) => r.subscription_active).length;
    const proActive = restaurants.filter((r) => isProActive(r)).length;
    return { total, active, proActive, pendingPayments: pendingRequests.length };
  }, [restaurants, pendingRequests.length]);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-slate-950 shadow-sm">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight">Cloud QR Super Admin</h1>
              <p className="text-xs text-slate-400">
                Payment Approvals &amp; Manual UPI Control • {user?.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link to="/">
              <Button variant="ghost" size="sm" className="text-slate-300 hover:bg-slate-800 hover:text-white">
                <ArrowLeft className="h-4 w-4" /> Home
              </Button>
            </Link>
            <Button
              variant="ghost"
              size="sm"
              className="text-slate-300 hover:bg-slate-800 hover:text-white"
              onClick={() => void loadAll()}
            >
              <RefreshCw className="h-4 w-4" /> Refresh
            </Button>
            <Button variant="danger" size="sm" onClick={() => void signOut()}>
              <LogOut className="h-4 w-4" /> Sign Out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 space-y-6">
        {feedback && (
          <div
            className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium ${
              feedback.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            )}
            {feedback.msg}
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <Store className="h-4 w-4 text-slate-400" /> Total Restaurants
            </div>
            <p className="mt-2 text-3xl font-extrabold text-slate-900">{stats.total}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Active Tenants
            </div>
            <p className="mt-2 text-3xl font-extrabold text-emerald-600">{stats.active}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <Sparkles className="h-4 w-4 text-amber-500" /> Active Pro
            </div>
            <p className="mt-2 text-3xl font-extrabold text-amber-600">{stats.proActive}</p>
          </div>
          <div
            className={`rounded-2xl border p-5 shadow-xs ${
              stats.pendingPayments > 0
                ? 'border-orange-300 bg-orange-50'
                : 'border-slate-200 bg-white'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
              <CreditCard className="h-4 w-4 text-orange-600" /> Pending Approvals
            </div>
            <p className="mt-2 text-3xl font-extrabold text-orange-600">{stats.pendingPayments}</p>
          </div>
        </div>

        {/* Pending Payment Approvals Queue */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-orange-600" />
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Payment Approval Requests
                </h2>
                <p className="text-xs text-slate-500">
                  Verify UTR in your PhonePe/GPay app, then click Approve to activate +30 days instantly.
                </p>
              </div>
            </div>
            {pendingRequests.length > 0 && (
              <Badge tone="orange">{pendingRequests.length} Pending</Badge>
            )}
          </div>

          {requests.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No payment requests submitted yet. Restaurants pay via their Billing page (/:slug/billing).
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Restaurant</th>
                    <th className="px-4 py-3">Plan &amp; Amount</th>
                    <th className="px-4 py-3">UTR / Ref ID</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {requests.map((req) => (
                    <tr
                      key={req.id}
                      className={req.status === 'pending' ? 'bg-amber-50/40' : ''}
                    >
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900">
                          {req.restaurants?.name ?? 'Unknown'}
                        </p>
                        <p className="text-xs font-mono text-slate-500">
                          /{req.restaurants?.slug ?? req.restaurant_id}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={req.plan_type === 'pro' ? 'orange' : 'slate'}>
                          {req.plan_type.toUpperCase()} • ₹{req.amount}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-bold text-slate-800">
                        {req.utr_number}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {formatDateTime(req.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        {req.status === 'pending' && (
                          <Badge tone="amber">
                            <Clock className="h-3 w-3" /> Pending
                          </Badge>
                        )}
                        {req.status === 'approved' && (
                          <Badge tone="emerald">
                            <CheckCircle2 className="h-3 w-3" /> Approved
                          </Badge>
                        )}
                        {req.status === 'rejected' && (
                          <Badge tone="rose">
                            <XCircle className="h-3 w-3" /> Rejected
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {req.status === 'pending' ? (
                          <div className="inline-flex gap-2">
                            <Button
                              variant="success"
                              size="sm"
                              disabled={busyId === req.id}
                              onClick={() => void approveRequest(req)}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Approve (+30d)
                            </Button>
                            <Button
                              variant="danger"
                              size="sm"
                              disabled={busyId === req.id}
                              onClick={() => void rejectRequest(req)}
                            >
                              Reject
                            </Button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">
                            {req.reviewed_at ? formatDateOnly(req.reviewed_at) : '—'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Owner UPI Payment Settings */}
        <form
          onSubmit={(e) => void saveUpiSettings(e)}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
        >
          <div className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-orange-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                My UPI Payment Page Settings
              </h2>
              <p className="text-xs text-slate-500">
                Enter your UPI ID once — every restaurant's payment page (/:slug/billing) auto-generates your exact-amount QR code!
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Your UPI ID (e.g. yourname@okaxis / 9007603299@ybl)
              </label>
              <input
                type="text"
                value={upiForm.upi_id}
                onChange={(e) => setUpiForm((f) => ({ ...f, upi_id: e.target.value }))}
                placeholder="9007603299@ybl"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 font-mono text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Payee Name
              </label>
              <input
                type="text"
                value={upiForm.payee_name}
                onChange={(e) => setUpiForm((f) => ({ ...f, payee_name: e.target.value }))}
                placeholder="Cloud QR"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Basic (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={upiForm.basic_price}
                  onChange={(e) => setUpiForm((f) => ({ ...f, basic_price: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Pro (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={upiForm.pro_price}
                  onChange={(e) => setUpiForm((f) => ({ ...f, pro_price: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Optional Static QR Image URL (leave blank to auto-generate exact-amount QR from UPI ID)
              </label>
              <input
                type="url"
                value={upiForm.qr_image_url}
                onChange={(e) => setUpiForm((f) => ({ ...f, qr_image_url: e.target.value }))}
                placeholder="https://... (optional)"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
              />
            </div>

            <div className="flex items-end">
              <Button type="submit" variant="primary" loading={savingUpi} className="w-full">
                <Save className="h-4 w-4" /> Save UPI Settings
              </Button>
            </div>
          </div>
        </form>

        {/* All Registered Restaurants Table */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 p-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">All Registered Restaurants</h2>
              <p className="text-xs text-slate-500">
                Flip subscriptions ON/OFF, switch Basic ↔ Pro, or extend +30 days manually anytime.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or slug..."
                className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
              />
            </div>
          </div>

          {loading ? (
            <Spinner label="Loading restaurants..." />
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500">
              No restaurants found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Restaurant</th>
                    <th className="px-4 py-3">Plan Switcher</th>
                    <th className="px-4 py-3">Status Toggle</th>
                    <th className="px-4 py-3">Subscription End</th>
                    <th className="px-4 py-3 text-right">Quick Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((rest) => {
                    const expired = isSubscriptionExpired(rest.subscription_end_date);
                    const isBusy = busyId === rest.id;

                    return (
                      <tr key={rest.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3.5">
                          <p className="font-bold text-slate-900">{rest.name}</p>
                          <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 font-mono">
                            <span>/{rest.slug}</span>
                            <Link
                              to={`/${rest.slug}/menu`}
                              target="_blank"
                              className="text-orange-600 hover:underline inline-flex items-center gap-0.5 font-sans font-medium"
                            >
                              Menu <ExternalLink className="h-3 w-3" />
                            </Link>
                            <Link
                              to={`/${rest.slug}/admin`}
                              target="_blank"
                              className="text-slate-600 hover:underline inline-flex items-center gap-0.5 font-sans font-medium"
                            >
                              Admin <ExternalLink className="h-3 w-3" />
                            </Link>
                            <Link
                              to={`/${rest.slug}/billing`}
                              target="_blank"
                              className="text-emerald-700 hover:underline inline-flex items-center gap-0.5 font-sans font-medium"
                            >
                              Billing <ExternalLink className="h-3 w-3" />
                            </Link>
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="inline-flex rounded-xl bg-slate-100 p-1">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void switchPlan(rest, 'basic')}
                              className={`rounded-lg px-3 py-1 text-xs font-bold transition-all cursor-pointer disabled:opacity-50 ${
                                rest.plan_type === 'basic'
                                  ? 'bg-white text-slate-900 shadow-xs'
                                  : 'text-slate-500 hover:text-slate-800'
                              }`}
                            >
                              Basic
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void switchPlan(rest, 'pro')}
                              className={`rounded-lg px-3 py-1 text-xs font-bold transition-all cursor-pointer disabled:opacity-50 ${
                                rest.plan_type === 'pro'
                                  ? 'bg-orange-600 text-white shadow-xs'
                                  : 'text-slate-500 hover:text-slate-800'
                              }`}
                            >
                              Pro
                            </button>
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={rest.subscription_active}
                              disabled={isBusy}
                              onClick={() => void toggleSubscription(rest)}
                              className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 cursor-pointer disabled:opacity-50 ${
                                rest.subscription_active ? 'bg-emerald-600' : 'bg-slate-300'
                              }`}
                            >
                              <span
                                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                                  rest.subscription_active ? 'translate-x-5' : 'translate-x-0'
                                }`}
                              />
                            </button>
                            {rest.subscription_active ? (
                              <Badge tone="emerald">
                                <CheckCircle2 className="h-3 w-3" /> ON
                              </Badge>
                            ) : (
                              <Badge tone="rose">
                                <XCircle className="h-3 w-3" /> OFF
                              </Badge>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <span
                            className={`text-sm font-medium ${
                              expired ? 'text-rose-600 font-bold' : 'text-slate-700'
                            }`}
                          >
                            {formatDateOnly(rest.subscription_end_date)}
                          </span>
                          {expired && (
                            <span className="ml-2 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                              EXPIRED
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3.5 text-right">
                          <Button
                            variant="dark"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => void extend30Days(rest)}
                          >
                            <CalendarPlus className="h-3.5 w-3.5 text-amber-400" /> +30 Days
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
