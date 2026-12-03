import { type FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BatteryCharging,
  CalendarRange,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Scale,
  User,
  UserPlus,
  Users,
} from 'lucide-react';
import { checkApiHealth, loginStudent, signupStudent } from '../lib/api';
import { captureClientTelemetry } from '../lib/telemetry';
import type { StudentProfile } from '../types';

interface AuthGateProps {
  onAuthenticated: (student: StudentProfile) => void;
}

export function AuthGate({ onAuthenticated }: AuthGateProps) {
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
      setError('Username must be 3-32 characters (letters, numbers, ., _, or - only).');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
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
    <div className="min-h-screen overflow-x-hidden bg-[#F6F7FB] px-4 py-6 sm:py-12">
      <div className="mx-auto grid max-w-5xl items-center gap-6 lg:grid-cols-12 lg:gap-8">
        {/* Left Feature Showcase (below auth card on small mobile for instant sign-in) */}
        <section className="order-2 min-w-0 space-y-5 lg:order-1 lg:col-span-6 lg:space-y-6">
          <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-[#D4E7FF] bg-[#E5F2FF] px-3.5 py-1.5 text-xs font-bold text-[#0073EA]">
            <Scale className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Clinical Legal Education Program · 60-Hour Target</span>
          </div>

          <div className="space-y-3">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#323338] sm:text-4xl">
              CLEP Volunteer Hours
              <span className="block text-[#0073EA]">Workspace &amp; Cohort Tracker</span>
            </h1>
            <p className="max-w-lg text-sm leading-relaxed text-[#676879] sm:text-base">
              Log exact-minute legal aid duties on the go, plan upcoming clinic shifts with
              drag-and-drop boards, watch your 60-hour completion battery charge up in real time,
              and celebrate milestones with your CLEP cohort.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="monday-card flex items-start gap-3 p-4">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E3FAF0] text-[#00A35F]">
                <BatteryCharging className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#323338]">Automatic 60-Hr Credit</p>
                <p className="mt-0.5 text-xs text-[#676879]">
                  Every logged session credits instantly &amp; unlocks Proof of Completion at 60 hrs.
                </p>
              </div>
            </div>

            <div className="monday-card flex items-start gap-3 p-4">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF4E2] text-[#D9820B]">
                <CalendarRange className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#323338]">Draggable Shift Board</p>
                <p className="mt-0.5 text-xs text-[#676879]">
                  Drop any planned court or clinic shift into Completed to pre-fill your log.
                </p>
              </div>
            </div>

            <div className="monday-card flex items-start gap-3 p-4 sm:col-span-2">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F5ECFC] text-[#8A3FC9]">
                <Users className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#323338]">Live CLEP Cohort Social Feed</p>
                <p className="mt-0.5 text-xs text-[#676879]">
                  Share volunteer photo snapshots from PamSU Legal Aid Clinic, RTC, MTC, PAO, and
                  Barangay Legal Aid desks with applause reactions.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Right Pure Username + Password Auth Card (first on mobile) */}
        <section className="order-1 min-w-0 lg:order-2 lg:col-span-6">
          <div className="mb-4 flex items-center gap-2.5 lg:hidden">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0073EA] text-white shadow-sm">
              <Scale className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="font-display truncate text-lg font-extrabold text-[#323338]">
                CLEP Volunteer Tracker
              </p>
              <p className="truncate text-xs font-semibold text-[#676879]">
                60-Hour Clinical Legal Education Workspace
              </p>
            </div>
          </div>

          <div className="monday-card overflow-hidden p-5 sm:p-8">
            <div className="mb-5 flex rounded-xl bg-[#F0F2F7] p-1 sm:mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`flex-1 rounded-lg px-2 py-2.5 text-xs font-bold transition sm:text-sm ${
                  mode === 'login'
                    ? 'bg-white text-[#0073EA] shadow-sm'
                    : 'text-[#676879] hover:text-[#323338]'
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
                className={`flex-1 rounded-lg px-2 py-2.5 text-xs font-bold transition sm:text-sm ${
                  mode === 'signup'
                    ? 'bg-white text-[#0073EA] shadow-sm'
                    : 'text-[#676879] hover:text-[#323338]'
                }`}
              >
                Create CLEP Account
              </button>
            </div>

            {dbStatus === 'unbound' && (
              <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#FDAB3D]/40 bg-[#FFF8EB] p-3.5 text-xs text-[#8A5300]">
                <Database className="mt-0.5 h-4 w-4 shrink-0 text-[#D9820B]" />
                <div className="min-w-0 space-y-1 break-words">
                  <p className="font-bold">1-Time Free Cloudflare D1 Binding Needed (20 seconds)</p>
                  <p className="leading-relaxed">
                    In Cloudflare Dashboard: create a free D1 database named{' '}
                    <code className="mono-num font-semibold">clep-volunteer-hours</code>, then go to{' '}
                    <strong>Pages → Settings → Bindings → Add D1 database</strong> with variable
                    name <code className="mono-num font-semibold">DB</code>. Tables initialize
                    automatically on first load!
                  </p>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <div>
                  <label
                    htmlFor="auth-full-name"
                    className="mb-1.5 block text-xs font-bold tracking-wide text-[#323338] uppercase"
                  >
                    Full Name
                  </label>
                  <div className="relative">
                    <UserPlus className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#676879]" />
                    <input
                      id="auth-full-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g., Maria Clara Santos"
                      autoComplete="name"
                      className="monday-input min-h-[46px] py-2.5 pr-3.5 pl-10 text-sm font-medium"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-username"
                  className="mb-1.5 block text-xs font-bold tracking-wide text-[#323338] uppercase"
                >
                  Username
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#676879]" />
                  <input
                    id="auth-username"
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                    placeholder="e.g., mariasantos"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    className="monday-input min-h-[46px] py-2.5 pr-3.5 pl-10 text-sm font-medium"
                  />
                </div>
                <p className="mt-1 text-[11px] text-[#676879]">
                  Lowercase letters, numbers, dots, underscores, or dashes (no email required).
                </p>
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="mb-1.5 block text-xs font-bold tracking-wide text-[#323338] uppercase"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#676879]" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    className="monday-input min-h-[46px] py-2.5 pr-11 pl-10 text-sm font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-2.5 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#676879] hover:bg-[#F0F2F7] hover:text-[#323338]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-[#E2445C]/30 bg-[#FDECEF] px-3.5 py-2.5 text-xs font-medium text-[#B81D38]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0073EA] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#0060B9] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {mode === 'signup' ? 'Creating CLEP Account…' : 'Signing In…'}
                  </>
                ) : (
                  <>
                    {mode === 'signup' ? 'Create Account & Start Tracking' : 'Sign In to CLEP Portal'}
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 flex items-center justify-center gap-2 border-t border-[#E6E9EF] pt-4 text-xs text-[#676879]">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#00C875]" />
              <span>Pure Username &amp; Password Access · Asia/Manila Time</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
