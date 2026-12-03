import { useState } from 'react';
import { AlertCircle, Lock, Scale } from 'lucide-react';
import { getSupabaseClient } from '../lib/supabase';
import type { ProgramTrack } from '../types';
import { TRACK_LABELS } from '../types';

interface LiveAuthGateProps {
  onAuthenticated: () => void;
}

export function LiveAuthGate({ onAuthenticated }: LiveAuthGateProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [schoolOrChapter, setSchoolOrChapter] = useState('Office of Legal Aid — Law School');
  const [studentOrRollNumber, setStudentOrRollNumber] = useState('');
  const [programTrack, setProgramTrack] = useState<ProgramTrack>('clep_1');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    const supabase = getSupabaseClient();
    if (!supabase) {
      setErrorMessage('Supabase environment variables are not configured.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        onAuthenticated();
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              program_track: programTrack,
              school_or_chapter: schoolOrChapter.trim(),
              student_or_roll_number: studentOrRollNumber.trim() || null,
            },
          },
        });
        if (error) throw error;
        if (data.session) {
          onAuthenticated();
        } else {
          setInfoMessage(
            'Registration recorded. Check your email inbox to confirm your account, then sign in.',
          );
          setMode('signin');
        }
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="glass-panel animate-fade-up w-full max-w-md rounded-2xl p-7">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1d3557] text-[#f6f5f1]">
            <Scale className="h-5 w-5 stroke-[1.75]" />
          </div>
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-[#8c6d32] uppercase">
              CLEP 1 · IBP Legal Aid
            </p>
            <h1 className="editorial-title text-2xl text-slate-900">Volunteer Hours Tracker</h1>
          </div>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-slate-600">
          Sign in with your clinic account to log verified pro bono hours or review cohort
          submissions under strict Row Level Security.
        </p>

        <div className="mt-5 grid grid-cols-2 rounded-lg border border-slate-200 bg-stone-50 p-0.5 text-xs font-medium">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setErrorMessage(null);
            }}
            className={`cursor-pointer rounded-md py-1.5 transition-colors ${
              mode === 'signin' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setErrorMessage(null);
            }}
            className={`cursor-pointer rounded-md py-1.5 transition-colors ${
              mode === 'signup' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
            }`}
          >
            Participant Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          {errorMessage && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {infoMessage && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
              {infoMessage}
            </div>
          )}

          {mode === 'signup' && (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Juan Dela Cruz"
                  className="notion-input w-full px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Track</label>
                  <select
                    value={programTrack}
                    onChange={(e) => setProgramTrack(e.target.value as ProgramTrack)}
                    className="notion-input w-full px-2.5 py-2 text-xs"
                  >
                    {(Object.keys(TRACK_LABELS) as ProgramTrack[]).map((key) => (
                      <option key={key} value={key}>
                        {TRACK_LABELS[key].short}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    CLEP / Roll No.
                  </label>
                  <input
                    type="text"
                    value={studentOrRollNumber}
                    onChange={(e) => setStudentOrRollNumber(e.target.value)}
                    placeholder="CLEP1-2026-0190"
                    className="notion-input w-full px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Law School Clinic / IBP Chapter
                </label>
                <input
                  type="text"
                  required
                  value={schoolOrChapter}
                  onChange={(e) => setSchoolOrChapter(e.target.value)}
                  className="notion-input w-full px-3 py-2 text-xs"
                />
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Email</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@law.edu.ph"
              className="notion-input w-full px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Password</label>
            <input
              type="password"
              required
              minLength={8}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="notion-input w-full px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#1d3557] px-4 py-2.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#152843] disabled:opacity-50"
          >
            <Lock className="h-4 w-4" />
            {loading
              ? 'Authenticating...'
              : mode === 'signin'
                ? 'Sign In to Ledger'
                : 'Create Student Account'}
          </button>
        </form>
      </div>
    </main>
  );
}
