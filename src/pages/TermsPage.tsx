import { Link } from 'react-router-dom';
import { ArrowLeft, FileText, AlertTriangle, Mail } from 'lucide-react';
import { SAAS_CONFIG } from '../lib/config';

const LAST_UPDATED = '29 December 2026';

export function TermsPage() {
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
            <div className="inline-flex items-center gap-2 rounded-full bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700 ring-1 ring-orange-200">
              <FileText className="h-3.5 w-3.5" /> Service Agreement
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
              Terms of Service
            </h1>
            <p className="text-xs text-slate-500">Last updated: {LAST_UPDATED}</p>
          </div>

          {/* Highlighted FSSAI & Software-Only Disclaimer */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-5 flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
            <div className="space-y-1 text-sm text-amber-950">
              <p className="font-extrabold">Software Provider Only (FSSAI &amp; Food Disclaimer)</p>
              <p className="text-xs leading-relaxed text-amber-900">
                <strong>{SAAS_CONFIG.brandName}</strong> is strictly a software/technology provider
                (SaaS). We do not prepare, store, pack, deliver, or sell food, and we do not act as a
                food marketplace or aggregator. Food quality, hygiene, pricing, allergen accuracy,
                GST/taxes, delivery fulfillment, order disputes, customer refunds, and{' '}
                <strong>FSSAI licensing &amp; compliance</strong> are the{' '}
                <strong>sole responsibility of the respective restaurant or cloud kitchen</strong>.
              </p>
            </div>
          </div>

          <section className="space-y-2 text-sm leading-relaxed text-slate-600">
            <h2 className="text-base font-extrabold text-slate-900">
              1. Direct Customer Payments (UPI / Cash)
            </h2>
            <p>
              When a customer orders food using a restaurant&apos;s QR menu, all food payments go
              directly to that restaurant via cash or the restaurant&apos;s own UPI ID.{' '}
              {SAAS_CONFIG.brandName} does not collect, hold, or process customer food payments.
              Restaurant owners are responsible for verifying actual payment receipt in their bank
              or UPI app before fulfilling orders.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-slate-600">
            <h2 className="text-base font-extrabold text-slate-900">
              2. Restaurant Owner Responsibilities &amp; Data Compliance
            </h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                Keep your account password and 4-digit Kitchen Staff PIN confidential and update
                them promptly when staff changes.
              </li>
              <li>
                Use customer contact details lawfully and in accordance with India&apos;s DPDP Act,
                2023. Obtain valid customer consent before sending promotional WhatsApp messages and
                honor opt-out (&ldquo;STOP&rdquo;) or deletion requests promptly.
              </li>
              <li>
                Ensure any QR flyers or links placed inside third-party delivery orders comply with
                the respective delivery platform&apos;s seller terms and conditions.
              </li>
              <li>
                Only upload menu images and content that you own or have permission to use.
              </li>
            </ul>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-slate-600">
            <h2 className="text-base font-extrabold text-slate-900">
              3. Subscriptions, Cancellation &amp; Payments
            </h2>
            <p>
              {SAAS_CONFIG.brandName} is offered as a prepaid monthly digital subscription to
              restaurants and cloud kitchens. Once a subscription period is activated,{' '}
              <strong>subscription fees are non-refundable</strong> (except in the case of a
              verified duplicate payment error). You may stop renewing your plan at any time before
              the next billing cycle with no cancellation penalty.
            </p>
            <p>
              {SAAS_CONFIG.brandName} reserves the right to pause or terminate accounts that violate
              applicable laws, misuse the platform, or fail to renew an expired subscription.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-slate-600">
            <h2 className="text-base font-extrabold text-slate-900">
              4. Availability &amp; Limitation of Liability
            </h2>
            <p>
              We work to keep {SAAS_CONFIG.brandName} fast and reliable, but uninterrupted uptime
              cannot be guaranteed (for example, due to customer internet connectivity, browser
              behavior, or third-party cloud/WhatsApp outages). To the maximum extent permitted by
              law, {SAAS_CONFIG.brandName}&apos;s total liability arising from use of the software
              shall not exceed the subscription fees paid by the affected restaurant during the
              preceding 30 days.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-slate-600">
            <h2 className="text-base font-extrabold text-slate-900">
              5. Governing Law &amp; Updates
            </h2>
            <p>
              These Terms are governed by the laws of India. We may update these Terms or our{' '}
              <Link to="/privacy" className="font-semibold text-orange-700 hover:underline">
                Privacy Policy
              </Link>{' '}
              from time to time; continued use of the platform after updates constitutes acceptance
              of the revised terms.
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-1.5">
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Mail className="h-4 w-4 text-orange-600" /> Contact
            </h2>
            <p className="text-xs text-slate-700">
              Questions about these Terms? Email{' '}
              <a
                href={`mailto:${SAAS_CONFIG.supportEmail}`}
                className="font-bold text-orange-700 hover:underline"
              >
                {SAAS_CONFIG.supportEmail}
              </a>
              .
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
