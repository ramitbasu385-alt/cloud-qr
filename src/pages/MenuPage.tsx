import { useEffect, useState, useMemo } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import {
  Search,
  ShoppingBag,
  UtensilsCrossed,
  Clock,
  MapPin,
  Bike,
  Plus,
  Sparkles,
  Store,
  Flame,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { MenuItem, OrderType, Restaurant } from '../types/database';
import { useCart } from '../contexts/CartContext';
import { formatCurrency, isSubscriptionExpired } from '../lib/format';
import {
  getFeaturedRecommendations,
  parseRecommendationsData,
  type MenuRecommendationsData,
} from '../lib/recommendations';
import { DishModal } from '../components/DishModal';
import { CartDrawer } from '../components/CartDrawer';
import { Spinner } from '../components/ui/Spinner';
import { Badge } from '../components/ui/Badge';

export function MenuPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const tableFromQuery = searchParams.get('table') ?? '';
  const rawMode = (searchParams.get('mode') ?? '').toLowerCase();
  const modeFromQuery: OrderType | null =
    rawMode === 'delivery' || rawMode === 'takeaway' || rawMode === 'dine_in'
      ? (rawMode as OrderType)
      : null;

  const { setActiveSlug, itemCount, subtotal } = useCart();

  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [vegOnly, setVegOnly] = useState(false);

  const [selectedDish, setSelectedDish] = useState<MenuItem | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [recData, setRecData] = useState<MenuRecommendationsData>({
    bestsellers: [],
    pairs: [],
  });

  useEffect(() => {
    if (slug) setActiveSlug(slug);
  }, [slug, setActiveSlug]);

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

      if (restErr) {
        setError(restErr.message);
        setLoading(false);
        return;
      }

      if (!rest) {
        setError(`Restaurant "${slug}" was not found.`);
        setLoading(false);
        return;
      }

      setRestaurant(rest as Restaurant);

      const [{ data: items, error: itemsErr }, { data: recsRaw }] = await Promise.all([
        supabase
          .from('menu_items')
          .select('*')
          .eq('restaurant_id', rest.id)
          .order('sort_order', { ascending: true })
          .order('category', { ascending: true })
          .order('name', { ascending: true }),
        supabase.rpc('get_menu_recommendations', {
          p_restaurant_slug: slug,
        }),
      ]);

      if (!active) return;

      if (itemsErr) {
        setError(itemsErr.message);
      } else {
        setMenuItems((items ?? []) as MenuItem[]);
      }
      setRecData(parseRecommendationsData(recsRaw));
      setLoading(false);
    }

    void load();
    return () => {
      active = false;
    };
  }, [slug]);

  // Real-time menu stock availability & restaurant Open/Closed sync
  useEffect(() => {
    if (!restaurant?.id) return;

    const channel = supabase
      .channel(`menu_live:${restaurant.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'menu_items',
          filter: `restaurant_id=eq.${restaurant.id}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setMenuItems((prev) => [...prev, payload.new as MenuItem]);
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as MenuItem;
            setMenuItems((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
          } else if (payload.eventType === 'DELETE') {
            const oldId = (payload.old as { id?: string }).id;
            setMenuItems((prev) => prev.filter((m) => m.id !== oldId));
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'restaurants',
          filter: `id=eq.${restaurant.id}`,
        },
        (payload) => {
          setRestaurant(payload.new as Restaurant);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [restaurant?.id]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    menuItems.forEach((m) => {
      if (m.category) set.add(m.category);
    });
    return ['All', ...Array.from(set)];
  }, [menuItems]);

  const bestsellerIds = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of recData.bestsellers.slice(0, 3)) {
      map.set(b.menu_item_id, b.order_count);
    }
    return map;
  }, [recData.bestsellers]);

  const featuredRecommendations = useMemo(
    () => getFeaturedRecommendations(menuItems, recData, vegOnly, 4),
    [menuItems, recData, vegOnly]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (vegOnly && !item.is_veg) return false;
      if (q) {
        const hay = `${item.name} ${item.description} ${item.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [menuItems, selectedCategory, vegOnly, searchQuery]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Spinner label="Loading digital menu..." />
      </div>
    );
  }

  if (error || !restaurant) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-2xl bg-white p-8 shadow-sm border border-slate-200 text-center">
          <Store className="mx-auto h-12 w-12 text-slate-300" />
          <h1 className="mt-4 text-xl font-bold text-slate-900">Menu Unavailable</h1>
          <p className="mt-2 text-sm text-slate-600">{error ?? 'Restaurant not found.'}</p>
          <Link
            to="/"
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-700"
          >
            Back to Cloud QR
          </Link>
        </div>
      </div>
    );
  }

  // Enforce active paid subscription before allowing public ordering
  if (!restaurant.subscription_active || isSubscriptionExpired(restaurant.subscription_end_date)) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-2xl bg-white p-8 shadow-sm border border-amber-200 text-center">
          <Store className="mx-auto h-12 w-12 text-amber-500" />
          <h1 className="mt-4 text-xl font-bold text-slate-900">{restaurant.name}</h1>
          <p className="mt-2 text-sm text-slate-600">
            Online ordering is temporarily paused for this restaurant. If you are the owner, please
            activate your subscription from your Admin Dashboard.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <Link
              to={`/${restaurant.slug}/billing`}
              className="inline-flex items-center justify-center rounded-xl bg-orange-600 px-4 py-2 text-xs font-bold text-white hover:bg-orange-700"
            >
              Owner: Activate Plan
            </Link>
            <Link
              to="/"
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const symbol = restaurant.currency_symbol || '₹';
  const isKitchenOpen = restaurant.is_open !== false;
  const allowDineIn = restaurant.enable_dine_in !== false;
  const allowTakeaway = restaurant.enable_takeaway !== false;
  const allowDelivery = restaurant.enable_delivery !== false;

  return (
    <div className="min-h-screen bg-slate-50 pb-28">
      {/* Sticky Hero Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
        <div className="mx-auto max-w-3xl px-4 py-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 truncate">
                  {restaurant.name}
                </h1>
                {!isKitchenOpen && (
                  <Badge tone="rose" className="font-bold">
                    ● CLOSED
                  </Badge>
                )}
                {isKitchenOpen && tableFromQuery && allowDineIn && (
                  <Badge tone="orange" className="font-bold">
                    <UtensilsCrossed className="h-3 w-3" /> Table #{tableFromQuery}
                  </Badge>
                )}
                {isKitchenOpen && !tableFromQuery && modeFromQuery === 'delivery' && allowDelivery && (
                  <Badge tone="violet" className="font-bold">
                    <Bike className="h-3 w-3" /> Delivery Order
                  </Badge>
                )}
                {isKitchenOpen && !tableFromQuery && modeFromQuery === 'takeaway' && allowTakeaway && (
                  <Badge tone="sky" className="font-bold">
                    <Clock className="h-3 w-3" /> Takeaway Order
                  </Badge>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-slate-500">
                {allowDineIn && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3 text-orange-500" /> Dine-in ({restaurant.allowed_radius_meters}m)
                  </span>
                )}
                {allowTakeaway && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3 text-sky-500" /> Takeaway
                  </span>
                )}
                {allowDelivery && (
                  <span className="inline-flex items-center gap-1">
                    <Bike className="h-3 w-3 text-violet-500" /> Delivery ({formatCurrency(restaurant.delivery_charge, symbol)})
                  </span>
                )}
                {restaurant.prep_time_minutes ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                    ~{restaurant.prep_time_minutes} min
                  </span>
                ) : null}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
              aria-label="Open cart"
            >
              <ShoppingBag className="h-5 w-5" />
              {itemCount > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-orange-600 px-1 text-[11px] font-bold text-white ring-2 ring-white">
                  {itemCount}
                </span>
              )}
            </button>
          </div>

          {/* Search & Veg Filter */}
          <div className="mt-3 flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search dishes, ingredients..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-200"
              />
            </div>
            <button
              type="button"
              onClick={() => setVegOnly((v) => !v)}
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                vegOnly
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  vegOnly ? 'bg-emerald-600' : 'bg-slate-300'
                }`}
              />
              Veg Only
            </button>
          </div>

          {/* Categories Rail */}
          <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-0.5">
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-orange-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Menu Grid */}
      <main className="mx-auto max-w-3xl px-4 py-5 space-y-4">
        {!isKitchenOpen && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-center">
            <p className="text-sm font-extrabold text-rose-800">
              {restaurant.name} is currently closed
            </p>
            <p className="mt-0.5 text-xs text-rose-700">
              You can browse the menu now, and ordering will reopen as soon as the kitchen turns back ON.
            </p>
          </div>
        )}

        {/* Smart Recommended / Popular Strip (100% Free, Zero Paid API) */}
        {selectedCategory === 'All' &&
          !searchQuery.trim() &&
          featuredRecommendations.length > 0 && (
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-orange-700">
                  <Sparkles className="h-3.5 w-3.5" /> Recommended For You
                </h2>
                <span className="text-[11px] text-slate-400">
                  {recData.bestsellers.length > 0 ? 'Based on live orders' : 'Smart picks'}
                </span>
              </div>
              <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
                {featuredRecommendations.map(({ item, badge }) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!isKitchenOpen}
                    onClick={() => isKitchenOpen && setSelectedDish(item)}
                    className="group shrink-0 w-44 rounded-2xl border border-orange-200/80 bg-gradient-to-br from-orange-50/70 via-white to-amber-50/50 p-2.5 text-left transition-all hover:border-orange-400 hover:shadow-sm cursor-pointer disabled:opacity-60"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-1 rounded-full bg-orange-600/10 px-2 py-0.5 text-[9px] font-extrabold text-orange-700 truncate">
                        <Flame className="h-2.5 w-2.5 shrink-0" /> {badge}
                      </span>
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${
                          item.is_veg ? 'bg-emerald-600' : 'bg-rose-600'
                        }`}
                      />
                    </div>
                    <p className="mt-1.5 text-xs font-bold text-slate-900 line-clamp-1">
                      {item.name}
                    </p>
                    <div className="mt-1 flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-900">
                        {formatCurrency(item.price, symbol)}
                      </span>
                      {isKitchenOpen && (
                        <span className="rounded-md bg-orange-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          + Add
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

        {filteredItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <Sparkles className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-3 text-base font-semibold text-slate-800">No dishes match your filter</p>
            <p className="mt-1 text-sm text-slate-500">
              Try clearing your search or switching to the All category.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {filteredItems.map((item) => {
              const hasCustomizations =
                (item.customization_options?.add_ons?.length ?? 0) > 0 ||
                (item.customization_options?.removable_ingredients?.length ?? 0) > 0 ||
                (item.customization_options?.spice_levels?.length ?? 0) > 0;

              return (
                <article
                  key={item.id}
                  onClick={() => isKitchenOpen && item.is_available && setSelectedDish(item)}
                  className={`group flex gap-3 rounded-2xl border bg-white p-3 transition-all ${
                    isKitchenOpen && item.is_available
                      ? 'border-slate-200 hover:border-orange-300 hover:shadow-md cursor-pointer'
                      : 'border-slate-200 opacity-60 grayscale-[0.4]'
                  }`}
                >
                  {item.image_url ? (
                    <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                      <img
                        src={item.image_url}
                        alt={item.name}
                        loading="lazy"
                        className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      {!item.is_available && (
                        <div className="absolute inset-0 flex items-center justify-center bg-slate-900/65 text-[10px] font-bold uppercase tracking-wider text-white">
                          Sold Out
                        </div>
                      )}
                    </div>
                  ) : null}

                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-sm border ${
                            item.is_veg ? 'border-emerald-600' : 'border-rose-600'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              item.is_veg ? 'bg-emerald-600' : 'bg-rose-600'
                            }`}
                          />
                        </span>
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                          {item.category}
                        </span>
                        {bestsellerIds.has(item.id) && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-orange-100 px-1.5 py-0.5 text-[9px] font-extrabold text-orange-700">
                            <Flame className="h-2.5 w-2.5" /> Bestseller
                          </span>
                        )}
                      </div>
                      <h2 className="mt-1 text-sm font-bold text-slate-900 leading-snug line-clamp-1">
                        {item.name}
                      </h2>
                      {item.description && (
                        <p className="mt-0.5 text-xs text-slate-500 line-clamp-2">
                          {item.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-extrabold text-slate-900">
                          {formatCurrency(item.price, symbol)}
                        </span>
                        {item.is_available &&
                          item.stock_quantity !== null &&
                          item.stock_quantity !== undefined &&
                          item.stock_quantity > 0 &&
                          item.stock_quantity <= 5 && (
                            <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800">
                              Only {item.stock_quantity} left
                            </span>
                          )}
                      </div>

                      {!isKitchenOpen ? (
                        <span className="rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-600">
                          Closed
                        </span>
                      ) : item.is_available ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedDish(item);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-orange-50 px-2.5 py-1.5 text-xs font-bold text-orange-700 ring-1 ring-inset ring-orange-200 hover:bg-orange-600 hover:text-white transition-colors cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          {hasCustomizations ? 'Customize' : 'Add'}
                        </button>
                      ) : (
                        <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-500">
                          Out of Stock
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <footer className="mt-10 text-center text-xs text-slate-400">
          Powered by <Link to="/" className="font-semibold text-orange-600 hover:underline">Cloud QR</Link>
        </footer>
      </main>

      {/* Floating Mobile-First Cart Bar */}
      {itemCount > 0 && isKitchenOpen && (
        <div className="fixed inset-x-0 bottom-0 z-30 p-3 sm:p-4 pointer-events-none">
          <div className="mx-auto max-w-3xl pointer-events-auto">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="w-full flex items-center justify-between rounded-2xl bg-slate-900 px-5 py-3.5 text-white shadow-xl hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-600 text-xs font-extrabold">
                  {itemCount}
                </span>
                <div className="text-left">
                  <p className="text-xs font-medium text-slate-300">
                    {itemCount} {itemCount === 1 ? 'item' : 'items'} in cart
                  </p>
                  <p className="text-sm font-extrabold">{formatCurrency(subtotal, symbol)}</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-orange-400">
                Checkout <ShoppingBag className="h-4 w-4" />
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Dish Customization Modal */}
      <DishModal
        item={selectedDish}
        currencySymbol={symbol}
        onClose={() => setSelectedDish(null)}
      />

      {/* Conditional Checkout Cart Drawer */}
      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        restaurant={restaurant}
        initialTable={tableFromQuery}
        initialOrderMode={modeFromQuery}
        menuItems={menuItems}
        recommendations={recData}
      />
    </div>
  );
}
