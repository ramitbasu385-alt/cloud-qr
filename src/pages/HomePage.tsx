import { useState, useEffect } from 'react';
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
  BellRing,
  Flame,
  TrendingUp,
  Menu,
  X,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Tilt3D } from '../components/Tilt3D';
import { Reveal } from '../components/Reveal';
import { SAAS_CONFIG, buildSalesWhatsAppUrl } from '../lib/config';

type DemoStep = 'customer' | 'kitchen' | 'owner';

export function HomePage() {
  const [heroTilt, setHeroTilt] = useState({ rx: 0, ry: 0 });
  const [activeStep, setActiveStep] = useState<DemoStep>('customer');
  const [pauseAuto, setPauseAuto] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Auto-cycle the 3D interactive walkthrough every 4.5 seconds unless user clicked a tab
  useEffect(() => {
    if (pauseAuto) return;
    const order: DemoStep[] = ['customer', 'kitchen', 'owner'];
    const id = window.setInterval(() => {
      setActiveStep((prev) => order[(order.indexOf(prev) + 1) % order.length]);
    }, 4500);
    return () => window.clearInterval(id);
  }, [pauseAuto]);

  const handleHeroMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setHeroTilt({ rx: -py * 10, ry: px * 12 });
  };

  const handleHeroMouseLeave = () => setHeroTilt({ rx: 0, ry: 0 });

  const waBasicUrl = buildSalesWhatsAppUrl('Basic');
  const waProUrl = buildSalesWhatsAppUrl('Pro');
  const waDemoUrl = buildSalesWhatsAppUrl('Demo');

  const features = [
    {
      icon: Smartphone,
      title: 'Instant QR Table Ordering',
      desc: 'Guests scan the table QR on their phone, customize add-ons or spice levels, and order in seconds — zero app download required.',
      tone: 'from-orange-500 to-amber-500',
    },
    {
      icon: MapPin,
      title: 'GPS-Verified Dine-in Security',
      desc: 'Smart geofence check blocks fake dine-in orders outside your restaurant, while keeping takeaway and delivery friction-free.',
      tone: 'from-emerald-500 to-teal-500',
    },
    {
      icon: ChefHat,
      title: 'Private Real-Time Kitchen Display',
      desc: 'Dark-mode order board exclusively for your kitchen with live timers, filters, chime alerts, and one-tap status transitions.',
      tone: 'from-slate-800 to-slate-950',
    },
    {
      icon: Clock,
      title: 'Live Customer Order Tracker',
      desc: 'Every guest tracks progress live — Received → Preparing → Ready → Served — reducing counter crowding and repeat questions.',
      tone: 'from-sky-500 to-blue-600',
    },
    {
      icon: MessageCircle,
      title: 'Repeat Customer WhatsApp CRM',
      desc: 'Auto-group guests by phone number to spot VIP repeat diners and send personalized WhatsApp offers with one green button.',
      tone: 'from-emerald-600 to-green-500',
    },
    {
      icon: Download,
      title: 'One-Click Excel / CSV Reports',
      desc: 'Export complete orders and customer lists directly from your dashboard anytime for accounting, offers, and insights.',
      tone: 'from-violet-600 to-purple-600',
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

  const demoTabs: Array<{
    id: DemoStep;
    badge: string;
    title: string;
    desc: string;
    icon: typeof Smartphone;
  }> = [
    {
      id: 'customer',
      badge: '01 • Guest Phone',
      title: 'Scans QR & Orders',
      desc: 'Customer scans Table #5 QR, adds extra cheese or spice level, verifies GPS inside your café, and gets a live order tracker.',
      icon: Smartphone,
    },
    {
      id: 'kitchen',
      badge: '02 • Kitchen Tablet',
      title: 'Chimes Live in KDS',
      desc: 'Instant sound alert inside your private kitchen screen. Chef sees customizations clearly and taps Preparing → Ready → Served.',
      icon: ChefHat,
    },
    {
      id: 'owner',
      badge: '03 • Owner Dashboard',
      title: 'Grows Repeat Sales',
      desc: 'See today’s revenue, aggregate repeat diners by phone, export CSV sheets, and launch pre-filled WhatsApp offers in one click.',
      icon: TrendingUp,
    },
  ];

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-50 text-slate-900">
      {/* Clean Sticky Glass Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-lg">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 text-white shadow-md shadow-orange-500/25 transition-transform group-hover:scale-105 group-hover:rotate-3">
              <QrCode className="h-5 w-5" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              Cloud <span className="text-orange-600">QR</span>
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden sm:flex items-center gap-3">
            <a
              href="#how-it-works"
              className="text-sm font-medium text-slate-600 hover:text-orange-600 transition-colors"
            >
              How It Works
            </a>
            <a
              href="#pricing"
              className="text-sm font-medium text-slate-600 hover:text-orange-600 transition-colors mr-1"
            >
              Pricing
            </a>
            <Link to="/login">
              <Button variant="ghost" size="sm">
                Sign In
              </Button>
            </Link>
            <Link to="/login?mode=signup">
              <Button variant="primary" size="sm" className="relative overflow-hidden animate-shimmer">
                Register Restaurant
              </Button>
            </Link>
          </nav>

          {/* Mobile Compact Actions + Hamburger */}
          <div className="flex sm:hidden items-center gap-2">
            <Link to="/login?mode=signup" onClick={() => setMobileMenuOpen(false)}>
              <Button variant="primary" size="sm" className="relative overflow-hidden animate-shimmer px-3">
                Register
              </Button>
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 active:scale-95 transition-all cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="sm:hidden border-t border-slate-200/80 bg-white/95 backdrop-blur-lg px-4 py-3 shadow-lg animate-slide-up">
            <div className="flex flex-col gap-1">
              <a
                href="#how-it-works"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-orange-50 hover:text-orange-700 transition-colors"
              >
                How It Works
              </a>
              <a
                href="#pricing"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-orange-50 hover:text-orange-700 transition-colors"
              >
                Pricing
              </a>
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-orange-50 hover:text-orange-700 transition-colors"
              >
                Sign In
              </Link>
              <div className="pt-2 mt-1 border-t border-slate-100">
                <Link
                  to="/login?mode=signup"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block"
                >
                  <Button variant="primary" size="md" className="w-full">
                    Register Restaurant <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* ================= 3D ANIMATED HERO ================= */}
      <section
        onMouseMove={handleHeroMouseMove}
        onMouseLeave={handleHeroMouseLeave}
        className="relative overflow-hidden bg-slate-950 text-white"
      >
        {/* Animated drifting perspective grid */}
        <div
          aria-hidden="true"
          className="animate-grid-drift pointer-events-none absolute inset-0 opacity-45"
        />
        {/* Orbiting ambient glow orbs */}
        <div
          aria-hidden="true"
          className="animate-orbit-orb pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-orange-600/35 blur-[110px]"
        />
        <div
          aria-hidden="true"
          className="animate-orbit-orb pointer-events-none absolute -bottom-28 -left-24 h-96 w-96 rounded-full bg-amber-500/20 blur-[120px]"
          style={{ animationDelay: '-4s' }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/20 via-transparent to-slate-950"
        />

        <div className="relative mx-auto grid max-w-6xl grid-cols-1 lg:grid-cols-12 items-center gap-12 px-4 py-16 sm:py-24">
          {/* Left Copy */}
          <div className="lg:col-span-6 z-10">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-400/30 bg-orange-500/15 px-3.5 py-1 text-xs font-semibold text-orange-300 backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5" /> Smart Restaurant Platform
            </span>
            <h1 className="mt-5 text-4xl sm:text-5xl xl:text-[54px] font-extrabold tracking-tight leading-[1.08]">
              Smart QR Ordering,{' '}
              <span className="bg-gradient-to-r from-orange-400 via-amber-300 to-orange-500 bg-clip-text text-transparent">
                Live 3D Kitchen
              </span>{' '}
              &amp; WhatsApp CRM.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
              Every restaurant gets its own private QR menu, GPS-verified dine-in ordering,
              delivery checkout, real-time kitchen display, and repeat-customer CRM — beautifully
              connected in real time.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row gap-3">
              <Link to="/login?mode=signup">
                <Button
                  variant="primary"
                  size="lg"
                  className="relative overflow-hidden animate-shimmer w-full sm:w-auto px-7 shadow-lg shadow-orange-600/30"
                >
                  Register Your Restaurant <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/spice-garden/menu?table=5">
                <Button
                  variant="secondary"
                  size="lg"
                  className="w-full sm:w-auto bg-white/10 text-white border-white/20 hover:bg-white/20 backdrop-blur-sm"
                >
                  View Sample Menu
                </Button>
              </Link>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400" /> Private per-restaurant data
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-emerald-400" /> Zero WhatsApp API fees
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-emerald-400" /> Works on every phone
              </span>
            </div>
          </div>

          {/* Right 3D Floating Interactive Stage */}
          <div className="lg:col-span-6 perspective-stage flex items-center justify-center py-6">
            <div
              className="preserve-3d relative w-full max-w-[440px] h-[390px] sm:h-[430px] transition-transform duration-150 ease-out"
              style={{
                transform: `rotateX(${heroTilt.rx}deg) rotateY(${heroTilt.ry}deg)`,
              }}
            >
              {/* Back Layer: Floating 3D Kitchen KDS Tablet */}
              <div className="animate-float-3d-b preserve-3d absolute right-0 top-6 w-[250px] sm:w-[285px] rounded-2xl border border-slate-700/80 bg-slate-900/95 p-3.5 shadow-[0_30px_80px_rgba(0,0,0,0.65)] backdrop-blur-md">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <div className="flex items-center gap-1.5">
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-orange-600 text-white">
                      <ChefHat className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-[11px] font-bold text-white">Live KDS</span>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[9px] font-bold text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" /> LIVE
                  </span>
                </div>

                <div className="mt-2.5 space-y-2">
                  <div className="rounded-xl border border-orange-500/50 bg-slate-800/90 p-2.5">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-mono font-bold text-orange-300">TABLE #5</span>
                      <span className="font-mono text-emerald-300">02:14</span>
                    </div>
                    <p className="mt-1 text-[11px] font-bold text-white">2× Smoked Paneer Tikka</p>
                    <p className="text-[9px] text-amber-300">Spicy • Extra Mint Chutney</p>
                    <div className="mt-2 rounded-lg bg-amber-500 py-1 text-center text-[10px] font-extrabold text-slate-950">
                      Start Preparing
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-2.5 opacity-80">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-mono font-bold text-violet-300">DELIVERY</span>
                      <span className="font-mono text-sky-300">READY</span>
                    </div>
                    <p className="mt-1 text-[11px] font-semibold text-slate-200">
                      1× Hyderabadi Biryani
                    </p>
                  </div>
                </div>
              </div>

              {/* Front Layer: Floating 3D Customer Smartphone */}
              <div className="animate-float-3d-a preserve-3d absolute left-2 sm:left-4 bottom-2 w-[210px] sm:w-[230px] rounded-[2rem] border-4 border-slate-800 bg-white p-2.5 text-slate-900 shadow-[0_35px_90px_rgba(234,88,12,0.28)]">
                {/* Phone notch */}
                <div className="mx-auto mb-2 h-1.5 w-14 rounded-full bg-slate-200" />
                <div className="rounded-[1.35rem] bg-slate-50 p-2.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[11px] font-extrabold text-slate-900">Table #5 Menu</p>
                      <p className="text-[9px] text-slate-500">Tap to customize</p>
                    </div>
                    <div className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-orange-600 text-white overflow-hidden">
                      <QrCode className="h-4.5 w-4.5" />
                      <span className="animate-scan-line absolute inset-x-0 top-0 h-0.5 bg-white shadow-[0_0_8px_#fff]" />
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-2 shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-900">Paneer Tikka</span>
                      <span className="text-[10px] font-extrabold text-orange-600">₹290</span>
                    </div>
                    <div className="mt-1 flex gap-1">
                      <span className="rounded bg-orange-50 px-1.5 py-0.5 text-[8px] font-semibold text-orange-700">
                        <Flame className="inline h-2 w-2" /> Hot
                      </span>
                      <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[8px] font-semibold text-emerald-700">
                        +Chutney
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-2 shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-900">Garlic Naan</span>
                      <span className="text-[10px] font-extrabold text-orange-600">₹75</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-slate-900 px-3 py-2 text-[10px] font-bold text-white">
                    <span>2 items • ₹655</span>
                    <span className="text-orange-400">Order →</span>
                  </div>
                </div>
              </div>

              {/* Floating 3D Glass Badge 1: GPS Verified */}
              <div className="animate-float-badge absolute -left-2 top-8 flex items-center gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-950/85 px-3 py-2 text-xs font-bold text-emerald-300 shadow-2xl backdrop-blur-md">
                <MapPin className="h-4 w-4 text-emerald-400" />
                <div>
                  <p className="text-[10px] leading-tight">GPS Verified</p>
                  <p className="text-[9px] font-medium text-emerald-200/80">24m inside café</p>
                </div>
              </div>

              {/* Floating 3D Glass Badge 2: Sound Alert Bell */}
              <div className="animate-float-badge-slow absolute right-2 sm:right-6 top-0 flex items-center gap-2 rounded-2xl border border-amber-400/40 bg-slate-900/90 px-3 py-2 text-xs font-bold text-amber-300 shadow-2xl backdrop-blur-md">
                <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-amber-500/20">
                  <span className="animate-sound-wave absolute inset-0 rounded-full border border-amber-400" />
                  <BellRing className="h-3.5 w-3.5 text-amber-300" />
                </span>
                <span className="text-[10px]">New Order Chime!</span>
              </div>

              {/* Floating 3D Glass Badge 3: WhatsApp CRM */}
              <div className="animate-float-badge absolute right-0 bottom-8 flex items-center gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-600 px-3.5 py-2 text-[11px] font-bold text-white shadow-[0_20px_40px_rgba(16,185,129,0.4)]">
                <MessageCircle className="h-4 w-4" />
                <span>Send 15% Offer</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================= INTERACTIVE 3D 3-SCREEN WALKTHROUGH ================= */}
      <section id="how-it-works" className="relative border-b border-slate-200 bg-white py-20">
        <div className="mx-auto max-w-6xl px-4">
          <Reveal className="text-center max-w-2xl mx-auto mb-12">
            <span className="inline-block rounded-full bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700 ring-1 ring-orange-200">
              UNDERSTAND IT IN 15 SECONDS
            </span>
            <h2 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
              One Order, Three Connected Screens
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600">
              Each person only sees their own screen — tap any role below to preview the live
              flow.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Step Selector Buttons */}
            <div className="lg:col-span-5 space-y-3">
              {demoTabs.map((t) => {
                const Icon = t.icon;
                const active = activeStep === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setActiveStep(t.id);
                      setPauseAuto(true);
                    }}
                    className={`w-full text-left rounded-2xl border p-5 transition-all duration-300 cursor-pointer ${
                      active
                        ? 'border-orange-500 bg-gradient-to-r from-orange-50 to-amber-50/70 shadow-md -translate-y-0.5'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                          active
                            ? 'bg-orange-600 text-white shadow-sm'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <div>
                        <p
                          className={`text-[10px] font-extrabold uppercase tracking-wider ${
                            active ? 'text-orange-600' : 'text-slate-400'
                          }`}
                        >
                          {t.badge}
                        </p>
                        <h3 className="text-base font-bold text-slate-900">{t.title}</h3>
                      </div>
                    </div>
                    <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">{t.desc}</p>
                  </button>
                );
              })}
            </div>

            {/* 3D Animated Showcase Frame */}
            <div className="lg:col-span-7 perspective-stage">
              <Tilt3D maxTilt={8} className="rounded-3xl">
                <div
                  key={activeStep}
                  className="animate-slide-up rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 p-6 sm:p-8 text-white shadow-2xl min-h-[340px] flex flex-col justify-between"
                >
                  {activeStep === 'customer' && (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-2 rounded-full bg-orange-500/20 px-3 py-1 text-xs font-bold text-orange-300">
                          <Smartphone className="h-3.5 w-3.5" /> Customer Phone View
                        </span>
                        <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-[11px] font-bold text-emerald-300">
                          GPS OK • 18m away
                        </span>
                      </div>
                      <div className="my-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="rounded-2xl bg-white p-4 text-slate-900 shadow-lg">
                          <p className="text-xs font-bold text-orange-600">TABLE #5 • DINE-IN</p>
                          <p className="mt-1 text-base font-extrabold">Smoked Paneer Tikka</p>
                          <p className="text-xs text-slate-500">Hot • +Extra Mint Chutney</p>
                          <div className="mt-3 flex items-center justify-between">
                            <span className="font-extrabold">₹320</span>
                            <span className="rounded-lg bg-orange-600 px-2.5 py-1 text-[11px] font-bold text-white">
                              Added ✓
                            </span>
                          </div>
                        </div>
                        <div className="rounded-2xl bg-white/10 p-4 border border-white/15 backdrop-blur-sm">
                          <p className="text-xs font-bold text-amber-300">LIVE ORDER TRACKER</p>
                          <div className="mt-3 space-y-2 text-xs">
                            <div className="flex items-center gap-2 text-emerald-300 font-semibold">
                              <Check className="h-3.5 w-3.5" /> Received
                            </div>
                            <div className="flex items-center gap-2 text-orange-300 font-bold">
                              <span className="h-2.5 w-2.5 rounded-full bg-orange-400 animate-ping" />
                              Preparing now...
                            </div>
                            <div className="flex items-center gap-2 text-slate-500">
                              ○ Ready → Served
                            </div>
                          </div>
                        </div>
                      </div>
                      <p className="text-xs text-slate-400">
                        Supports Dine-in (GPS verified), Takeaway, and Delivery with address &amp;
                        landmark.
                      </p>
                    </>
                  )}

                  {activeStep === 'kitchen' && (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-2 rounded-full bg-amber-500/20 px-3 py-1 text-xs font-bold text-amber-300">
                          <ChefHat className="h-3.5 w-3.5" /> Private Kitchen KDS
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-[11px] font-bold text-emerald-300">
                          <BellRing className="h-3.5 w-3.5 animate-pulse" /> Sound Alert ON
                        </span>
                      </div>
                      <div className="my-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="rounded-2xl border-2 border-orange-500 bg-slate-800 p-4 shadow-lg">
                          <div className="flex justify-between text-xs">
                            <span className="font-mono font-bold text-orange-300">CQ-0412</span>
                            <span className="font-mono text-emerald-300">01:42</span>
                          </div>
                          <p className="mt-2 text-sm font-extrabold">2× Paneer Tikka</p>
                          <p className="text-[11px] text-amber-300">Spice: Hot • No Onions</p>
                          <div className="mt-4 rounded-xl bg-amber-500 py-2 text-center text-xs font-extrabold text-slate-950">
                            Start Preparing →
                          </div>
                        </div>
                        <div className="rounded-2xl border border-sky-500/50 bg-slate-800/80 p-4">
                          <div className="flex justify-between text-xs">
                            <span className="font-mono font-bold text-sky-300">TAKEAWAY</span>
                            <span className="font-mono text-amber-300">08:19</span>
                          </div>
                          <p className="mt-2 text-sm font-extrabold">1× Dum Biryani</p>
                          <p className="text-[11px] text-emerald-300">+ Extra Raita</p>
                          <div className="mt-4 rounded-xl bg-emerald-500 py-2 text-center text-xs font-extrabold text-slate-950">
                            Mark Served ✓
                          </div>
                        </div>
                      </div>
                      <p className="text-xs text-slate-400">
                        Strictly locked to the restaurant owner — no outsider can view or modify
                        tickets.
                      </p>
                    </>
                  )}

                  {activeStep === 'owner' && (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-2 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-300">
                          <TrendingUp className="h-3.5 w-3.5" /> Owner Admin &amp; Pro CRM
                        </span>
                        <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold text-white">
                          Export CSV ↓
                        </span>
                      </div>
                      <div className="my-6 space-y-3">
                        <div className="grid grid-cols-3 gap-2.5 text-center">
                          <div className="rounded-xl bg-white/10 p-3">
                            <p className="text-[10px] text-slate-300">Today</p>
                            <p className="text-xl font-extrabold text-white">48</p>
                          </div>
                          <div className="rounded-xl bg-white/10 p-3">
                            <p className="text-[10px] text-slate-300">Revenue</p>
                            <p className="text-xl font-extrabold text-emerald-400">₹18.4k</p>
                          </div>
                          <div className="rounded-xl bg-white/10 p-3">
                            <p className="text-[10px] text-slate-300">Repeat</p>
                            <p className="text-xl font-extrabold text-amber-300">62%</p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between rounded-2xl bg-white p-3.5 text-slate-900">
                          <div>
                            <p className="text-sm font-bold">Priya Sharma</p>
                            <p className="text-xs text-slate-500">5 orders • ₹2,480 spent</p>
                          </div>
                          <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white">
                            <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                          </span>
                        </div>
                      </div>
                      <p className="text-xs text-slate-400">
                        Opens wa.me directly with pre-filled personalized message — zero paid API
                        fees.
                      </p>
                    </>
                  )}
                </div>
              </Tilt3D>
            </div>
          </div>
        </div>
      </section>

      {/* ================= 3D TILT FEATURE CARDS ================= */}
      <section className="mx-auto max-w-6xl px-4 py-20">
        <Reveal className="text-center max-w-2xl mx-auto mb-14">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            Built for Speed, Privacy &amp; Growth
          </h2>
          <p className="mt-2 text-sm sm:text-base text-slate-600">
            Move your cursor over any card to feel the depth — every restaurant runs in its own
            isolated workspace.
          </p>
        </Reveal>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((f, idx) => {
            const Icon = f.icon;
            return (
              <Reveal key={f.title} delayMs={idx * 70}>
                <Tilt3D
                  maxTilt={11}
                  className="h-full rounded-3xl border border-slate-200 bg-white p-6 shadow-sm hover:shadow-xl transition-shadow"
                >
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${f.tone} text-white shadow-md`}
                  >
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="mt-5 text-lg font-bold text-slate-900">{f.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{f.desc}</p>
                </Tilt3D>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* ================= 3D PRICING CARDS ================= */}
      <section id="pricing" className="border-t border-slate-200 bg-white py-20">
        <div className="mx-auto max-w-5xl px-4">
          <Reveal className="text-center max-w-xl mx-auto mb-14">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
              Simple Plans for Every Stage
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600">
              Start with Basic QR ordering &amp; Kitchen Display, and upgrade to Pro anytime for
              Repeat Customer CRM and CSV exports.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
            <Reveal delayMs={0}>
              <Tilt3D
                maxTilt={7}
                className="h-full rounded-3xl border border-slate-200 bg-slate-50 p-8 flex flex-col shadow-sm hover:shadow-lg transition-shadow"
              >
                <h3 className="text-xl font-bold text-slate-900">Basic</h3>
                <p className="mt-1 text-sm text-slate-500">
                  Digital QR ordering &amp; live kitchen operations.
                </p>
                <div className="mt-5 flex items-baseline gap-1">
                  <span className="text-4xl font-extrabold tracking-tight text-slate-900">
                    {SAAS_CONFIG.basicPrice}
                  </span>
                  <span className="text-sm font-medium text-slate-500">
                    {SAAS_CONFIG.billingPeriod}
                  </span>
                </div>
                <p className="mt-1 text-xs font-semibold text-emerald-700">
                  0% commission per order
                </p>
                <ul className="mt-6 space-y-3 flex-1">
                  {basicFeatures.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-sm text-slate-700">
                      <Check className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-8 space-y-2.5">
                  <Link to="/login?mode=signup" className="block">
                    <Button variant="secondary" size="lg" className="w-full">
                      Register for Basic
                    </Button>
                  </Link>
                  {waBasicUrl && (
                    <a
                      href={waBasicUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-bold text-emerald-800 hover:bg-emerald-100 transition-colors"
                    >
                      <MessageCircle className="h-4 w-4 text-emerald-600" /> Ask on WhatsApp
                    </a>
                  )}
                </div>
              </Tilt3D>
            </Reveal>

            <Reveal delayMs={100}>
              <Tilt3D
                maxTilt={8}
                className="h-full rounded-3xl border-2 border-orange-500 bg-gradient-to-br from-orange-50 via-white to-amber-50 p-8 shadow-xl flex flex-col"
              >
                <span className="inline-flex w-fit items-center gap-1 rounded-full bg-orange-600 px-3 py-1 text-[11px] font-bold text-white shadow-sm">
                  <Sparkles className="h-3 w-3" /> MOST POPULAR
                </span>
                <h3 className="mt-3 text-xl font-bold text-slate-900">Pro</h3>
                <p className="mt-1 text-sm text-slate-600">
                  Full ordering, KDS, Repeat Customers CRM, WhatsApp &amp; Exports.
                </p>
                <div className="mt-5 flex items-baseline gap-1">
                  <span className="text-4xl font-extrabold tracking-tight text-slate-900">
                    {SAAS_CONFIG.proPrice}
                  </span>
                  <span className="text-sm font-medium text-slate-500">
                    {SAAS_CONFIG.billingPeriod}
                  </span>
                </div>
                <p className="mt-1 text-xs font-semibold text-orange-700">
                  0% commission • Instant UPI activation
                </p>
                <ul className="mt-6 space-y-3 flex-1">
                  {proFeatures.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-sm text-slate-800">
                      <Check className="h-4 w-4 shrink-0 text-orange-600 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-8 space-y-2.5">
                  <Link to="/login?mode=signup" className="block">
                    <Button
                      variant="primary"
                      size="lg"
                      className="relative overflow-hidden animate-shimmer w-full shadow-lg shadow-orange-600/25"
                    >
                      Register &amp; Upgrade to Pro
                    </Button>
                  </Link>
                  {waProUrl ? (
                    <a
                      href={waProUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 transition-colors"
                    >
                      <MessageCircle className="h-4 w-4" /> Upgrade via WhatsApp (UPI)
                    </a>
                  ) : (
                    <Link
                      to="/login?mode=signup"
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition-colors"
                    >
                      <MessageCircle className="h-4 w-4 text-emerald-600" /> Instant UPI Upgrade Available
                    </Link>
                  )}
                </div>
              </Tilt3D>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Final 3D CTA Banner */}
      <section className="relative overflow-hidden bg-slate-950 py-16 text-white">
        <div
          aria-hidden="true"
          className="animate-orbit-orb pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 h-64 w-96 rounded-full bg-orange-600/30 blur-[100px]"
        />
        <Reveal className="relative mx-auto max-w-3xl px-4 text-center">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Ready to Modernize Your Restaurant?
          </h2>
          <p className="mt-3 text-sm sm:text-base text-slate-300">
            Create your private restaurant workspace in under 60 seconds and print your first
            table QR code today.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link to="/login?mode=signup" className="inline-block">
              <Button
                variant="primary"
                size="lg"
                className="relative overflow-hidden animate-shimmer px-8 shadow-lg shadow-orange-600/30"
              >
                Launch Your Cloud QR <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            {waDemoUrl && (
              <a
                href={waDemoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-base font-semibold text-white shadow-lg shadow-emerald-600/25 hover:bg-emerald-500 transition-colors"
              >
                <MessageCircle className="h-5 w-5" /> Book Live Demo
              </a>
            )}
          </div>
        </Reveal>
      </section>

      <footer className="border-t border-slate-800 bg-slate-950 py-7 text-center text-xs text-slate-400">
        <div className="mx-auto max-w-6xl px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="font-semibold text-white">
            Cloud <span className="text-orange-400">QR</span>
          </p>
          <p>© {new Date().getFullYear()} Cloud QR. Smart QR Ordering &amp; Kitchen Display Platform.</p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link to="/privacy" className="text-slate-400 hover:text-orange-400 transition-colors">
              Privacy
            </Link>
            <Link to="/terms" className="text-slate-400 hover:text-orange-400 transition-colors">
              Terms
            </Link>
            <span className="text-slate-700">|</span>
            <Link to="/login" className="text-slate-300 hover:text-orange-400">
              Restaurant Sign In
            </Link>
            <span className="text-slate-700">|</span>
            <Link
              to="/super-admin"
              className="text-slate-500 hover:text-amber-400 transition-colors"
            >
              Super Admin
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
