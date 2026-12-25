import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  QrCode,
  ChefHat,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Download,
  ArrowRight,
  Store,
  Crown,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import type { Restaurant } from '../types/database';

export function HomePage() {
  const navigate = useNavigate();
  const { user, isSuperAdmin } = useAuth();
  const [slugInput, setSlugInput] = useState('spice-garden');
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    supabase
      .from('restaurants')
      .select('id, name, slug, plan_type, subscription_active')
      .order('created_at', { ascending: false })
      .limit(6)
      .then(({ data }) => {
        if (data) setRestaurants(data as Restaurant[]);
      });
  }, []);

  const features = [
    {
      icon: MapPin,
      title: 'Geofenced Dine-in Security',
      desc: 'Haversine GPS check blocks fake dine-in orders outside your restaurant radius — zero friction for takeaway or delivery.',
    },
    {
      icon: ChefHat,
      title: 'Real-Time Dark-Mode KDS',
      desc: 'Live kitchen order board powered by Supabase Realtime with timers, filters, audio chimes, and one-tap status transitions.',
    },
    {
      icon: MessageCircle,
      title: 'Manual WhatsApp CRM (Zero API Fees)',
      desc: 'Repeat customer aggregation by phone with green wa.me click-to-chat buttons using dynamic {name} promo templates.',
    },
    {
      icon: Download,
      title: 'One-Click CSV Exports',
      desc: 'Download complete Orders and Repeat Customers spreadsheets directly from the browser for campaigns and accounting.',
    },
    {
      icon: Crown,
      title: 'Instant Manual UPI SaaS Billing',
      desc: 'Owner-only /super-admin panel toggles Pro access, switches plans, or extends subscriptions +30 days with zero webhooks.',
    },
    {
      icon: ShieldCheck,
      title: 'Hardened Multi-Tenant RLS',
      desc: 'PostgreSQL triggers enforce delivery fees, order integrity, dine-in geofencing, and tamper-proof subscription fields.',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-600 text-white shadow-sm">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-extrabold tracking-tight text-slate-900">
                Cloud <span className="text-orange-600">QR</span>
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-2 sm:gap-3">
            {isSuperAdmin && (
              <Link to="/super-admin">
                <Button variant="dark" size="sm">
                  <Crown className="h-3.5 w-3.5 text-amber-400" /> Super Admin
                </Button>
              </Link>
            )}
            <Link to="/login">
              <Button variant={user ? 'secondary' : 'primary'} size="sm">
                {user ? 'Open Dashboard' : 'Restaurant Login'}
              </Button>
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-slate-950 text-white">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(234,88,12,0.28),_transparent_55%),radial-gradient(ellipse_at_bottom_left,_rgba(245,158,11,0.18),_transparent_50%)]" />
        <div className="relative mx-auto max-w-6xl px-4 py-16 sm:py-24">
          <div className="max-w-3xl">
            <Badge tone="orange" className="bg-orange-500/20 text-orange-300 ring-orange-400/30">
              Multi-Tenant • No n8n • No Paid WhatsApp APIs
            </Badge>
            <h1 className="mt-4 text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.1]">
              QR Ordering, Live KDS &amp; WhatsApp CRM in One{' '}
              <span className="text-orange-400">Cloud App</span>.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
              Launch multi-tenant digital menus with geofenced dine-in verification, real-time
              kitchen displays, repeat-customer CRM, and instant SaaS subscription controls — ready
              for GitHub + Vercel or Hostinger.
            </p>

            {/* Quick Route Opener */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (slugInput.trim()) {
                  navigate(`/${slugInput.trim().toLowerCase()}/menu?table=5`);
                }
              }}
              className="mt-8 flex flex-col sm:flex-row gap-2.5 max-w-xl"
            >
              <div className="relative flex-1">
                <Store className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={slugInput}
                  onChange={(e) => setSlugInput(e.target.value)}
                  placeholder="Enter restaurant slug (e.g. spice-garden)"
                  className="w-full rounded-xl border border-slate-700 bg-slate-900/90 py-3 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
                />
              </div>
              <Button type="submit" variant="primary" size="lg" className="shrink-0">
                Open Menu <ArrowRight className="h-4 w-4" />
              </Button>
            </form>

            <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-400">
              <Link to={`/${slugInput || 'spice-garden'}/kitchen`} className="hover:text-orange-400 underline underline-offset-4">
                Kitchen Display (KDS)
              </Link>
              <Link to={`/${slugInput || 'spice-garden'}/admin`} className="hover:text-orange-400 underline underline-offset-4">
                Restaurant Admin
              </Link>
              <Link to="/super-admin" className="hover:text-amber-400 underline underline-offset-4">
                Super Admin Panel
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Active Tenants Directory (when Supabase is connected) */}
      {restaurants.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-12">
          <h2 className="text-lg font-bold text-slate-900 mb-4">Registered Restaurants</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {restaurants.map((r) => (
              <div
                key={r.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-slate-900">{r.name}</h3>
                    <p className="text-xs text-slate-500 font-mono">/{r.slug}</p>
                  </div>
                  <Badge tone={r.plan_type === 'pro' && r.subscription_active ? 'emerald' : 'slate'}>
                    {r.plan_type === 'pro' ? 'PRO' : 'BASIC'}
                  </Badge>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link to={`/${r.slug}/menu?table=5`}>
                    <Button variant="primary" size="sm">QR Menu</Button>
                  </Link>
                  <Link to={`/${r.slug}/kitchen`}>
                    <Button variant="dark" size="sm">Kitchen</Button>
                  </Link>
                  <Link to={`/${r.slug}/admin`}>
                    <Button variant="secondary" size="sm">Admin</Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Features Grid */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Everything a Modern Restaurant Needs
          </h2>
          <p className="mt-2 text-sm sm:text-base text-slate-600">
            Built lean with React, TypeScript, Tailwind CSS, and Supabase — zero recurring webhook
            or middleware headaches.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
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

      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        Cloud QR • Multi-Tenant Restaurant Ordering, KDS &amp; CRM
      </footer>
    </div>
  );
}
