import { useEffect, useState } from 'react';
import {
  Calendar,
  Clock,
  LogOut,
  Newspaper,
  Play,
  RefreshCw,
  Scale,
  Square,
} from 'lucide-react';
import { CLEP_TARGET_HOURS, type StudentProfile, type StudentTab } from '../types';
import { formatElapsedTimer, formatHoursNumber, getInitials } from '../lib/time';

interface StudentHeaderProps {
  student: StudentProfile;
  totalHours: number;
  activeTab: StudentTab;
  dutyStartIso: string | null;
  onStartDuty: () => void;
  onEndDutyAndLog: () => void;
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
  dutyStartIso,
  onStartDuty,
  onEndDutyAndLog,
  onChangeTab,
  onRefresh,
  refreshing,
  onSignOut,
}: StudentHeaderProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (!dutyStartIso) {
      setElapsedSeconds(0);
      return;
    }
    const startMs = new Date(dutyStartIso).getTime();
    const update = () => {
      if (Number.isNaN(startMs)) return;
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    };
    update();
    const interval = window.setInterval(update, 1000);
    return () => window.clearInterval(interval);
  }, [dutyStartIso]);

  const initials = getInitials(student.full_name);
  const isComplete = totalHours >= CLEP_TARGET_HOURS;

  return (
    <>
      <header className="no-print sticky top-0 z-30 border-b border-[#FAF9F6]/12 bg-[#09090B]/78 text-[#FAF9F6] backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2.5 px-4 py-3 sm:px-6">
          {/* PLS CLEP · IBP-LODI Brand */}
          <button
            type="button"
            onClick={() => onChangeTab('feed')}
            className="flex min-w-0 items-center gap-2.5 text-left"
          >
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#C69214]/55 bg-[#C69214]/15 text-[#C69214]">
              <Scale className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <span className="font-editorial block truncate text-sm font-bold text-[#FAF9F6] sm:text-base">
                Philippine Law School
              </span>
              <span className="block truncate text-[10px] font-bold tracking-[0.12em] text-[#C69214] uppercase">
                PLS CLEP · IBP-LODI
              </span>
            </div>
          </button>

          {/* Desktop 3-Tab Pill Navigation */}
          <nav
            aria-label="Primary PLS CLEP navigation"
            className="hidden items-center gap-1 rounded-full border border-[#FAF9F6]/15 bg-[#FAF9F6]/[0.06] p-1 md:flex"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeTab(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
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

          {/* Right Controls: Live On Duty Timer + Progress + Sync + Sign Out */}
          <div className="flex shrink-0 items-center gap-2">
            {/* Live On Duty Clock-In / Clock-Out Pill */}
            {!dutyStartIso ? (
              <button
                type="button"
                onClick={onStartDuty}
                data-testid="start-duty-timer-btn"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#C69214]/60 bg-[#C69214]/15 px-3 text-xs font-extrabold text-[#C69214] transition hover:bg-[#C69214] hover:text-[#09090B]"
              >
                <Play className="h-3 w-3 fill-current" />
                <span className="hidden sm:inline">Start Duty Timer</span>
                <span className="sm:hidden">Clock In</span>
              </button>
            ) : (
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#C69214] bg-[#C69214] py-1 pr-1 pl-2.5 text-[#09090B] shadow-md">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[#09090B]" />
                <span className="hidden text-[10px] font-black tracking-wider uppercase lg:inline">
                  ON DUTY
                </span>
                <span
                  data-testid="duty-timer-readout"
                  className="tabular-nums text-xs font-extrabold"
                >
                  {formatElapsedTimer(elapsedSeconds)}
                </span>
                <button
                  type="button"
                  onClick={onEndDutyAndLog}
                  data-testid="end-duty-log-btn"
                  className="inline-flex items-center gap-1 rounded-full bg-[#09090B] px-2.5 py-1 text-[11px] font-extrabold text-[#FAF9F6] transition hover:bg-[#1C1C22]"
                >
                  <Square className="h-2.5 w-2.5 fill-[#C69214] text-[#C69214]" />
                  <span className="hidden sm:inline">End Duty &amp; Log</span>
                  <span className="sm:hidden">End</span>
                </button>
              </div>
            )}

            <span
              className={`tabular-nums hidden rounded-full border px-2.5 py-1 text-[11px] font-bold xl:inline-flex ${
                isComplete
                  ? 'border-[#C69214] bg-[#C69214] text-[#09090B]'
                  : 'border-[#FAF9F6]/20 bg-[#FAF9F6]/8 text-[#FAF9F6]'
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

            <div className="hidden items-center gap-1.5 rounded-full border border-[#FAF9F6]/15 bg-[#FAF9F6]/[0.06] py-1 pr-2.5 pl-1 lg:flex">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#C69214] text-[10px] font-extrabold text-[#09090B]">
                {initials}
              </span>
              <span className="max-w-[90px] truncate text-xs font-semibold text-[#FAF9F6]">
                {student.full_name.split(' ')[0]}
              </span>
            </div>

            <button
              type="button"
              onClick={onSignOut}
              title="Sign out"
              aria-label="Sign out"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#FAF9F6]/15 text-[#FAF9F6]/80 transition hover:border-[#C69214] hover:text-[#C69214] sm:w-auto sm:gap-1.5 sm:px-3"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden text-xs font-bold sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Fixed 3-Tab Thumb-Friendly Bottom Bar */}
      <nav
        aria-label="Mobile PLS CLEP navigation"
        className="no-print pb-safe fixed right-0 bottom-0 left-0 z-30 border-t border-[#FAF9F6]/12 bg-[#09090B]/88 px-3 pt-1.5 backdrop-blur-xl md:hidden"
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
