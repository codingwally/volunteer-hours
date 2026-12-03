import { type FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  Calendar,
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
import { AmbientBackdrop } from './AmbientBackdrop';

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
    <div className="relative min-h-screen overflow-x-hidden px-4 py-8 sm:py-14">
      <AmbientBackdrop />

      <div className="mx-auto grid max-w-5xl items-center gap-8 lg:grid-cols-12 lg:gap-12">
        {/* Left Editorial Institutional Showcase */}
        <section className="order-2 min-w-0 space-y-6 text-[#FAF9F6] lg:order-1 lg:col-span-6">
          <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-[#C69214]/45 bg-[#0B1120]/70 px-3.5 py-1.5 text-[11px] font-bold tracking-[0.08em] text-[#C69214] uppercase backdrop-blur-sm">
            <Scale className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Philippine Law School · CLEP</span>
          </div>

          <div className="space-y-3">
            <h1 className="font-editorial text-3xl font-bold leading-[1.12] text-[#FAF9F6] sm:text-5xl">
              Clinical Legal Education
              <span className="mt-1 block text-[#C69214]">Volunteer Hours Ledger</span>
            </h1>
            <p className="max-w-lg text-sm leading-relaxed text-[#FAF9F6]/75 sm:text-base">
              Official 60-hour practicum logbook for Philippine Law School (PLS) law student
              practitioners. Record exact-minute legal aid service across Pasay and Manila courts,
              schedule upcoming clinic duties, and share cohort milestones.
            </p>
          </div>

          <div className="grid gap-3 pt-1">
            <div className="flex items-start gap-3.5 rounded-2xl border border-[#FAF9F6]/12 bg-[#0B1120]/65 p-4 backdrop-blur-sm">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#C69214]/35 bg-[#C69214]/15 text-[#C69214]">
                <Award className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#FAF9F6]">Automatic 60-Hour Credit</p>
                <p className="mt-0.5 text-xs leading-relaxed text-[#FAF9F6]/65">
                  Every submitted duty credits immediately toward your 60-hour requirement and
                  unlocks Proof of Completion automatically at 60.00 hours.
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex items-start gap-3 rounded-2xl border border-[#FAF9F6]/12 bg-[#0B1120]/65 p-4 backdrop-blur-sm">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#C69214]/35 bg-[#C69214]/15 text-[#C69214]">
                  <Calendar className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#FAF9F6]">CLEP Monthly Calendar</p>
                  <p className="mt-0.5 text-xs text-[#FAF9F6]/65">
                    Plan court &amp; clinic duties and log any shift in a single tap.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-2xl border border-[#FAF9F6]/12 bg-[#0B1120]/65 p-4 backdrop-blur-sm">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#C69214]/35 bg-[#C69214]/15 text-[#C69214]">
                  <Users className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#FAF9F6]">PLS Cohort Feed</p>
                  <p className="mt-0.5 text-xs text-[#FAF9F6]/65">
                    Follow classmates&apos; legal aid work across Pasay, Manila, and Ermita.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Right Frosted Warm Alabaster Auth Card */}
        <section className="order-1 min-w-0 lg:order-2 lg:col-span-6">
          <div className="mb-4 flex items-center gap-3 text-[#FAF9F6] lg:hidden">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#C69214]/50 bg-[#0B1120]/80 text-[#C69214]">
              <Scale className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="font-editorial truncate text-lg font-bold text-[#FAF9F6]">
                Philippine Law School (PLS)
              </p>
              <p className="truncate text-xs font-medium text-[#C69214]">
                Clinical Legal Education Program · 60 Hours
              </p>
            </div>
          </div>

          <div className="pls-card overflow-hidden p-5 sm:p-8">
            <div className="mb-5 text-center sm:text-left">
              <p className="text-[11px] font-bold tracking-[0.12em] text-[#C69214] uppercase">
                Student Practitioner Portal
              </p>
              <h2 className="font-editorial mt-1 text-2xl font-bold text-[#0B1120]">
                {mode === 'login' ? 'Sign In to Your Ledger' : 'Create PLS CLEP Account'}
              </h2>
            </div>

            <div className="mb-6 flex rounded-xl border border-[#0B1120]/10 bg-[#0B1120]/[0.05] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`flex-1 rounded-lg px-2 py-2.5 text-xs font-bold transition sm:text-sm ${
                  mode === 'login'
                    ? 'bg-[#0B1120] text-[#FAF9F6] shadow-xs'
                    : 'text-[#0B1120]/65 hover:text-[#0B1120]'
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
                    ? 'bg-[#0B1120] text-[#FAF9F6] shadow-xs'
                    : 'text-[#0B1120]/65 hover:text-[#0B1120]'
                }`}
              >
                Create Account
              </button>
            </div>

            {dbStatus === 'unbound' && (
              <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#C69214]/45 bg-[#C69214]/12 p-3.5 text-xs text-[#0B1120]">
                <Database className="mt-0.5 h-4 w-4 shrink-0 text-[#C69214]" />
                <div className="min-w-0 space-y-1 break-words">
                  <p className="font-bold">Database Binding Required</p>
                  <p className="leading-relaxed text-[#0B1120]/80">
                    Connect the free Cloudflare D1 binding <code className="font-bold">DB</code> in
                    Cloudflare Pages Settings to enable live accounts.
                  </p>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <div>
                  <label
                    htmlFor="auth-full-name"
                    className="mb-1.5 block text-[11px] font-bold tracking-[0.08em] text-[#0B1120] uppercase"
                  >
                    Full Name
                  </label>
                  <div className="relative">
                    <UserPlus className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#0B1120]/45" />
                    <input
                      id="auth-full-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g., Maria Clara Santos"
                      autoComplete="name"
                      className="pls-input min-h-[46px] py-2.5 pr-3.5 pl-10 text-sm font-medium"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-username"
                  className="mb-1.5 block text-[11px] font-bold tracking-[0.08em] text-[#0B1120] uppercase"
                >
                  Username
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#0B1120]/45" />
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
                    className="pls-input min-h-[46px] py-2.5 pr-3.5 pl-10 text-sm font-medium"
                  />
                </div>
                <p className="mt-1 text-[11px] text-[#0B1120]/55">
                  Lowercase letters, numbers, dots, underscores, or dashes.
                </p>
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="mb-1.5 block text-[11px] font-bold tracking-[0.08em] text-[#0B1120] uppercase"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#0B1120]/45" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    className="pls-input min-h-[46px] py-2.5 pr-11 pl-10 text-sm font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-2.5 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#0B1120]/55 hover:bg-[#0B1120]/8 hover:text-[#0B1120]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-[#C69214] bg-[#0B1120] px-3.5 py-2.5 text-xs font-medium text-[#FAF9F6]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C69214]" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#C69214] px-5 py-3 text-sm font-extrabold text-[#0B1120] shadow-sm transition hover:bg-[#B38311] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {mode === 'signup' ? 'Creating PLS Account…' : 'Signing In…'}
                  </>
                ) : (
                  <>
                    {mode === 'signup' ? 'Create Account & Begin' : 'Sign In to CLEP Portal'}
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 flex items-center justify-center gap-2 border-t border-[#0B1120]/10 pt-4 text-xs text-[#0B1120]/60">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#C69214]" />
              <span>Philippine Law School · Asia/Manila (PHT)</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
