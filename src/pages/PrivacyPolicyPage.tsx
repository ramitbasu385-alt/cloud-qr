import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, Mail, Lock } from 'lucide-react';
import { SAAS_CONFIG } from '../lib/config';

const LAST_UPDATED = '29 December 2026';

export function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto max-w-4xl px-4 py-4 flex items-center justify-between gap-3">
          <Link to="/" className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-600 text-white text-xs font-extrabold">
              QR
            </span>
            Cloud <span className="text-orange-600">QR</span>
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back Home
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-10 space-y-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 shadow-xs space-y-8">
          <div className="border-b border-slate-100 pb-6 space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
              <ShieldCheck className="h-3.5 w-3.5" /> Privacy &amp; Data Protection
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
              Privacy Policy
            </h1>
            <p className="text-xs text-slate-500">
              Last updated: {LAST_UPDATED} • Aligned with India&apos;s Digital Personal Data
              Protection (DPDP) Act, 2023 principles
            </p>
          </div>

          <section className="space-y-2 text-sm leading-relaxed text-slate-600">
            <h2 className="text-base font-extrabold text-slate-900">1. Who We Are &amp; Our Role</h2>
            <p>
              <strong>{SAAS_CONFIG.brandName}</strong> is a software-as-a-service (SaaS) platform
              providing digital QR menus, order management, Kitchen Display System (KDS), and
              customer record tools for restaurants, cafés, and cloud kitchens.
            </p>
            <p>
              Under applicable data protection principles, each individual restaurant or cloud
              kitchen using {SAAS_CONFIG.brandName} acts as the <strong>Data Fiduciary</strong> for
              the customer order data it collects and any WhatsApp/promotional messages it sends.{' '}
              {SAAS_CONFIG.brandName} acts strictly as a <strong>Data Processor</strong> providing
              secure software hosting and storage on the restaurant&apos;s behalf.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-slate-600">
            <h2 className="text-base font-extrabold text-slate-900">2. What Data We Collect</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>Customer Order Information:</strong> Name, phone number, order items, order
                notes, optional table number (for Dine-in), delivery address &amp; landmark (for
                Delivery), and optional UPI transaction reference (UTR) entered manually by the
                customer.
              </li>
              <li>
                <strong>Optional Dine-in Location (GPS):</strong> Only when a customer selects{' '}
                <em>Dine-in</em> and grants browser permission, GPS coordinates are checked to
                verify the customer is inside the restaurant&apos;s geofence radius.
              </li>
              <li>
                <strong>Restaurant Owner Account Data:</strong> Email address, restaurant name,
                menu details, UPI ID for direct customer payments, and WhatsApp order number.
              </li>
              <li>
                <strong>What We Never Collect:</strong> We never store credit/debit card numbers,
                CVVs, bank passwords, or UPI PINs.
              </li>
            </ul>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-slate-600">
            <h2 className="text-base font-extrabold text-slate-900">3. How Data Is Used</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>To transmit, display, track, and fulfill food orders for the chosen restaurant.</li>
              <li>To generate anonymous aggregate menu insights (e.g., Bestsellers &amp; combo pairings) without exposing customer personal details.</li>
              <li>To verify restaurant owner login, kitchen staff PIN access, and subscription billing requests.</li>
              <li>
                <strong>We NEVER sell, rent, or trade</strong> customer or restaurant data, and one
                restaurant can never view another restaurant&apos;s orders or customer list.
              </li>
            </ul>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-slate-600">
            <h2 className="text-base font-extrabold text-slate-900">
              4. Security &amp; Third-Party Infrastructure
            </h2>
            <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
              <Lock className="h-4 w-4 shrink-0 text-orange-600 mt-0.5" />
              <span>
                Data is transmitted over encrypted HTTPS and stored on Supabase (PostgreSQL with
                strict tenant-isolated Row-Level Security). Kitchen staff PINs are bcrypt-hashed
                and rate-limited. The web app is served via Cloudflare infrastructure. Optional
                click-to-chat buttons open WhatsApp (<code>wa.me</code>) directly on the user&apos;s
                device; WhatsApp&apos;s own privacy policy applies inside WhatsApp.
              </span>
            </div>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-slate-600">
            <h2 className="text-base font-extrabold text-slate-900">
              5. Your Rights (Access, Correction &amp; Deletion)
            </h2>
            <p>
              Customers and restaurant owners may request access to, correction of, or permanent
              deletion of their personal data at any time. To opt out of promotional WhatsApp
              messages from a specific restaurant, simply reply &ldquo;STOP&rdquo; to that
              restaurant directly.
            </p>
            <p>
              To submit a data deletion or privacy request, email our Grievance &amp; Privacy
              Contact below with your phone number (or account email) and restaurant name. Verified
              requests are typically processed within <strong>7 business days</strong>.
            </p>
          </section>

          <section className="rounded-2xl border border-orange-200 bg-orange-50/60 p-5 space-y-2">
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Mail className="h-4 w-4 text-orange-600" /> Grievance &amp; Privacy Contact
            </h2>
            <p className="text-xs text-slate-700">
              Email:{' '}
              <a
                href={`mailto:${SAAS_CONFIG.supportEmail}`}
                className="font-bold text-orange-700 hover:underline"
              >
                {SAAS_CONFIG.supportEmail}
              </a>
            </p>
            <p className="text-xs text-slate-500">
              See also our{' '}
              <Link to="/terms" className="font-semibold text-orange-700 hover:underline">
                Terms of Service
              </Link>
              .
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
