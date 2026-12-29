import type { MenuItem, Order } from '../types/database';

export interface BestsellerStat {
  menu_item_id: string;
  order_count: number;
}

export interface ItemPairStat {
  item_a: string;
  item_b: string;
  pair_count: number;
}

export interface MenuRecommendationsData {
  bestsellers: BestsellerStat[];
  pairs: ItemPairStat[];
}

export interface CartUpsellItem {
  item: MenuItem;
  reason: string;
  score: number;
}

export interface AdminMenuInsights {
  topSellers: Array<{ item: MenuItem; qty: number; revenue: number }>;
  slowMovers: MenuItem[];
  bestCombo: { itemA: MenuItem; itemB: MenuItem; pairCount: number } | null;
  tips: string[];
  totalOrdersAnalyzed: number;
}

const EMPTY_DATA: MenuRecommendationsData = { bestsellers: [], pairs: [] };

export function parseRecommendationsData(raw: unknown): MenuRecommendationsData {
  if (!raw || typeof raw !== 'object') return EMPTY_DATA;
  const obj = raw as { bestsellers?: unknown; pairs?: unknown };
  const bestsellers = Array.isArray(obj.bestsellers)
    ? obj.bestsellers
        .map((r) => ({
          menu_item_id: String((r as { menu_item_id?: unknown }).menu_item_id ?? ''),
          order_count: Number((r as { order_count?: unknown }).order_count ?? 0),
        }))
        .filter((r) => r.menu_item_id && r.order_count > 0)
    : [];

  const pairs = Array.isArray(obj.pairs)
    ? obj.pairs
        .map((r) => ({
          item_a: String((r as { item_a?: unknown }).item_a ?? ''),
          item_b: String((r as { item_b?: unknown }).item_b ?? ''),
          pair_count: Number((r as { pair_count?: unknown }).pair_count ?? 0),
        }))
        .filter((r) => r.item_a && r.item_b && r.pair_count > 0)
    : [];

  return { bestsellers, pairs };
}

type MealRole = 'main' | 'bread' | 'side' | 'drink' | 'dessert' | 'starter' | 'other';

function detectRole(item: MenuItem): MealRole {
  const text = `${item.category} ${item.name}`.toLowerCase();
  if (/(drink|beverage|soda|coke|pepsi|lassi|shake|juice|tea|chai|coffee|mojito|water|cooler|mocktail)/.test(text)) {
    return 'drink';
  }
  if (/(dessert|sweet|cake|ice cream|brownie|gulab|rasmalai|pastry|halwa|pudding|kulfi)/.test(text)) {
    return 'dessert';
  }
  if (/(naan|roti|paratha|kulcha|bread|chapati|garlic bread|bhatura)/.test(text)) {
    return 'bread';
  }
  if (/(raita|salad|fries|dip|chutney|papad|side|coleslaw|pickle)/.test(text)) {
    return 'side';
  }
  if (/(starter|appetizer|momo|tikka|kebab|wing|nugget|roll|snack|pakora|chaat|soup)/.test(text)) {
    return 'starter';
  }
  if (/(main|biryani|curry|rice|pulao|noodle|fried rice|pasta|pizza|burger|thali|combo|bowl|masala|kadai|paneer|chicken|mutton|fish)/.test(text)) {
    return 'main';
  }
  return 'other';
}

const COMPLEMENT_SCORE: Record<MealRole, Partial<Record<MealRole, number>>> = {
  main: { drink: 3, side: 3, bread: 3, dessert: 2, starter: 1 },
  starter: { drink: 3, side: 2, main: 2, dessert: 1 },
  bread: { main: 3, side: 2, drink: 1 },
  side: { main: 2, drink: 2, dessert: 1 },
  drink: { starter: 2, dessert: 2, main: 2, side: 1 },
  dessert: { drink: 3, starter: 1 },
  other: { drink: 2, side: 2, dessert: 1 },
};

/**
 * Returns up to `limit` top in-stock dishes to highlight on the customer menu.
 * Uses real aggregate order counts first, with smart category-balanced fallback
 * so brand-new restaurants still look great on day 1.
 */
export function getFeaturedRecommendations(
  menuItems: MenuItem[],
  data: MenuRecommendationsData,
  vegOnly: boolean,
  limit = 4
): Array<{ item: MenuItem; badge: string }> {
  const eligible = menuItems.filter(
    (m) => m.is_available && (!vegOnly || m.is_veg)
  );
  if (eligible.length === 0) return [];

  const countMap = new Map<string, number>();
  for (const b of data.bestsellers) {
    countMap.set(b.menu_item_id, b.order_count);
  }

  const realTop = eligible
    .filter((m) => (countMap.get(m.id) ?? 0) > 0)
    .sort((a, b) => (countMap.get(b.id) ?? 0) - (countMap.get(a.id) ?? 0));

  const picked: Array<{ item: MenuItem; badge: string }> = [];
  const usedIds = new Set<string>();

  for (const item of realTop.slice(0, limit)) {
    const count = countMap.get(item.id) ?? 0;
    picked.push({
      item,
      badge: picked.length === 0 ? `Bestseller (${count})` : `Popular (${count})`,
    });
    usedIds.add(item.id);
  }

  // Fallback smart picks for new restaurants (diverse categories + has photo preferred)
  if (picked.length < limit) {
    const usedRoles = new Set(picked.map((p) => detectRole(p.item)));
    const remaining = eligible
      .filter((m) => !usedIds.has(m.id))
      .sort((a, b) => {
        const photoDiff = Number(Boolean(b.image_url)) - Number(Boolean(a.image_url));
        if (photoDiff !== 0) return photoDiff;
        const roleA = usedRoles.has(detectRole(a)) ? 0 : 1;
        const roleB = usedRoles.has(detectRole(b)) ? 0 : 1;
        return roleB - roleA;
      });

    for (const item of remaining) {
      if (picked.length >= limit) break;
      const role = detectRole(item);
      const badge =
        role === 'drink'
          ? 'Refreshing Pick'
          : role === 'dessert'
            ? 'Sweet Pick'
            : role === 'starter'
              ? 'Great Starter'
              : 'Chef Pick';
      picked.push({ item, badge });
      usedIds.add(item.id);
      usedRoles.add(role);
    }
  }

  return picked;
}

/**
 * Computes smart cart upsells ("Complete Your Meal") prioritizing:
 * 1) Real co-purchased items from order history
 * 2) Veg-aware complementary category pairing (e.g. Biryani -> Raita / Drink)
 * 3) Popular in-stock items not yet in cart
 */
export function getCartUpsellRecommendations(
  menuItems: MenuItem[],
  cartItemIds: string[],
  cartItems: Array<{ is_veg?: boolean }>,
  data: MenuRecommendationsData,
  limit = 3
): CartUpsellItem[] {
  const inCart = new Set(cartItemIds);
  const candidates = menuItems.filter((m) => m.is_available && !inCart.has(m.id));
  if (candidates.length === 0) return [];

  const cartAllVeg = cartItems.length > 0 && cartItems.every((c) => c.is_veg !== false);
  const itemById = new Map(menuItems.map((m) => [m.id, m]));

  const countMap = new Map<string, number>();
  for (const b of data.bestsellers) {
    countMap.set(b.menu_item_id, b.order_count);
  }

  const pairScoreMap = new Map<string, number>();
  for (const p of data.pairs) {
    if (inCart.has(p.item_a) && !inCart.has(p.item_b)) {
      pairScoreMap.set(p.item_b, (pairScoreMap.get(p.item_b) ?? 0) + p.pair_count);
    }
    if (inCart.has(p.item_b) && !inCart.has(p.item_a)) {
      pairScoreMap.set(p.item_a, (pairScoreMap.get(p.item_a) ?? 0) + p.pair_count);
    }
  }

  const cartRoles = new Set<MealRole>();
  for (const id of cartItemIds) {
    const found = itemById.get(id);
    if (found) cartRoles.add(detectRole(found));
  }

  const avgPrice =
    candidates.reduce((sum, c) => sum + Number(c.price || 0), 0) / candidates.length;

  const scored: CartUpsellItem[] = candidates.map((item) => {
    let score = 0;
    let reason = 'Popular add-on';

    const pairCount = pairScoreMap.get(item.id) ?? 0;
    if (pairCount > 0) {
      score += 100 + pairCount * 10;
      reason = 'Bought together';
    }

    const role = detectRole(item);
    let bestRoleScore = 0;
    for (const cr of cartRoles) {
      const s = COMPLEMENT_SCORE[cr]?.[role] ?? 0;
      if (s > bestRoleScore) bestRoleScore = s;
    }

    // Extra boost when the customer doesn't have this complementary role yet
    if (bestRoleScore > 0 && !cartRoles.has(role)) {
      score += bestRoleScore * 12;
      if (pairCount === 0) {
        reason =
          role === 'drink'
            ? 'Pairs with meal'
            : role === 'dessert'
              ? 'Sweet finish'
              : role === 'bread'
                ? 'Best with curry'
                : role === 'side'
                  ? 'Great side'
                  : 'Good combo';
      }
    }

    const orderCount = countMap.get(item.id) ?? 0;
    if (orderCount > 0) {
      score += Math.min(30, orderCount * 3);
      if (pairCount === 0 && bestRoleScore === 0) {
        reason = 'Bestseller';
      }
    }

    // Veg-aware preference so we avoid pushing non-veg to a veg-only cart
    if (cartAllVeg && item.is_veg) score += 15;
    if (cartAllVeg && !item.is_veg) score -= 25;

    // Gentle nudge toward affordable upsells (<= avg price)
    if (Number(item.price || 0) <= avgPrice) score += 6;

    return { item, reason, score };
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/**
 * Computes actionable owner-facing Menu Insights inside Admin Dashboard
 * strictly from already-loaded restaurant orders and menu items (zero API calls).
 */
export function computeAdminMenuInsights(
  menuItems: MenuItem[],
  orders: Order[]
): AdminMenuInsights {
  const itemById = new Map(menuItems.map((m) => [m.id, m]));
  const qtyMap = new Map<string, number>();
  const revMap = new Map<string, number>();
  const pairMap = new Map<string, number>();

  for (const order of orders) {
    const items = Array.isArray(order.items) ? order.items : [];
    const distinctIds: string[] = [];

    for (const line of items) {
      const id = line.menu_item_id;
      if (!id || !itemById.has(id)) continue;
      const qty = Math.max(1, Number(line.quantity) || 1);
      const rev = Number(line.total_price) || Number(line.unit_price || 0) * qty;
      qtyMap.set(id, (qtyMap.get(id) ?? 0) + qty);
      revMap.set(id, (revMap.get(id) ?? 0) + rev);
      if (!distinctIds.includes(id)) distinctIds.push(id);
    }

    for (let i = 0; i < distinctIds.length; i++) {
      for (let j = i + 1; j < distinctIds.length; j++) {
        const a = distinctIds[i] < distinctIds[j] ? distinctIds[i] : distinctIds[j];
        const b = distinctIds[i] < distinctIds[j] ? distinctIds[j] : distinctIds[i];
        const key = `${a}||${b}`;
        pairMap.set(key, (pairMap.get(key) ?? 0) + 1);
      }
    }
  }

  const topSellers = Array.from(qtyMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id, qty]) => ({
      item: itemById.get(id)!,
      qty,
      revenue: revMap.get(id) ?? 0,
    }));

  const slowMovers = menuItems
    .filter((m) => m.is_available && (qtyMap.get(m.id) ?? 0) === 0)
    .slice(0, 4);

  let bestCombo: AdminMenuInsights['bestCombo'] = null;
  let bestPairCount = 0;
  for (const [key, count] of pairMap.entries()) {
    if (count > bestPairCount) {
      const [idA, idB] = key.split('||');
      const itemA = itemById.get(idA);
      const itemB = itemById.get(idB);
      if (itemA && itemB) {
        bestPairCount = count;
        bestCombo = { itemA, itemB, pairCount: count };
      }
    }
  }

  const tips: string[] = [];
  const missingPhotos = menuItems.filter((m) => !m.image_url).length;
  if (missingPhotos > 0) {
    tips.push(
      `${missingPhotos} dish${missingPhotos > 1 ? 'es are' : ' is'} missing a photo — dishes with photos get noticeably more orders.`
    );
  }

  const roles = new Set(menuItems.map((m) => detectRole(m)));
  if (menuItems.length >= 3 && !roles.has('drink')) {
    tips.push(
      'Add 1–2 Beverages/Drinks (e.g. Cold Coffee, Masala Chaas, Coke) — easy high-margin upsell inside the Cart!'
    );
  }
  if (menuItems.length >= 3 && !roles.has('dessert')) {
    tips.push(
      'Consider adding 1 quick Dessert item — customers often add a sweet finish at checkout.'
    );
  }
  if (orders.length === 0 && menuItems.length > 0) {
    tips.push(
      'As soon as orders start arriving, Bestseller badges, Bought-Together combos, and Slow-Mover alerts will automatically appear here.'
    );
  }
  const lowStockActive = menuItems.filter(
    (m) => m.is_available && m.stock_quantity !== null && m.stock_quantity > 0 && m.stock_quantity <= 5
  ).length;
  if (lowStockActive > 0) {
    tips.push(
      `${lowStockActive} item${lowStockActive > 1 ? 's are' : ' is'} running low on daily stock (≤5 left) — tap +5 to refill before rush hour.`
    );
  }

  return {
    topSellers,
    slowMovers,
    bestCombo,
    tips,
    totalOrdersAnalyzed: orders.length,
  };
}
