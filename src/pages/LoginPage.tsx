import { useState, useEffect } from 'react';
import { useNavigate, useLocation, useSearchParams, Link } from 'react-router-dom';
import { QrCode, Mail, Lock, Store, AlertCircle, CheckCircle2, ArrowLeft } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { slugify } from '../lib/format';
import { Button } from '../components/ui/Button';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user, signIn, signUp, isSuperAdmin, signOut } = useAuth();

  const [mode, setMode] = useState<'signin' | 'signup'>(
    searchParams.get('mode') === 'signup' ? 'signup' : 'signin'
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [restaurantName, setRestaurantName] = useState('');
  const [restaurantSlug, setRestaurantSlug] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [mySlug, setMySlug] = useState<string | null>(null);
  const [resolvingRedirect, setResolvingRedirect] = useState(false);

  // Onboarding form if user is logged in but hasn't created a restaurant yet
  const [createName, setCreateName] = useState('');
  const [createSlug, setCreateSlug] = useState('');
  const [creatingRest, setCreatingRest] = useState(false);

  const fromPath = (location.state as { from?: string } | null)?.from;

  useEffect(() => {
    if (!user) {
      setMySlug(null);
      return;
    }

    let active = true;
    setResolvingRedirect(true);

    supabase
      .from('restaurants')
      .select('slug')
      .eq('owner_id', user.id)
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (!active) return;
        const ownedSlug = data?.slug ?? null;
        setMySlug(ownedSlug);

        // Easy Flow: Auto-redirect straight into destination, own Admin Dashboard, or Super Admin
        if (fromPath && fromPath !== '/login') {
          navigate(fromPath, { replace: true });
        } else if (ownedSlug) {
          navigate(`/${ownedSlug}/admin`, { replace: true });
        } else if (isSuperAdmin) {
          navigate('/super-admin', { replace: true });
        } else {
          setResolvingRedirect(false);
        }
      });

    return () => {
      active = false;
    };
  }, [user, fromPath, isSuperAdmin, navigate]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);

    if (mode === 'signin') {
      const { error: err } = await signIn(email.trim(), password);
      if (err) {
        setError(err);
      } else if (fromPath) {
        navigate(fromPath, { replace: true });
      }
    } else {
      const slug = slugify(restaurantSlug || restaurantName);
      if (!restaurantName.trim() || !slug) {
        setError('Please enter your restaurant name and a valid URL slug.');
        setLoading(false);
        return;
      }

      const { error: err, needsConfirm } = await signUp(email.trim(), password);
      if (err) {
        setError(err);
        setLoading(false);
        return;
      }

      if (needsConfirm) {
        setNotice(
          'Account created! Please check your email to confirm your address, then sign in to create your restaurant.'
        );
        setMode('signin');
      } else {
        // Immediately provision the tenant restaurant on Basic plan
        const { data: userData } = await supabase.auth.getUser();
        if (userData.user) {
          const { error: restErr } = await supabase.from('restaurants').insert({
            owner_id: userData.user.id,
            name: restaurantName.trim(),
            slug,
            plan_type: 'basic',
            subscription_active: false,
          });
          if (restErr) {
            setError(restErr.message);
          } else {
            navigate(`/${slug}/admin`, { replace: true });
          }
        }
      }
    }

    setLoading(false);
  };

  const handleCreateRestaurant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError(null);
    const slug = slugify(createSlug || createName);
    if (!createName.trim() || !slug) {
      setError('Please enter a valid restaurant name and slug.');
      return;
    }

    setCreatingRest(true);
    const { error: restErr } = await supabase.from('restaurants').insert({
      owner_id: user.id,
      name: createName.trim(),
      slug,
      plan_type: 'basic',
      subscription_active: false,
    });
    setCreatingRest(false);

    if (restErr) {
      setError(restErr.message);
    } else {
      navigate(`/${slug}/admin`);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-600 text-white shadow-sm">
              <QrCode className="h-5 w-5" />
            </div>
            <span className="text-2xl font-extrabold tracking-tight text-slate-900">
              Cloud <span className="text-orange-600">QR</span>
            </span>
          </Link>
        </div>

        <div className="rounded-3xl bg-white p-7 shadow-sm border border-slate-200">
          {user ? (
            resolvingRedirect ? (
              <div className="py-10 text-center space-y-3">
                <div className="mx-auto h-8 w-8 animate-spin rounded-full border-3 border-orange-200 border-t-orange-600" />
                <p className="text-sm font-semibold text-slate-700">Opening your dashboard...</p>
              </div>
            ) : (
            <div className="space-y-5">
              <div>
                <h1 className="text-xl font-bold text-slate-900">Welcome back</h1>
                <p className="text-sm text-slate-500 mt-0.5">{user.email}</p>
              </div>

              <div className="space-y-2.5">
                {mySlug && (
                  <Link to={`/${mySlug}/admin`} className="block">
                    <Button variant="primary" size="lg" className="w-full">
                      Open Admin ({mySlug})
                    </Button>
                  </Link>
                )}
                {isSuperAdmin && (
                  <Link to="/super-admin" className="block">
                    <Button variant="dark" size="lg" className="w-full">
                      Open Super Admin Panel
                    </Button>
                  </Link>
                )}
                {fromPath && (
                  <Link to={fromPath} className="block">
                    <Button variant="secondary" className="w-full">
                      Continue to {fromPath}
                    </Button>
                  </Link>
                )}
              </div>

              {!mySlug && (
                <form onSubmit={(e) => void handleCreateRestaurant(e)} className="border-t border-slate-100 pt-5 space-y-3">
                  <p className="text-sm font-bold text-slate-900">Create Your Restaurant</p>
                  <input
                    type="text"
                    required
                    value={createName}
                    onChange={(e) => {
                      setCreateName(e.target.value);
                      setCreateSlug(slugify(e.target.value));
                    }}
                    placeholder="Restaurant Name"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
                  />
                  <input
                    type="text"
                    required
                    value={createSlug}
                    onChange={(e) => setCreateSlug(slugify(e.target.value))}
                    placeholder="url-slug (e.g. royal-spice)"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
                  />
                  {error && <p className="text-xs text-rose-600">{error}</p>}
                  <Button type="submit" variant="primary" loading={creatingRest} className="w-full">
                    Launch Restaurant
                  </Button>
                </form>
              )}

              <div className="pt-2 border-t border-slate-100 flex justify-between items-center text-xs">
                <Link to="/" className="text-slate-500 hover:text-slate-900 inline-flex items-center gap-1">
                  <ArrowLeft className="h-3.5 w-3.5" /> Home
                </Link>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="text-rose-600 font-semibold hover:underline cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            </div>
            )
          ) : (
            <form onSubmit={(e) => void handleAuth(e)} className="space-y-4">
              <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setError(null);
                  }}
                  className={`rounded-lg py-2 text-xs font-bold transition-all cursor-pointer ${
                    mode === 'signin'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setError(null);
                  }}
                  className={`rounded-lg py-2 text-xs font-bold transition-all cursor-pointer ${
                    mode === 'signup'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Register Restaurant
                </button>
              </div>

              {mode === 'signup' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Restaurant Name
                    </label>
                    <div className="relative">
                      <Store className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        required
                        value={restaurantName}
                        onChange={(e) => {
                          setRestaurantName(e.target.value);
                          setRestaurantSlug(slugify(e.target.value));
                        }}
                        placeholder="e.g. Spice Garden Bistro"
                        className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Menu URL Slug
                    </label>
                    <input
                      type="text"
                      required
                      value={restaurantSlug}
                      onChange={(e) => setRestaurantSlug(slugify(e.target.value))}
                      placeholder="spice-garden"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
                    />
                    <p className="mt-1 text-[11px] text-slate-400">
                      Your menu will live at /{restaurantSlug || 'your-slug'}/menu
                    </p>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@restaurant.com"
                    className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3.5 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
                  />
                </div>
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                  <span>{error}</span>
                </div>
              )}

              {notice && (
                <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
                  <span>{notice}</span>
                </div>
              )}

              <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
                {mode === 'signin' ? 'Sign In' : 'Create Account & Restaurant'}
              </Button>

              <p className="text-center text-[11px] text-slate-400">
                By continuing, you agree to our{' '}
                <Link to="/terms" className="underline hover:text-orange-600">
                  Terms
                </Link>{' '}
                &amp;{' '}
                <Link to="/privacy" className="underline hover:text-orange-600">
                  Privacy Policy
                </Link>
                .
              </p>

              <div className="flex items-center justify-between text-xs text-slate-400">
                <Link to="/" className="hover:text-orange-600">
                  ← Back to Cloud QR Home
                </Link>
                <Link to="/super-admin" className="hover:text-amber-600 font-medium">
                  Super Admin
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
