import { Link } from 'react-router-dom';
import {
  QrCode,
  ChefHat,
  MapPin,
  MessageCircle,
  Download,
  ArrowRight,
  Check,
  Sparkles,
  Smartphone,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '../components/ui/Button';

export function HomePage() {
  const features = [
    {
      icon: Smartphone,
      title: 'Instant QR Table Ordering',
      desc: 'Guests scan the table QR code on their phone to browse dishes, choose add-ons or spice levels, and order in seconds — zero app download required.',
    },
    {
      icon: MapPin,
      title: 'GPS-Verified Dine-in Security',
      desc: 'Smart geofence verification blocks fake dine-in orders placed outside your restaurant, while keeping takeaway and delivery checkout completely friction-free.',
    },
    {
      icon: ChefHat,
      title: 'Private Real-Time Kitchen Display',
      desc: 'Live dark-mode order board exclusively for your restaurant staff with timers, order-type filters, audio chime alerts, and one-tap status updates.',
    },
    {
      icon: Clock,
      title: 'Live Customer Order Tracker',
      desc: 'Every guest tracks their order status in real time — from Received to Preparing, Ready, and Served — reducing counter crowding and repeat questions.',
    },
    {
      icon: MessageCircle,
      title: 'Repeat Customer WhatsApp CRM',
      desc: 'Automatically group guests by phone number to see top spenders and repeat visits, then send personalized WhatsApp offers with one click.',
    },
    {
      icon: Download,
      title: 'One-Click Excel / CSV Reports',
      desc: 'Export complete orders and customer lists directly from your dashboard anytime for accounting, promotions, and business insights.',
    },
  ];

  const basicFeatures = [
    'Branded digital QR menu & table-specific QR generator',
    'Dish customization (add-ons, spice levels, notes)',
    'Dine-in GPS check, Takeaway & Delivery checkout',
    'Private real-time Kitchen Display (KDS) with audio alerts',
    'Live customer order tracking page',
    'Menu CRUD & instant In Stock / Out of Stock toggle',
  ];

  const proFeatures = [
    'Everything included in Basic',
    'Repeat Customers CRM (orders, spend & visit history)',
    'One-click manual WhatsApp promo sender (wa.me)',
    'Customizable WhatsApp message templates',
    'One-click CSV export for Orders & Customers',
    'Instant activation & renewal via UPI',
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Clean Public Navbar (No Super Admin or Tenant Links) */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-600 text-white shadow-sm">
              <QrCode className="h-5 w-5" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              Cloud <span className="text-orange-600">QR</span>
            </span>
          </Link>

          <nav className="flex items-center gap-2 sm:gap-3">
            <Link to="/login">
              <Button variant="ghost" size="sm">
                Sign In
              </Button>
            </Link>
            <Link to="/login?mode=signup">
              <Button variant="primary" size="sm">
                Register Restaurant
              </Button>
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-slate-950 text-white">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(234,88,12,0.3),_transparent_55%),radial-gradient(ellipse_at_bottom_left,_rgba(245,158,11,0.18),_transparent_50%)]" />
        <div className="relative mx-auto max-w-6xl px-4 py-20 sm:py-28">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/20 px-3.5 py-1 text-xs font-semibold text-orange-300 ring-1 ring-orange-400/30">
              <Sparkles className="h-3.5 w-3.5" /> Built for Cafés, Bistros &amp; Restaurants
            </span>
            <h1 className="mt-5 text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08]">
              Smart QR Ordering, Live Kitchen Display &amp;{' '}
              <span className="text-orange-400">WhatsApp CRM</span>.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
              Give every restaurant its own private digital menu, GPS-verified dine-in ordering,
              delivery checkout, real-time kitchen board, and repeat-customer CRM — completely
              isolated and ready in minutes.
            </p>

            <div className="mt-9 flex flex-col sm:flex-row gap-3">
              <Link to="/login?mode=signup">
                <Button variant="primary" size="lg" className="w-full sm:w-auto px-7">
                  Register Your Restaurant <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/spice-garden/menu?table=5">
                <Button
                  variant="secondary"
                  size="lg"
                  className="w-full sm:w-auto bg-white/10 text-white border-white/20 hover:bg-white/20"
                >
                  View Sample Menu
                </Button>
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400" /> Private per-restaurant workspace
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-emerald-400" /> No WhatsApp API fees
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-emerald-400" /> Works on any phone &amp; tablet
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <div className="text-center max-w-xl mx-auto mb-10">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Go Live in 3 Simple Steps
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                step: '01',
                title: 'Create Your Restaurant Account',
                desc: 'Register with your restaurant name and email to unlock your own private Admin dashboard and Kitchen Display.',
              },
              {
                step: '02',
                title: 'Add Menu & Print Table QRs',
                desc: 'Upload dishes with prices, add-ons, and stock toggles. Print table-specific QR codes in one click.',
              },
              {
                step: '03',
                title: 'Receive Live Orders & Grow',
                desc: 'Orders chime straight into your kitchen screen, guests track progress live, and Pro CRM drives repeat orders.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-6"
              >
                <span className="text-xs font-extrabold tracking-widest text-orange-600">
                  STEP {item.step}
                </span>
                <h3 className="mt-2 text-lg font-bold text-slate-900">{item.title}</h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Everything Your Restaurant Needs to Run Smoothly
          </h2>
          <p className="mt-2 text-sm sm:text-base text-slate-600">
            Every restaurant gets its own isolated dashboard, menu, kitchen screen, and customer
            records — never shared with other restaurants.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs hover:shadow-md transition-shadow"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 text-orange-600 ring-1 ring-orange-100">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900">{f.title}</h3>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Plans Comparison */}
      <section className="border-t border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-5xl px-4">
          <div className="text-center max-w-xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Simple Plans for Every Stage
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600">
              Start with Basic QR ordering and Kitchen Display, and upgrade to Pro anytime for
              Repeat Customer CRM and CSV exports.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Basic Plan */}
            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-7 flex flex-col">
              <h3 className="text-lg font-bold text-slate-900">Basic</h3>
              <p className="mt-1 text-sm text-slate-500">
                Digital QR ordering &amp; live kitchen operations.
              </p>
              <ul className="mt-6 space-y-3 flex-1">
                {basicFeatures.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-slate-700">
                    <Check className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Link to="/login?mode=signup" className="mt-7 block">
                <Button variant="secondary" size="lg" className="w-full">
                  Get Started
                </Button>
              </Link>
            </div>

            {/* Pro Plan */}
            <div className="relative rounded-3xl border-2 border-orange-500 bg-gradient-to-br from-orange-50 via-white to-amber-50 p-7 shadow-md flex flex-col">
              <span className="inline-flex w-fit items-center gap-1 rounded-full bg-orange-600 px-3 py-1 text-[11px] font-bold text-white">
                <Sparkles className="h-3 w-3" /> MOST POPULAR
              </span>
              <h3 className="mt-3 text-lg font-bold text-slate-900">Pro</h3>
              <p className="mt-1 text-sm text-slate-600">
                Full ordering, KDS, Repeat Customers CRM, WhatsApp &amp; Exports.
              </p>
              <ul className="mt-6 space-y-3 flex-1">
                {proFeatures.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-slate-800">
                    <Check className="h-4 w-4 shrink-0 text-orange-600 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Link to="/login?mode=signup" className="mt-7 block">
                <Button variant="primary" size="lg" className="w-full">
                  Register &amp; Upgrade to Pro
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-slate-950 py-8 text-center text-xs text-slate-400">
        <div className="mx-auto max-w-6xl px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="font-semibold text-white">
            Cloud <span className="text-orange-400">QR</span>
          </p>
          <p>© {new Date().getFullYear()} Cloud QR. Smart QR Ordering &amp; Kitchen Display Platform.</p>
          <Link to="/login" className="text-slate-300 hover:text-orange-400">
            Restaurant Sign In
          </Link>
        </div>
      </footer>
    </div>
  );
}
