import { Lock, Sparkles, MessageCircle } from 'lucide-react';
import type { Restaurant } from '../types/database';
import { isSubscriptionExpired, formatDateOnly } from '../lib/format';

export function ProLockOverlay({
  restaurant,
  featureName,
  description,
}: {
  restaurant: Restaurant;
  featureName: string;
  description: string;
}) {
  const expired = isSubscriptionExpired(restaurant.subscription_end_date);
  const reason = !restaurant.subscription_active
    ? 'Your subscription is currently inactive.'
    : restaurant.plan_type === 'basic'
      ? 'This feature is available on the Pro plan.'
      : expired
        ? `Your Pro subscription expired on ${formatDateOnly(restaurant.subscription_end_date)}.`
        : 'Upgrade to Pro to unlock this feature.';

  return (
    <div className="relative overflow-hidden rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 via-white to-orange-50 p-8 sm:p-10 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 ring-1 ring-amber-200">
        <Lock className="h-7 w-7" />
      </div>
      <div className="inline-flex items-center gap-1.5 rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-800">
        <Sparkles className="h-3.5 w-3.5" /> PRO FEATURE LOCKED
      </div>
      <h3 className="mt-3 text-xl font-bold text-slate-900">{featureName}</h3>
      <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">{description}</p>
      <p className="mt-3 inline-block rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-amber-800 border border-amber-200">
        {reason}
      </p>
      <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <MessageCircle className="h-4 w-4 text-emerald-600" />
          Pay via UPI &amp; ask the Cloud QR owner to flip your account to Pro in Super Admin — unlocks instantly!
        </span>
      </div>
    </div>
  );
}
