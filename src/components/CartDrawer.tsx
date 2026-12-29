import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  MapPin,
  ShieldCheck,
  ShieldAlert,
  UtensilsCrossed,
  ShoppingBag,
  Bike,
  Minus,
  Plus,
  Trash2,
  Loader2,
  CheckCircle2,
  AlertCircle,
  MessageCircle,
  CreditCard,
  Smartphone,
  Tag,
  Sparkles,
} from 'lucide-react';
import type { MenuItem, OrderItem, OrderType, PaymentMethod, Restaurant } from '../types/database';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';
import { useCart } from '../contexts/CartContext';
import { supabase } from '../lib/supabase';
import { formatCurrency, generateOrderNumber } from '../lib/format';
import { buildOrderWhatsAppUrl } from '../lib/whatsapp';
import {
  getCartUpsellRecommendations,
  type MenuRecommendationsData,
} from '../lib/recommendations';
import {
  formatDistance,
  getCurrentPosition,
  haversineDistanceMeters,
  type Coordinates,
} from '../lib/haversine';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  restaurant: Restaurant;
  initialTable: string;
  initialOrderMode?: OrderType | null;
  menuItems?: MenuItem[];
  recommendations?: MenuRecommendationsData;
}

type GeoState = 'idle' | 'checking' | 'verified' | 'blocked' | 'error';

export function CartDrawer({
  open,
  onClose,
  restaurant,
  initialTable,
  initialOrderMode = null,
  menuItems = [],
  recommendations = { bestsellers: [], pairs: [] },
}: CartDrawerProps) {
  const navigate = useNavigate();
  const { items, subtotal, addItem, updateQuantity, removeItem, clearCart } = useCart();

  const resolveInitialOrderType = (): OrderType => {
    if (initialOrderMode === 'delivery' && restaurant.enable_delivery !== false) return 'delivery';
    if (initialOrderMode === 'takeaway' && restaurant.enable_takeaway !== false) return 'takeaway';
    if (
      (initialOrderMode === 'dine_in' || Boolean(initialTable)) &&
      restaurant.enable_dine_in !== false
    ) {
      return 'dine_in';
    }
    // No ?table= or ?mode= (e.g. Facebook / WhatsApp / general QR link):
    // Default to Delivery or Takeaway first so remote customers don't hit the 150m GPS lock!
    if (restaurant.enable_delivery !== false) return 'delivery';
    if (restaurant.enable_takeaway !== false) return 'takeaway';
    return 'dine_in';
  };

  const [orderType, setOrderType] = useState<OrderType>(resolveInitialOrderType);
  const [tableNumber, setTableNumber] = useState(initialTable);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [paymentUtr, setPaymentUtr] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number } | null>(
    null
  );
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponMsg, setCouponMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const restaurantUpiId = (restaurant.upi_id ?? '').trim();
  const hasRestaurantUpi = restaurantUpiId.length > 0;
  const restaurantPayee = (restaurant.upi_payee_name || restaurant.name).trim();

  const [geoState, setGeoState] = useState<GeoState>('idle');
  const [geoMessage, setGeoMessage] = useState('');
  const [coords, setCoords] = useState<Coordinates | null>(null);
  const [distanceM, setDistanceM] = useState<number | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitChannel, setSubmitChannel] = useState<'kds' | 'whatsapp'>('kds');
  const [formError, setFormError] = useState<string | null>(null);

  const hasWhatsAppOrder = Boolean(
    restaurant.order_whatsapp_number && restaurant.order_whatsapp_number.replace(/\D/g, '').length >= 8
  );
  const orderMode = restaurant.order_mode || 'both';
  const showKdsButton = orderMode === 'kds' || orderMode === 'both' || !hasWhatsAppOrder;
  const showWhatsAppButton = hasWhatsAppOrder && (orderMode === 'whatsapp' || orderMode === 'both');

  useEffect(() => {
    if (initialTable) {
      setTableNumber(initialTable);
    }
  }, [initialTable]);

  useEffect(() => {
    setOrderType(resolveInitialOrderType());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialOrderMode, initialTable]);

  // Clear stale geolocation errors when user changes order type
  useEffect(() => {
    setFormError(null);
  }, [orderType]);

  const hasGeofence =
    restaurant.latitude !== null &&
    restaurant.longitude !== null &&
    !Number.isNaN(Number(restaurant.latitude)) &&
    !Number.isNaN(Number(restaurant.longitude));

  const deliveryFee = orderType === 'delivery' ? Number(restaurant.delivery_charge || 0) : 0;
  const discountAmount = appliedCoupon ? Math.min(subtotal, appliedCoupon.discount) : 0;
  const grandTotal = Math.max(0, subtotal - discountAmount) + deliveryFee;
  const symbol = restaurant.currency_symbol || '₹';

  // Reset coupon if cart subtotal changes so discount stays accurate
  useEffect(() => {
    if (appliedCoupon && subtotal === 0) {
      setAppliedCoupon(null);
      setCouponMsg(null);
    }
  }, [subtotal, appliedCoupon]);

  const applyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setCouponLoading(true);
    setCouponMsg(null);
    try {
      const { data, error } = await supabase.rpc('validate_coupon', {
        p_restaurant_id: restaurant.id,
        p_code: code,
        p_subtotal: subtotal,
      });
      if (error) {
        setCouponMsg({ type: 'err', text: error.message });
        setAppliedCoupon(null);
      } else {
        const row = Array.isArray(data) ? data[0] : data;
        if (row?.valid) {
          setAppliedCoupon({ code: row.code, discount: Number(row.discount_amount) || 0 });
          setCouponMsg({
            type: 'ok',
            text: `Saved ${formatCurrency(Number(row.discount_amount) || 0, symbol)} with ${row.code}!`,
          });
        } else {
          setAppliedCoupon(null);
          setCouponMsg({ type: 'err', text: row?.message ?? 'Invalid coupon code.' });
        }
      }
    } finally {
      setCouponLoading(false);
    }
  };

  const verifyLocation = async () => {
    setGeoState('checking');
    setGeoMessage('Requesting GPS location...');
    setFormError(null);
    try {
      const pos = await getCurrentPosition();
      setCoords(pos);

      if (!hasGeofence) {
        setDistanceM(null);
        setGeoState('verified');
        setGeoMessage('Location captured (no restaurant geofence configured).');
        return;
      }

      const dist = haversineDistanceMeters(
        pos.latitude,
        pos.longitude,
        Number(restaurant.latitude),
        Number(restaurant.longitude)
      );
      setDistanceM(dist);

      if (dist <= restaurant.allowed_radius_meters) {
        setGeoState('verified');
        setGeoMessage(
          `Verified! You are ${formatDistance(dist)} away (within ${restaurant.allowed_radius_meters} m limit).`
        );
      } else {
        setGeoState('blocked');
        setGeoMessage(
          `Outside restaurant radius: you are ${formatDistance(dist)} away. Dine-in orders must be within ${restaurant.allowed_radius_meters} m to block fake orders. Switch to Takeaway or Delivery.`
        );
      }
    } catch (err) {
      setGeoState('error');
      setGeoMessage(err instanceof Error ? err.message : 'Unable to verify location.');
    }
  };

  const submitOrder = async (channel: 'kds' | 'whatsapp') => {
    setFormError(null);

    if (restaurant.is_open === false) {
      setFormError('This restaurant is currently closed and not accepting orders.');
      return;
    }

    if (items.length === 0) {
      setFormError('Your cart is empty.');
      return;
    }

    if (!customerName.trim()) {
      setFormError('Please enter your name.');
      return;
    }

    const cleanDigits = customerPhone.replace(/\D/g, '');
    if (cleanDigits.length < 8) {
      setFormError('Please enter a valid phone number.');
      return;
    }

    if (orderType === 'dine_in') {
      if (!tableNumber.trim()) {
        setFormError('Please enter your table number for Dine-in orders.');
        return;
      }
      if (hasGeofence && geoState !== 'verified') {
        setFormError(
          geoState === 'blocked'
            ? 'You are outside the restaurant geofence for Dine-in. Switch to Takeaway or Delivery.'
            : 'Please verify your location before placing a Dine-in order.'
        );
        return;
      }
    }

    if (orderType === 'delivery') {
      if (!deliveryAddress.trim() || !landmark.trim()) {
        setFormError('Both full Delivery Address and Landmark are required for Delivery orders.');
        return;
      }
    }

    setSubmitChannel(channel);
    setSubmitting(true);
    try {
      const orderNumber = generateOrderNumber();
      const orderItems: OrderItem[] = items.map((item) => ({
        menu_item_id: item.menu_item_id,
        name: item.name,
        base_price: item.base_price,
        unit_price: item.unit_price,
        quantity: item.quantity,
        total_price: item.unit_price * item.quantity,
        image_url: item.image_url,
        is_veg: item.is_veg,
        customization: item.customization,
      }));

      // Always save order in Supabase first (so KDS, Admin & CRM never miss an order)
      const { error } = await supabase.from('orders').insert({
        restaurant_id: restaurant.id,
        order_number: orderNumber,
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        order_type: orderType,
        table_number: orderType === 'dine_in' ? tableNumber.trim() : null,
        delivery_address: orderType === 'delivery' ? deliveryAddress.trim() : null,
        landmark: orderType === 'delivery' ? landmark.trim() : null,
        customer_lat: orderType === 'dine_in' ? coords?.latitude ?? null : null,
        customer_lng: orderType === 'dine_in' ? coords?.longitude ?? null : null,
        items: orderItems,
        subtotal,
        coupon_code: appliedCoupon?.code ?? null,
        discount_amount: discountAmount,
        delivery_fee: deliveryFee,
        total_amount: grandTotal,
        notes: orderNotes.trim() || null,
        status: 'received',
        payment_method: hasRestaurantUpi ? paymentMethod : 'cod',
        payment_utr: hasRestaurantUpi && paymentMethod === 'upi' ? paymentUtr.trim() || null : null,
      });

      if (error) {
        setFormError(error.message);
        setSubmitting(false);
        return;
      }

      const trackerUrl = `${window.location.origin}/${restaurant.slug}/track/${orderNumber}`;

      if (channel === 'whatsapp' && hasWhatsAppOrder) {
        const waUrl = buildOrderWhatsAppUrl(restaurant.order_whatsapp_number, {
          restaurantName: restaurant.name,
          orderNumber,
          orderType,
          tableNumber: orderType === 'dine_in' ? tableNumber.trim() : null,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          deliveryAddress: orderType === 'delivery' ? deliveryAddress.trim() : null,
          landmark: orderType === 'delivery' ? landmark.trim() : null,
          notes: orderNotes.trim() || null,
          items: orderItems,
          subtotal,
          discountAmount,
          couponCode: appliedCoupon?.code ?? null,
          deliveryFee,
          totalAmount: grandTotal,
          currencySymbol: symbol,
          trackerUrl,
        });
        window.open(waUrl, '_blank', 'noopener,noreferrer');
      }

      clearCart();
      onClose();
      navigate(`/${restaurant.slug}/track/${orderNumber}`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not place order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitOrder(orderMode === 'whatsapp' && hasWhatsAppOrder ? 'whatsapp' : 'kds');
  };

  const tabs: Array<{ id: OrderType; label: string; icon: typeof UtensilsCrossed }> = [
    ...(restaurant.enable_dine_in !== false
      ? [{ id: 'dine_in' as OrderType, label: 'Dine-in', icon: UtensilsCrossed }]
      : []),
    ...(restaurant.enable_takeaway !== false
      ? [{ id: 'takeaway' as OrderType, label: 'Takeaway', icon: ShoppingBag }]
      : []),
    ...(restaurant.enable_delivery !== false
      ? [{ id: 'delivery' as OrderType, label: 'Delivery', icon: Bike }]
      : []),
  ];

  // Auto-select first enabled order type if current one is disabled by the restaurant
  useEffect(() => {
    if (tabs.length > 0 && !tabs.some((t) => t.id === orderType)) {
      setOrderType(tabs[0].id);
    }
  }, [
    restaurant.enable_dine_in,
    restaurant.enable_takeaway,
    restaurant.enable_delivery,
    orderType,
  ]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Your Order & Checkout"
      subtitle={restaurant.name}
      maxWidth="max-w-xl"
    >
      {items.length === 0 ? (
        <div className="p-10 text-center">
          <ShoppingBag className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-base font-semibold text-slate-800">Your cart is empty</p>
          <p className="mt-1 text-sm text-slate-500">Add delicious dishes from the menu to get started.</p>
          <Button variant="secondary" className="mt-5" onClick={onClose}>
            Browse Menu
          </Button>
        </div>
      ) : (
        <form onSubmit={(e) => void handlePlaceOrder(e)} className="divide-y divide-slate-100">
          {/* Cart Items */}
          <div className="p-5 space-y-3 max-h-60 overflow-y-auto">
            {items.map((item) => (
              <div
                key={item.cart_key}
                className="flex items-start justify-between gap-3 rounded-xl bg-slate-50 p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 truncate">{item.name}</p>
                  <div className="mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5 text-[11px] text-slate-500">
                    {item.customization.spice_level && (
                      <span>Spice: {item.customization.spice_level}</span>
                    )}
                    {item.customization.add_ons.length > 0 && (
                      <span>
                        +{item.customization.add_ons.map((a) => a.name).join(', ')}
                      </span>
                    )}
                    {item.customization.removed_ingredients.length > 0 && (
                      <span className="text-rose-600">
                        No {item.customization.removed_ingredients.join(', ')}
                      </span>
                    )}
                  </div>
                  {item.customization.special_notes && (
                    <p className="mt-0.5 text-[11px] italic text-slate-500">
                      "{item.customization.special_notes}"
                    </p>
                  )}
                  <p className="mt-1 text-xs font-bold text-orange-600">
                    {formatCurrency(item.unit_price * item.quantity, symbol)}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.cart_key, -1)}
                      className="p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
                      aria-label="Decrease"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-6 text-center text-xs font-bold">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.cart_key, 1)}
                      className="p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
                      aria-label="Increase"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(item.cart_key)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                    aria-label="Remove item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Smart Upsell Recommendations ("Complete Your Meal") */}
          {(() => {
            const upsells = getCartUpsellRecommendations(
              menuItems,
              items.map((i) => i.menu_item_id),
              items,
              recommendations,
              3
            );
            if (upsells.length === 0) return null;
            return (
              <div className="bg-orange-50/50 px-5 py-3.5 space-y-2">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide text-orange-700">
                  <Sparkles className="h-3.5 w-3.5" /> Complete Your Meal
                </p>
                <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
                  {upsells.map(({ item, reason }) => (
                    <div
                      key={item.id}
                      className="shrink-0 w-44 rounded-xl border border-orange-200 bg-white p-2.5 flex flex-col justify-between gap-2"
                    >
                      <div>
                        <span className="inline-block rounded-full bg-orange-100 px-1.5 py-0.5 text-[9px] font-bold text-orange-700">
                          {reason}
                        </span>
                        <p className="mt-1 text-xs font-bold text-slate-900 line-clamp-1">
                          {item.name}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-extrabold text-slate-900">
                          {formatCurrency(item.price, symbol)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            addItem({
                              menu_item_id: item.id,
                              name: item.name,
                              base_price: Number(item.price),
                              unit_price: Number(item.price),
                              quantity: 1,
                              image_url: item.image_url,
                              is_veg: item.is_veg,
                              customization: {
                                add_ons: [],
                                removed_ingredients: [],
                              },
                            })
                          }
                          className="inline-flex items-center gap-0.5 rounded-lg bg-orange-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-orange-700 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" /> Add
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* Order Type Switcher */}
          <div className="p-5 space-y-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                Select Order Type
              </p>
              <div
                className={`grid gap-2 ${
                  tabs.length === 1
                    ? 'grid-cols-1'
                    : tabs.length === 2
                      ? 'grid-cols-2'
                      : 'grid-cols-3'
                }`}
              >
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  const active = orderType === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setOrderType(tab.id)}
                      className={`flex flex-col items-center gap-1 rounded-xl border py-3 px-2 text-xs font-semibold transition-all cursor-pointer ${
                        active
                          ? 'border-orange-600 bg-orange-50 text-orange-700 ring-1 ring-orange-600'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Conditional Section: DINE-IN */}
            {orderType === 'dine_in' && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Table Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={tableNumber}
                    onChange={(e) => setTableNumber(e.target.value)}
                    placeholder="e.g. 5"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
                  />
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      <MapPin className="h-4 w-4 text-orange-600 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          Dine-in Geofence Verification
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {hasGeofence
                            ? `Verify you are within ${restaurant.allowed_radius_meters} m of ${restaurant.name} to prevent fake orders.`
                            : 'Restaurant coordinates are not set yet — location verification is optional.'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {geoState === 'verified' && (
                    <div className="flex items-start gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800">
                      <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
                      <span>
                        {geoMessage}
                        {distanceM !== null && ` (${formatDistance(distanceM)})`}
                      </span>
                    </div>
                  )}

                  {(geoState === 'blocked' || geoState === 'error') && (
                    <div className="flex items-start gap-2 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800">
                      <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                      <span>{geoMessage}</span>
                    </div>
                  )}

                  <Button
                    type="button"
                    variant={geoState === 'verified' ? 'success' : 'dark'}
                    size="sm"
                    className="w-full"
                    onClick={() => void verifyLocation()}
                    disabled={geoState === 'checking'}
                  >
                    {geoState === 'checking' ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Checking GPS...
                      </>
                    ) : geoState === 'verified' ? (
                      <>
                        <CheckCircle2 className="h-4 w-4" /> Location Verified (Re-check)
                      </>
                    ) : (
                      <>
                        <MapPin className="h-4 w-4" /> Verify My Location
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}

            {/* Conditional Section: TAKEAWAY */}
            {orderType === 'takeaway' && (
              <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 p-3.5 text-xs text-sky-900">
                <ShoppingBag className="h-4 w-4 shrink-0 mt-0.5 text-sky-600" />
                <div>
                  <p className="font-semibold">Quick Takeaway Pickup</p>
                  <p className="mt-0.5 text-sky-800">
                    No GPS verification required and zero delivery charge. We will update your live tracker when ready for pickup!
                  </p>
                </div>
              </div>
            )}

            {/* Conditional Section: DELIVERY */}
            {orderType === 'delivery' && (
              <div className="space-y-3 rounded-xl border border-violet-200 bg-violet-50/50 p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-violet-900">
                  <span className="inline-flex items-center gap-1.5">
                    <Bike className="h-4 w-4 text-violet-600" /> Home Delivery (No GPS needed)
                  </span>
                  <span>Fee: {formatCurrency(deliveryFee, symbol)}</span>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Delivery Address *
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="House/Flat No., Floor, Building, Street, Area"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nearby Landmark *
                  </label>
                  <input
                    type="text"
                    required
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    placeholder="e.g. Opposite Metro Gate 2, Next to City Park"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
                  />
                </div>
              </div>
            )}

            {/* Customer Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Your Name *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Priya Sharma"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone / WhatsApp *
                </label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="e.g. 9876543210"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Order Note (Optional)
              </label>
              <input
                type="text"
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                placeholder="e.g. Please bring extra napkins / ring doorbell twice"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
              />
            </div>

            {/* Payment Method (Shown when restaurant configured its own UPI ID) */}
            {hasRestaurantUpi && (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-950">
                  <CreditCard className="h-4 w-4 text-indigo-600" /> Payment Method
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cod')}
                    className={`rounded-xl border py-2.5 px-3 text-xs font-bold transition-all cursor-pointer ${
                      paymentMethod === 'cod'
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Cash / Counter
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('upi')}
                    className={`rounded-xl border py-2.5 px-3 text-xs font-bold transition-all cursor-pointer ${
                      paymentMethod === 'upi'
                        ? 'border-indigo-600 bg-indigo-600 text-white'
                        : 'border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50'
                    }`}
                  >
                    Pay via UPI QR
                  </button>
                </div>

                {paymentMethod === 'upi' && (
                  <div className="rounded-xl border border-indigo-200 bg-white p-3.5 space-y-3 text-center">
                    <p className="text-[11px] font-semibold text-slate-700">
                      Scan &amp; pay{' '}
                      <span className="font-extrabold text-indigo-700">
                        {formatCurrency(grandTotal, symbol)}
                      </span>{' '}
                      directly to {restaurantPayee}
                    </p>
                    <div className="inline-block rounded-xl border border-slate-200 bg-white p-2.5 shadow-xs">
                      <QRCodeSVG
                        value={`upi://pay?pa=${encodeURIComponent(
                          restaurantUpiId
                        )}&pn=${encodeURIComponent(restaurantPayee)}&am=${encodeURIComponent(
                          grandTotal.toFixed(2)
                        )}&cu=INR&tn=${encodeURIComponent(`Order ${restaurant.slug}`)}`}
                        size={148}
                        level="H"
                        includeMargin
                      />
                    </div>
                    <div className="text-[11px] font-mono font-semibold text-slate-600">
                      UPI: {restaurantUpiId}
                    </div>
                    <a
                      href={`upi://pay?pa=${encodeURIComponent(
                        restaurantUpiId
                      )}&pn=${encodeURIComponent(restaurantPayee)}&am=${encodeURIComponent(
                        grandTotal.toFixed(2)
                      )}&cu=INR&tn=${encodeURIComponent(`Order ${restaurant.slug}`)}`}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-700 transition-colors"
                    >
                      <Smartphone className="h-3.5 w-3.5" /> Open UPI App (GPay / PhonePe)
                    </a>
                    <div className="text-left">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        12-Digit UTR / Ref No. (Optional — helps faster verification)
                      </label>
                      <input
                        type="text"
                        value={paymentUtr}
                        onChange={(e) => setPaymentUtr(e.target.value)}
                        placeholder="e.g. 436128945612"
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Coupon Code Box */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <Tag className="h-3.5 w-3.5 text-orange-600" /> Have a Coupon Code?
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="e.g. FIRST15"
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs uppercase focus:border-orange-500 focus:outline-none"
                />
                {appliedCoupon ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setAppliedCoupon(null);
                      setCouponInput('');
                      setCouponMsg(null);
                    }}
                  >
                    Remove
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="dark"
                    size="sm"
                    loading={couponLoading}
                    onClick={() => void applyCoupon()}
                  >
                    Apply
                  </Button>
                )}
              </div>
              {couponMsg && (
                <p
                  className={`text-[11px] font-semibold ${
                    couponMsg.type === 'ok' ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {couponMsg.text}
                </p>
              )}
            </div>

            {formError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                <span>{formError}</span>
              </div>
            )}
          </div>

          {/* Bill Summary & Submit */}
          <div className="p-5 bg-slate-50 space-y-3">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatCurrency(subtotal, symbol)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between font-semibold text-emerald-700">
                  <span>Discount ({appliedCoupon?.code})</span>
                  <span>-{formatCurrency(discountAmount, symbol)}</span>
                </div>
              )}
              {orderType === 'delivery' && (
                <div className="flex justify-between text-slate-600">
                  <span>Delivery Charge</span>
                  <span>{formatCurrency(deliveryFee, symbol)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
                <span>Total Amount</span>
                <span>{formatCurrency(grandTotal, symbol)}</span>
              </div>
            </div>

            <div className="space-y-2">
              {showKdsButton && (
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={submitting && submitChannel === 'kds'}
                  disabled={
                    submitting || (orderType === 'dine_in' && hasGeofence && geoState !== 'verified')
                  }
                  className="w-full"
                >
                  Place Order • {formatCurrency(grandTotal, symbol)}
                </Button>
              )}

              {showWhatsAppButton && (
                <Button
                  type="button"
                  variant="success"
                  size="lg"
                  loading={submitting && submitChannel === 'whatsapp'}
                  disabled={
                    submitting || (orderType === 'dine_in' && hasGeofence && geoState !== 'verified')
                  }
                  onClick={() => void submitOrder('whatsapp')}
                  className="w-full"
                >
                  <MessageCircle className="h-5 w-5" />
                  {showKdsButton
                    ? `Order & Send on WhatsApp • ${formatCurrency(grandTotal, symbol)}`
                    : `Place Order on WhatsApp • ${formatCurrency(grandTotal, symbol)}`}
                </Button>
              )}

              {showWhatsAppButton && (
                <p className="text-center text-[11px] text-slate-500">
                  Order is saved in the restaurant system and opens WhatsApp ready to send.
                </p>
              )}

              <p className="text-center text-[10px] leading-relaxed text-slate-400 pt-1">
                By placing this order, you agree to share your details with{' '}
                <span className="font-semibold text-slate-500">{restaurant.name}</span> to fulfill
                your order and accept our{' '}
                <a
                  href="/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-orange-600"
                >
                  Privacy Policy
                </a>{' '}
                &amp;{' '}
                <a
                  href="/terms"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-orange-600"
                >
                  Terms
                </a>
                .
              </p>
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
}
