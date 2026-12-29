import { useEffect, useState, useMemo, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  UtensilsCrossed,
  Users,
  Settings,
  Download,
  MessageCircle,
  Plus,
  Pencil,
  Trash2,
  QrCode,
  ChefHat,
  ExternalLink,
  LogOut,
  Lock,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  MapPin,
  TrendingUp,
  Clock,
  ShoppingBag,
  ShieldAlert,
  Crown,
  CreditCard,
  Upload,
  Loader2,
  X,
  Tag,
  Printer,
  Star,
  KeyRound,
  Copy,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { compressAndUploadMenuImage } from '../lib/imageUpload';
import { printOrderReceipt } from '../lib/print';
import { useAuth } from '../contexts/AuthContext';
import type {
  AddOnOption,
  Coupon,
  CustomerSummary,
  DiscountType,
  MenuItem,
  Order,
  OrderStatus,
  Restaurant,
} from '../types/database';
import {
  formatCurrency,
  formatDateOnly,
  formatDateTime,
  isProActive,
  isSubscriptionExpired,
  isToday,
} from '../lib/format';
import { downloadCsv } from '../lib/csv';
import { buildWhatsAppUrl } from '../lib/whatsapp';
import { getCurrentPosition } from '../lib/haversine';
import { computeAdminMenuInsights } from '../lib/recommendations';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { Spinner } from '../components/ui/Spinner';
import { ProLockOverlay } from '../components/ProLockOverlay';
import { RestaurantQRModal } from '../components/RestaurantQRModal';

type AdminTab = 'overview' | 'menu' | 'coupons' | 'crm' | 'settings';

interface MenuFormState {
  id?: string;
  name: string;
  category: string;
  price: string;
  description: string;
  image_url: string;
  is_available: boolean;
  is_veg: boolean;
  stock_quantity_text: string; // "" = Unlimited, or integer >= 0
  add_ons_text: string; // "Extra Cheese:50, Garlic Dip:30"
  removables_text: string; // "Onions, Coriander"
  spice_levels_text: string; // "Mild, Medium, Hot, Extra Hot"
}

const emptyMenuForm: MenuFormState = {
  name: '',
  category: 'Main Course',
  price: '',
  description: '',
  image_url: '',
  is_available: true,
  is_veg: true,
  stock_quantity_text: '',
  add_ons_text: '',
  removables_text: 'Onions, Coriander',
  spice_levels_text: 'Mild, Medium, Hot, Extra Hot',
};

function parseAddOns(input: string): AddOnOption[] {
  return input
    .split(',')
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => {
      const [namePart, pricePart] = chunk.split(':').map((s) => s.trim());
      return { name: namePart, price: Number(pricePart) || 0 };
    })
    .filter((opt) => opt.name.length > 0);
}

function formatAddOns(list?: AddOnOption[]): string {
  if (!list || list.length === 0) return '';
  return list.map((a) => `${a.name}:${a.price}`).join(', ');
}

export function AdminPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const { user, isSuperAdmin, signOut } = useAuth();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [couponForm, setCouponForm] = useState({
    code: '',
    discount_type: 'percent' as DiscountType,
    discount_value: '15',
    min_order_amount: '0',
    max_discount: '',
    expires_at: '',
  });
  const [savingCoupon, setSavingCoupon] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const [qrOpen, setQrOpen] = useState(false);
  const [qrOpenedOnce, setQrOpenedOnce] = useState(false);
  const [checklistDismissed, setChecklistDismissed] = useState(false);

  useEffect(() => {
    if (!slug) return;
    try {
      setQrOpenedOnce(localStorage.getItem(`cloudqr_qr_done_${slug}`) === '1');
      setChecklistDismissed(localStorage.getItem(`cloudqr_checklist_hide_${slug}`) === '1');
    } catch {
      // Ignore storage errors
    }
  }, [slug]);

  const openQrModal = () => {
    setQrOpen(true);
    setQrOpenedOnce(true);
    try {
      localStorage.setItem(`cloudqr_qr_done_${slug}`, '1');
    } catch {
      // Ignore storage errors
    }
  };

  const dismissChecklist = () => {
    setChecklistDismissed(true);
    try {
      localStorage.setItem(`cloudqr_checklist_hide_${slug}`, '1');
    } catch {
      // Ignore storage errors
    }
  };

  // Menu CRUD modal state
  const [menuModalOpen, setMenuModalOpen] = useState(false);
  const [menuForm, setMenuForm] = useState<MenuFormState>(emptyMenuForm);
  const [savingMenu, setSavingMenu] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !restaurant) return;
    setUploadError(null);
    setUploadingImage(true);
    try {
      const { publicUrl, sizeKb } = await compressAndUploadMenuImage(restaurant.id, file);
      setMenuForm((f) => ({ ...f, image_url: publicUrl }));
      showToast('ok', `Photo uploaded & auto-compressed (${sizeKb} KB)!`);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setUploadingImage(false);
    }
  };

  // Settings form state
  const [settingsForm, setSettingsForm] = useState({
    name: '',
    latitude: '',
    longitude: '',
    allowed_radius_meters: '150',
    delivery_charge: '0',
    currency_symbol: '₹',
    whatsapp_template: '',
    order_whatsapp_number: '',
    order_mode: 'both' as 'kds' | 'whatsapp' | 'both',
    upi_id: '',
    upi_payee_name: '',
    is_open: true,
    enable_dine_in: true,
    enable_takeaway: true,
    enable_delivery: true,
    prep_time_minutes: '25',
    google_review_url: '',
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [togglingOpen, setTogglingOpen] = useState(false);
  const [locating, setLocating] = useState(false);

  // Kitchen Staff 4-digit PIN state
  const [kitchenPinEnabled, setKitchenPinEnabled] = useState(false);
  const [kitchenPinInput, setKitchenPinInput] = useState('');
  const [savingKitchenPin, setSavingKitchenPin] = useState(false);
  const [copiedKdsLink, setCopiedKdsLink] = useState(false);

  // CRM search
  const [crmSearch, setCrmSearch] = useState('');

  const showToast = (type: 'ok' | 'err', msg: string) => {
    setFeedback({ type, msg });
    setTimeout(() => setFeedback(null), 4000);
  };

  const loadAll = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    setError(null);

    const { data: rest, error: restErr } = await supabase
      .from('restaurants')
      .select('*')
      .eq('slug', slug)
      .maybeSingle();

    if (restErr || !rest) {
      setError(restErr?.message ?? `Restaurant "${slug}" not found.`);
      setLoading(false);
      return;
    }

    const r = rest as Restaurant;
    setRestaurant(r);
    setSettingsForm({
      name: r.name,
      latitude: r.latitude !== null ? String(r.latitude) : '',
      longitude: r.longitude !== null ? String(r.longitude) : '',
      allowed_radius_meters: String(r.allowed_radius_meters ?? 150),
      delivery_charge: String(r.delivery_charge ?? 0),
      currency_symbol: r.currency_symbol || '₹',
      whatsapp_template: r.whatsapp_template || '',
      order_whatsapp_number: r.order_whatsapp_number || '',
      order_mode: r.order_mode || 'both',
      upi_id: r.upi_id || '',
      upi_payee_name: r.upi_payee_name || '',
      is_open: r.is_open ?? true,
      enable_dine_in: r.enable_dine_in ?? true,
      enable_takeaway: r.enable_takeaway ?? true,
      enable_delivery: r.enable_delivery ?? true,
      prep_time_minutes: String(r.prep_time_minutes ?? 25),
      google_review_url: r.google_review_url || '',
    });

    const [ordersRes, menuRes, couponsRes, pinStatusRes] = await Promise.all([
      supabase
        .from('orders')
        .select('*')
        .eq('restaurant_id', r.id)
        .order('created_at', { ascending: false })
        .limit(500),
      supabase
        .from('menu_items')
        .select('*')
        .eq('restaurant_id', r.id)
        .order('sort_order', { ascending: true })
        .order('category', { ascending: true })
        .order('name', { ascending: true }),
      supabase
        .from('coupons')
        .select('*')
        .eq('restaurant_id', r.id)
        .order('created_at', { ascending: false }),
      supabase.rpc('get_kitchen_pin_status', { p_restaurant_id: r.id }),
    ]);

    if (ordersRes.data) setOrders(ordersRes.data as Order[]);
    if (menuRes.data) setMenuItems(menuRes.data as MenuItem[]);
    if (couponsRes.data) setCoupons(couponsRes.data as Coupon[]);
    if (pinStatusRes.data && typeof pinStatusRes.data === 'object') {
      const ps = pinStatusRes.data as { enabled?: boolean };
      setKitchenPinEnabled(Boolean(ps.enabled));
    }

    setLoading(false);
  }, [slug]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Realtime sync for new orders on Admin Dashboard
  useEffect(() => {
    if (!restaurant?.id) return;

    const channel = supabase
      .channel(`admin-orders:${restaurant.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'orders',
          filter: `restaurant_id=eq.${restaurant.id}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setOrders((prev) => {
              const incoming = payload.new as Order;
              if (prev.some((o) => o.id === incoming.id)) return prev;
              return [incoming, ...prev];
            });
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as Order;
            setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
          } else if (payload.eventType === 'DELETE') {
            const oldId = (payload.old as { id?: string }).id;
            setOrders((prev) => prev.filter((o) => o.id !== oldId));
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [restaurant?.id]);

  // Pro entitlement check
  const proUnlocked = isProActive(restaurant);

  // Ownership check (owner of restaurant OR super admin)
  const isAuthorized = Boolean(
    restaurant &&
      user &&
      (isSuperAdmin || (restaurant.owner_id && restaurant.owner_id === user.id))
  );

  // Overview Stats
  const stats = useMemo(() => {
    const todaysOrders = orders.filter((o) => isToday(o.created_at));
    const todaysRevenue = todaysOrders.reduce((s, o) => s + Number(o.total_amount || 0), 0);
    const totalRevenue = orders.reduce((s, o) => s + Number(o.total_amount || 0), 0);
    const pendingOrders = orders.filter((o) => o.status !== 'served').length;
    return {
      todaysCount: todaysOrders.length,
      todaysRevenue,
      totalRevenue,
      pendingOrders,
    };
  }, [orders]);

  // Repeat Customers CRM Aggregation by customer_phone
  const customers = useMemo<CustomerSummary[]>(() => {
    const map = new Map<string, CustomerSummary>();
    for (const o of orders) {
      const phoneKey = (o.customer_phone || '').replace(/\s+/g, '');
      if (!phoneKey) continue;
      const existing = map.get(phoneKey);
      if (!existing) {
        map.set(phoneKey, {
          customer_phone: phoneKey,
          customer_name: o.customer_name,
          total_orders: 1,
          total_spent: Number(o.total_amount || 0),
          last_order_date: o.created_at,
        });
      } else {
        existing.total_orders += 1;
        existing.total_spent += Number(o.total_amount || 0);
        if (new Date(o.created_at) > new Date(existing.last_order_date)) {
          existing.last_order_date = o.created_at;
          existing.customer_name = o.customer_name;
        }
      }
    }

    return Array.from(map.values()).sort(
      (a, b) => new Date(b.last_order_date).getTime() - new Date(a.last_order_date).getTime()
    );
  }, [orders]);

  const filteredCustomers = useMemo(() => {
    const q = crmSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.customer_name.toLowerCase().includes(q) ||
        c.customer_phone.toLowerCase().includes(q)
    );
  }, [customers, crmSearch]);

  // CSV Exports (Pro gated)
  const exportOrdersCsv = () => {
    if (!restaurant || !proUnlocked) return;
    downloadCsv(
      `${restaurant.slug}-orders-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Order Number',
        'Date',
        'Customer Name',
        'Phone',
        'Type',
        'Table',
        'Address',
        'Landmark',
        'Items',
        'Subtotal',
        'Coupon',
        'Discount',
        'Delivery Fee',
        'Total Amount',
        'Payment Method',
        'Payment Status',
        'UTR',
        'Status',
      ],
      orders.map((o) => [
        o.order_number,
        formatDateTime(o.created_at),
        o.customer_name,
        o.customer_phone,
        o.order_type,
        o.table_number ?? '',
        o.delivery_address ?? '',
        o.landmark ?? '',
        (o.items ?? []).map((i) => `${i.quantity}x ${i.name}`).join('; '),
        o.subtotal,
        o.coupon_code ?? '',
        o.discount_amount ?? 0,
        o.delivery_fee,
        o.total_amount,
        o.payment_method ?? 'cod',
        o.payment_status ?? 'unpaid',
        o.payment_utr ?? '',
        o.status,
      ])
    );
    showToast('ok', `Exported ${orders.length} orders to CSV.`);
  };

  const exportCustomersCsv = () => {
    if (!restaurant || !proUnlocked) return;
    downloadCsv(
      `${restaurant.slug}-customers-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Name', 'Phone', 'Total Orders', 'Total Spent', 'Last Order Date'],
      customers.map((c) => [
        c.customer_name,
        c.customer_phone,
        c.total_orders,
        c.total_spent.toFixed(2),
        formatDateTime(c.last_order_date),
      ])
    );
    showToast('ok', `Exported ${customers.length} repeat customers to CSV.`);
  };

  // Menu CRUD handlers
  const openAddMenu = () => {
    setUploadError(null);
    setMenuForm(emptyMenuForm);
    setMenuModalOpen(true);
  };

  const openEditMenu = (item: MenuItem) => {
    setUploadError(null);
    setMenuForm({
      id: item.id,
      name: item.name,
      category: item.category,
      price: String(item.price),
      description: item.description,
      image_url: item.image_url,
      is_available: item.is_available,
      is_veg: item.is_veg,
      stock_quantity_text:
        item.stock_quantity !== null && item.stock_quantity !== undefined
          ? String(item.stock_quantity)
          : '',
      add_ons_text: formatAddOns(item.customization_options?.add_ons),
      removables_text: (item.customization_options?.removable_ingredients ?? []).join(', '),
      spice_levels_text: (item.customization_options?.spice_levels ?? []).join(', '),
    });
    setMenuModalOpen(true);
  };

  const saveMenuItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurant) return;
    setSavingMenu(true);

    const parsedStock =
      menuForm.stock_quantity_text.trim() === ''
        ? null
        : Math.max(0, Math.floor(Number(menuForm.stock_quantity_text) || 0));

    const payload = {
      restaurant_id: restaurant.id,
      name: menuForm.name.trim(),
      category: menuForm.category.trim() || 'Main Course',
      price: Math.max(0, Number(menuForm.price) || 0),
      description: menuForm.description.trim(),
      image_url: menuForm.image_url.trim(),
      is_available: parsedStock === 0 ? false : menuForm.is_available,
      is_veg: menuForm.is_veg,
      stock_quantity: parsedStock,
      customization_options: {
        add_ons: parseAddOns(menuForm.add_ons_text),
        removable_ingredients: menuForm.removables_text
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        spice_levels: menuForm.spice_levels_text
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      },
    };

    if (menuForm.id) {
      const { data, error: err } = await supabase
        .from('menu_items')
        .update(payload)
        .eq('id', menuForm.id)
        .select('*')
        .single();
      if (err) {
        showToast('err', err.message);
      } else {
        setMenuItems((prev) => prev.map((m) => (m.id === menuForm.id ? (data as MenuItem) : m)));
        setMenuModalOpen(false);
        showToast('ok', `Updated "${payload.name}".`);
      }
    } else {
      const { data, error: err } = await supabase
        .from('menu_items')
        .insert(payload)
        .select('*')
        .single();
      if (err) {
        showToast('err', err.message);
      } else {
        setMenuItems((prev) => [...prev, data as MenuItem]);
        setMenuModalOpen(false);
        showToast('ok', `Added "${payload.name}" to menu.`);
      }
    }
    setSavingMenu(false);
  };

  const toggleStock = async (item: MenuItem) => {
    const next = !item.is_available;
    const { data, error: err } = await supabase
      .from('menu_items')
      .update({ is_available: next })
      .eq('id', item.id)
      .select('*')
      .single();

    if (err) {
      showToast('err', err.message);
    } else {
      setMenuItems((prev) => prev.map((m) => (m.id === item.id ? (data as MenuItem) : m)));
      showToast('ok', `${item.name} marked ${next ? 'In Stock' : 'Out of Stock'}.`);
    }
  };

  const refillStock = async (item: MenuItem, delta: number) => {
    const nextQty = Math.max(0, (item.stock_quantity ?? 0) + delta);
    const { data, error: err } = await supabase
      .from('menu_items')
      .update({ stock_quantity: nextQty, is_available: nextQty > 0 })
      .eq('id', item.id)
      .select('*')
      .single();
    if (err) {
      showToast('err', err.message);
    } else {
      setMenuItems((prev) => prev.map((m) => (m.id === item.id ? (data as MenuItem) : m)));
      showToast('ok', `${item.name} restocked to ${nextQty} left!`);
    }
  };

  const deleteMenuItem = async (item: MenuItem) => {
    if (!window.confirm(`Delete "${item.name}" from the menu?`)) return;
    const { error: err } = await supabase.from('menu_items').delete().eq('id', item.id);
    if (err) {
      showToast('err', err.message);
    } else {
      setMenuItems((prev) => prev.filter((m) => m.id !== item.id));
      showToast('ok', `Deleted "${item.name}".`);
    }
  };

  const updateOrderStatus = async (orderId: string, status: OrderStatus) => {
    const { error: err } = await supabase
      .from('orders')
      .update({ status })
      .eq('id', orderId);
    if (err) {
      showToast('err', err.message);
    } else {
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
    }
  };

  const toggleOrderPaid = async (order: Order) => {
    const nextStatus = order.payment_status === 'paid' ? 'unpaid' : 'paid';
    const { error: err } = await supabase
      .from('orders')
      .update({ payment_status: nextStatus })
      .eq('id', order.id);
    if (err) {
      showToast('err', err.message);
    } else {
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? { ...o, payment_status: nextStatus } : o))
      );
      showToast(
        'ok',
        `${order.order_number} marked as ${nextStatus.toUpperCase()}.`
      );
    }
  };

  const createCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurant) return;
    const code = couponForm.code.trim().toUpperCase();
    if (code.length < 2) {
      showToast('err', 'Coupon code must be at least 2 characters.');
      return;
    }
    setSavingCoupon(true);
    const { data, error: err } = await supabase
      .from('coupons')
      .insert({
        restaurant_id: restaurant.id,
        code,
        discount_type: couponForm.discount_type,
        discount_value: Math.max(1, Number(couponForm.discount_value) || 0),
        min_order_amount: Math.max(0, Number(couponForm.min_order_amount) || 0),
        max_discount:
          couponForm.max_discount.trim() === ''
            ? null
            : Math.max(1, Number(couponForm.max_discount) || 0),
        expires_at: couponForm.expires_at || null,
        is_active: true,
      })
      .select('*')
      .single();

    if (err) {
      showToast('err', err.message);
    } else {
      setCoupons((prev) => [data as Coupon, ...prev]);
      setCouponForm({
        code: '',
        discount_type: 'percent',
        discount_value: '15',
        min_order_amount: '0',
        max_discount: '',
        expires_at: '',
      });
      showToast('ok', `Coupon ${code} created!`);
    }
    setSavingCoupon(false);
  };

  const toggleCouponActive = async (coupon: Coupon) => {
    const next = !coupon.is_active;
    const { data, error: err } = await supabase
      .from('coupons')
      .update({ is_active: next })
      .eq('id', coupon.id)
      .select('*')
      .single();
    if (err) {
      showToast('err', err.message);
    } else {
      setCoupons((prev) => prev.map((c) => (c.id === coupon.id ? (data as Coupon) : c)));
    }
  };

  const deleteCoupon = async (coupon: Coupon) => {
    if (!window.confirm(`Delete coupon "${coupon.code}"?`)) return;
    const { error: err } = await supabase.from('coupons').delete().eq('id', coupon.id);
    if (err) {
      showToast('err', err.message);
    } else {
      setCoupons((prev) => prev.filter((c) => c.id !== coupon.id));
      showToast('ok', `Deleted coupon ${coupon.code}.`);
    }
  };

  const toggleRestaurantOpen = async () => {
    if (!restaurant) return;
    setTogglingOpen(true);
    const nextOpen = !(restaurant.is_open ?? true);
    const { data, error: err } = await supabase
      .from('restaurants')
      .update({ is_open: nextOpen })
      .eq('id', restaurant.id)
      .select('*')
      .single();

    if (err) {
      showToast('err', err.message);
    } else {
      setRestaurant(data as Restaurant);
      setSettingsForm((s) => ({ ...s, is_open: nextOpen }));
      showToast(
        'ok',
        nextOpen
          ? 'Restaurant is now OPEN — accepting live orders!'
          : 'Restaurant is now CLOSED — ordering paused on customer phones.'
      );
    }
    setTogglingOpen(false);
  };

  // Settings save handler
  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restaurant) return;

    if (
      !settingsForm.enable_dine_in &&
      !settingsForm.enable_takeaway &&
      !settingsForm.enable_delivery
    ) {
      showToast('err', 'Keep at least one order type (Dine-in, Takeaway, or Delivery) enabled.');
      return;
    }

    setSavingSettings(true);

    const reviewUrl = settingsForm.google_review_url.trim();
    if (reviewUrl && !/^https?:\/\//i.test(reviewUrl)) {
      showToast('err', 'Google Review Link must start with https:// or http://');
      setSavingSettings(false);
      return;
    }

    const lat = settingsForm.latitude.trim() === '' ? null : Number(settingsForm.latitude);
    const lng = settingsForm.longitude.trim() === '' ? null : Number(settingsForm.longitude);

    const { data, error: err } = await supabase
      .from('restaurants')
      .update({
        name: settingsForm.name.trim() || restaurant.name,
        latitude: lat !== null && Number.isFinite(lat) ? lat : null,
        longitude: lng !== null && Number.isFinite(lng) ? lng : null,
        allowed_radius_meters: Math.max(10, Number(settingsForm.allowed_radius_meters) || 150),
        delivery_charge: Math.max(0, Number(settingsForm.delivery_charge) || 0),
        currency_symbol: settingsForm.currency_symbol.trim() || '₹',
        whatsapp_template: settingsForm.whatsapp_template,
        order_whatsapp_number: settingsForm.order_whatsapp_number.replace(/\D/g, ''),
        order_mode: settingsForm.order_mode,
        upi_id: settingsForm.upi_id.trim(),
        upi_payee_name: settingsForm.upi_payee_name.trim(),
        is_open: settingsForm.is_open,
        enable_dine_in: settingsForm.enable_dine_in,
        enable_takeaway: settingsForm.enable_takeaway,
        enable_delivery: settingsForm.enable_delivery,
        prep_time_minutes: Math.min(
          240,
          Math.max(5, Number(settingsForm.prep_time_minutes) || 25)
        ),
        google_review_url: reviewUrl,
      })
      .eq('id', restaurant.id)
      .select('*')
      .single();

    if (err) {
      showToast('err', err.message);
    } else {
      setRestaurant(data as Restaurant);
      showToast('ok', 'Restaurant settings saved successfully.');
    }
    setSavingSettings(false);
  };

  const saveKitchenPin = async (pinToSave: string) => {
    if (!restaurant) return;
    const clean = pinToSave.trim();
    if (clean !== '' && !/^[0-9]{4}$/.test(clean)) {
      showToast('err', 'Kitchen PIN must be exactly 4 digits (e.g. 2468).');
      return;
    }
    setSavingKitchenPin(true);
    const { data, error: rpcErr } = await supabase.rpc('set_kitchen_pin', {
      p_restaurant_id: restaurant.id,
      p_pin: clean,
    });
    if (rpcErr) {
      showToast('err', rpcErr.message);
    } else {
      const enabled = Boolean((data as { enabled?: boolean } | null)?.enabled);
      setKitchenPinEnabled(enabled);
      setKitchenPinInput('');
      showToast(
        'ok',
        enabled
          ? 'Kitchen Staff 4-digit PIN updated! Previous tablet sessions were logged out.'
          : 'Kitchen Staff PIN disabled. Staff sessions logged out.'
      );
    }
    setSavingKitchenPin(false);
  };

  const copyKdsLink = async () => {
    if (!restaurant) return;
    const url = `${window.location.origin}/${restaurant.slug}/kitchen`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKdsLink(true);
      showToast('ok', 'Kitchen KDS link copied!');
      setTimeout(() => setCopiedKdsLink(false), 2500);
    } catch {
      showToast('err', `Copy manually: ${url}`);
    }
  };

  const captureCurrentCoords = async () => {
    setLocating(true);
    try {
      const pos = await getCurrentPosition();
      setSettingsForm((prev) => ({
        ...prev,
        latitude: pos.latitude.toFixed(6),
        longitude: pos.longitude.toFixed(6),
      }));
      showToast('ok', 'Captured your current GPS coordinates! Click Save Settings to apply.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Unable to capture GPS.');
    } finally {
      setLocating(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Spinner label="Loading restaurant dashboard..." />
      </div>
    );
  }

  if (error || !restaurant) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="max-w-md w-full rounded-2xl bg-white p-8 shadow-sm border border-slate-200 text-center">
          <AlertCircle className="mx-auto h-10 w-10 text-rose-400" />
          <h1 className="mt-3 text-lg font-bold text-slate-900">Dashboard Unavailable</h1>
          <p className="mt-1 text-sm text-slate-500">{error ?? 'Restaurant not found.'}</p>
          <Link to="/" className="mt-5 inline-block">
            <Button variant="primary">Back Home</Button>
          </Link>
        </div>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="max-w-md w-full rounded-2xl bg-white p-8 shadow-sm border border-slate-200 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">Not Authorized</h1>
          <p className="mt-2 text-sm text-slate-600">
            Your account (<span className="font-semibold">{user?.email}</span>) does not own{' '}
            <span className="font-semibold">{restaurant.name}</span>. Sign in as the restaurant
            owner or Super Admin.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link to="/">
              <Button variant="secondary" size="sm">Home</Button>
            </Link>
            <Button variant="danger" size="sm" onClick={() => void signOut()}>
              Sign Out
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const symbol = restaurant.currency_symbol || '₹';
  const subscriptionActiveNow =
    restaurant.subscription_active && !isSubscriptionExpired(restaurant.subscription_end_date);

  const navTabs: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard; pro?: boolean }> = [
    { id: 'overview', label: 'Overview & Orders', icon: LayoutDashboard },
    { id: 'menu', label: 'Menu CRUD', icon: UtensilsCrossed },
    { id: 'coupons', label: 'Coupons', icon: Tag },
    { id: 'crm', label: 'Repeat Customers CRM', icon: Users, pro: true },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-extrabold text-slate-900">{restaurant.name}</h1>
              {proUnlocked ? (
                <Badge tone="emerald">
                  <Sparkles className="h-3 w-3" /> PRO ACTIVE
                </Badge>
              ) : (
                <Badge tone="amber">
                  <Lock className="h-3 w-3" /> {restaurant.plan_type.toUpperCase()}
                  {!restaurant.subscription_active ? ' • INACTIVE' : ''}
                </Badge>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Admin Dashboard • Expiry: {formatDateOnly(restaurant.subscription_end_date)}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={togglingOpen}
              onClick={() => void toggleRestaurantOpen()}
              className={`inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-extrabold border transition-all cursor-pointer disabled:opacity-50 ${
                restaurant.is_open !== false
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  : 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100'
              }`}
              title="Toggle live accepting orders status"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  restaurant.is_open !== false ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'
                }`}
              />
              {restaurant.is_open !== false ? 'OPEN' : 'CLOSED'}
            </button>
            <Link to={`/${restaurant.slug}/billing`}>
              <Button variant={subscriptionActiveNow ? 'secondary' : 'primary'} size="sm">
                <CreditCard className="h-4 w-4" /> {subscriptionActiveNow ? 'Billing' : 'Pay & Activate'}
              </Button>
            </Link>
            <Button variant="secondary" size="sm" onClick={openQrModal}>
              <QrCode className="h-4 w-4 text-orange-600" /> QR &amp; Share
            </Button>
            <Link to={`/${restaurant.slug}/menu`} target="_blank">
              <Button variant="secondary" size="sm">
                <ExternalLink className="h-4 w-4" /> Menu
              </Button>
            </Link>
            <Link to={`/${restaurant.slug}/kitchen`} target="_blank">
              <Button variant="dark" size="sm">
                <ChefHat className="h-4 w-4 text-orange-400" /> Kitchen KDS
              </Button>
            </Link>
            {isSuperAdmin && (
              <Link to="/super-admin">
                <Button variant="secondary" size="sm">
                  <Crown className="h-4 w-4 text-amber-500" /> Super Admin
                </Button>
              </Link>
            )}
            <Button variant="ghost" size="sm" onClick={() => void signOut()}>
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto max-w-7xl px-4 flex gap-1 overflow-x-auto no-scrollbar border-t border-slate-100">
          {navTabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'border-orange-600 text-orange-600'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
                {t.pro && !proUnlocked && <Lock className="h-3.5 w-3.5 text-amber-600" />}
              </button>
            );
          })}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 space-y-6">
        {!subscriptionActiveNow && (
          <div className="rounded-2xl border-2 border-orange-300 bg-gradient-to-r from-orange-50 via-amber-50 to-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-600 text-white">
                <CreditCard className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                  Subscription Required to Accept Live Orders
                </h2>
                <p className="mt-0.5 text-xs sm:text-sm text-slate-600">
                  Choose <strong>Basic (₹599/mo)</strong> or <strong>Pro (₹1,000/mo)</strong>, pay via UPI QR, and submit your UTR. Once approved by the owner, your QR menu goes live instantly!
                </p>
              </div>
            </div>
            <Link to={`/${restaurant.slug}/billing`} className="shrink-0">
              <Button variant="primary" size="md">
                Pay &amp; Activate Now →
              </Button>
            </Link>
          </div>
        )}

        {feedback && (
          <div
            className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium ${
              feedback.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
            )}
            {feedback.msg}
          </div>
        )}

        {/* ================= OVERVIEW & ORDERS ================= */}
        {tab === 'overview' && (
          <div className="space-y-6">
            {/* First-Time Setup Checklist (auto-hides once all 3 done or dismissed) */}
            {(() => {
              const stepDish = menuItems.length > 0;
              const stepGps =
                restaurant.latitude !== null && restaurant.longitude !== null;
              const stepQr = qrOpenedOnce;
              const doneCount = [stepDish, stepGps, stepQr].filter(Boolean).length;
              const allDone = doneCount === 3;
              if (checklistDismissed || (allDone && orders.length > 0)) return null;

              const steps = [
                {
                  done: stepDish,
                  title: 'Add your first dish',
                  desc: 'Create menu items with price, add-ons & spice levels.',
                  actionLabel: stepDish ? 'Manage Menu' : 'Add Dish',
                  onAction: () => {
                    setTab('menu');
                    if (!stepDish) openAddMenu();
                  },
                },
                {
                  done: stepGps,
                  title: 'Set restaurant GPS location',
                  desc: 'Enable Dine-in geofence & configure delivery charge.',
                  actionLabel: stepGps ? 'Edit Settings' : 'Set GPS',
                  onAction: () => setTab('settings'),
                },
                {
                  done: stepQr,
                  title: 'Print your Table QR code',
                  desc: 'Download or print QR codes for tables or packaging.',
                  actionLabel: stepQr ? 'View QR' : 'Open QR',
                  onAction: openQrModal,
                },
              ];

              return (
                <div className="rounded-2xl border border-orange-200 bg-gradient-to-br from-orange-50 via-white to-amber-50 p-5 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-orange-600 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                          <Sparkles className="h-3 w-3" /> Quick Setup
                        </span>
                        <span className="text-xs font-bold text-slate-600">
                          {doneCount} of 3 completed
                        </span>
                      </div>
                      <h2 className="mt-1.5 text-base font-extrabold text-slate-900">
                        {allDone
                          ? 'Your restaurant is ready to accept orders! 🎉'
                          : 'Complete these 3 steps to go live'}
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={dismissChecklist}
                      className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>

                  {/* Progress bar */}
                  <div className="mb-4 h-2 w-full overflow-hidden rounded-full bg-orange-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-orange-500 to-emerald-500 transition-all duration-500"
                      style={{ width: `${(doneCount / 3) * 100}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {steps.map((s, i) => (
                      <div
                        key={s.title}
                        className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                          s.done
                            ? 'border-emerald-200 bg-emerald-50/60'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${
                              s.done
                                ? 'bg-emerald-600 text-white'
                                : 'bg-orange-100 text-orange-700'
                            }`}
                          >
                            {s.done ? '✓' : i + 1}
                          </span>
                          <div>
                            <p
                              className={`text-sm font-bold ${
                                s.done ? 'text-emerald-900 line-through' : 'text-slate-900'
                              }`}
                            >
                              {s.title}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">{s.desc}</p>
                          </div>
                        </div>
                        <Button
                          variant={s.done ? 'secondary' : 'primary'}
                          size="sm"
                          onClick={s.onAction}
                          className="w-full"
                        >
                          {s.actionLabel}
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <span>Today's Orders</span>
                  <ShoppingBag className="h-4 w-4 text-orange-500" />
                </div>
                <p className="mt-2 text-3xl font-extrabold text-slate-900">{stats.todaysCount}</p>
                <p className="mt-1 text-xs text-slate-500">
                  Revenue today: {formatCurrency(stats.todaysRevenue, symbol)}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <span>Total Revenue</span>
                  <TrendingUp className="h-4 w-4 text-emerald-500" />
                </div>
                <p className="mt-2 text-3xl font-extrabold text-emerald-600">
                  {formatCurrency(stats.totalRevenue, symbol)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Across {orders.length} total orders
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <span>Pending Orders</span>
                  <Clock className="h-4 w-4 text-amber-500" />
                </div>
                <p className="mt-2 text-3xl font-extrabold text-amber-600">{stats.pendingOrders}</p>
                <p className="mt-1 text-xs text-slate-500">
                  Received, preparing, or ready
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Recent Orders</h2>
                  <p className="text-xs text-slate-500">Synced live from Supabase Realtime</p>
                </div>

                {proUnlocked ? (
                  <Button variant="secondary" size="sm" onClick={exportOrdersCsv}>
                    <Download className="h-4 w-4" /> Export Orders CSV
                  </Button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setTab('crm')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
                  >
                    <Lock className="h-3.5 w-3.5" /> Export CSV (Pro)
                  </button>
                )}
              </div>

              {orders.length === 0 ? (
                <div className="p-12 text-center text-sm text-slate-500">
                  No orders yet. Share your QR menu link to receive your first order!
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3">Order</th>
                        <th className="px-4 py-3">Customer</th>
                        <th className="px-4 py-3">Type</th>
                        <th className="px-4 py-3">Items</th>
                        <th className="px-4 py-3">Total</th>
                        <th className="px-4 py-3">Payment</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Print</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {orders.map((order) => (
                        <tr key={order.id} className="hover:bg-slate-50/60">
                          <td className="px-4 py-3">
                            <Link
                              to={`/${restaurant.slug}/track/${order.order_number}`}
                              target="_blank"
                              className="font-mono text-xs font-bold text-orange-600 hover:underline"
                            >
                              {order.order_number}
                            </Link>
                            <p className="text-[11px] text-slate-400">
                              {formatDateTime(order.created_at)}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">{order.customer_name}</p>
                            <p className="text-xs text-slate-500">{order.customer_phone}</p>
                          </td>
                          <td className="px-4 py-3">
                            {order.order_type === 'dine_in' && (
                              <Badge tone="orange">Dine-in #{order.table_number}</Badge>
                            )}
                            {order.order_type === 'takeaway' && <Badge tone="sky">Takeaway</Badge>}
                            {order.order_type === 'delivery' && (
                              <div>
                                <Badge tone="violet">Delivery</Badge>
                                <p className="mt-0.5 text-[11px] text-slate-500 max-w-[180px] truncate">
                                  {order.delivery_address}
                                </p>
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600 max-w-xs">
                            {(order.items ?? []).map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                          </td>
                          <td className="px-4 py-3 font-bold text-slate-900">
                            {formatCurrency(order.total_amount, symbol)}
                            {Number(order.discount_amount) > 0 && order.coupon_code && (
                              <p className="text-[10px] font-semibold text-emerald-700">
                                {order.coupon_code} (-{formatCurrency(order.discount_amount, symbol)})
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => void toggleOrderPaid(order)}
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                                order.payment_status === 'paid'
                                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100'
                                  : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100'
                              }`}
                              title="Click to toggle Paid / Unpaid"
                            >
                              {order.payment_status === 'paid' ? '✓ PAID' : 'UNPAID'} ·{' '}
                              {(order.payment_method || 'cod').toUpperCase()}
                            </button>
                            {order.payment_utr && (
                              <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                                UTR: {order.payment_utr}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <select
                              value={order.status}
                              onChange={(e) =>
                                void updateOrderStatus(order.id, e.target.value as OrderStatus)
                              }
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold capitalize focus:border-orange-500 focus:outline-none"
                            >
                              <option value="received">Received</option>
                              <option value="preparing">Preparing</option>
                              <option value="ready">Ready</option>
                              <option value="served">Served</option>
                            </select>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex gap-1">
                              <button
                                type="button"
                                onClick={() => printOrderReceipt(restaurant, order, 'kot')}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                                title="Print Kitchen Order Ticket"
                              >
                                <Printer className="h-3 w-3" /> KOT
                              </button>
                              <button
                                type="button"
                                onClick={() => printOrderReceipt(restaurant, order, 'bill')}
                                className="inline-flex items-center gap-1 rounded-lg border border-orange-200 bg-orange-50 px-2 py-1 text-[11px] font-bold text-orange-700 hover:bg-orange-100 cursor-pointer"
                                title="Print Customer Bill"
                              >
                                <Printer className="h-3 w-3" /> Bill
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= MENU CRUD ================= */}
        {tab === 'menu' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Menu Management</h2>
                <p className="text-xs text-slate-500">
                  Add, edit, delete dishes, and toggle stock live on customer phones.
                </p>
              </div>
              <Button variant="primary" onClick={openAddMenu}>
                <Plus className="h-4 w-4" /> Add Menu Item
              </Button>
            </div>

            {/* Smart Menu Insights Panel (100% Free • Computed from live orders) */}
            {menuItems.length > 0 &&
              (() => {
                const insights = computeAdminMenuInsights(menuItems, orders);
                return (
                  <div className="rounded-2xl border border-orange-200 bg-gradient-to-br from-orange-50/80 via-white to-amber-50/50 p-4 sm:p-5 space-y-4 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-600 text-white">
                          <Sparkles className="h-4 w-4" />
                        </span>
                        <div>
                          <h3 className="text-sm font-extrabold text-slate-900">
                            Smart Menu Insights
                          </h3>
                          <p className="text-[11px] text-slate-500">
                            Free live recommendations from {insights.totalOrdersAnalyzed} order
                            {insights.totalOrdersAnalyzed === 1 ? '' : 's'} (zero paid API)
                          </p>
                        </div>
                      </div>
                      <Badge tone="emerald">Auto-Active on Menu &amp; Cart</Badge>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {/* Top Bestsellers */}
                      <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
                        <p className="text-[11px] font-extrabold uppercase tracking-wide text-orange-700">
                          Top Bestsellers
                        </p>
                        {insights.topSellers.length === 0 ? (
                          <p className="text-xs text-slate-400">
                            Waiting for your first orders to rank bestsellers.
                          </p>
                        ) : (
                          <ul className="space-y-1.5">
                            {insights.topSellers.map(({ item, qty, revenue }, idx) => (
                              <li
                                key={item.id}
                                className="flex items-center justify-between gap-2 text-xs"
                              >
                                <span className="font-semibold text-slate-800 truncate">
                                  #{idx + 1} {item.name}
                                </span>
                                <span className="shrink-0 font-bold text-emerald-700">
                                  {qty}× · {formatCurrency(revenue, symbol)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      {/* Best Combo / Bought Together */}
                      <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
                        <p className="text-[11px] font-extrabold uppercase tracking-wide text-violet-700">
                          Combo Suggestion
                        </p>
                        {insights.bestCombo ? (
                          <div className="space-y-1">
                            <p className="text-xs font-bold text-slate-900">
                              {insights.bestCombo.itemA.name} + {insights.bestCombo.itemB.name}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Ordered together <strong>{insights.bestCombo.pairCount}×</strong> —
                              promote this pair or discount it with a coupon!
                            </p>
                          </div>
                        ) : (
                          <p className="text-xs text-slate-400">
                            When customers order 2+ dishes together, top combo ideas show up here.
                          </p>
                        )}
                      </div>

                      {/* Slow-Moving / 0 Orders */}
                      <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2">
                        <p className="text-[11px] font-extrabold uppercase tracking-wide text-amber-700">
                          Needs Attention (0 Orders)
                        </p>
                        {insights.slowMovers.length === 0 ? (
                          <p className="text-xs text-emerald-700 font-semibold">
                            Every available dish has received orders!
                          </p>
                        ) : (
                          <ul className="space-y-1">
                            {insights.slowMovers.map((item) => (
                              <li
                                key={item.id}
                                className="flex items-center justify-between gap-2 text-xs"
                              >
                                <span className="truncate text-slate-700">{item.name}</span>
                                <button
                                  type="button"
                                  onClick={() => openEditMenu(item)}
                                  className="shrink-0 text-[10px] font-bold text-orange-600 hover:underline cursor-pointer"
                                >
                                  Edit
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>

                    {insights.tips.length > 0 && (
                      <div className="rounded-xl bg-white/90 border border-orange-100 px-3.5 py-2.5 space-y-1">
                        {insights.tips.map((tip, i) => (
                          <p key={i} className="text-[11px] text-slate-700">
                            💡 {tip}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

            {menuItems.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
                <UtensilsCrossed className="mx-auto h-10 w-10 text-slate-300" />
                <p className="mt-3 font-semibold text-slate-800">No menu items yet</p>
                <Button variant="primary" size="sm" className="mt-4" onClick={openAddMenu}>
                  <Plus className="h-4 w-4" /> Add Your First Dish
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {menuItems.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-2xl border bg-white p-4 shadow-xs flex flex-col justify-between gap-3 ${
                      item.is_available ? 'border-slate-200' : 'border-slate-200 bg-slate-50 opacity-75'
                    }`}
                  >
                    <div className="flex gap-3">
                      {item.image_url && (
                        <img
                          src={item.image_url}
                          alt={item.name}
                          className="h-20 w-20 rounded-xl object-cover shrink-0 bg-slate-100"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`h-2.5 w-2.5 rounded-full ${
                              item.is_veg ? 'bg-emerald-600' : 'bg-rose-600'
                            }`}
                          />
                          <span className="text-[11px] font-semibold uppercase text-slate-400">
                            {item.category}
                          </span>
                        </div>
                        <h3 className="mt-0.5 font-bold text-slate-900 truncate">{item.name}</h3>
                        <p className="text-sm font-extrabold text-orange-600">
                          {formatCurrency(item.price, symbol)}
                        </p>
                        {item.description && (
                          <p className="mt-1 text-xs text-slate-500 line-clamp-2">
                            {item.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-100 pt-3 gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => void toggleStock(item)}
                          className={`rounded-full px-3 py-1 text-xs font-bold transition-colors cursor-pointer ${
                            item.is_available
                              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100'
                              : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100'
                          }`}
                        >
                          {item.is_available ? '● In Stock' : '○ Out of Stock'}
                        </button>
                        {item.stock_quantity !== null && item.stock_quantity !== undefined && (
                          <>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                item.stock_quantity <= 0
                                  ? 'bg-rose-100 text-rose-700'
                                  : item.stock_quantity <= 5
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {item.stock_quantity <= 0 ? '0 left' : `${item.stock_quantity} left`}
                            </span>
                            <button
                              type="button"
                              onClick={() => void refillStock(item, 5)}
                              className="rounded-full bg-orange-50 px-2 py-0.5 text-[10px] font-bold text-orange-700 ring-1 ring-orange-200 hover:bg-orange-100 cursor-pointer"
                              title="Add 5 to daily stock"
                            >
                              +5
                            </button>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openEditMenu(item)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-rose-600 hover:bg-rose-50"
                          onClick={() => void deleteMenuItem(item)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================= COUPONS ================= */}
        {tab === 'coupons' && (
          <div className="space-y-6">
            <form
              onSubmit={(e) => void createCoupon(e)}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
            >
              <div>
                <h2 className="text-base font-bold text-slate-900">Create Discount Coupon</h2>
                <p className="text-xs text-slate-500">
                  Share promo codes like <code>FIRST15</code> or <code>WELCOME50</code> in your WhatsApp CRM offers!
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="lg:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Coupon Code *
                  </label>
                  <input
                    type="text"
                    required
                    value={couponForm.code}
                    onChange={(e) =>
                      setCouponForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))
                    }
                    placeholder="FIRST15"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm uppercase focus:border-orange-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Type</label>
                  <select
                    value={couponForm.discount_type}
                    onChange={(e) =>
                      setCouponForm((f) => ({
                        ...f,
                        discount_type: e.target.value as DiscountType,
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold focus:border-orange-500 focus:outline-none"
                  >
                    <option value="percent">% Percent</option>
                    <option value="fixed">{symbol} Flat Off</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Value {couponForm.discount_type === 'percent' ? '(%)' : `(${symbol})`} *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={couponForm.discount_value}
                    onChange={(e) =>
                      setCouponForm((f) => ({ ...f, discount_value: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Min Order ({symbol})
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={couponForm.min_order_amount}
                    onChange={(e) =>
                      setCouponForm((f) => ({ ...f, min_order_amount: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Max Off ({symbol})
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={couponForm.max_discount}
                    onChange={(e) =>
                      setCouponForm((f) => ({ ...f, max_discount: e.target.value }))
                    }
                    placeholder="Optional"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Expiry Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={couponForm.expires_at}
                    onChange={(e) =>
                      setCouponForm((f) => ({ ...f, expires_at: e.target.value }))
                    }
                    className="rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-orange-500 focus:outline-none"
                  />
                </div>
                <Button type="submit" variant="primary" loading={savingCoupon}>
                  <Plus className="h-4 w-4" /> Create Coupon
                </Button>
              </div>
            </form>

            <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
              <div className="border-b border-slate-200 px-5 py-4">
                <h2 className="text-base font-bold text-slate-900">
                  Your Coupons ({coupons.length})
                </h2>
              </div>
              {coupons.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  No coupons yet. Create your first promo code above!
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3">Code</th>
                        <th className="px-4 py-3">Discount</th>
                        <th className="px-4 py-3">Min Order</th>
                        <th className="px-4 py-3">Used</th>
                        <th className="px-4 py-3">Expiry</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Delete</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {coupons.map((c) => (
                        <tr key={c.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-mono text-sm font-extrabold text-orange-600">
                            {c.code}
                          </td>
                          <td className="px-4 py-3 font-bold text-slate-900">
                            {c.discount_type === 'percent'
                              ? `${c.discount_value}% OFF`
                              : `${formatCurrency(c.discount_value, symbol)} OFF`}
                            {c.max_discount ? (
                              <span className="ml-1 text-[11px] font-medium text-slate-500">
                                (max {formatCurrency(c.max_discount, symbol)})
                              </span>
                            ) : null}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            {Number(c.min_order_amount) > 0
                              ? formatCurrency(c.min_order_amount, symbol)
                              : 'None'}
                          </td>
                          <td className="px-4 py-3 font-bold text-slate-900">{c.used_count}×</td>
                          <td className="px-4 py-3 text-xs text-slate-500">
                            {formatDateOnly(c.expires_at)}
                          </td>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => void toggleCouponActive(c)}
                              className={`rounded-full px-3 py-1 text-[11px] font-bold cursor-pointer ${
                                c.is_active
                                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                  : 'bg-slate-100 text-slate-500 ring-1 ring-slate-200'
                              }`}
                            >
                              {c.is_active ? '● Active' : '○ Off'}
                            </button>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-rose-600 hover:bg-rose-50"
                              onClick={() => void deleteCoupon(c)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= PRO REPEAT CUSTOMERS CRM ================= */}
        {tab === 'crm' && (
          <div className="space-y-4">
            {!proUnlocked ? (
              <ProLockOverlay
                restaurant={restaurant}
                featureName="Repeat Customers CRM, WhatsApp Sender & CSV Exports"
                description="Automatically aggregate every customer by phone number, view total orders & spend, launch pre-filled manual WhatsApp promo messages with one click (zero API cost), and download Orders & Customers CSV reports."
              />
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Repeat Customers CRM ({customers.length})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Aggregated automatically by phone number • Manual wa.me click-to-chat (no paid API)
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <input
                      type="search"
                      value={crmSearch}
                      onChange={(e) => setCrmSearch(e.target.value)}
                      placeholder="Search name or phone..."
                      className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
                    />
                    <Button variant="secondary" size="sm" onClick={exportCustomersCsv}>
                      <Download className="h-4 w-4" /> Export Customers CSV
                    </Button>
                  </div>
                </div>

                {filteredCustomers.length === 0 ? (
                  <div className="p-12 text-center text-sm text-slate-500">
                    No customer records match yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 border-b border-slate-200">
                        <tr>
                          <th className="px-4 py-3">Customer Name</th>
                          <th className="px-4 py-3">Phone</th>
                          <th className="px-4 py-3">Total Orders</th>
                          <th className="px-4 py-3">Total Spent</th>
                          <th className="px-4 py-3">Last Order Date</th>
                          <th className="px-4 py-3 text-right">Manual WhatsApp</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredCustomers.map((cust) => {
                          const waUrl = buildWhatsAppUrl(
                            cust.customer_phone,
                            restaurant.whatsapp_template ||
                              'Hi {name}, thank you for ordering from {restaurant}!',
                            {
                              name: cust.customer_name,
                              restaurant: restaurant.name,
                              total: formatCurrency(cust.total_spent, symbol),
                              orders: cust.total_orders,
                            }
                          );
                          return (
                            <tr key={cust.customer_phone} className="hover:bg-slate-50/70">
                              <td className="px-4 py-3 font-semibold text-slate-900">
                                {cust.customer_name}
                                {cust.total_orders >= 3 && (
                                  <Badge tone="amber" className="ml-2">
                                    VIP
                                  </Badge>
                                )}
                              </td>
                              <td className="px-4 py-3 font-mono text-xs text-slate-600">
                                {cust.customer_phone}
                              </td>
                              <td className="px-4 py-3 font-bold text-slate-900">
                                {cust.total_orders}
                              </td>
                              <td className="px-4 py-3 font-bold text-emerald-700">
                                {formatCurrency(cust.total_spent, symbol)}
                              </td>
                              <td className="px-4 py-3 text-xs text-slate-500">
                                {formatDateTime(cust.last_order_date)}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <a
                                  href={waUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition-colors"
                                >
                                  <MessageCircle className="h-4 w-4" /> WhatsApp
                                </a>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ================= SETTINGS ================= */}
        {tab === 'settings' && (
          <form
            onSubmit={(e) => void saveSettings(e)}
            className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-6"
          >
            <div>
              <h2 className="text-lg font-bold text-slate-900">Restaurant Settings</h2>
              <p className="text-xs text-slate-500">
                Configure service types, live open/closed status, geofence GPS, delivery charges, and WhatsApp settings.
              </p>
            </div>

            {/* Service Modes & Live Open Status */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    Service Types (Cloud Kitchen / Café / Restaurant)
                  </p>
                  <p className="text-xs text-slate-500">
                    Choose which order options appear on your menu — affects only your restaurant.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsForm.is_open}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, is_open: e.target.checked }))
                    }
                    className="h-4 w-4 accent-emerald-600"
                  />
                  <span className={settingsForm.is_open ? 'text-emerald-700' : 'text-rose-700'}>
                    {settingsForm.is_open ? 'Currently OPEN' : 'Currently CLOSED'}
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <label
                  className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-bold cursor-pointer transition-colors ${
                    settingsForm.enable_dine_in
                      ? 'border-orange-400 bg-orange-50 text-orange-900'
                      : 'border-slate-200 bg-white text-slate-500'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={settingsForm.enable_dine_in}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, enable_dine_in: e.target.checked }))
                    }
                    className="h-4 w-4 accent-orange-600"
                  />
                  Dine-in (Table)
                </label>

                <label
                  className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-bold cursor-pointer transition-colors ${
                    settingsForm.enable_takeaway
                      ? 'border-sky-400 bg-sky-50 text-sky-900'
                      : 'border-slate-200 bg-white text-slate-500'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={settingsForm.enable_takeaway}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, enable_takeaway: e.target.checked }))
                    }
                    className="h-4 w-4 accent-sky-600"
                  />
                  Takeaway
                </label>

                <label
                  className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-bold cursor-pointer transition-colors ${
                    settingsForm.enable_delivery
                      ? 'border-violet-400 bg-violet-50 text-violet-900'
                      : 'border-slate-200 bg-white text-slate-500'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={settingsForm.enable_delivery}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, enable_delivery: e.target.checked }))
                    }
                    className="h-4 w-4 accent-violet-600"
                  />
                  Delivery
                </label>

                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">
                    Est. Prep Time (min)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={240}
                    value={settingsForm.prep_time_minutes}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, prep_time_minutes: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold focus:border-orange-500 focus:outline-none"
                  />
                </div>
              </div>
              <p className="text-[11px] text-slate-500">
                💡 Cloud Kitchen tip: uncheck <strong>Dine-in</strong> to hide table numbers &amp; GPS check while keeping Takeaway &amp; Delivery active.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Restaurant Name
                </label>
                <input
                  type="text"
                  required
                  value={settingsForm.name}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, name: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Latitude (Dine-in Geofence)
                </label>
                <input
                  type="number"
                  step="any"
                  value={settingsForm.latitude}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, latitude: e.target.value }))}
                  placeholder="e.g. 12.9716"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Longitude (Dine-in Geofence)
                </label>
                <input
                  type="number"
                  step="any"
                  value={settingsForm.longitude}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, longitude: e.target.value }))}
                  placeholder="e.g. 77.5946"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
                />
              </div>

              <div className="sm:col-span-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={locating}
                  onClick={() => void captureCurrentCoords()}
                >
                  <MapPin className="h-4 w-4 text-orange-600" /> Use My Current Restaurant GPS
                </Button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Allowed Geofence Radius (meters)
                </label>
                <input
                  type="number"
                  min={10}
                  max={50000}
                  value={settingsForm.allowed_radius_meters}
                  onChange={(e) =>
                    setSettingsForm((s) => ({ ...s, allowed_radius_meters: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Delivery Charge
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={settingsForm.delivery_charge}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, delivery_charge: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Symbol
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    value={settingsForm.currency_symbol}
                    onChange={(e) =>
                      setSettingsForm((s) => ({ ...s, currency_symbol: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-center focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
                  />
                </div>
              </div>

              <div className="sm:col-span-2 rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-indigo-600" />
                  <p className="text-xs font-bold text-indigo-950">
                    Direct Customer UPI QR Payments (0% Gateway Fee)
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Restaurant UPI ID
                    </label>
                    <input
                      type="text"
                      value={settingsForm.upi_id}
                      onChange={(e) =>
                        setSettingsForm((s) => ({ ...s, upi_id: e.target.value }))
                      }
                      placeholder="e.g. mycafe@okaxis or 9876543210@ybl"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                    />
                    <p className="mt-1 text-[11px] text-slate-500">
                      Leave blank for Cash / Pay at Counter only. Customers pay straight to your bank!
                    </p>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      UPI Payee Name (Optional)
                    </label>
                    <input
                      type="text"
                      value={settingsForm.upi_payee_name}
                      onChange={(e) =>
                        setSettingsForm((s) => ({ ...s, upi_payee_name: e.target.value }))
                      }
                      placeholder={settingsForm.name || 'Restaurant Name'}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                    />
                  </div>
                </div>
              </div>

              <div className="sm:col-span-2 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <MessageCircle className="h-4 w-4 text-emerald-600" />
                  <p className="text-xs font-bold text-emerald-950">
                    Direct WhatsApp Ordering (Zero Paid API)
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Order Receiving WhatsApp Number
                    </label>
                    <input
                      type="tel"
                      value={settingsForm.order_whatsapp_number}
                      onChange={(e) =>
                        setSettingsForm((s) => ({ ...s, order_whatsapp_number: e.target.value }))
                      }
                      placeholder="e.g. 919876543210"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
                    />
                    <p className="mt-1 text-[11px] text-slate-500">
                      Include country code (e.g. <code>91</code> for India). Leave blank to disable WhatsApp orders.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Checkout Order Mode
                    </label>
                    <select
                      value={settingsForm.order_mode}
                      onChange={(e) =>
                        setSettingsForm((s) => ({
                          ...s,
                          order_mode: e.target.value as 'kds' | 'whatsapp' | 'both',
                        }))
                      }
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
                    >
                      <option value="both">Both (KDS Tracker + WhatsApp Button)</option>
                      <option value="kds">Live KDS / Tracker Only</option>
                      <option value="whatsapp">WhatsApp Order Only (also saves in KDS)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Kitchen Staff 4-digit PIN */}
              <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-900 p-4 text-white space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-orange-400" />
                    <p className="text-xs font-bold">
                      Kitchen Staff 4-Digit PIN (Share KDS without Owner Password)
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      kitchenPinEnabled
                        ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {kitchenPinEnabled ? '● PIN Active' : '○ Not Set'}
                  </span>
                </div>

                <p className="text-[11px] text-slate-300">
                  Chefs open the KDS link below and enter this 4-digit PIN — they can view tickets,
                  update status &amp; mark Paid, without seeing your Admin panel or revenue.
                  (Auto-locks for 15 min after 5 wrong tries.)
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    pattern="[0-9]*"
                    value={kitchenPinInput}
                    onChange={(e) =>
                      setKitchenPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))
                    }
                    placeholder={kitchenPinEnabled ? 'New 4-digit PIN' : 'Set 4-digit PIN'}
                    className="w-40 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 font-mono text-sm tracking-[0.25em] text-white placeholder:tracking-normal placeholder:text-slate-400 focus:border-orange-500 focus:outline-none"
                  />
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    loading={savingKitchenPin}
                    disabled={kitchenPinInput.length !== 4}
                    onClick={() => void saveKitchenPin(kitchenPinInput)}
                  >
                    {kitchenPinEnabled ? 'Update PIN' : 'Enable PIN'}
                  </Button>
                  {kitchenPinEnabled && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={savingKitchenPin}
                      onClick={() => void saveKitchenPin('')}
                    >
                      Disable PIN
                    </Button>
                  )}
                  <button
                    type="button"
                    onClick={() => void copyKdsLink()}
                    className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {copiedKdsLink ? 'Copied!' : 'Copy KDS Link'}
                  </button>
                </div>
              </div>

              {/* Google Review Popup Link */}
              <div className="sm:col-span-2 rounded-xl border border-amber-200 bg-amber-50/60 p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <Star className="h-4 w-4 text-amber-500 fill-amber-400" />
                  <p className="text-xs font-bold text-amber-950">
                    Google Review Pop-up (Auto-shown when order is Served)
                  </p>
                </div>
                <input
                  type="url"
                  value={settingsForm.google_review_url}
                  onChange={(e) =>
                    setSettingsForm((s) => ({ ...s, google_review_url: e.target.value }))
                  }
                  placeholder="https://g.page/r/your-cafe-review-link/review"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
                />
                <p className="text-[11px] text-slate-600">
                  Paste your Google Business Profile &ldquo;Ask for reviews&rdquo; link. Leave blank to disable the pop-up.
                </p>
              </div>

              <div className="sm:col-span-2 space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Default WhatsApp Promo Template
                </label>
                <textarea
                  rows={3}
                  value={settingsForm.whatsapp_template}
                  onChange={(e) =>
                    setSettingsForm((s) => ({ ...s, whatsapp_template: e.target.value }))
                  }
                  placeholder="Hi {name}, thank you for ordering from {restaurant}!"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
                />
                <p className="text-[11px] text-slate-500">
                  Dynamic placeholders: <code>{'{name}'}</code>, <code>{'{restaurant}'}</code>,{' '}
                  <code>{'{orders}'}</code>, <code>{'{total}'}</code>
                </p>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                  <span className="font-bold">Live Preview: </span>
                  {settingsForm.whatsapp_template
                    .replace(/\{name\}/gi, 'Priya')
                    .replace(/\{restaurant\}/gi, settingsForm.name || restaurant.name)
                    .replace(/\{orders\}/gi, '4')
                    .replace(/\{total\}/gi, `${settingsForm.currency_symbol}1,480`)}
                </div>
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-100 pt-4">
              <Button type="submit" variant="primary" size="lg" loading={savingSettings}>
                Save Settings
              </Button>
            </div>
          </form>
        )}
      </main>

      {/* Menu Add/Edit Modal */}
      <Modal
        open={menuModalOpen}
        onClose={() => setMenuModalOpen(false)}
        title={menuForm.id ? 'Edit Menu Item' : 'Add Menu Item'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={(e) => void saveMenuItem(e)} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Dish Name *</label>
              <input
                type="text"
                required
                value={menuForm.name}
                onChange={(e) => setMenuForm((f) => ({ ...f, name: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category *</label>
              <input
                type="text"
                required
                value={menuForm.category}
                onChange={(e) => setMenuForm((f) => ({ ...f, category: e.target.value }))}
                placeholder="Starters, Main Course, Drinks..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Price ({symbol}) *
              </label>
              <input
                type="number"
                required
                min={0}
                step="0.01"
                value={menuForm.price}
                onChange={(e) => setMenuForm((f) => ({ ...f, price: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Daily Stock Qty (blank = Unlimited)
              </label>
              <input
                type="number"
                min={0}
                step={1}
                value={menuForm.stock_quantity_text}
                onChange={(e) =>
                  setMenuForm((f) => ({ ...f, stock_quantity_text: e.target.value }))
                }
                placeholder="e.g. 20 (auto SOLD OUT at 0)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
              />
            </div>
            <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-slate-800">Dish Photo</p>
                  <p className="text-[10px] text-slate-500">
                    Upload directly from phone/PC (auto-compressed WebP, max 1 MB) or paste a URL.
                  </p>
                </div>

                <label
                  className={`inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-orange-700 transition-colors cursor-pointer ${
                    uploadingImage ? 'opacity-60 pointer-events-none' : ''
                  }`}
                >
                  {uploadingImage ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Compressing &amp; Uploading...
                    </>
                  ) : (
                    <>
                      <Upload className="h-3.5 w-3.5" /> Upload Photo
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handlePhotoUpload(e)}
                    className="sr-only"
                  />
                </label>
              </div>

              {uploadError && (
                <p className="text-[11px] font-medium text-rose-600">{uploadError}</p>
              )}

              <div className="flex items-center gap-3">
                {menuForm.image_url && (
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <img
                      src={menuForm.image_url}
                      alt="Dish preview"
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setMenuForm((f) => ({ ...f, image_url: '' }))}
                      aria-label="Remove photo"
                      className="absolute right-0.5 top-0.5 rounded-full bg-slate-900/75 p-0.5 text-white hover:bg-rose-600 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                )}
                <input
                  type="url"
                  value={menuForm.image_url}
                  onChange={(e) => setMenuForm((f) => ({ ...f, image_url: e.target.value }))}
                  placeholder="Or paste Image URL (https://...)"
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={menuForm.description}
              onChange={(e) => setMenuForm((f) => ({ ...f, description: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-3">
            <p className="text-xs font-bold text-slate-800">Customization Options (JSONB)</p>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Add-ons (format: Name:Price, comma-separated)
              </label>
              <input
                type="text"
                value={menuForm.add_ons_text}
                onChange={(e) => setMenuForm((f) => ({ ...f, add_ons_text: e.target.value }))}
                placeholder="Extra Cheese:50, Mint Chutney:25"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Removable Ingredients (comma-separated)
              </label>
              <input
                type="text"
                value={menuForm.removables_text}
                onChange={(e) => setMenuForm((f) => ({ ...f, removables_text: e.target.value }))}
                placeholder="Onions, Cilantro, Ice"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Spice Levels (comma-separated)
              </label>
              <input
                type="text"
                value={menuForm.spice_levels_text}
                onChange={(e) =>
                  setMenuForm((f) => ({ ...f, spice_levels_text: e.target.value }))
                }
                placeholder="Mild, Medium, Hot, Extra Hot"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
              />
            </div>
          </div>

          <div className="flex items-center gap-6">
            <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={menuForm.is_veg}
                onChange={(e) => setMenuForm((f) => ({ ...f, is_veg: e.target.checked }))}
                className="h-4 w-4 rounded accent-emerald-600"
              />
              Vegetarian
            </label>
            <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={menuForm.is_available}
                onChange={(e) => setMenuForm((f) => ({ ...f, is_available: e.target.checked }))}
                className="h-4 w-4 rounded accent-orange-600"
              />
              In Stock
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="secondary" type="button" onClick={() => setMenuModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" loading={savingMenu}>
              {menuForm.id ? 'Save Changes' : 'Add Dish'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Printable QR & Share Kit Modal */}
      <RestaurantQRModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        slug={restaurant.slug}
        restaurantName={restaurant.name}
        enableDineIn={restaurant.enable_dine_in !== false}
        enableTakeaway={restaurant.enable_takeaway !== false}
        enableDelivery={restaurant.enable_delivery !== false}
      />
    </div>
  );
}
