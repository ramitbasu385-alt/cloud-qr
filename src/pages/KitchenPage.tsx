import { useEffect, useState, useMemo, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ChefHat,
  Volume2,
  VolumeX,
  Radio,
  UtensilsCrossed,
  ShoppingBag,
  Bike,
  Clock,
  CheckCircle2,
  Play,
  BellRing,
  ArrowLeft,
  Flame,
  MapPin,
  ShieldAlert,
  LogOut,
  Printer,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import type { Order, OrderStatus, OrderType, Restaurant } from '../types/database';
import { elapsedMinutes, formatCurrency, formatElapsed } from '../lib/format';
import { playNewOrderChime, unlockKitchenAudio } from '../lib/audio';
import { printOrderReceipt } from '../lib/print';
import { Spinner } from '../components/ui/Spinner';

type FilterTab = 'all' | OrderType;

const NEXT_ACTION: Record<
  OrderStatus,
  { next: OrderStatus; label: string; colorClass: string; icon: typeof Play } | null
> = {
  received: {
    next: 'preparing',
    label: 'Start Preparing',
    colorClass: 'bg-amber-500 hover:bg-amber-400 text-slate-950',
    icon: Play,
  },
  preparing: {
    next: 'ready',
    label: 'Mark Ready',
    colorClass: 'bg-sky-500 hover:bg-sky-400 text-slate-950',
    icon: BellRing,
  },
  ready: {
    next: 'served',
    label: 'Mark Served',
    colorClass: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950',
    icon: CheckCircle2,
  },
  served: null,
};

const STATUS_BADGE: Record<OrderStatus, { label: string; className: string }> = {
  received: {
    label: 'RECEIVED',
    className: 'bg-orange-500/20 text-orange-300 ring-1 ring-orange-400/40',
  },
  preparing: {
    label: 'PREPARING',
    className: 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/40',
  },
  ready: {
    label: 'READY',
    className: 'bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/40',
  },
  served: {
    label: 'SERVED',
    className: 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40',
  },
};

export function KitchenPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { user, isSuperAdmin, signOut } = useAuth();

  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [filter, setFilter] = useState<FilterTab>('all');
  const [showServed, setShowServed] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [liveConnected, setLiveConnected] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [highlightedIds, setHighlightedIds] = useState<Set<string>>(new Set());
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  // Live 1-second timer tick
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Load restaurant & initial orders
  useEffect(() => {
    if (!slug) return;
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
        setError(restErr?.message ?? `Restaurant "${slug}" not found.`);
        setLoading(false);
        return;
      }

      setRestaurant(rest as Restaurant);

      const { data: ordData, error: ordErr } = await supabase
        .from('orders')
        .select('*')
        .eq('restaurant_id', rest.id)
        .order('created_at', { ascending: false })
        .limit(120);

      if (!active) return;

      if (ordErr) {
        setError(ordErr.message);
      } else {
        setOrders((ordData ?? []) as Order[]);
      }
      setLoading(false);
    }

    void load();
    return () => {
      active = false;
    };
  }, [slug]);

  // Real-time orders subscription (only for authorized owner / super admin)
  useEffect(() => {
    if (!restaurant?.id || !user) return;
    if (!isSuperAdmin && restaurant.owner_id !== user.id) return;

    const channel = supabase
      .channel(`kitchen-orders:${restaurant.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'orders',
          filter: `restaurant_id=eq.${restaurant.id}`,
        },
        (payload) => {
          const newOrder = payload.new as Order;
          setOrders((prev) => {
            if (prev.some((o) => o.id === newOrder.id)) return prev;
            return [newOrder, ...prev];
          });

          // Visual highlight
          setHighlightedIds((prev) => {
            const next = new Set(prev);
            next.add(newOrder.id);
            return next;
          });
          setTimeout(() => {
            setHighlightedIds((prev) => {
              const next = new Set(prev);
              next.delete(newOrder.id);
              return next;
            });
          }, 8000);

          // Audio chime
          if (soundEnabledRef.current) {
            playNewOrderChime();
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'orders',
          filter: `restaurant_id=eq.${restaurant.id}`,
        },
        (payload) => {
          const updated = payload.new as Order;
          setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'orders',
          filter: `restaurant_id=eq.${restaurant.id}`,
        },
        (payload) => {
          const oldId = (payload.old as { id?: string }).id;
          setOrders((prev) => prev.filter((o) => o.id !== oldId));
        }
      )
      .subscribe((status) => {
        setLiveConnected(status === 'SUBSCRIBED');
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [restaurant?.id, user, isSuperAdmin, restaurant?.owner_id]);

  const toggleAudio = async () => {
    if (!soundEnabled) {
      const ok = await unlockKitchenAudio();
      if (ok) {
        setSoundEnabled(true);
        playNewOrderChime();
      }
    } else {
      setSoundEnabled(false);
    }
  };

  const updateOrderStatus = async (orderId: string, nextStatus: OrderStatus) => {
    setUpdatingId(orderId);
    // Optimistic update for snappy kitchen response
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
    );

    const { error: err } = await supabase
      .from('orders')
      .update({ status: nextStatus })
      .eq('id', orderId);

    if (err) {
      // Revert by re-fetching on error
      const { data } = await supabase.from('orders').select('*').eq('id', orderId).maybeSingle();
      if (data) {
        setOrders((prev) => prev.map((o) => (o.id === orderId ? (data as Order) : o)));
      }
    }
    setUpdatingId(null);
  };

  const toggleOrderPaid = async (order: Order) => {
    const nextStatus = order.payment_status === 'paid' ? 'unpaid' : 'paid';
    setOrders((prev) =>
      prev.map((o) => (o.id === order.id ? { ...o, payment_status: nextStatus } : o))
    );
    const { error: err } = await supabase
      .from('orders')
      .update({ payment_status: nextStatus })
      .eq('id', order.id);
    if (err) {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id ? { ...o, payment_status: order.payment_status } : o
        )
      );
    }
  };

  const activeCounts = useMemo(() => {
    const base = showServed ? orders : orders.filter((o) => o.status !== 'served');
    return {
      all: base.length,
      dine_in: base.filter((o) => o.order_type === 'dine_in').length,
      takeaway: base.filter((o) => o.order_type === 'takeaway').length,
      delivery: base.filter((o) => o.order_type === 'delivery').length,
    };
  }, [orders, showServed]);

  const visibleOrders = useMemo(() => {
    return orders
      .filter((o) => (showServed ? true : o.status !== 'served'))
      .filter((o) => (filter === 'all' ? true : o.order_type === filter))
      .sort((a, b) => {
        // Oldest active orders first so kitchen clears FIFO
        if (a.status === 'served' && b.status !== 'served') return 1;
        if (b.status === 'served' && a.status !== 'served') return -1;
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      });
  }, [orders, filter, showServed]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Spinner dark label="Loading Kitchen Display System..." />
      </div>
    );
  }

  if (error || !restaurant) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-2xl bg-slate-900 border border-slate-800 p-8 text-center">
          <ChefHat className="mx-auto h-12 w-12 text-slate-600" />
          <h1 className="mt-4 text-xl font-bold">Kitchen Display Unavailable</h1>
          <p className="mt-2 text-sm text-slate-400">{error ?? 'Restaurant not found.'}</p>
          <Link
            to="/"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-500"
          >
            <ArrowLeft className="h-4 w-4" /> Home
          </Link>
        </div>
      </div>
    );
  }

  const symbol = restaurant.currency_symbol || '₹';

  const isAuthorized = Boolean(
    user && (isSuperAdmin || (restaurant.owner_id && restaurant.owner_id === user.id))
  );

  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-2xl bg-slate-900 border border-slate-800 p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold">Private Kitchen Display</h1>
          <p className="mt-2 text-sm text-slate-400">
            Your account (<span className="font-semibold text-white">{user?.email}</span>) does not
            have access to <span className="font-semibold text-white">{restaurant.name}</span>'s
            kitchen board. Only this restaurant's owner can view its live orders.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-700"
            >
              <ArrowLeft className="h-4 w-4" /> Home
            </Link>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 cursor-pointer"
            >
              <LogOut className="h-4 w-4" /> Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const tabs: Array<{ id: FilterTab; label: string; count: number; icon?: typeof UtensilsCrossed }> = [
    { id: 'all', label: 'All Orders', count: activeCounts.all },
    { id: 'dine_in', label: 'Dine-in', count: activeCounts.dine_in, icon: UtensilsCrossed },
    { id: 'takeaway', label: 'Takeaway', count: activeCounts.takeaway, icon: ShoppingBag },
    { id: 'delivery', label: 'Delivery', count: activeCounts.delivery, icon: Bike },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Sticky Dark Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950/95 backdrop-blur-md">
        <div className="mx-auto max-w-[1600px] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-600 text-white shadow-lg shadow-orange-950/50">
              <ChefHat className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-white">
                  {restaurant.name} — KDS
                </h1>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    liveConnected
                      ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  <Radio className={`h-3 w-3 ${liveConnected ? 'animate-pulse' : ''}`} />
                  {liveConnected ? 'LIVE' : 'CONNECTING'}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Real-time Kitchen Display • Oldest tickets shown first
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => void toggleAudio()}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                soundEnabled
                  ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                  : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
              }`}
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="h-4 w-4" /> Sound Alerts ON
                </>
              ) : (
                <>
                  <VolumeX className="h-4 w-4" /> Enable Audio Alert
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowServed((s) => !s)}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                showServed
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {showServed ? 'Showing Served' : 'Show Served'}
            </button>

            <Link
              to={`/${slug}/admin`}
              className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              Admin
            </Link>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="mx-auto max-w-[1600px] px-4 pb-3 flex gap-2 overflow-x-auto no-scrollbar">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-orange-600 text-white shadow-sm'
                    : 'bg-slate-900 text-slate-300 ring-1 ring-slate-800 hover:bg-slate-800'
                }`}
              >
                {Icon && <Icon className="h-3.5 w-3.5" />}
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Order Tickets Grid */}
      <main className="mx-auto max-w-[1600px] p-4">
        {visibleOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-800 bg-slate-900/40 py-24 text-center">
            <ChefHat className="h-14 w-14 text-slate-700" />
            <h2 className="mt-4 text-xl font-bold text-slate-300">All Caught Up!</h2>
            <p className="mt-1 text-sm text-slate-500">
              New incoming orders will appear here instantly with a chime alert.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {visibleOrders.map((order) => {
              const mins = elapsedMinutes(order.created_at, nowMs);
              const timerTone =
                order.status === 'served'
                  ? 'text-slate-400 bg-slate-800'
                  : mins >= 20
                    ? 'text-rose-300 bg-rose-500/20 ring-1 ring-rose-500/40'
                    : mins >= 10
                      ? 'text-amber-300 bg-amber-500/20 ring-1 ring-amber-500/40'
                      : 'text-emerald-300 bg-emerald-500/15 ring-1 ring-emerald-500/30';

              const isHighlighted = highlightedIds.has(order.id);
              const nextAction = NEXT_ACTION[order.status];
              const badge = STATUS_BADGE[order.status];

              return (
                <article
                  key={order.id}
                  className={`flex flex-col rounded-2xl border bg-slate-900 overflow-hidden transition-all ${
                    isHighlighted
                      ? 'border-orange-500 animate-new-order'
                      : order.status === 'ready'
                        ? 'border-sky-500/60'
                        : order.status === 'served'
                          ? 'border-slate-800 opacity-65'
                          : 'border-slate-800'
                  }`}
                >
                  {/* Ticket Header */}
                  <div className="border-b border-slate-800 bg-slate-900/90 p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-extrabold text-white">
                        {order.order_number}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-mono text-xs font-bold ${timerTone}`}
                      >
                        <Clock className="h-3 w-3" />
                        {formatElapsed(order.created_at, nowMs)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="inline-flex items-center gap-1.5 text-xs font-bold">
                        {order.order_type === 'dine_in' && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-orange-500/15 px-2 py-0.5 text-orange-300">
                            <UtensilsCrossed className="h-3 w-3" /> TABLE #{order.table_number ?? '?'}
                          </span>
                        )}
                        {order.order_type === 'takeaway' && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-sky-500/15 px-2 py-0.5 text-sky-300">
                            <ShoppingBag className="h-3 w-3" /> TAKEAWAY
                          </span>
                        )}
                        {order.order_type === 'delivery' && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-violet-500/15 px-2 py-0.5 text-violet-300">
                            <Bike className="h-3 w-3" /> DELIVERY
                          </span>
                        )}
                      </div>

                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${badge.className}`}>
                        {badge.label}
                      </span>
                    </div>

                    <div className="text-xs text-slate-400">
                      <span className="font-semibold text-slate-200">{order.customer_name}</span> •{' '}
                      {order.customer_phone}
                    </div>

                    {order.order_type === 'delivery' && order.delivery_address && (
                      <div className="flex items-start gap-1.5 rounded-lg bg-slate-800/80 p-2 text-[11px] text-slate-300">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-violet-400 mt-0.5" />
                        <span>
                          {order.delivery_address}
                          {order.landmark ? ` (Near: ${order.landmark})` : ''}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Ticket Items */}
                  <div className="flex-1 p-3.5 space-y-2.5">
                    {(order.items ?? []).map((item, idx) => (
                      <div key={idx} className="rounded-xl bg-slate-800/60 p-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-bold text-white leading-snug">
                            <span className="mr-1.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded bg-orange-600 px-1 text-xs font-extrabold text-white">
                              {item.quantity}
                            </span>
                            {item.name}
                          </p>
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px]">
                          {item.customization?.spice_level && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-orange-500/20 px-1.5 py-0.5 font-semibold text-orange-300">
                              <Flame className="h-2.5 w-2.5" /> {item.customization.spice_level}
                            </span>
                          )}
                          {(item.customization?.add_ons ?? []).map((a) => (
                            <span
                              key={a.name}
                              className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-medium text-emerald-300"
                            >
                              + {a.name}
                            </span>
                          ))}
                          {(item.customization?.removed_ingredients ?? []).map((ing) => (
                            <span
                              key={ing}
                              className="rounded bg-rose-500/20 px-1.5 py-0.5 font-medium text-rose-300"
                            >
                              NO {ing}
                            </span>
                          ))}
                        </div>
                        {item.customization?.special_notes && (
                          <p className="mt-1.5 text-[11px] italic text-amber-300">
                            Note: "{item.customization.special_notes}"
                          </p>
                        )}
                      </div>
                    ))}

                    {order.notes && (
                      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-200">
                        <span className="font-bold">Order Note:</span> {order.notes}
                      </div>
                    )}
                  </div>

                  {/* Ticket Action Footer */}
                  <div className="border-t border-slate-800 bg-slate-900 p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                      <button
                        type="button"
                        onClick={() => void toggleOrderPaid(order)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
                          order.payment_status === 'paid'
                            ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                            : 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40 hover:bg-amber-500/30'
                        }`}
                        title="Tap to toggle Paid / Unpaid"
                      >
                        {order.payment_status === 'paid' ? '✓ PAID' : 'UNPAID'} ·{' '}
                        {(order.payment_method || 'cod').toUpperCase()}
                      </button>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => printOrderReceipt(restaurant, order, 'kot')}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"
                          title="Print Kitchen Order Ticket (KOT)"
                        >
                          <Printer className="h-3 w-3" /> KOT
                        </button>
                        <span className="font-bold text-slate-200">
                          {formatCurrency(order.total_amount, symbol)}
                        </span>
                      </div>
                    </div>
                    {order.payment_utr && (
                      <p className="font-mono text-[10px] text-slate-400 truncate">
                        UTR: {order.payment_utr}
                      </p>
                    )}

                    {nextAction ? (
                      <button
                        type="button"
                        disabled={updatingId === order.id}
                        onClick={() => void updateOrderStatus(order.id, nextAction.next)}
                        className={`w-full flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-extrabold transition-all disabled:opacity-60 cursor-pointer ${nextAction.colorClass}`}
                      >
                        <nextAction.icon className="h-4 w-4" />
                        {nextAction.label}
                      </button>
                    ) : (
                      <div className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-slate-800 py-2 text-xs font-bold text-emerald-400">
                        <CheckCircle2 className="h-4 w-4" /> Completed &amp; Served
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
