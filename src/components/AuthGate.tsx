import { type FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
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
import { CLEP_GALLERY_SLIDES } from './AmbientPhotoBackdrop';

interface AuthGateProps {
  slideIndex: number;
  onAuthenticated: (student: StudentProfile) => void;
}

export function AuthGate({ slideIndex, onAuthenticated }: AuthGateProps) {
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
      setError('Enter your full name.');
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

  const totalSlides = CLEP_GALLERY_SLIDES.length;

  return (
    <div className="relative flex min-h-dvh flex-col justify-between px-4 py-5 sm:px-8 sm:py-6">
      {/* Minimal Top Bar */}
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#C69214]/55 bg-[#09090B]/75 text-[#C69214]">
            <Scale className="h-4 w-4" />
          </span>
          <span className="text-sm font-extrabold tracking-tight text-[#FAF9F6] sm:text-base">
            PLS CLEP
          </span>
          <span className="rounded-full border border-[#C69214]/45 bg-[#09090B]/65 px-2.5 py-0.5 text-[10px] font-bold tracking-[0.12em] text-[#C69214] uppercase">
            IBP · NCLA
          </span>
        </div>

        <span className="rounded-full border border-[#FAF9F6]/20 bg-[#09090B]/60 px-3 py-1 text-[10px] font-bold tracking-[0.14em] text-[#FAF9F6]/85 uppercase">
          60-HR TRACKER
        </span>
      </header>

      {/* Center Stage: Minimalist Headline + Frosted Auth Card */}
      <main className="mx-auto my-auto flex w-full max-w-[420px] flex-col items-center py-6">
        <div className="mb-6 text-center">
          <h1 className="display-tight text-4xl font-extrabold tracking-tight text-[#FAF9F6] sm:text-5xl">
            60 Hours. <span className="font-editorial font-bold text-[#C69214]">Logged.</span>
          </h1>
          <p className="mt-2 text-xs font-medium tracking-wide text-[#FAF9F6]/80 sm:text-sm">
            Philippine Law School · Legal Aid &amp; Court Duty
          </p>
        </div>

        <div className="ot-auth-glass w-full overflow-hidden">
          {/* Legal Gold top hairline */}
          <div className="h-[2.5px] w-full bg-[#C69214]" />

          <div className="p-6 sm:p-7">
            {/* Segmented Toggle */}
            <div className="mb-5 flex rounded-full border border-[#09090B]/10 bg-[#09090B]/[0.06] p-1">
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
              <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#C69214]/45 bg-[#C69214]/12 px-3 py-2 text-xs text-[#09090B]">
                <Database className="h-4 w-4 shrink-0 text-[#C69214]" />
                <span>Database binding DB pending.</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === 'signup' && (
                <div>
                  <label
                    htmlFor="auth-full-name"
                    className="mb-1 block text-[11px] font-bold tracking-[0.08em] text-[#09090B]/80 uppercase"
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
                      className="ot-input min-h-[44px] py-2 pr-3.5 pl-10 text-sm font-medium"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-username"
                  className="mb-1 block text-[11px] font-bold tracking-[0.08em] text-[#09090B]/80 uppercase"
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
                    placeholder="username"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    className="ot-input min-h-[44px] py-2 pr-3.5 pl-10 text-sm font-medium"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="mb-1 block text-[11px] font-bold tracking-[0.08em] text-[#09090B]/80 uppercase"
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
                    placeholder="••••••••"
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    className="ot-input min-h-[44px] py-2 pr-11 pl-10 text-sm font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#09090B]/50 hover:text-[#09090B]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-[#C69214] bg-[#09090B] px-3 py-2 text-xs font-medium text-[#FAF9F6]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C69214]" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="mt-1 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#09090B] px-6 py-2.5 text-sm font-bold text-[#FAF9F6] transition hover:bg-[#1B1B20] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-[#C69214]" />
                    <span>{mode === 'signup' ? 'Joining…' : 'Signing in…'}</span>
                  </>
                ) : (
                  <>
                    <span>{mode === 'signup' ? 'Join PLS CLEP' : 'Enter Portal'}</span>
                    <ArrowRight className="h-4 w-4 text-[#C69214]" />
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </main>

      {/* Slim Subtle Live Photo Reel Indicator */}
      <footer className="mx-auto flex w-full max-w-5xl items-center justify-center gap-3 pb-1">
        <span className="tabular-nums text-[10px] font-bold tracking-[0.14em] text-[#FAF9F6]/70">
          {String(slideIndex + 1).padStart(2, '0')} / {String(totalSlides).padStart(2, '0')}
        </span>
        <div className="flex items-center gap-1" aria-hidden="true">
          {CLEP_GALLERY_SLIDES.map((_, idx) => (
            <span
              key={idx}
              className={`h-[2px] rounded-full transition-all duration-500 ${
                idx === slideIndex ? 'w-5 bg-[#C69214]' : 'w-1.5 bg-[#FAF9F6]/25'
              }`}
            />
          ))}
        </div>
      </footer>
    </div>
  );
}
