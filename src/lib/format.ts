import type { Restaurant } from '../types/database';

export function formatCurrency(amount: number, symbol = '₹'): string {
  const numeric = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  return `${symbol}${numeric.toLocaleString('en-IN', {
    minimumFractionDigits: numeric % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateOnly(isoOrDate: string | null): string {
  if (!isoOrDate) return 'No expiry';
  const date = new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) return isoOrDate;
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatElapsed(createdAtIso: string, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(createdAtIso).getTime()) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function elapsedMinutes(createdAtIso: string, nowMs: number): number {
  return Math.max(0, (nowMs - new Date(createdAtIso).getTime()) / 60000);
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Checks whether a restaurant's subscription date has expired.
 */
export function isSubscriptionExpired(endDate: string | null): boolean {
  if (!endDate) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const end = new Date(`${endDate}T00:00:00`);
  return end < today;
}

/**
 * Single source of truth for Pro feature gating in the frontend.
 * Matches `public.is_restaurant_pro_active()` in supabase/schema.sql.
 */
export function isProActive(restaurant: Restaurant | null | undefined): boolean {
  if (!restaurant) return false;
  if (!restaurant.subscription_active) return false;
  if (restaurant.plan_type !== 'pro') return false;
  if (isSubscriptionExpired(restaurant.subscription_end_date)) return false;
  return true;
}

export function generateOrderNumber(): string {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `CQ-${mm}${dd}-${rand}`;
}

export function isToday(iso: string): boolean {
  const d = new Date(iso);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}
