export type PlanType = 'basic' | 'pro';
export type OrderMode = 'kds' | 'whatsapp' | 'both';
export type OrderType = 'dine_in' | 'takeaway' | 'delivery';
export type OrderStatus = 'received' | 'preparing' | 'ready' | 'served';
export type PaymentMethod = 'cod' | 'upi';
export type PaymentStatus = 'unpaid' | 'paid';

export interface Restaurant {
  id: string;
  owner_id: string | null;
  name: string;
  slug: string;
  latitude: number | null;
  longitude: number | null;
  allowed_radius_meters: number;
  delivery_charge: number;
  currency_symbol: string;
  whatsapp_template: string;
  order_whatsapp_number: string;
  order_mode: OrderMode;
  upi_id: string;
  upi_payee_name: string;
  is_open: boolean;
  enable_dine_in: boolean;
  enable_takeaway: boolean;
  enable_delivery: boolean;
  prep_time_minutes: number;
  google_review_url: string;
  plan_type: PlanType;
  subscription_active: boolean;
  subscription_end_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface AddOnOption {
  name: string;
  price: number;
}

export interface CustomizationOptions {
  add_ons?: AddOnOption[];
  removable_ingredients?: string[];
  spice_levels?: string[];
}

export interface MenuItem {
  id: string;
  restaurant_id: string;
  name: string;
  category: string;
  price: number;
  description: string;
  image_url: string;
  is_available: boolean;
  is_veg: boolean;
  stock_quantity: number | null;
  sort_order: number;
  customization_options: CustomizationOptions;
  created_at: string;
}

export interface OrderItemCustomization {
  add_ons: AddOnOption[];
  removed_ingredients: string[];
  spice_level?: string;
  special_notes?: string;
}

export interface OrderItem {
  menu_item_id: string;
  name: string;
  base_price: number;
  unit_price: number;
  quantity: number;
  total_price: number;
  image_url?: string;
  is_veg?: boolean;
  customization: OrderItemCustomization;
}

export interface Order {
  id: string;
  restaurant_id: string;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  order_type: OrderType;
  table_number: string | null;
  delivery_address: string | null;
  landmark: string | null;
  customer_lat: number | null;
  customer_lng: number | null;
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

export interface CustomerSummary {
  customer_phone: string;
  customer_name: string;
  total_orders: number;
  total_spent: number;
  last_order_date: string;
}

export interface CartItem {
  cart_key: string;
  menu_item_id: string;
  name: string;
  base_price: number;
  unit_price: number;
  quantity: number;
  image_url?: string;
  is_veg?: boolean;
  customization: OrderItemCustomization;
}

export type PaymentRequestStatus = 'pending' | 'approved' | 'rejected';

export interface PlatformSettings {
  id: number;
  upi_id: string;
  payee_name: string;
  basic_price: number;
  pro_price: number;
  qr_image_url: string;
  updated_at: string;
}

export interface PaymentRequest {
  id: string;
  restaurant_id: string;
  owner_id: string | null;
  plan_type: PlanType;
  amount: number;
  utr_number: string;
  status: PaymentRequestStatus;
  admin_note: string | null;
  created_at: string;
  reviewed_at: string | null;
  restaurants?: {
    name: string;
    slug: string;
  } | null;
}

export type DiscountType = 'percent' | 'fixed';

export interface Coupon {
  id: string;
  restaurant_id: string;
  code: string;
  discount_type: DiscountType;
  discount_value: number;
  min_order_amount: number;
  max_discount: number | null;
  is_active: boolean;
  expires_at: string | null;
  used_count: number;
  created_at: string;
}
