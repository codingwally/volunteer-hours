import { Clock3, Globe, Laptop, ShieldCheck, X } from 'lucide-react';
import type { HourLogWithParticipant } from '../types';
import { formatActivityDate, formatHours, formatManilaDisplay } from '../lib/format';
import { CategoryTag, StatusBadge, TrackBadge } from './StatusBadge';

interface LogDetailModalProps {
  log: HourLogWithParticipant | null;
  onClose: () => void;
}

export function LogDetailModal({ log, onClose }: LogDetailModalProps) {
  if (!log) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-detail-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="glass-modal animate-fade-up max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl">
        <div className="flex items-start justify-between border-b border-slate-200/80 px-6 py-5">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={log.status} />
              <TrackBadge track={log.program_track} />
              <CategoryTag category={log.category} />
            </div>
            <h2 id="log-detail-title" className="editorial-title text-2xl text-slate-900">
              Verification Receipt · {formatHours(log.hours)} hrs
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="cursor-pointer rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-stone-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 px-6 py-5 text-sm">
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200/80 bg-white/80 p-3">
              <dt className="text-[11px] font-medium text-slate-500 uppercase">Activity Date</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {formatActivityDate(log.activity_date)}
                {log.start_time && log.end_time ? (
                  <span className="ml-1.5 text-xs font-normal text-slate-500">
                    ({log.start_time}–{log.end_time})
                  </span>
                ) : null}
              </dd>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-white/80 p-3">
              <dt className="text-[11px] font-medium text-slate-500 uppercase">
                Supervising Lawyer
              </dt>
              <dd className="mt-0.5 font-medium text-slate-900">{log.supervising_lawyer}</dd>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-white/80 p-3 sm:col-span-2">
              <dt className="text-[11px] font-medium text-slate-500 uppercase">
                Clinic / Service Venue
              </dt>
              <dd className="mt-0.5 font-medium text-slate-900">{log.clinic_or_site}</dd>
            </div>
          </dl>

          <div>
            <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Work Summary
            </h3>
            <p className="mt-1.5 rounded-xl border border-slate-200/80 bg-white/80 p-3.5 leading-relaxed text-slate-700">
              {log.description}
            </p>
            {log.evidence_reference && (
              <p className="mt-2 text-xs text-slate-500">
                Reference:{' '}
                <span className="mono-meta font-medium text-slate-700">
                  {log.evidence_reference}
                </span>
              </p>
            )}
          </div>

          {log.review_notes && (
            <div
              className={`rounded-xl border p-3.5 ${
                log.status === 'rejected'
                  ? 'border-rose-200 bg-rose-50/75 text-rose-900'
                  : 'border-emerald-200 bg-emerald-50/75 text-emerald-900'
              }`}
            >
              <p className="text-xs font-semibold uppercase">Reviewer Note</p>
              <p className="mt-1 text-sm">{log.review_notes}</p>
            </div>
          )}

          {/* Audit Telemetry */}
          <div className="rounded-xl border border-slate-200/80 bg-stone-50/90 p-4">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-800 uppercase">
              <ShieldCheck className="h-4 w-4 text-[#1d3557]" />
              Server Verification Metadata
            </h3>
            <div className="mt-3 space-y-2 text-xs text-slate-600">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5">
                  <Clock3 className="h-3.5 w-3.5 text-slate-400" />
                  Asia/Manila Timestamp
                </span>
                <span className="mono-meta text-slate-900">
                  {formatManilaDisplay(log.submitted_at_manila)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5 text-slate-400" />
                  Captured IP
                </span>
                <span className="mono-meta text-slate-900">
                  {log.submitted_ip ?? 'Captured on Worker'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5">
                  <Laptop className="h-3.5 w-3.5 text-slate-400" />
                  Device / Client
                </span>
                <span className="font-medium text-slate-900">
                  {log.submitted_device_summary ?? 'Unknown device'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span>Consent Attestation</span>
                <span className="mono-meta text-emerald-800">
                  Recorded ({log.consent_version})
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-200/80 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg bg-[#1d3557] px-4 py-2 text-sm font-medium text-white hover:bg-[#152843]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
