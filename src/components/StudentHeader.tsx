import {
  CalendarRange,
  LayoutDashboard,
  LogOut,
  PlusCircle,
  RefreshCw,
  Scale,
  Users,
} from 'lucide-react';
import { CLEP_TARGET_HOURS, type StudentProfile, type StudentTab } from '../types';
import { formatHoursNumber, getAvatarColor, getInitials } from '../lib/time';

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
  accent: string;
}> = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    mobileLabel: 'Home',
    icon: LayoutDashboard,
    accent: '#0073EA',
  },
  {
    id: 'log',
    label: 'Log Hours',
    mobileLabel: 'Log Hours',
    icon: PlusCircle,
    accent: '#00C875',
  },
  {
    id: 'planner',
    label: 'Shift Planner',
    mobileLabel: 'Planner',
    icon: CalendarRange,
    accent: '#FDAB3D',
  },
  {
    id: 'feed',
    label: 'Cohort Feed',
    mobileLabel: 'Feed',
    icon: Users,
    accent: '#A25DDC',
  },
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
  const avatarBg = getAvatarColor(student.username);
  const initials = getInitials(student.full_name);
  const isComplete = totalHours >= CLEP_TARGET_HOURS;

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-[#E6E9EF] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand */}
          <button
            type="button"
            onClick={() => onChangeTab('dashboard')}
            className="flex items-center gap-2.5 text-left"
          >
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0073EA] text-white shadow-sm">
              <Scale className="h-5 w-5" />
            </span>
            <div>
              <span className="font-display block text-sm font-extrabold tracking-tight text-[#323338] sm:text-base">
                CLEP Volunteer Tracker
              </span>
              <span className="block text-[11px] font-semibold text-[#676879]">
                60-Hour Legal Aid Workspace
              </span>
            </div>
          </button>

          {/* Desktop 4-Tab Bar */}
          <nav aria-label="Primary CLEP navigation" className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeTab(item.id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-bold transition ${
                    isActive
                      ? 'bg-[#E5F2FF] text-[#0073EA]'
                      : 'text-[#676879] hover:bg-[#F6F7FB] hover:text-[#323338]'
                  }`}
                >
                  <Icon
                    className="h-4 w-4"
                    style={{ color: isActive ? item.accent : undefined }}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Student Controls */}
          <div className="flex items-center gap-2">
            <span
              className={`mono-num hidden rounded-full px-2.5 py-1 text-xs font-bold sm:inline-flex ${
                isComplete
                  ? 'bg-[#E3FAF0] text-[#008A50]'
                  : 'bg-[#F0F2F7] text-[#323338]'
              }`}
            >
              {formatHoursNumber(totalHours)} / 60 hrs
            </span>

            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing}
              title="Sync latest data"
              aria-label="Sync latest data"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E6E9EF] bg-white text-[#676879] transition hover:border-[#D0D4E4] hover:text-[#323338]"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin text-[#0073EA]' : ''}`} />
            </button>

            <div className="hidden items-center gap-2 rounded-xl border border-[#E6E9EF] bg-[#FAFBFD] py-1 pr-2.5 pl-1.5 lg:flex">
              <span
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold text-white"
                style={{ backgroundColor: avatarBg }}
              >
                {initials}
              </span>
              <div className="leading-tight">
                <p className="max-w-[130px] truncate text-xs font-bold text-[#323338]">
                  {student.full_name}
                </p>
                <p className="text-[10px] font-medium text-[#676879]">@{student.username}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={onSignOut}
              title="Sign out"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E6E9EF] bg-white px-2.5 text-xs font-bold text-[#676879] transition hover:border-[#E2445C]/40 hover:bg-[#FDECEF] hover:text-[#B81D38]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Thumb-Friendly Fixed Bottom Tab Bar */}
      <nav
        aria-label="Mobile CLEP navigation"
        className="pb-safe fixed right-0 bottom-0 left-0 z-30 border-t border-[#E6E9EF] bg-white/95 px-2 pt-1.5 backdrop-blur-md md:hidden"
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
                    ? 'bg-[#E5F2FF] text-[#0073EA]'
                    : 'text-[#676879] active:bg-[#F6F7FB]'
                }`}
              >
                <Icon
                  className="h-5 w-5"
                  style={{ color: isActive ? item.accent : undefined }}
                />
                <span className="truncate">{item.mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
