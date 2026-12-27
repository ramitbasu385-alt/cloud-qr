-- =============================================================================
-- Cloud QR — Multi-Tenant Restaurant QR Ordering, KDS & CRM Schema
-- Compatible with Supabase (PostgreSQL 15+)
-- Strictly NO external automation tools, NO n8n, NO paid WhatsApp APIs.
-- Run this file once in Supabase Dashboard -> SQL Editor -> New Query.
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. Super Admins Table (owner-only access for /super-admin)
-- -----------------------------------------------------------------------------
create table if not exists public.super_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  created_at timestamptz not null default now()
);

alter table public.super_admins enable row level security;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.super_admins sa
    where sa.user_id = auth.uid()
       or lower(sa.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

drop policy if exists "Super admins can view themselves" on public.super_admins;
create policy "Super admins can view themselves"
  on public.super_admins for select
  to authenticated
  using (user_id = auth.uid() or public.is_super_admin());

-- -----------------------------------------------------------------------------
-- 2. Restaurants Table (Multi-tenant core)
-- -----------------------------------------------------------------------------
create table if not exists public.restaurants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete set null,
  name text not null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  latitude double precision,
  longitude double precision,
  allowed_radius_meters integer not null default 150 check (allowed_radius_meters >= 10 and allowed_radius_meters <= 50000),
  delivery_charge numeric(10, 2) not null default 0 check (delivery_charge >= 0),
  currency_symbol text not null default '₹',
  whatsapp_template text not null default 'Hi {name}, thank you for ordering from {restaurant}! Show this message on your next order for a special treat.',
  order_whatsapp_number text not null default '',
  order_mode text not null default 'both' check (order_mode in ('kds', 'whatsapp', 'both')),
  upi_id text not null default '',
  upi_payee_name text not null default '',
  is_open boolean not null default true,
  enable_dine_in boolean not null default true,
  enable_takeaway boolean not null default true,
  enable_delivery boolean not null default true,
  prep_time_minutes integer not null default 25 check (prep_time_minutes >= 5 and prep_time_minutes <= 240),
  plan_type text not null default 'basic' check (plan_type in ('basic', 'pro')),
  subscription_active boolean not null default false,
  subscription_end_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_restaurants_slug on public.restaurants(slug);
create index if not exists idx_restaurants_owner on public.restaurants(owner_id);

-- -----------------------------------------------------------------------------
-- 3. Menu Items Table
-- -----------------------------------------------------------------------------
create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null,
  category text not null default 'Main Course',
  price numeric(10, 2) not null check (price >= 0),
  description text not null default '',
  image_url text not null default '',
  is_available boolean not null default true,
  is_veg boolean not null default true,
  stock_quantity integer check (stock_quantity is null or stock_quantity >= 0),
  sort_order integer not null default 0,
  customization_options jsonb not null default '{
    "add_ons": [],
    "removable_ingredients": [],
    "spice_levels": ["Mild", "Medium", "Hot", "Extra Hot"]
  }'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_menu_items_restaurant on public.menu_items(restaurant_id);
create index if not exists idx_menu_items_category on public.menu_items(restaurant_id, category);

-- -----------------------------------------------------------------------------
-- 4. Orders Table
-- -----------------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  order_number text not null,
  customer_name text not null,
  customer_phone text not null,
  order_type text not null check (order_type in ('dine_in', 'takeaway', 'delivery')),
  table_number text,
  delivery_address text,
  landmark text,
  customer_lat double precision,
  customer_lng double precision,
  items jsonb not null default '[]'::jsonb,
  subtotal numeric(10, 2) not null check (subtotal >= 0),
  delivery_fee numeric(10, 2) not null default 0 check (delivery_fee >= 0),
  total_amount numeric(10, 2) not null check (total_amount >= 0),
  notes text,
  status text not null default 'received' check (status in ('received', 'preparing', 'ready', 'served')),
  payment_method text not null default 'cod' check (payment_method in ('cod', 'upi')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'paid')),
  payment_utr text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, order_number)
);

create index if not exists idx_orders_restaurant_created on public.orders(restaurant_id, created_at desc);
create index if not exists idx_orders_restaurant_status on public.orders(restaurant_id, status);
create index if not exists idx_orders_restaurant_phone on public.orders(restaurant_id, customer_phone);

-- Needed so Supabase Realtime UPDATE events carry full row payloads
alter table public.orders replica identity full;

-- -----------------------------------------------------------------------------
-- 5. Helper Functions & Integrity Triggers
-- -----------------------------------------------------------------------------
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_restaurants_updated_at on public.restaurants;
create trigger trg_restaurants_updated_at
  before update on public.restaurants
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
  before update on public.orders
  for each row execute function public.handle_updated_at();

-- Haversine distance in meters between two lat/lng coordinates
create or replace function public.haversine_meters(
  lat1 double precision,
  lon1 double precision,
  lat2 double precision,
  lon2 double precision
)
returns double precision
language plpgsql
immutable
as $$
declare
  r constant double precision := 6371000.0;
  dlat double precision := radians(lat2 - lat1);
  dlon double precision := radians(lon2 - lon1);
  a double precision;
  c double precision;
begin
  a := sin(dlat / 2.0) * sin(dlat / 2.0)
     + cos(radians(lat1)) * cos(radians(lat2))
     * sin(dlon / 2.0) * sin(dlon / 2.0);
  c := 2.0 * atan2(sqrt(a), sqrt(greatest(0.0, 1.0 - a)));
  return r * c;
end;
$$;

-- Prevent self-upgrading plan/subscription on restaurant INSERT
create or replace function public.protect_restaurant_insert()
returns trigger
language plpgsql
as $$
begin
  if not public.is_super_admin()
     and coalesce(auth.role(), '') <> 'service_role'
     and current_user not in ('postgres', 'supabase_admin') then
    new.plan_type := 'basic';
    new.subscription_active := false;
    new.subscription_end_date := null;
    new.owner_id := auth.uid();
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_restaurant_insert on public.restaurants;
create trigger trg_protect_restaurant_insert
  before insert on public.restaurants
  for each row execute function public.protect_restaurant_insert();

-- Prevent restaurant owners from tampering with subscription fields on UPDATE
create or replace function public.protect_restaurant_subscription()
returns trigger
language plpgsql
as $$
begin
  if not public.is_super_admin()
     and coalesce(auth.role(), '') <> 'service_role'
     and current_user not in ('postgres', 'supabase_admin') then
    new.plan_type := old.plan_type;
    new.subscription_active := old.subscription_active;
    new.subscription_end_date := old.subscription_end_date;
    new.owner_id := old.owner_id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_restaurant_subscription on public.restaurants;
create trigger trg_protect_restaurant_subscription
  before update on public.restaurants
  for each row execute function public.protect_restaurant_subscription();

-- Server-side order validation (delivery fee, total, dine-in geofence, initial status)
create or replace function public.enforce_order_integrity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_restaurant public.restaurants%rowtype;
  v_distance double precision;
  v_suffix text;
  v_elem jsonb;
  v_item public.menu_items%rowtype;
  v_qty integer;
  v_item_id uuid;
  v_new_stock integer;
begin
  select * into v_restaurant
  from public.restaurants
  where id = new.restaurant_id;

  if not found then
    raise exception 'Restaurant not found';
  end if;

  if not v_restaurant.is_open then
    raise exception 'This restaurant is currently closed and not accepting orders';
  end if;

  if not v_restaurant.subscription_active
     or (v_restaurant.subscription_end_date is not null and v_restaurant.subscription_end_date < current_date) then
    raise exception 'Online ordering is temporarily paused for this restaurant';
  end if;

  if new.order_type = 'dine_in' and not v_restaurant.enable_dine_in then
    raise exception 'Dine-in ordering is currently disabled for this restaurant';
  elsif new.order_type = 'takeaway' and not v_restaurant.enable_takeaway then
    raise exception 'Takeaway ordering is currently disabled for this restaurant';
  elsif new.order_type = 'delivery' and not v_restaurant.enable_delivery then
    raise exception 'Delivery ordering is currently disabled for this restaurant';
  end if;

  if jsonb_typeof(new.items) = 'array' then
    for v_elem in select * from jsonb_array_elements(new.items)
    loop
      v_qty := greatest(1, coalesce((v_elem ->> 'quantity')::integer, 1));
      begin
        v_item_id := (v_elem ->> 'menu_item_id')::uuid;
      exception when others then
        v_item_id := null;
      end;

      if v_item_id is not null then
        select * into v_item
        from public.menu_items
        where id = v_item_id
          and restaurant_id = new.restaurant_id
        for update;

        if found then
          if not v_item.is_available then
            raise exception '"%" is currently sold out', v_item.name;
          end if;

          if v_item.stock_quantity is not null then
            if v_qty > v_item.stock_quantity then
              if v_item.stock_quantity <= 0 then
                raise exception '"%" is sold out', v_item.name;
              else
                raise exception 'Only % left for "%"', v_item.stock_quantity, v_item.name;
              end if;
            end if;

            v_new_stock := v_item.stock_quantity - v_qty;
            update public.menu_items
            set stock_quantity = v_new_stock,
                is_available = case when v_new_stock <= 0 then false else is_available end
            where id = v_item.id;
          end if;
        end if;
      end if;
    end loop;
  end if;

  -- Generate short unique order number if omitted
  if new.order_number is null or btrim(new.order_number) = '' then
    v_suffix := upper(substr(encode(gen_random_bytes(3), 'hex'), 1, 5));
    new.order_number := 'CQ-' || to_char(now(), 'MMDD') || '-' || v_suffix;
  end if;

  -- Always start new orders at 'received'
  new.status := 'received';
  new.payment_status := 'unpaid';
  if new.payment_method = 'upi' and coalesce(btrim(v_restaurant.upi_id), '') = '' then
    new.payment_method := 'cod';
  end if;
  if new.payment_method = 'cod' then
    new.payment_utr := null;
  else
    new.payment_utr := nullif(btrim(coalesce(new.payment_utr, '')), '');
  end if;

  -- Enforce conditional checkout rules server-side
  if new.order_type = 'delivery' then
    if coalesce(btrim(new.delivery_address), '') = '' or coalesce(btrim(new.landmark), '') = '' then
      raise exception 'Delivery address and landmark are required for delivery orders';
    end if;
    new.delivery_fee := coalesce(v_restaurant.delivery_charge, 0);
    new.table_number := null;
  elsif new.order_type = 'takeaway' then
    new.delivery_fee := 0;
    new.table_number := null;
    new.delivery_address := null;
    new.landmark := null;
  elsif new.order_type = 'dine_in' then
    new.delivery_fee := 0;
    new.delivery_address := null;
    new.landmark := null;
    if v_restaurant.latitude is not null and v_restaurant.longitude is not null then
      if new.customer_lat is null or new.customer_lng is null then
        raise exception 'Location verification is required for dine-in orders';
      end if;
      v_distance := public.haversine_meters(
        v_restaurant.latitude,
        v_restaurant.longitude,
        new.customer_lat,
        new.customer_lng
      );
      if v_distance > v_restaurant.allowed_radius_meters then
        raise exception 'Outside allowed dine-in radius (%m away, max %m)',
          round(v_distance), v_restaurant.allowed_radius_meters;
      end if;
    end if;
  end if;

  -- Normalize phone whitespace
  new.customer_phone := regexp_replace(btrim(new.customer_phone), '\s+', '', 'g');
  new.total_amount := round(new.subtotal + new.delivery_fee, 2);

  return new;
end;
$$;

drop trigger if exists trg_enforce_order_integrity on public.orders;
create trigger trg_enforce_order_integrity
  before insert on public.orders
  for each row execute function public.enforce_order_integrity();

-- Ensure KDS (unauthenticated kitchen screen) can ONLY update status & updated_at
create or replace function public.protect_order_update()
returns trigger
language plpgsql
as $$
declare
  v_is_owner boolean;
begin
  select exists (
    select 1 from public.restaurants r
    where r.id = old.restaurant_id and r.owner_id = auth.uid()
  ) into v_is_owner;

  if not v_is_owner
     and not public.is_super_admin()
     and coalesce(auth.role(), '') <> 'service_role'
     and current_user not in ('postgres', 'supabase_admin') then
    new.restaurant_id := old.restaurant_id;
    new.order_number := old.order_number;
    new.customer_name := old.customer_name;
    new.customer_phone := old.customer_phone;
    new.order_type := old.order_type;
    new.table_number := old.table_number;
    new.delivery_address := old.delivery_address;
    new.landmark := old.landmark;
    new.customer_lat := old.customer_lat;
    new.customer_lng := old.customer_lng;
    new.items := old.items;
    new.subtotal := old.subtotal;
    new.delivery_fee := old.delivery_fee;
    new.total_amount := old.total_amount;
    new.notes := old.notes;
    new.created_at := old.created_at;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_order_update on public.orders;
create trigger trg_protect_order_update
  before update on public.orders
  for each row execute function public.protect_order_update();

-- Check whether a restaurant currently has an active Pro subscription
create or replace function public.is_restaurant_pro_active(p_restaurant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.restaurants r
    where r.id = p_restaurant_id
      and r.plan_type = 'pro'
      and r.subscription_active = true
      and (r.subscription_end_date is null or r.subscription_end_date >= current_date)
  );
$$;

-- Super Admin RPC: Extend subscription by N days (default 30) and activate
create or replace function public.extend_restaurant_subscription(
  p_restaurant_id uuid,
  p_days integer default 30
)
returns public.restaurants
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated public.restaurants%rowtype;
begin
  if not public.is_super_admin() then
    raise exception 'Access denied: super admin privileges required';
  end if;

  if p_days <= 0 or p_days > 3650 then
    raise exception 'Invalid extension days';
  end if;

  update public.restaurants
  set subscription_end_date = greatest(coalesce(subscription_end_date, current_date), current_date) + p_days,
      subscription_active = true
  where id = p_restaurant_id
  returning * into v_updated;

  if not found then
    raise exception 'Restaurant not found';
  end if;

  if not v_restaurant.is_open then
    raise exception 'This restaurant is currently closed and not accepting orders';
  end if;

  if not v_restaurant.subscription_active
     or (v_restaurant.subscription_end_date is not null and v_restaurant.subscription_end_date < current_date) then
    raise exception 'Online ordering is temporarily paused for this restaurant';
  end if;

  if new.order_type = 'dine_in' and not v_restaurant.enable_dine_in then
    raise exception 'Dine-in ordering is currently disabled for this restaurant';
  elsif new.order_type = 'takeaway' and not v_restaurant.enable_takeaway then
    raise exception 'Takeaway ordering is currently disabled for this restaurant';
  elsif new.order_type = 'delivery' and not v_restaurant.enable_delivery then
    raise exception 'Delivery ordering is currently disabled for this restaurant';
  end if;

  if jsonb_typeof(new.items) = 'array' then
    for v_elem in select * from jsonb_array_elements(new.items)
    loop
      v_qty := greatest(1, coalesce((v_elem ->> 'quantity')::integer, 1));
      begin
        v_item_id := (v_elem ->> 'menu_item_id')::uuid;
      exception when others then
        v_item_id := null;
      end;

      if v_item_id is not null then
        select * into v_item
        from public.menu_items
        where id = v_item_id
          and restaurant_id = new.restaurant_id
        for update;

        if found then
          if not v_item.is_available then
            raise exception '"%" is currently sold out', v_item.name;
          end if;

          if v_item.stock_quantity is not null then
            if v_qty > v_item.stock_quantity then
              if v_item.stock_quantity <= 0 then
                raise exception '"%" is sold out', v_item.name;
              else
                raise exception 'Only % left for "%"', v_item.stock_quantity, v_item.name;
              end if;
            end if;

            v_new_stock := v_item.stock_quantity - v_qty;
            update public.menu_items
            set stock_quantity = v_new_stock,
                is_available = case when v_new_stock <= 0 then false else is_available end
            where id = v_item.id;
          end if;
        end if;
      end if;
    end loop;
  end if;

  return v_updated;
end;
$$;

-- Pro CRM RPC: Aggregate repeat customers by customer_phone
create or replace function public.get_restaurant_customers(p_restaurant_id uuid)
returns table (
  customer_phone text,
  customer_name text,
  total_orders bigint,
  total_spent numeric,
  last_order_date timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_is_owner boolean;
begin
  select exists (
    select 1 from public.restaurants r
    where r.id = p_restaurant_id and r.owner_id = auth.uid()
  ) into v_is_owner;

  if not v_is_owner and not public.is_super_admin() then
    raise exception 'Access denied';
  end if;

  if not public.is_restaurant_pro_active(p_restaurant_id) and not public.is_super_admin() then
    raise exception 'Pro subscription required to access CRM';
  end if;

  return query
  select
    o.customer_phone,
    (array_agg(o.customer_name order by o.created_at desc))[1] as customer_name,
    count(*)::bigint as total_orders,
    round(coalesce(sum(o.total_amount), 0), 2) as total_spent,
    max(o.created_at) as last_order_date
  from public.orders o
  where o.restaurant_id = p_restaurant_id
  group by o.customer_phone
  order by max(o.created_at) desc;
end;
$$;

-- -----------------------------------------------------------------------------
-- 6. Row Level Security (RLS) Policies
-- -----------------------------------------------------------------------------
alter table public.restaurants enable row level security;
alter table public.menu_items enable row level security;
alter table public.orders enable row level security;

-- RESTAURANTS
drop policy if exists "Public can view restaurants" on public.restaurants;
create policy "Public can view restaurants"
  on public.restaurants for select
  using (true);

drop policy if exists "Authenticated users can create their own restaurant" on public.restaurants;
create policy "Authenticated users can create their own restaurant"
  on public.restaurants for insert
  to authenticated
  with check (owner_id = auth.uid() or public.is_super_admin());

drop policy if exists "Owners and super admins can update restaurants" on public.restaurants;
create policy "Owners and super admins can update restaurants"
  on public.restaurants for update
  to authenticated
  using (owner_id = auth.uid() or public.is_super_admin())
  with check (owner_id = auth.uid() or public.is_super_admin());

drop policy if exists "Super admins can delete restaurants" on public.restaurants;
create policy "Super admins can delete restaurants"
  on public.restaurants for delete
  to authenticated
  using (public.is_super_admin());

-- MENU ITEMS
drop policy if exists "Public can view menu items" on public.menu_items;
create policy "Public can view menu items"
  on public.menu_items for select
  using (true);

drop policy if exists "Owners and super admins can insert menu items" on public.menu_items;
create policy "Owners and super admins can insert menu items"
  on public.menu_items for insert
  to authenticated
  with check (
    exists (
      select 1 from public.restaurants r
      where r.id = restaurant_id and r.owner_id = auth.uid()
    ) or public.is_super_admin()
  );

drop policy if exists "Owners and super admins can update menu items" on public.menu_items;
create policy "Owners and super admins can update menu items"
  on public.menu_items for update
  to authenticated
  using (
    exists (
      select 1 from public.restaurants r
      where r.id = restaurant_id and r.owner_id = auth.uid()
    ) or public.is_super_admin()
  )
  with check (
    exists (
      select 1 from public.restaurants r
      where r.id = restaurant_id and r.owner_id = auth.uid()
    ) or public.is_super_admin()
  );

drop policy if exists "Owners and super admins can delete menu items" on public.menu_items;
create policy "Owners and super admins can delete menu items"
  on public.menu_items for delete
  to authenticated
  using (
    exists (
      select 1 from public.restaurants r
      where r.id = restaurant_id and r.owner_id = auth.uid()
    ) or public.is_super_admin()
  );

-- Safe single-order tracking RPC (returns only the matching order for customer tracker,
-- excluding customer_phone and GPS coordinates so public users cannot scrape PII).
create or replace function public.get_order_tracking(
  p_restaurant_slug text,
  p_order_number text
)
returns table (
  id uuid,
  restaurant_id uuid,
  order_number text,
  customer_name text,
  order_type text,
  table_number text,
  delivery_address text,
  landmark text,
  items jsonb,
  subtotal numeric,
  delivery_fee numeric,
  total_amount numeric,
  notes text,
  status text,
  payment_method text,
  payment_status text,
  payment_utr text,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    o.id,
    o.restaurant_id,
    o.order_number,
    o.customer_name,
    o.order_type,
    o.table_number,
    o.delivery_address,
    o.landmark,
    o.items,
    o.subtotal,
    o.delivery_fee,
    o.total_amount,
    o.notes,
    o.status,
    o.payment_method,
    o.payment_status,
    o.payment_utr,
    o.created_at,
    o.updated_at
  from public.orders o
  join public.restaurants r on r.id = o.restaurant_id
  where r.slug = p_restaurant_slug
    and o.order_number = p_order_number
  limit 1;
$$;

grant execute on function public.get_order_tracking(text, text) to anon, authenticated;

-- ORDERS (Strict Multi-Tenant Privacy)
-- Customers can place orders (validated by `enforce_order_integrity`), and track
-- only their own order number via `get_order_tracking`.
-- ONLY the restaurant's owner or a super admin can view/update orders in KDS & Admin.
drop policy if exists "Public can place orders" on public.orders;
create policy "Public can place orders"
  on public.orders for insert
  with check (true);

drop policy if exists "Public can view orders for tracker and KDS" on public.orders;
drop policy if exists "Only owners and super admins can view orders" on public.orders;
create policy "Only owners and super admins can view orders"
  on public.orders for select
  to authenticated
  using (
    exists (
      select 1 from public.restaurants r
      where r.id = restaurant_id and r.owner_id = auth.uid()
    ) or public.is_super_admin()
  );

drop policy if exists "Kitchen, owners, and super admins can update orders" on public.orders;
drop policy if exists "Only owners and super admins can update orders" on public.orders;
create policy "Only owners and super admins can update orders"
  on public.orders for update
  to authenticated
  using (
    exists (
      select 1 from public.restaurants r
      where r.id = restaurant_id and r.owner_id = auth.uid()
    ) or public.is_super_admin()
  )
  with check (status in ('received', 'preparing', 'ready', 'served'));

drop policy if exists "Owners and super admins can delete orders" on public.orders;
create policy "Owners and super admins can delete orders"
  on public.orders for delete
  to authenticated
  using (
    exists (
      select 1 from public.restaurants r
      where r.id = restaurant_id and r.owner_id = auth.uid()
    ) or public.is_super_admin()
  );

-- -----------------------------------------------------------------------------
-- 7. Supabase Realtime Publication
-- -----------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'orders'
  ) then
    alter publication supabase_realtime add table public.orders;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'menu_items'
  ) then
    alter publication supabase_realtime add table public.menu_items;
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- 8. SaaS Manual UPI Payment Settings & Approval Queue
-- -----------------------------------------------------------------------------
create table if not exists public.platform_settings (
  id integer primary key default 1 check (id = 1),
  upi_id text not null default '',
  payee_name text not null default 'Cloud QR',
  basic_price numeric(10, 2) not null default 599 check (basic_price >= 0),
  pro_price numeric(10, 2) not null default 1000 check (pro_price >= 0),
  qr_image_url text not null default '',
  updated_at timestamptz not null default now()
);

insert into public.platform_settings (id, upi_id, payee_name, basic_price, pro_price)
values (1, '', 'Cloud QR', 599, 1000)
on conflict (id) do nothing;

alter table public.platform_settings enable row level security;

drop policy if exists "Anyone can read platform payment settings" on public.platform_settings;
create policy "Anyone can read platform payment settings"
  on public.platform_settings for select
  using (true);

drop policy if exists "Only super admins can update platform settings" on public.platform_settings;
create policy "Only super admins can update platform settings"
  on public.platform_settings for update
  to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

drop policy if exists "Only super admins can insert platform settings" on public.platform_settings;
create policy "Only super admins can insert platform settings"
  on public.platform_settings for insert
  to authenticated
  with check (public.is_super_admin());

create table if not exists public.payment_requests (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  owner_id uuid references auth.users(id) on delete set null,
  plan_type text not null check (plan_type in ('basic', 'pro')),
  amount numeric(10, 2) not null check (amount >= 0),
  utr_number text not null check (char_length(btrim(utr_number)) >= 4),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_note text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create index if not exists idx_payment_requests_status on public.payment_requests(status, created_at desc);
create index if not exists idx_payment_requests_restaurant on public.payment_requests(restaurant_id, created_at desc);

create or replace function public.enforce_payment_request_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_settings public.platform_settings%rowtype;
begin
  select * into v_settings from public.platform_settings where id = 1;
  if new.plan_type = 'pro' then
    new.amount := coalesce(v_settings.pro_price, 1000);
  else
    new.amount := coalesce(v_settings.basic_price, 599);
  end if;

  new.utr_number := btrim(new.utr_number);
  new.status := 'pending';
  new.reviewed_at := null;
  new.owner_id := auth.uid();
  return new;
end;
$$;

drop trigger if exists trg_enforce_payment_request_insert on public.payment_requests;
create trigger trg_enforce_payment_request_insert
  before insert on public.payment_requests
  for each row execute function public.enforce_payment_request_insert();

alter table public.payment_requests enable row level security;

drop policy if exists "Owners and super admins can view payment requests" on public.payment_requests;
create policy "Owners and super admins can view payment requests"
  on public.payment_requests for select
  to authenticated
  using (
    exists (
      select 1 from public.restaurants r
      where r.id = restaurant_id and r.owner_id = auth.uid()
    ) or public.is_super_admin()
  );

drop policy if exists "Owners can submit payment requests for their restaurant" on public.payment_requests;
create policy "Owners can submit payment requests for their restaurant"
  on public.payment_requests for insert
  to authenticated
  with check (
    exists (
      select 1 from public.restaurants r
      where r.id = restaurant_id and r.owner_id = auth.uid()
    ) or public.is_super_admin()
  );

drop policy if exists "Only super admins can update payment requests" on public.payment_requests;
create policy "Only super admins can update payment requests"
  on public.payment_requests for update
  to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

create or replace function public.approve_payment_request(p_request_id uuid)
returns public.restaurants
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req public.payment_requests%rowtype;
  v_rest public.restaurants%rowtype;
begin
  if not public.is_super_admin() then
    raise exception 'Access denied: super admin privileges required';
  end if;

  select * into v_req from public.payment_requests where id = p_request_id;
  if not found then
    raise exception 'Payment request not found';
  end if;

  if v_req.status <> 'pending' then
    raise exception 'Payment request is already %', v_req.status;
  end if;

  update public.payment_requests
  set status = 'approved',
      reviewed_at = now()
  where id = p_request_id;

  update public.restaurants
  set plan_type = v_req.plan_type,
      subscription_active = true,
      subscription_end_date = greatest(coalesce(subscription_end_date, current_date), current_date) + 30
  where id = v_req.restaurant_id
  returning * into v_rest;

  return v_rest;
end;
$$;

create or replace function public.reject_payment_request(
  p_request_id uuid,
  p_note text default null
)
returns public.payment_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated public.payment_requests%rowtype;
begin
  if not public.is_super_admin() then
    raise exception 'Access denied: super admin privileges required';
  end if;

  update public.payment_requests
  set status = 'rejected',
      admin_note = nullif(btrim(coalesce(p_note, '')), ''),
      reviewed_at = now()
  where id = p_request_id and status = 'pending'
  returning * into v_updated;

  if not found then
    raise exception 'Pending payment request not found';
  end if;

  return v_updated;
end;
$$;

grant execute on function public.approve_payment_request(uuid) to authenticated;
grant execute on function public.reject_payment_request(uuid, text) to authenticated;
