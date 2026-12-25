import { AlertTriangle } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';

export function ConfigBanner() {
  if (isSupabaseConfigured) return null;

  return (
    <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-amber-900">
      <div className="mx-auto flex max-w-6xl items-center gap-2.5 text-xs sm:text-sm">
        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
        <p>
          <span className="font-semibold">Supabase is not configured yet.</span>{' '}
          Copy <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-xs">.env.example</code>{' '}
          to <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-xs">.env</code>, add your{' '}
          <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-xs">VITE_SUPABASE_URL</code>{' '}
          and <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-xs">VITE_SUPABASE_ANON_KEY</code>,
          and run <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-xs">supabase/schema.sql</code>.
        </p>
      </div>
    </div>
  );
}
