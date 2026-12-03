import { useMemo, useState } from 'react';
import {
  Download,
  Eye,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { HourLog, HourLogWithParticipant, LogStatus, Profile } from '../types';
import { CATEGORY_LABELS, TRACK_LABELS } from '../types';
import {
  exportLogsToCsv,
  formatActivityDate,
  formatHours,
  formatManilaDisplay,
} from '../lib/format';
import { CategoryTag, StatusBadge, TrackBadge } from './StatusBadge';

interface StudentDashboardProps {
  profile: Profile;
  logs: HourLogWithParticipant[];
  onOpenNewLog: () => void;
  onEditPendingLog: (log: HourLog) => void;
  onWithdrawPendingLog: (logId: string) => void;
  onInspectLog: (log: HourLogWithParticipant) => void;
}

const STATUS_TABS: Array<{ value: 'all' | LogStatus; label: string }> = [
  { value: 'all', label: 'All Entries' },
  { value: 'approved', label: 'Approved' },
  { value: 'pending', label: 'Pending' },
  { value: 'rejected', label: 'Rejected' },
];

export function StudentDashboard({
  profile,
  logs,
  onOpenNewLog,
  onEditPendingLog,
  onWithdrawPendingLog,
  onInspectLog,
}: StudentDashboardProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | LogStatus>('all');
  const [query, setQuery] = useState('');

  const metrics = useMemo(() => {
    let approved = 0;
    let approvedCount = 0;
    let pending = 0;
    let pendingCount = 0;
    let rejectedCount = 0;

    for (const log of logs) {
      if (log.status === 'approved') {
        approved += Number(log.hours);
        approvedCount += 1;
      } else if (log.status === 'pending') {
        pending += Number(log.hours);
        pendingCount += 1;
      } else if (log.status === 'rejected') {
        rejectedCount += 1;
      }
    }

    const required = Math.max(Number(profile.required_hours) || 60, 1);
    const remaining = Math.max(required - approved, 0);
    const completionPct = Math.min(Math.round((approved / required) * 1000) / 10, 100);
    const projectedPct = Math.min(Math.round(((approved + pending) / required) * 1000) / 10, 100);

    return {
      approved,
      approvedCount,
      pending,
      pendingCount,
      rejectedCount,
      required,
      remaining,
      completionPct,
      projectedPct,
    };
  }, [logs, profile.required_hours]);

  const filteredLogs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((log) => {
      if (statusFilter !== 'all' && log.status !== statusFilter) return false;
      if (!q) return true;
      const haystack = [
        log.clinic_or_site,
        log.supervising_lawyer,
        log.description,
        log.evidence_reference ?? '',
        CATEGORY_LABELS[log.category],
        log.activity_date,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [logs, statusFilter, query]);

  return (
    <section className="animate-fade-up space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <TrackBadge track={profile.program_track} />
            <span className="text-xs font-medium text-slate-500">{profile.cohort_label}</span>
            {profile.student_or_roll_number && (
              <span className="mono-meta text-xs text-slate-400">
                · {profile.student_or_roll_number}
              </span>
            )}
          </div>
          <h1 className="editorial-title mt-1.5 text-4xl text-slate-900 sm:text-[2.65rem] sm:leading-tight">
            {profile.full_name}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{profile.school_or_chapter}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            id="student-export-csv-btn"
            type="button"
            onClick={() => exportLogsToCsv(logs, 'my-clep-hours')}
            disabled={logs.length === 0}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white/80 px-3.5 py-2.5 text-xs font-medium text-slate-700 shadow-2xs transition-colors hover:bg-white hover:text-slate-900 disabled:opacity-45"
          >
            <Download className="h-3.5 w-3.5" />
            Export Ledger CSV
          </button>

          <button
            id="open-log-hours-btn"
            type="button"
            onClick={onOpenNewLog}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#1d3557] px-4.5 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-[#152843]"
          >
            <Plus className="h-4 w-4 stroke-[2.25]" />
            Log CLEP Hours
          </button>
        </div>
      </div>

      {/* Bento Metric Cards: Approved / Pending / Remaining */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Card 1: Approved */}
        <article className="glass-panel glass-card-hover rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-emerald-800/90 uppercase">
              Approved Hours
            </span>
            <span className="mono-meta text-xs text-slate-500">
              {metrics.completionPct}% of {formatHours(metrics.required)}h
            </span>
          </div>

          <div className="mt-3 flex items-baseline gap-2">
            <span className="editorial-title text-5xl text-slate-900 tabular-nums">
              {formatHours(metrics.approved)}
            </span>
            <span className="text-sm font-medium text-slate-500">hrs verified</span>
          </div>

          {/* Sleek dual-layer progress bar (approved + projected pending) */}
          <div className="mt-4">
            <div className="relative h-2 w-full overflow-hidden rounded-full bg-stone-200/80">
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-amber-300/80 transition-all duration-300"
                style={{ width: `${metrics.projectedPct}%` }}
              />
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-emerald-700 transition-all duration-300"
                style={{ width: `${metrics.completionPct}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-slate-500">
              {metrics.approvedCount} verified{' '}
              {metrics.approvedCount === 1 ? 'entry' : 'entries'} countersigned by clinic admin
            </p>
          </div>
        </article>

        {/* Card 2: Pending */}
        <article className="glass-panel glass-card-hover rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-amber-800 uppercase">
              Pending Review
            </span>
            <span className="mono-meta text-xs text-slate-500">
              {metrics.pendingCount} in queue
            </span>
          </div>

          <div className="mt-3 flex items-baseline gap-2">
            <span className="editorial-title text-5xl text-slate-900 tabular-nums">
              {formatHours(metrics.pending)}
            </span>
            <span className="text-sm font-medium text-slate-500">hrs awaiting sign-off</span>
          </div>

          <p className="mt-5 text-xs leading-relaxed text-slate-500">
            {metrics.pendingCount > 0
              ? `If approved, your total reaches ${formatHours(metrics.approved + metrics.pending)} hrs (${metrics.projectedPct}%). Pending logs remain editable until reviewed.`
              : 'All submitted entries have been reviewed by your supervising clinic.'}
          </p>
        </article>

        {/* Card 3: Remaining */}
        <article className="glass-panel glass-card-hover rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-[#1d3557] uppercase">
              Remaining Required
            </span>
            <span className="text-xs font-medium text-slate-500">
              {TRACK_LABELS[profile.program_track].short} Target
            </span>
          </div>

          <div className="mt-3 flex items-baseline gap-2">
            <span className="editorial-title text-5xl text-slate-900 tabular-nums">
              {formatHours(metrics.remaining)}
            </span>
            <span className="text-sm font-medium text-slate-500">hrs to complete</span>
          </div>

          <p className="mt-5 text-xs leading-relaxed text-slate-500">
            {metrics.remaining === 0
              ? 'Requirement fulfilled! Export your verified CSV ledger for clinic certification.'
              : `Approximately ${Math.ceil(metrics.remaining / 4)} half-day clinic shifts (4h each) remaining toward ${formatHours(metrics.required)}h target.`}
          </p>
        </article>
      </div>

      {/* Personal Ledger (Notion Database Panel) */}
      <div className="glass-panel overflow-hidden rounded-2xl">
        <div className="flex flex-col gap-3 border-b border-slate-200/80 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Personal Service Ledger</h2>
            <p className="text-xs text-slate-500">
              Every submission records your consent and Asia/Manila verification timestamp. Only
              pending entries can be edited or withdrawn.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Status pills */}
            <div className="inline-flex rounded-lg border border-slate-200/90 bg-stone-50/90 p-0.5">
              {STATUS_TABS.map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setStatusFilter(tab.value)}
                  className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    statusFilter === tab.value
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Search */}
            <div className="relative min-w-[200px] flex-1 sm:flex-initial">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                id="student-ledger-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search clinic, counsel, ref..."
                className="notion-input w-full py-1.5 pr-3 pl-8 text-xs"
              />
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200/80 bg-stone-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                <th className="px-5 py-3">Date &amp; Shift</th>
                <th className="px-4 py-3">Clinic Activity &amp; Counsel</th>
                <th className="px-4 py-3 text-right">Hours</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Verification (Manila)</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-500">
                    No volunteer entries match this filter. Click{' '}
                    <button
                      type="button"
                      onClick={onOpenNewLog}
                      className="cursor-pointer font-medium text-[#1d3557] underline underline-offset-2"
                    >
                      Log CLEP Hours
                    </button>{' '}
                    to add a shift.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr
                    key={log.id}
                    className="group transition-colors hover:bg-stone-50/75"
                  >
                    <td className="px-5 py-3.5 align-top whitespace-nowrap">
                      <p className="font-medium text-slate-900">
                        {formatActivityDate(log.activity_date)}
                      </p>
                      {log.start_time && log.end_time && (
                        <p className="mono-meta mt-0.5 text-[11px] text-slate-400">
                          {log.start_time}–{log.end_time}
                        </p>
                      )}
                    </td>

                    <td className="max-w-md px-4 py-3.5 align-top">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <CategoryTag category={log.category} />
                        {log.evidence_reference && (
                          <span className="mono-meta text-[11px] text-slate-400">
                            {log.evidence_reference}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 font-medium text-slate-900">{log.clinic_or_site}</p>
                      <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                        {log.description}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Supervising: <span className="font-medium text-slate-700">{log.supervising_lawyer}</span>
                      </p>
                      {log.review_notes && (
                        <p
                          className={`mt-1.5 rounded-md px-2 py-1 text-[11px] ${
                            log.status === 'rejected'
                              ? 'bg-rose-50 text-rose-800'
                              : 'bg-emerald-50/80 text-emerald-800'
                          }`}
                        >
                          Note: {log.review_notes}
                        </p>
                      )}
                    </td>

                    <td className="px-4 py-3.5 text-right align-top whitespace-nowrap">
                      <span className="text-base font-semibold text-slate-900 tabular-nums">
                        {formatHours(log.hours)}
                      </span>
                      <span className="ml-0.5 text-xs text-slate-400">h</span>
                    </td>

                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                      <StatusBadge status={log.status} />
                    </td>

                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                      <p className="mono-meta text-[11px] text-slate-700">
                        {formatManilaDisplay(log.submitted_at_manila)}
                      </p>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-slate-500">
                        <ShieldCheck className="h-3 w-3 text-emerald-700" />
                        Consent · {log.submitted_device_summary ?? 'Verified'}
                      </p>
                    </td>

                    <td className="px-5 py-3.5 text-right align-top whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onInspectLog(log)}
                          title="Inspect verification receipt"
                          className="cursor-pointer rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-white hover:text-slate-900"
                        >
                          <Eye className="h-4 w-4" />
                        </button>

                        {log.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => onEditPendingLog(log)}
                              title="Edit pending entry"
                              className="cursor-pointer rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-white hover:text-[#1d3557]"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onWithdrawPendingLog(log.id)}
                              title="Withdraw pending entry"
                              className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-700"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
