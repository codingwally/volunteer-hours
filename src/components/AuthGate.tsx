import { type FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Scale,
  User,
  UserPlus,
} from 'lucide-react';
import { checkApiHealth, loginStudent, signupStudent } from '../lib/api';
import { captureClientTelemetry } from '../lib/telemetry';
import type { StudentProfile } from '../types';
import { ClepGalleryFeed } from './ClepGalleryFeed';
import type { LightboxImage } from './PhotoLightbox';

interface AuthGateProps {
  onAuthenticated: (student: StudentProfile) => void;
  onInspectPhoto?: (image: LightboxImage) => void;
}

export function AuthGate({ onAuthenticated, onInspectPhoto }: AuthGateProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dbStatus, setDbStatus] = useState<'checking' | 'connected' | 'unbound'>('checking');

  useEffect(() => {
    let active = true;
    void checkApiHealth().then((health) => {
      if (!active) return;
      setDbStatus(health.db_connected ? 'connected' : 'unbound');
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanUsername = username.trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,32}$/.test(cleanUsername)) {
      setError('Username must be 3–32 characters (letters, numbers, ., _, or -).');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (mode === 'signup' && fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }

    setSubmitting(true);
    try {
      const telemetry = await captureClientTelemetry(3000);
      const student =
        mode === 'signup'
          ? await signupStudent(fullName.trim(), cleanUsername, password, telemetry)
          : await loginStudent(cleanUsername, password, telemetry);
      onAuthenticated(student);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-transparent px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-6xl space-y-8">
        {/* Top Brand Bar */}
        <header className="flex items-center justify-between gap-4 text-[#FAF9F6]">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#C69214]/50 bg-[#09090B]/80 text-[#C69214]">
              <Scale className="h-5 w-5" />
            </span>
            <div>
              <p className="font-editorial text-base font-bold text-[#FAF9F6] sm:text-lg">
                Philippine Law School (PLS)
              </p>
              <p className="text-[10px] font-bold tracking-[0.14em] text-[#C69214] uppercase">
                CLEP · IBP Lawyer of the Day Initiative (LODI)
              </p>
            </div>
          </div>

          <span className="hidden rounded-full border border-[#FAF9F6]/15 bg-[#09090B]/75 px-3.5 py-1.5 text-xs font-semibold text-[#FAF9F6]/80 sm:inline-flex">
            60-Hour Practicum Feed
          </span>
        </header>

        {/* Split Hero: Editorial Typography + Auto-Scrolling Real CLEP Gallery + Elevated Alabaster Auth Card */}
        <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Left Hero + Auto-Scrolling 20 Student CLEP Photos */}
          <section className="order-2 min-w-0 space-y-6 text-[#FAF9F6] lg:order-1 lg:col-span-7">
            <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-[#C69214]/45 bg-[#09090B]/75 px-3.5 py-1.5 text-[11px] font-bold tracking-[0.06em] text-[#C69214]">
              <span className="h-2 w-2 rounded-full bg-[#C69214]" />
              <span className="truncate">
                Philippine Law School (PLS) × IBP National Center for Legal Aid
              </span>
            </div>

            <div className="space-y-3">
              <h1 className="display-tight text-4xl font-extrabold leading-[1.04] text-[#FAF9F6] sm:text-5xl lg:text-6xl">
                Legal aid hours,
                <span className="font-editorial mt-1 block font-bold text-[#C69214]">
                  logged in seconds.
                </span>
              </h1>
              <p className="max-w-lg text-sm text-[#FAF9F6]/75 sm:text-base">
                60-hour CLEP practicum tracker and live field feed for Philippine Law School.
              </p>
            </div>

            {/* Real Student CLEP Photos (Nov 19 – Dec 2) Auto-Scrolling Feed */}
            <ClepGalleryFeed variant="hero" onInspectPhoto={onInspectPhoto} />

            {/* 3 Crisp Stat Pills */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl border border-[#FAF9F6]/12 bg-[#09090B]/75 p-3.5">
                <p className="tabular-nums text-xl font-extrabold text-[#C69214]">60.00</p>
                <p className="mt-0.5 text-[11px] font-medium text-[#FAF9F6]/70">Target Hours</p>
              </div>
              <div className="rounded-2xl border border-[#FAF9F6]/12 bg-[#09090B]/75 p-3.5">
                <p className="text-xl font-extrabold text-[#FAF9F6]">Instant</p>
                <p className="mt-0.5 text-[11px] font-medium text-[#FAF9F6]/70">Auto-Credit</p>
              </div>
              <div className="rounded-2xl border border-[#FAF9F6]/12 bg-[#09090B]/75 p-3.5">
                <p className="text-xl font-extrabold text-[#FAF9F6]">1-Min</p>
                <p className="mt-0.5 text-[11px] font-medium text-[#FAF9F6]/70">Exact Logging</p>
              </div>
            </div>
          </section>

          {/* Right Elevated Alabaster Auth Card */}
          <section className="order-1 min-w-0 lg:order-2 lg:col-span-5">
            <div className="ot-card-alabaster overflow-hidden p-6 sm:p-8">
              <div className="mb-5">
                <p className="text-[11px] font-bold tracking-[0.12em] text-[#C69214] uppercase">
                  PLS Student Access
                </p>
                <h2 className="display-tight mt-1 text-2xl font-extrabold text-[#09090B]">
                  {mode === 'login' ? 'Sign in to PLS CLEP' : 'Create your account'}
                </h2>
              </div>

              <div className="mb-6 flex rounded-full border border-[#09090B]/10 bg-[#09090B]/[0.05] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className={`flex-1 rounded-full px-3 py-2 text-xs font-bold transition sm:text-sm ${
                    mode === 'login'
                      ? 'bg-[#09090B] text-[#FAF9F6]'
                      : 'text-[#09090B]/60 hover:text-[#09090B]'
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
                  className={`flex-1 rounded-full px-3 py-2 text-xs font-bold transition sm:text-sm ${
                    mode === 'signup'
                      ? 'bg-[#09090B] text-[#FAF9F6]'
                      : 'text-[#09090B]/60 hover:text-[#09090B]'
                  }`}
                >
                  Create Account
                </button>
              </div>

              {dbStatus === 'unbound' && (
                <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#C69214]/45 bg-[#C69214]/12 p-3 text-xs text-[#09090B]">
                  <Database className="mt-0.5 h-4 w-4 shrink-0 text-[#C69214]" />
                  <span>
                    Database binding <code className="font-bold">DB</code> pending.
                  </span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'signup' && (
                  <div>
                    <label
                      htmlFor="auth-full-name"
                      className="mb-1.5 block text-[11px] font-bold tracking-[0.08em] text-[#09090B] uppercase"
                    >
                      Full Name
                    </label>
                    <div className="relative">
                      <UserPlus className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#09090B]/40" />
                      <input
                        id="auth-full-name"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Maria Clara Santos"
                        autoComplete="name"
                        className="ot-input min-h-[46px] py-2.5 pr-3.5 pl-10 text-sm font-medium"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-username"
                    className="mb-1.5 block text-[11px] font-bold tracking-[0.08em] text-[#09090B] uppercase"
                  >
                    Username
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#09090B]/40" />
                    <input
                      id="auth-username"
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                      placeholder="mariasantos"
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck={false}
                      className="ot-input min-h-[46px] py-2.5 pr-3.5 pl-10 text-sm font-medium"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="mb-1.5 block text-[11px] font-bold tracking-[0.08em] text-[#09090B] uppercase"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#09090B]/40" />
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      className="ot-input min-h-[46px] py-2.5 pr-11 pl-10 text-sm font-medium"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute top-1/2 right-2.5 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#09090B]/50 hover:bg-[#09090B]/8 hover:text-[#09090B]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {error && (
                  <div className="flex items-start gap-2 rounded-xl border border-[#C69214] bg-[#09090B] px-3.5 py-2.5 text-xs font-medium text-[#FAF9F6]">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C69214]" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#09090B] px-6 py-3 text-sm font-bold text-[#FAF9F6] shadow-md transition hover:bg-[#1A1A1F] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin text-[#C69214]" />
                      {mode === 'signup' ? 'Creating Account…' : 'Signing In…'}
                    </>
                  ) : (
                    <>
                      <span>{mode === 'signup' ? 'Join PLS CLEP' : 'Enter PLS CLEP Feed'}</span>
                      <ArrowRight className="h-4 w-4 text-[#C69214]" />
                    </>
                  )}
                </button>
              </form>

              <div className="mt-5 flex items-center justify-center gap-2 border-t border-[#09090B]/8 pt-4 text-xs text-[#09090B]/55">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#C69214]" />
                <span>Philippine Law School · Asia/Manila</span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
