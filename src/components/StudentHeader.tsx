import {
  Calendar,
  Clock,
  LogOut,
  Newspaper,
  RefreshCw,
  Scale,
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
  icon: typeof Newspaper;
}> = [
  { id: 'feed', label: 'Feed', icon: Newspaper },
  { id: 'hours', label: 'My Hours', icon: Clock },
  { id: 'schedule', label: 'Schedule', icon: Calendar },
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
      <header className="sticky top-0 z-30 border-b border-[#FAF9F6]/10 bg-[#09090B]/92 text-[#FAF9F6] backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand */}
          <button
            type="button"
            onClick={() => onChangeTab('feed')}
            className="flex items-center gap-2.5 text-left"
          >
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#C69214]/50 bg-[#C69214]/15 text-[#C69214]">
              <Scale className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <span className="font-editorial block truncate text-sm font-bold text-[#FAF9F6] sm:text-base">
                Philippine Law School
              </span>
              <span className="block truncate text-[10px] font-bold tracking-[0.14em] text-[#C69214] uppercase">
                PLS CLEP Feed
              </span>
            </div>
          </button>

          {/* Desktop 3-Tab Pill Navigation */}
          <nav
            aria-label="Primary PLS CLEP navigation"
            className="hidden items-center gap-1 rounded-full border border-[#FAF9F6]/12 bg-[#FAF9F6]/[0.05] p-1 md:flex"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeTab(item.id)}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                    isActive
                      ? 'bg-[#C69214] text-[#09090B] shadow-xs'
                      : 'text-[#FAF9F6]/75 hover:text-[#FAF9F6]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Student Controls */}
          <div className="flex items-center gap-2">
            <span
              className={`tabular-nums hidden rounded-full border px-3 py-1 text-xs font-bold sm:inline-flex ${
                isComplete
                  ? 'border-[#C69214] bg-[#C69214] text-[#09090B]'
                  : 'border-[#C69214]/45 bg-[#C69214]/15 text-[#C69214]'
              }`}
            >
              {formatHoursNumber(totalHours)} / 60 hrs
            </span>

            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              title="Refresh feed"
              aria-label="Refresh feed"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#FAF9F6]/15 text-[#FAF9F6]/80 transition hover:border-[#C69214] hover:text-[#C69214]"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin text-[#C69214]' : ''}`} />
            </button>

            <div className="hidden items-center gap-2 rounded-full border border-[#FAF9F6]/12 bg-[#FAF9F6]/[0.06] py-1 pr-3 pl-1 lg:flex">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#C69214] text-[11px] font-extrabold text-[#09090B]">
                {initials}
              </span>
              <span className="max-w-[110px] truncate text-xs font-semibold text-[#FAF9F6]">
                {student.full_name.split(' ')[0]}
              </span>
            </div>

            <button
              type="button"
              onClick={onSignOut}
              title="Sign out"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#FAF9F6]/15 px-3 text-xs font-bold text-[#FAF9F6]/80 transition hover:border-[#C69214] hover:text-[#C69214]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Fixed 3-Tab Thumb-Friendly Bottom Bar */}
      <nav
        aria-label="Mobile PLS CLEP navigation"
        className="pb-safe fixed right-0 bottom-0 left-0 z-30 border-t border-[#FAF9F6]/12 bg-[#09090B]/95 px-3 pt-1.5 backdrop-blur-md md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-3 gap-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.id)}
                className={`flex min-h-[50px] flex-col items-center justify-center gap-1 rounded-2xl px-2 py-1.5 text-[11px] font-bold transition ${
                  isActive
                    ? 'bg-[#C69214] text-[#09090B]'
                    : 'text-[#FAF9F6]/70 active:bg-[#FAF9F6]/10'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
