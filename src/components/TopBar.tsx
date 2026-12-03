import { LogOut, RotateCcw, Scale, ShieldCheck, UserRound } from 'lucide-react';
import type { Profile } from '../types';

export type WorkspaceView = 'student' | 'admin';

interface TopBarProps {
  activeView: WorkspaceView;
  onChangeView: (view: WorkspaceView) => void;
  canSwitchToAdmin: boolean;
  isDemoMode: boolean;
  activeProfile: Profile;
  pendingCount: number;
  onResetDemo?: () => void;
  onSignOut?: () => void;
}

export function TopBar({
  activeView,
  onChangeView,
  canSwitchToAdmin,
  isDemoMode,
  activeProfile,
  pendingCount,
  onResetDemo,
  onSignOut,
}: TopBarProps) {
  return (
    <header className="glass-header sticky top-0 z-30">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand Identity */}
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1d3557] text-[#f6f5f1] shadow-xs">
            <Scale className="h-4.5 w-4.5 stroke-[1.75]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold tracking-tight text-slate-900">
                Volunteer Hours Tracker
              </span>
              <span className="hidden rounded border border-stone-300/80 bg-white/70 px-1.5 py-0.5 text-[10px] font-medium tracking-wide text-stone-600 uppercase sm:inline-block">
                CLEP 1 · IBP Ready
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Philippine Legal Aid &amp; Clinical Practice Ledger
            </p>
          </div>
        </div>

        {/* Center Segmented Workspace Switcher */}
        <nav
          aria-label="Workspace view"
          className="inline-flex items-center rounded-lg border border-slate-200/90 bg-white/70 p-0.5 shadow-2xs"
        >
          <button
            id="nav-student-view"
            type="button"
            onClick={() => onChangeView('student')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              activeView === 'student'
                ? 'bg-[#1d3557] text-white shadow-2xs'
                : 'text-slate-600 hover:bg-stone-100/80 hover:text-slate-900'
            }`}
          >
            <UserRound className="h-3.5 w-3.5 stroke-[1.75]" />
            Student Dashboard
          </button>

          {canSwitchToAdmin && (
            <button
              id="nav-admin-view"
              type="button"
              onClick={() => onChangeView('admin')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                activeView === 'admin'
                  ? 'bg-[#1d3557] text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-stone-100/80 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 stroke-[1.75]" />
              Admin Review
              {pendingCount > 0 && (
                <span
                  className={`ml-0.5 rounded-full px-1.5 py-0.2 text-[10px] font-semibold tabular-nums ${
                    activeView === 'admin'
                      ? 'bg-white/20 text-white'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {pendingCount}
                </span>
              )}
            </button>
          )}
        </nav>

        {/* Right Session / Environment Controls */}
        <div className="flex items-center gap-2.5">
          <div
            className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium md:inline-flex ${
              isDemoMode
                ? 'border-amber-200/90 bg-amber-50/80 text-amber-900'
                : 'border-emerald-200/90 bg-emerald-50/80 text-emerald-800'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isDemoMode ? 'bg-amber-500' : 'bg-emerald-600'
              }`}
            />
            {isDemoMode ? 'Demo Preview' : 'Live Supabase'}
          </div>

          {isDemoMode && onResetDemo && (
            <button
              id="reset-demo-btn"
              type="button"
              onClick={onResetDemo}
              title="Restore initial sample CLEP 1 cohort data"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white/75 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-white hover:text-slate-900"
            >
              <RotateCcw className="h-3.5 w-3.5 stroke-[1.75]" />
              <span className="hidden sm:inline">Reset Demo</span>
            </button>
          )}

          {!isDemoMode && onSignOut && (
            <button
              id="sign-out-btn"
              type="button"
              onClick={onSignOut}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white/75 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-white hover:text-slate-900"
            >
              <LogOut className="h-3.5 w-3.5 stroke-[1.75]" />
              <span className="hidden sm:inline">{activeProfile.full_name.split(' ')[0]}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
