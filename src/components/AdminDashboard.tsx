import { useMemo, useState } from 'react';
import {
  Check,
  Clock3,
  Download,
  Globe,
  Laptop,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  HourLogWithParticipant,
  LogStatus,
  Profile,
  ProgramTrack,
} from '../types';
import { CATEGORY_LABELS, TRACK_LABELS } from '../types';
import {
  exportLogsToCsv,
  formatActivityDate,
  formatHours,
  formatManilaDisplay,
} from '../lib/format';
import { CategoryTag, StatusBadge, TrackBadge } from './StatusBadge';

interface AdminDashboardProps {
  profiles: Profile[];
  logs: HourLogWithParticipant[];
  onOpenReview: (
    log: HourLogWithParticipant,
    intent: 'approved' | 'rejected' | null,
  ) => void;
}

const STATUS_OPTIONS: Array<{ value: 'all' | LogStatus; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
];

export function AdminDashboard({
  profiles,
  logs,
  onOpenReview,
}: AdminDashboardProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | LogStatus>('all');
  const [trackFilter, setTrackFilter] = useState<'all' | ProgramTrack>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const cohortMetrics = useMemo(() => {
    const participants = profiles.filter((p) => p.role !== 'admin');
    const approvedByUser = new Map<string, number>();

    let pendingCount = 0;
    let pendingHours = 0;
    let totalApprovedHours = 0;
    let consentVerifiedCount = 0;

    for (const log of logs) {
      if (log.consent_recorded && log.submitted_at_manila) {
        consentVerifiedCount += 1;
      }
      if (log.status === 'pending') {
        pendingCount += 1;
        pendingHours += Number(log.hours);
      } else if (log.status === 'approved') {
        totalApprovedHours += Number(log.hours);
        approvedByUser.set(
          log.user_id,
          (approvedByUser.get(log.user_id) ?? 0) + Number(log.hours),
        );
      }
    }

    let avgCompletionPct = 0;
    let completedParticipants = 0;
    if (participants.length > 0) {
      let pctSum = 0;
      for (const participant of participants) {
        const hrs = approvedByUser.get(participant.id) ?? 0;
        const target = Math.max(Number(participant.required_hours) || 60, 1);
        const pct = Math.min((hrs / target) * 100, 100);
        pctSum += pct;
        if (hrs >= target) completedParticipants += 1;
      }
      avgCompletionPct = Math.round((pctSum / participants.length) * 10) / 10;
    }

    const telemetryPct =
      logs.length > 0 ? Math.round((consentVerifiedCount / logs.length) * 100) : 100;

    return {
      participantCount: participants.length,
      pendingCount,
      pendingHours,
      totalApprovedHours,
      avgCompletionPct,
      completedParticipants,
      telemetryPct,
    };
  }, [profiles, logs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((log) => {
      if (statusFilter !== 'all' && log.status !== statusFilter) return false;
      if (trackFilter !== 'all' && log.program_track !== trackFilter) return false;
      if (dateFrom && log.activity_date < dateFrom) return false;
      if (dateTo && log.activity_date > dateTo) return false;

      if (!q) return true;
      const haystack = [
        log.participant.full_name,
        log.participant.email,
        log.participant.student_or_roll_number ?? '',
        log.participant.school_or_chapter,
        log.clinic_or_site,
        log.supervising_lawyer,
        log.description,
        log.evidence_reference ?? '',
        log.submitted_ip ?? '',
        log.submitted_device_summary ?? '',
        CATEGORY_LABELS[log.category],
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [logs, searchQuery, statusFilter, trackFilter, dateFrom, dateTo]);

  const hasActiveFilters = Boolean(
    searchQuery.trim() || statusFilter !== 'all' || trackFilter !== 'all' || dateFrom || dateTo,
  );

  const clearFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setTrackFilter('all');
    setDateFrom('');
    setDateTo('');
  };

  return (
    <section className="animate-fade-up space-y-6">
      {/* Admin Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wider text-[#8c6d32] uppercase">
            Clinic Administration · Verification Queue
          </p>
          <h1 className="editorial-title mt-1 text-4xl text-slate-900 sm:text-[2.65rem] sm:leading-tight">
            Cohort Verification Ledger
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Audit CLEP 1 law student submissions and extensible IBP volunteer entries with
            server-captured Manila timestamps, IP, and device metadata.
          </p>
        </div>

        <button
          id="admin-export-csv-btn"
          type="button"
          onClick={() => exportLogsToCsv(filteredLogs, 'cohort-audit-ledger')}
          disabled={filteredLogs.length === 0}
          className="inline-flex cursor-pointer items-center gap-1.5 self-start rounded-xl border border-slate-200/90 bg-white/85 px-4 py-2.5 text-xs font-medium text-slate-700 shadow-2xs transition-colors hover:bg-white hover:text-slate-900 disabled:opacity-45 sm:self-auto"
        >
          <Download className="h-3.5 w-3.5" />
          Export Filtered Audit CSV ({filteredLogs.length})
        </button>
      </div>

      {/* Cohort Metrics Bento Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article className="glass-panel glass-card-hover rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-amber-800 uppercase">
              Pending Queue
            </span>
            <span className="mono-meta text-xs text-slate-500">
              {formatHours(cohortMetrics.pendingHours)}h
            </span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="editorial-title text-4xl text-slate-900 tabular-nums">
              {cohortMetrics.pendingCount}
            </span>
            <span className="text-xs text-slate-500">entries awaiting review</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusFilter('pending')}
            className="mt-3 cursor-pointer text-xs font-medium text-[#1d3557] underline-offset-2 hover:underline"
          >
            Focus pending queue →
          </button>
        </article>

        <article className="glass-panel glass-card-hover rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-emerald-800 uppercase">
              Approved Hours
            </span>
            <span className="text-xs text-slate-500">Cohort total</span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="editorial-title text-4xl text-slate-900 tabular-nums">
              {formatHours(cohortMetrics.totalApprovedHours)}
            </span>
            <span className="text-xs text-slate-500">verified legal aid hrs</span>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Across {cohortMetrics.participantCount} active pilot participants
          </p>
        </article>

        <article className="glass-panel glass-card-hover rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-[#1d3557] uppercase">
              Avg. Completion
            </span>
            <span className="text-xs text-slate-500">60h target</span>
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="editorial-title text-4xl text-slate-900 tabular-nums">
              {cohortMetrics.avgCompletionPct}%
            </span>
            <span className="text-xs text-slate-500">mean progress</span>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            {cohortMetrics.completedParticipants} of {cohortMetrics.participantCount} completed target
          </p>
        </article>

        <article className="glass-panel glass-card-hover rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-slate-600 uppercase">
              Audit Telemetry
            </span>
            <ShieldCheck className="h-4 w-4 text-emerald-700" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="editorial-title text-4xl text-slate-900 tabular-nums">
              {cohortMetrics.telemetryPct}%
            </span>
            <span className="text-xs text-slate-500">consent &amp; PHT verified</span>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Manila time · CF IP · User-Agent logged
          </p>
        </article>
      </div>

      {/* Filter Bar + Verification Table */}
      <div className="glass-panel overflow-hidden rounded-2xl">
        {/* Filter Controls */}
        <div className="space-y-3 border-b border-slate-200/80 px-5 py-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Search */}
            <div className="relative flex-1 lg:max-w-md">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="admin-search-input"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search student, Roll/CLEP ID, clinic, lawyer, or IP..."
                className="notion-input w-full py-2 pr-3 pl-9 text-xs"
              />
            </div>

            {/* Status Segmented Filter */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-slate-200/90 bg-stone-50/90 p-0.5">
                {STATUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setStatusFilter(opt.value)}
                    className={`cursor-pointer rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                      statusFilter === opt.value
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <select
                id="admin-track-filter"
                aria-label="Filter by program track"
                value={trackFilter}
                onChange={(e) => setTrackFilter(e.target.value as 'all' | ProgramTrack)}
                className="notion-input px-2.5 py-1.5 text-xs"
              >
                <option value="all">All Tracks</option>
                {(Object.keys(TRACK_LABELS) as ProgramTrack[]).map((key) => (
                  <option key={key} value={key}>
                    {TRACK_LABELS[key].short}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Date Range Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1 font-medium text-slate-500">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Activity date:
              </span>
              <input
                id="admin-date-from"
                type="date"
                aria-label="From activity date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="notion-input px-2.5 py-1 text-xs"
              />
              <span className="text-slate-400">to</span>
              <input
                id="admin-date-to"
                type="date"
                aria-label="To activity date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="notion-input px-2.5 py-1 text-xs"
              />
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="cursor-pointer rounded-md px-2 py-1 text-xs font-medium text-[#1d3557] hover:bg-stone-100"
                >
                  Clear filters
                </button>
              )}
            </div>

            <p className="text-xs text-slate-500 tabular-nums">
              Showing <strong className="font-semibold text-slate-800">{filteredLogs.length}</strong>{' '}
              of {logs.length} submissions
            </p>
          </div>
        </div>

        {/* Review Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200/80 bg-stone-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                <th className="px-5 py-3">Participant</th>
                <th className="px-4 py-3">Activity &amp; Clinic</th>
                <th className="px-4 py-3 text-right">Hours</th>
                <th className="px-4 py-3">Verification Metadata</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-500">
                    No submissions match your active search or date filters.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="transition-colors hover:bg-stone-50/75">
                    {/* Participant */}
                    <td className="px-5 py-3.5 align-top">
                      <p className="font-semibold text-slate-900">{log.participant.full_name}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <TrackBadge track={log.program_track} />
                        {log.participant.student_or_roll_number && (
                          <span className="mono-meta text-[11px] text-slate-500">
                            {log.participant.student_or_roll_number}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">
                        {log.participant.school_or_chapter}
                      </p>
                    </td>

                    {/* Activity */}
                    <td className="max-w-sm px-4 py-3.5 align-top">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-medium text-slate-800">
                          {formatActivityDate(log.activity_date)}
                        </span>
                        <CategoryTag category={log.category} />
                      </div>
                      <p className="mt-1 font-medium text-slate-900">{log.clinic_or_site}</p>
                      <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                        {log.description}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Supervising:{' '}
                        <span className="font-medium text-slate-700">{log.supervising_lawyer}</span>
                      </p>
                    </td>

                    {/* Hours */}
                    <td className="px-4 py-3.5 text-right align-top whitespace-nowrap">
                      <span className="text-base font-semibold text-slate-900 tabular-nums">
                        {formatHours(log.hours)}
                      </span>
                      <span className="ml-0.5 text-xs text-slate-400">h</span>
                    </td>

                    {/* Verification Metadata (Manila timestamp, IP, device) */}
                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                      <div className="space-y-1 text-[11px]">
                        <p className="mono-meta flex items-center gap-1.5 text-slate-800">
                          <Clock3 className="h-3 w-3 text-slate-400" />
                          {formatManilaDisplay(log.submitted_at_manila)}
                        </p>
                        <p className="mono-meta flex items-center gap-1.5 text-slate-600">
                          <Globe className="h-3 w-3 text-slate-400" />
                          {log.submitted_ip ?? 'No IP'}
                        </p>
                        <p className="flex items-center gap-1.5 text-slate-600">
                          <Laptop className="h-3 w-3 text-slate-400" />
                          <span>{log.submitted_device_summary ?? 'Unknown device'}</span>
                          {log.consent_recorded && (
                            <span className="rounded bg-emerald-50 px-1.5 py-0.2 text-[10px] font-medium text-emerald-800">
                              Consent ✓
                            </span>
                          )}
                        </p>
                      </div>
                    </td>

                    {/* Status */}
                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                      <StatusBadge status={log.status} />
                      {log.sheets_synced_at && (
                        <p className="mt-1 text-[10px] text-slate-400">Sheets synced</p>
                      )}
                    </td>

                    {/* One-Click Actions */}
                    <td className="px-5 py-3.5 text-right align-top whitespace-nowrap">
                      {log.status === 'pending' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenReview(log, 'approved')}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-medium text-white shadow-2xs transition-colors hover:bg-emerald-800"
                          >
                            <Check className="h-3.5 w-3.5 stroke-[2.25]" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenReview(log, 'rejected')}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-800 transition-colors hover:bg-rose-100"
                          >
                            <X className="h-3.5 w-3.5 stroke-[2.25]" />
                            Reject
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenReview(log, null)}
                          className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-stone-50 hover:text-slate-900"
                        >
                          Inspect / Re-review
                        </button>
                      )}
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
