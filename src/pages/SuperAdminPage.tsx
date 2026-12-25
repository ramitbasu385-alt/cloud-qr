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
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import type { PlanType, Restaurant } from '../types/database';
import { formatDateOnly, isProActive, isSubscriptionExpired } from '../lib/format';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Spinner } from '../components/ui/Spinner';

export function SuperAdminPage() {
  const { user, signOut } = useAuth();
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const loadRestaurants = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('restaurants')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      setFeedback({ type: 'err', msg: error.message });
    } else {
      setRestaurants((data ?? []) as Restaurant[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadRestaurants();
  }, [loadRestaurants]);

  const showToast = (type: 'ok' | 'err', msg: string) => {
    setFeedback({ type, msg });
    setTimeout(() => setFeedback(null), 4000);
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
    // Prefer the atomic PostgreSQL RPC; fallback to direct update if needed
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
      // Fallback calculation client-side (still protected by RLS + trigger for super admins)
      const base = new Date();
      base.setHours(0, 0, 0, 0);
      if (rest.subscription_end_date) {
        const existing = new Date(`${rest.subscription_end_date}T00:00:00`);
        if (existing > base) base.setTime(existing.getTime());
      }
      base.setDate(base.getDate() + 30);
      const nextDate = base.toISOString().slice(0, 10);

      const { data, error } = await supabase
        .from('restaurants')
        .update({ subscription_end_date: nextDate, subscription_active: true })
        .eq('id', rest.id)
        .select('*')
        .single();

      if (error) {
        showToast('err', `Failed to extend subscription: ${error.message}`);
      } else {
        setRestaurants((prev) =>
          prev.map((r) => (r.id === rest.id ? (data as Restaurant) : r))
        );
        showToast('ok', `Extended ${rest.name} by +30 days (new expiry: ${nextDate}).`);
      }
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

  const stats = useMemo(() => {
    const total = restaurants.length;
    const active = restaurants.filter((r) => r.subscription_active).length;
    const proActive = restaurants.filter((r) => isProActive(r)).length;
    return { total, active, proActive };
  }, [restaurants]);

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
                Manual UPI Billing Control • Signed in as {user?.email}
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
              onClick={() => void loadRestaurants()}
            >
              <RefreshCw className="h-4 w-4" /> Refresh
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => void signOut()}
            >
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
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <Store className="h-4 w-4 text-slate-400" /> Total Restaurants
            </div>
            <p className="mt-2 text-3xl font-extrabold text-slate-900">{stats.total}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Subscription Active
            </div>
            <p className="mt-2 text-3xl font-extrabold text-emerald-600">{stats.active}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <Sparkles className="h-4 w-4 text-amber-500" /> Active Pro Tenants
            </div>
            <p className="mt-2 text-3xl font-extrabold text-amber-600">{stats.proActive}</p>
          </div>
        </div>

        {/* Search & Table */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 p-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">All Registered Restaurants</h2>
              <p className="text-xs text-slate-500">
                Flip subscriptions ON/OFF, switch Basic ↔ Pro, or extend +30 days right after manual UPI confirmation.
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
