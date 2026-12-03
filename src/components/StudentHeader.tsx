import {
  Calendar,
  LayoutDashboard,
  LogOut,
  PlusCircle,
  RefreshCw,
  Scale,
  Users,
} from 'lucide-react';
import { CLEP_TARGET_HOURS, type StudentProfile, type StudentTab } from '../types';
import { formatHoursNumber, getInitials } from '../lib/time';

interface StudentHeaderProps {
  student: StudentProfile;
  totalHours: number;
  activeTab: StudentTab;
  onChangeTab: (tab: StudentTab) => void;
  onRefresh: () => void;
  refreshing: boolean;
  onSignOut: () => void;
}

const NAV_ITEMS: ReadonlyArray<{
  id: StudentTab;
  label: string;
  mobileLabel: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', mobileLabel: 'Dashboard', icon: LayoutDashboard },
  { id: 'log', label: 'Log Hours', mobileLabel: 'Log Hours', icon: PlusCircle },
  { id: 'calendar', label: 'CLEP Calendar', mobileLabel: 'Calendar', icon: Calendar },
  { id: 'feed', label: 'Cohort Feed', mobileLabel: 'Feed', icon: Users },
];

export function StudentHeader({
  student,
  totalHours,
  activeTab,
  onChangeTab,
  onRefresh,
  refreshing,
  onSignOut,
}: StudentHeaderProps) {
  const initials = getInitials(student.full_name);
  const isComplete = totalHours >= CLEP_TARGET_HOURS;

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-[#FAF9F6]/10 bg-[#0B1120]/90 text-[#FAF9F6] backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* PLS Institutional Brand */}
          <button
            type="button"
            onClick={() => onChangeTab('dashboard')}
            className="flex items-center gap-2.5 text-left"
          >
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#C69214]/50 bg-[#C69214]/15 text-[#C69214]">
              <Scale className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <span className="font-editorial block truncate text-sm font-bold tracking-tight text-[#FAF9F6] sm:text-base">
                Philippine Law School
              </span>
              <span className="block truncate text-[10px] font-bold tracking-[0.12em] text-[#C69214] uppercase">
                CLEP · 60-Hour Ledger
              </span>
            </div>
          </button>

          {/* Desktop 4-Tab Navigation */}
          <nav aria-label="Primary PLS CLEP navigation" className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeTab(item.id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold tracking-wide transition ${
                    isActive
                      ? 'bg-[#C69214] text-[#0B1120] shadow-xs'
                      : 'text-[#FAF9F6]/75 hover:bg-[#FAF9F6]/10 hover:text-[#FAF9F6]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Student Controls */}
          <div className="flex items-center gap-2">
            <span
              className={`tabular-nums hidden rounded-full border px-2.5 py-1 text-xs font-bold sm:inline-flex ${
                isComplete
                  ? 'border-[#C69214] bg-[#C69214] text-[#0B1120]'
                  : 'border-[#C69214]/40 bg-[#C69214]/12 text-[#C69214]'
              }`}
            >
              {formatHoursNumber(totalHours)} / 60 hrs
            </span>

            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              title="Refresh records"
              aria-label="Refresh records"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#FAF9F6]/15 text-[#FAF9F6]/80 transition hover:border-[#C69214]/60 hover:text-[#C69214]"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin text-[#C69214]' : ''}`} />
            </button>

            <div className="hidden items-center gap-2 rounded-xl border border-[#FAF9F6]/12 bg-[#FAF9F6]/[0.06] py-1 pr-3 pl-1.5 lg:flex">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#C69214] text-xs font-extrabold text-[#0B1120]">
                {initials}
              </span>
              <div className="leading-tight">
                <p className="max-w-[130px] truncate text-xs font-bold text-[#FAF9F6]">
                  {student.full_name}
                </p>
                <p className="text-[10px] font-medium text-[#FAF9F6]/60">@{student.username}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={onSignOut}
              title="Sign out"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#FAF9F6]/15 px-2.5 text-xs font-bold text-[#FAF9F6]/80 transition hover:border-[#C69214]/60 hover:text-[#C69214]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Mobile PLS CLEP navigation"
        className="pb-safe fixed right-0 bottom-0 left-0 z-30 border-t border-[#FAF9F6]/12 bg-[#0B1120]/95 px-2 pt-1.5 backdrop-blur-md md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.id)}
                className={`flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[11px] font-bold transition ${
                  isActive
                    ? 'bg-[#C69214] text-[#0B1120]'
                    : 'text-[#FAF9F6]/70 active:bg-[#FAF9F6]/10'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="truncate">{item.mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
