# Cloud QR

**Cloud QR** is a production-ready, multi-tenant Restaurant QR Ordering, Delivery, Kitchen Display System (KDS), and WhatsApp-ready CRM web app designed for effortless **GitHub + Vercel / Hostinger** deployment.

> **Lean by design:** Strictly **NO n8n**, **NO external automation tools**, and **NO paid WhatsApp Business APIs**.

---

## Tech Stack

- **Frontend:** React 19, Vite 6, TypeScript, Tailwind CSS v4, React Router v7
- **Backend / Database:** Supabase (PostgreSQL + Auth + Realtime)
- **Icons & QR:** `lucide-react`, `qrcode.react`
- **Audio Alerts:** Native Web Audio API (zero external MP3 assets)

---

## Application Routes

| Route | Purpose | Access |
| :--- | :--- | :--- |
| `/` | Cloud QR landing page & quick restaurant jumper | Public |
| `/login` | Sign in or register a new restaurant tenant | Public |
| `/:slug/menu` | Mobile-first QR menu (supports `?table=5` auto-fill) | Public |
| `/:slug/track/:orderNumber` | Real-time customer order status tracker | Public |
| `/:slug/kitchen` | Dark-mode real-time Kitchen Display System (KDS) | Staff/Public |
| `/:slug/admin` | Overview, Orders, Menu CRUD, Settings, Table QR & Pro CRM | Auth (Owner / Super Admin) |
| `/super-admin` | SaaS tenant panel: Active toggle, Basic/Pro switch, `+30 Days` | Owner-only Super Admin |

---

## Key Features

### 1. Customer Ordering Portal (`/:slug/menu` & `/:slug/track/:orderNumber`)
- Reads `?table=5` from QR code URLs to auto-fill Dine-in table numbers.
- Dish customization modal: **add-ons** (with live pricing), **removable ingredients**, **spice levels**, and **special notes**.
- Real-time stock availability synced via Supabase Realtime.
- **Conditional Checkout Logic:**
  - **Dine-in:** Enforces browser Geolocation API using the **Haversine formula** against `allowed_radius_meters` (also validated server-side by a PostgreSQL trigger to block fake orders).
  - **Takeaway:** Zero geolocation required, zero delivery fee.
  - **Delivery:** Disables geolocation, requires **Full Delivery Address & Landmark**, and automatically applies `delivery_charge`.
- Live order tracker showing `Received → Preparing → Ready → Served` via Supabase Realtime.

### 2. Kitchen Display System (`/:slug/kitchen`)
- Dark-mode optimized real-time ticket board listening to Supabase `INSERT`/`UPDATE` events.
- Filter tabs: **All**, **Dine-in**, **Takeaway**, **Delivery** with live counts.
- Color-coded elapsed order timer (`<10m` green, `10–20m` amber, `>20m` red).
- One-click **Enable Audio Alert** chime for incoming orders (Web Audio API).
- Single-tap status progression buttons (`Start Preparing → Mark Ready → Mark Served`).

### 3. Restaurant Admin & CRM Dashboard (`/:slug/admin`)
- Protected by **Supabase Auth** and verified against `restaurants.owner_id` (or Super Admin).
- **Overview:** Today's orders, today's & total revenue, pending orders, live orders table.
- **Menu CRUD:** Add/edit/delete dishes, customize JSONB add-ons/removables/spice levels, instant **In Stock / Out of Stock** toggle.
- **Settings:** Restaurant coordinates (plus one-tap *"Use My Current Restaurant GPS"* button), geofence radius, delivery charge, currency symbol, and default WhatsApp promo template with live preview.
- **Table QR Generator:** Generate and print table-specific QR codes (`/:slug/menu?table=X`).
- **Pro Features (automatically locked when `subscription_active == false` or `plan_type == 'basic'` or expired):**
  - **Repeat Customers CRM:** Aggregates orders by `customer_phone` showing Name, Phone, Total Orders, Total Spent, and Last Order Date.
  - **One-Click Manual WhatsApp Button:** Green button opening `https://wa.me/{phone}?text={url_encoded_template}` with dynamic `{name}`, `{restaurant}`, `{orders}`, and `{total}` replacement.
  - **Export to CSV:** One-click client-side UTF-8 CSV download on both **Orders** and **Customers** tables.

### 4. Secret Super Admin Panel (`/super-admin`)
- Protected by owner-only email/role check (`public.super_admins` table + `VITE_SUPER_ADMIN_EMAILS`).
- Lists every registered restaurant with `plan_type`, `subscription_active`, and `subscription_end_date`.
- Instant **ON/OFF toggle** for `subscription_active`.
- Instant **Basic / Pro** plan switcher.
- **`+30 Days` extend button** (powered by an atomic PostgreSQL RPC) — ideal for manual UPI billing with zero webhooks!

---

## Project Structure

```text
├── public/
│   └── .htaccess                  # Apache SPA rewrite rules for Hostinger
├── supabase/
│   ├── schema.sql                 # Full PostgreSQL schema, triggers, RLS, RPCs & Realtime
│   └── seed.sql                   # Optional demo restaurant ("spice-garden") & 8 dishes
├── src/
│   ├── components/
│   │   ├── ui/                    # Badge, Button, Modal, Spinner
│   │   ├── CartDrawer.tsx         # Conditional checkout (Dine-in geofence / Takeaway / Delivery)
│   │   ├── ConfigBanner.tsx       # Setup hint if .env is not configured yet
│   │   ├── DishModal.tsx          # Dish customization modal
│   │   ├── ProLockOverlay.tsx     # Pro feature lock card
│   │   ├── ProtectedRoute.tsx     # Auth & Super Admin route guard
│   │   └── RestaurantQRModal.tsx  # Printable table QR generator
│   ├── contexts/
│   │   ├── AuthContext.tsx        # Supabase Auth session & super-admin check
│   │   └── CartContext.tsx        # Per-restaurant cart persisted in localStorage
│   ├── lib/
│   │   ├── audio.ts               # Web Audio API kitchen chime
│   │   ├── csv.ts                 # Client-side UTF-8 CSV exporter
│   │   ├── format.ts              # Currency, dates, timers, isProActive helper
│   │   ├── haversine.ts           # Haversine distance & Geolocation wrapper
│   │   ├── supabase.ts            # Supabase client initialization
│   │   └── whatsapp.ts            # Manual wa.me click-to-chat URL builder
│   ├── pages/
│   │   ├── HomePage.tsx
│   │   ├── LoginPage.tsx
│   │   ├── MenuPage.tsx
│   │   ├── TrackOrderPage.tsx
│   │   ├── KitchenPage.tsx
│   │   ├── AdminPage.tsx
│   │   └── SuperAdminPage.tsx
│   ├── types/database.ts          # TypeScript models
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
├── .env.example
├── vercel.json                    # Vercel SPA rewrite rules
└── README.md
```

---

## Step-by-Step Supabase Setup

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New Query**, paste the entire contents of [`supabase/schema.sql`](supabase/schema.sql), and click **Run**.
3. *(Optional)* Run [`supabase/seed.sql`](supabase/seed.sql) to populate a ready-to-test demo restaurant (`spice-garden`) with 8 dishes.
4. Go to **Project Settings → API** and copy your **Project URL** and **anon public key**.
5. Create a `.env` file in the project root:
   ```bash
   cp .env.example .env
   ```
   Fill in:
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
   VITE_SUPER_ADMIN_EMAILS=your-owner-email@example.com
   ```
6. **Grant yourself Super Admin access:**
   - Sign up in the app at `/login` using `your-owner-email@example.com`.
   - Run this in **Supabase SQL Editor**:
     ```sql
     insert into public.super_admins (user_id, email)
     select id, email from auth.users
     where email = 'your-owner-email@example.com'
     on conflict do nothing;
     ```
   - *(Optional)* Link the seeded `spice-garden` restaurant to your account:
     ```sql
     update public.restaurants
     set owner_id = (select id from auth.users where email = 'your-owner-email@example.com')
     where slug = 'spice-garden';
     ```
7. Start the dev server:
   ```bash
   npm install
   npm run dev
   ```

---

## Deployment

### Option A: Vercel (Recommended)
1. Push this repository to GitHub.
2. Import the repo in [vercel.com](https://vercel.com).
3. Framework Preset: **Vite** (Build command: `npm run build`, Output directory: `dist`).
4. Add environment variables from `.env.example`:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_SUPER_ADMIN_EMAILS`
5. Deploy! `vercel.json` is pre-configured so deep routes like `/spice-garden/menu?table=5` work on refresh.

### Option B: Hostinger (Shared Hosting / Static Node Build)
1. Create `.env` locally with your production Supabase keys.
2. Run:
   ```bash
   npm run build
   ```
3. Upload **all contents** of the `dist/` folder (including the hidden `.htaccess` file copied from `public/.htaccess`) to `public_html/`.
4. Ensure SSL (HTTPS) is enabled in Hostinger hPanel — **HTTPS is required by mobile browsers for Dine-in GPS Geolocation verification**.

---

## Security Notes

- **Tamper-proof Billing:** PostgreSQL triggers (`protect_restaurant_insert`, `protect_restaurant_subscription`) prevent restaurant owners from editing `plan_type`, `subscription_active`, or `subscription_end_date`. Only users in `public.super_admins` (or `service_role`) can modify subscription fields.
- **Server-side Order Integrity:** The `enforce_order_integrity` trigger forces initial status to `received`, computes `delivery_fee` from `restaurants.delivery_charge`, validates Delivery address/landmark, recomputes `total_amount`, and enforces the Dine-in Haversine geofence radius server-side.
- **Kitchen Display Protection:** Unauthenticated KDS updates are constrained by the `protect_order_update` trigger so only `status` and `updated_at` can be changed. If you prefer strictly authenticated kitchen tablets in high-security setups, replace the public `orders` SELECT/UPDATE policies in `supabase/schema.sql` with authenticated staff/owner checks.
- **Manual WhatsApp Compliance:** Links use standard `https://wa.me/` click-to-chat URLs. Your staff manually reviews and taps Send in WhatsApp — zero ban risk and zero API billing.
