import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Globe,
  Laptop,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import type { HourLogWithParticipant, ReviewDecisionInput } from '../types';
import { formatActivityDate, formatHours, formatManilaDisplay } from '../lib/format';
import { CategoryTag, StatusBadge, TrackBadge } from './StatusBadge';

interface ReviewModalProps {
  log: HourLogWithParticipant | null;
  initialIntent: 'approved' | 'rejected' | null;
  participantApprovedHours: number;
  onClose: () => void;
  onSubmitDecision: (decision: ReviewDecisionInput) => Promise<void>;
}

const REJECTION_QUICK_REASONS = [
  'Please specify supervising lawyer confirmation or clinic logbook number.',
  'Activity summary needs more detail on actual legal aid tasks rendered.',
  'Self-study or non-clinic tasks are not creditable under CLEP 1 rules.',
];

export function ReviewModal({
  log,
  initialIntent,
  participantApprovedHours,
  onClose,
  onSubmitDecision,
}: ReviewModalProps) {
  const [notes, setNotes] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submittingStatus, setSubmittingStatus] = useState<'approved' | 'rejected' | null>(null);

  useEffect(() => {
    if (!log) return;
    setNotes(log.review_notes ?? '');
    setErrorMessage(null);
    setSubmittingStatus(null);
  }, [log]);

  if (!log) return null;

  const projectedApproved =
    log.status === 'approved'
      ? participantApprovedHours
      : participantApprovedHours + log.hours;

  const triggerDecision = async (status: 'approved' | 'rejected') => {
    setErrorMessage(null);
    if (status === 'rejected' && notes.trim().length < 3) {
      setErrorMessage('Please enter a brief explanation before rejecting this entry.');
      return;
    }

    setSubmittingStatus(status);
    try {
      await onSubmitDecision({
        logId: log.id,
        status,
        review_notes: notes.trim(),
      });
      onClose();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to save review decision.');
    } finally {
      setSubmittingStatus(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submittingStatus) onClose();
      }}
    >
      <div className="glass-modal animate-fade-up max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-200/80 px-6 py-5">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={log.status} />
              <TrackBadge track={log.program_track} />
              <CategoryTag category={log.category} />
            </div>
            <h2 id="review-modal-title" className="editorial-title text-3xl text-slate-900">
              Review Submission — {log.participant.full_name}
            </h2>
            <p className="text-xs text-slate-500">
              {log.participant.student_or_roll_number ?? 'No ID'} · {log.participant.school_or_chapter}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={Boolean(submittingStatus)}
            aria-label="Close review modal"
            className="cursor-pointer rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-stone-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 px-6 py-5">
          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Core Entry Summary + Progress Impact */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200/80 bg-white/85 p-3.5">
              <p className="text-[11px] font-medium text-slate-500 uppercase">Hours Claimed</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">
                {formatHours(log.hours)} <span className="text-xs font-normal text-slate-500">hrs</span>
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                {formatActivityDate(log.activity_date)}
                {log.start_time && log.end_time ? ` · ${log.start_time}–${log.end_time}` : ''}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-white/85 p-3.5">
              <p className="text-[11px] font-medium text-slate-500 uppercase">Supervising Counsel</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">{log.supervising_lawyer}</p>
              <p className="mt-0.5 truncate text-[11px] text-slate-500" title={log.clinic_or_site}>
                {log.clinic_or_site}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-white/85 p-3.5">
              <p className="text-[11px] font-medium text-slate-500 uppercase">If Approved</p>
              <p className="mt-1 text-sm font-semibold text-emerald-800 tabular-nums">
                {formatHours(participantApprovedHours)} → {formatHours(projectedApproved)} hrs
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Target: {formatHours(log.participant.required_hours)} hrs
              </p>
            </div>
          </div>

          {/* Description */}
          <div>
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Reported Legal Aid Work
            </p>
            <div className="mt-1.5 rounded-xl border border-slate-200/80 bg-white/90 p-3.5 text-sm leading-relaxed text-slate-800">
              {log.description}
              {log.evidence_reference && (
                <div className="mt-2.5 border-t border-slate-100 pt-2 text-xs text-slate-500">
                  Docket / Logbook Ref:{' '}
                  <span className="mono-meta font-medium text-slate-800">
                    {log.evidence_reference}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Server Verification Metadata */}
          <div className="rounded-xl border border-slate-200/90 bg-stone-50/90 p-4">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-800 uppercase">
                <ShieldCheck className="h-4 w-4 text-[#1d3557]" />
                Audit &amp; Verification Telemetry
              </h3>
              <span className="mono-meta rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                Consent ✓ {log.consent_version}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200/70 bg-white/80 p-2.5">
                <p className="flex items-center gap-1 text-[11px] text-slate-500">
                  <Clock3 className="h-3.5 w-3.5" />
                  Asia/Manila Timestamp
                </p>
                <p className="mono-meta mt-0.5 font-medium text-slate-900">
                  {formatManilaDisplay(log.submitted_at_manila)}
                </p>
                <p className="mono-meta mt-0.5 text-[10px] text-slate-400">
                  {log.submitted_at_manila}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200/70 bg-white/80 p-2.5">
                <p className="flex items-center gap-1 text-[11px] text-slate-500">
                  <Globe className="h-3.5 w-3.5" />
                  Client IP (CF-Connecting-IP)
                </p>
                <p className="mono-meta mt-0.5 font-medium text-slate-900">
                  {log.submitted_ip ?? 'Unavailable'}
                </p>
                <p className="mt-0.5 text-[10px] text-slate-400">
                  Source: {log.verification_source === 'worker' ? 'Cloudflare Worker' : 'Direct RLS'}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200/70 bg-white/80 p-2.5 sm:col-span-2">
                <p className="flex items-center gap-1 text-[11px] text-slate-500">
                  <Laptop className="h-3.5 w-3.5" />
                  Device &amp; User-Agent
                </p>
                <p className="mt-0.5 font-medium text-slate-900">
                  {log.submitted_device_summary ?? 'Unknown device'}
                </p>
                {log.submitted_user_agent && (
                  <p className="mono-meta mt-0.5 truncate text-[10px] text-slate-400" title={log.submitted_user_agent}>
                    {log.submitted_user_agent}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Reviewer Notes */}
          <div>
            <label htmlFor="review-notes-input" className="mb-1.5 block text-xs font-medium text-slate-700">
              Reviewer Remarks{' '}
              <span className="font-normal text-slate-500">
                (optional for approval · required when rejecting)
              </span>
            </label>
            <textarea
              id="review-notes-input"
              rows={2}
              autoFocus={initialIntent === 'rejected'}
              placeholder={
                initialIntent === 'rejected'
                  ? 'State the reason for rejection so the student can correct and resubmit...'
                  : 'Optional clinic verification note (e.g., matched against signed timecard)...'
              }
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="notion-input w-full px-3 py-2 text-sm"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {REJECTION_QUICK_REASONS.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => setNotes(reason)}
                  className="cursor-pointer rounded-md border border-slate-200 bg-white/80 px-2 py-1 text-[11px] text-slate-600 transition-colors hover:border-slate-300 hover:text-slate-900"
                >
                  + {reason.slice(0, 44)}…
                </button>
              ))}
            </div>
          </div>

          {/* One-Click Decision Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={Boolean(submittingStatus)}
              className="cursor-pointer rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-stone-50"
            >
              Cancel
            </button>

            <div className="flex items-center gap-2.5">
              <button
                id="modal-reject-btn"
                type="button"
                disabled={Boolean(submittingStatus)}
                onClick={() => triggerDecision('rejected')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50 ${
                  initialIntent === 'rejected'
                    ? 'border-rose-700 bg-rose-700 text-white hover:bg-rose-800'
                    : 'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100'
                }`}
              >
                <XCircle className="h-4 w-4" />
                {submittingStatus === 'rejected' ? 'Rejecting...' : 'Reject Entry'}
              </button>

              <button
                id="modal-approve-btn"
                type="button"
                disabled={Boolean(submittingStatus)}
                onClick={() => triggerDecision('approved')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-700 px-5 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-emerald-800 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {submittingStatus === 'approved' ? 'Approving...' : 'Approve Hours'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
