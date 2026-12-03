import { useEffect, useState } from 'react';
import { AlertCircle, Clock, ShieldCheck, X } from 'lucide-react';
import type { ActivityCategory, HourLog, NewLogInput, ProgramTrack } from '../types';
import {
  CATEGORY_LABELS,
  CONSENT_STATEMENT,
  CONSENT_VERSION,
  TRACK_LABELS,
} from '../types';
import {
  computeHoursFromRange,
  detectClientDeviceSummary,
  formatManilaDisplay,
  formatManilaIso,
  getTodayManilaDate,
} from '../lib/format';

interface LogHoursModalProps {
  isOpen: boolean;
  defaultTrack: ProgramTrack;
  editingLog: HourLog | null;
  onClose: () => void;
  onSubmit: (input: NewLogInput, editingId?: string) => Promise<void>;
}

const HOUR_PRESETS = [1.5, 2, 3, 4, 6, 8];

export function LogHoursModal({
  isOpen,
  defaultTrack,
  editingLog,
  onClose,
  onSubmit,
}: LogHoursModalProps) {
  const [activityDate, setActivityDate] = useState(getTodayManilaDate());
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('12:00');
  const [hours, setHours] = useState('3');
  const [programTrack, setProgramTrack] = useState<ProgramTrack>(defaultTrack);
  const [category, setCategory] = useState<ActivityCategory>('client_intake');
  const [clinicOrSite, setClinicOrSite] = useState('');
  const [supervisingLawyer, setSupervisingLawyer] = useState('');
  const [description, setDescription] = useState('');
  const [evidenceReference, setEvidenceReference] = useState('');
  const [consentRecorded, setConsentRecorded] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [manilaClock, setManilaClock] = useState(() => formatManilaDisplay(formatManilaIso()));

  useEffect(() => {
    if (!isOpen) return;

    if (editingLog) {
      setActivityDate(editingLog.activity_date);
      setStartTime(editingLog.start_time ?? '');
      setEndTime(editingLog.end_time ?? '');
      setHours(String(editingLog.hours));
      setProgramTrack(editingLog.program_track);
      setCategory(editingLog.category);
      setClinicOrSite(editingLog.clinic_or_site);
      setSupervisingLawyer(editingLog.supervising_lawyer);
      setDescription(editingLog.description);
      setEvidenceReference(editingLog.evidence_reference ?? '');
      setConsentRecorded(editingLog.consent_recorded);
    } else {
      setActivityDate(getTodayManilaDate());
      setStartTime('09:00');
      setEndTime('12:00');
      setHours('3');
      setProgramTrack(defaultTrack);
      setCategory('client_intake');
      setClinicOrSite('Office of Legal Aid — Walk-in Clinic');
      setSupervisingLawyer('');
      setDescription('');
      setEvidenceReference('');
      setConsentRecorded(false);
    }

    setErrorMessage(null);
    setManilaClock(formatManilaDisplay(formatManilaIso()));

    const interval = window.setInterval(() => {
      setManilaClock(formatManilaDisplay(formatManilaIso()));
    }, 15_000);

    return () => window.clearInterval(interval);
  }, [isOpen, editingLog, defaultTrack]);

  if (!isOpen) return null;

  const handleTimeChange = (nextStart: string, nextEnd: string) => {
    setStartTime(nextStart);
    setEndTime(nextEnd);
    const computed = computeHoursFromRange(nextStart, nextEnd);
    if (computed !== null) {
      setHours(String(computed));
    }
  };

  const handleFormSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);

    const numericHours = Number(hours);
    if (!Number.isFinite(numericHours) || numericHours <= 0 || numericHours > 24) {
      setErrorMessage('Enter valid volunteer hours between 0.25 and 24.');
      return;
    }

    if (clinicOrSite.trim().length < 2) {
      setErrorMessage('Specify the legal aid clinic, court, or community site.');
      return;
    }

    if (supervisingLawyer.trim().length < 2) {
      setErrorMessage('Specify your supervising attorney or clinic officer.');
      return;
    }

    if (description.trim().length < 10) {
      setErrorMessage('Provide a concise work summary (at least 10 characters) for verification.');
      return;
    }

    if (!consentRecorded) {
      setErrorMessage(
        'You must check the mandatory verification & data privacy consent box before submitting.',
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit(
        {
          program_track: programTrack,
          activity_date: activityDate,
          start_time: startTime || null,
          end_time: endTime || null,
          hours: numericHours,
          category,
          clinic_or_site: clinicOrSite.trim(),
          supervising_lawyer: supervisingLawyer.trim(),
          description: description.trim(),
          evidence_reference: evidenceReference.trim() || null,
          consent_recorded: true,
        },
        editingLog?.id,
      );
      onClose();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to submit hour log.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const deviceSummary = detectClientDeviceSummary();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-hours-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div className="glass-modal animate-fade-up flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between border-b border-slate-200/80 px-6 py-4">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-[#8c6d32] uppercase">
              {editingLog ? 'Update Pending Entry' : 'New Volunteer Entry'}
            </p>
            <h2
              id="log-hours-modal-title"
              className="editorial-title mt-0.5 text-3xl text-slate-900"
            >
              {editingLog ? 'Edit CLEP Hour Entry' : 'Log CLEP Hours'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close modal"
            className="cursor-pointer rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-stone-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleFormSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="space-y-4 overflow-y-auto px-6 py-4">
          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Row 1: Date & Program Track */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="log-activity-date"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Activity Date <span className="text-rose-600">*</span>
              </label>
              <input
                id="log-activity-date"
                type="date"
                required
                value={activityDate}
                onChange={(e) => setActivityDate(e.target.value)}
                className="notion-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="log-program-track"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Program Track
              </label>
              <select
                id="log-program-track"
                value={programTrack}
                onChange={(e) => setProgramTrack(e.target.value as ProgramTrack)}
                className="notion-input w-full px-3 py-2 text-sm"
              >
                {(Object.keys(TRACK_LABELS) as ProgramTrack[]).map((key) => (
                  <option key={key} value={key}>
                    {TRACK_LABELS[key].full}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 2: Time Range & Hours */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="log-start-time"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Start Time (optional)
              </label>
              <input
                id="log-start-time"
                type="time"
                value={startTime}
                onChange={(e) => handleTimeChange(e.target.value, endTime)}
                className="notion-input w-full px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="log-end-time"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                End Time (optional)
              </label>
              <input
                id="log-end-time"
                type="time"
                value={endTime}
                onChange={(e) => handleTimeChange(startTime, e.target.value)}
                className="notion-input w-full px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="log-hours"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Hours Rendered <span className="text-rose-600">*</span>
              </label>
              <input
                id="log-hours"
                type="number"
                step="0.25"
                min="0.25"
                max="24"
                required
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                className="notion-input w-full px-3 py-2 text-sm tabular-nums"
              />
            </div>
          </div>

          {/* Quick hour chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-medium text-slate-500">Quick hours:</span>
            {HOUR_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setHours(String(preset))}
                className={`cursor-pointer rounded-md border px-2 py-0.5 text-xs tabular-nums transition-colors ${
                  Number(hours) === preset
                    ? 'border-[#1d3557] bg-[#1d3557] text-white'
                    : 'border-slate-200 bg-white/80 text-slate-600 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                {preset}h
              </button>
            ))}
          </div>

          {/* Row 3: Category & Supervising Lawyer */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="log-category"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Service Category <span className="text-rose-600">*</span>
              </label>
              <select
                id="log-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ActivityCategory)}
                className="notion-input w-full px-3 py-2 text-sm"
              >
                {(Object.keys(CATEGORY_LABELS) as ActivityCategory[]).map((key) => (
                  <option key={key} value={key}>
                    {CATEGORY_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="log-supervising-lawyer"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Supervising Lawyer <span className="text-rose-600">*</span>
              </label>
              <input
                id="log-supervising-lawyer"
                type="text"
                required
                placeholder="e.g., Atty. Clarissa M. Mendoza"
                value={supervisingLawyer}
                onChange={(e) => setSupervisingLawyer(e.target.value)}
                className="notion-input w-full px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Row 4: Clinic/Site & Evidence Ref */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="log-clinic-site"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Legal Aid Clinic / Venue <span className="text-rose-600">*</span>
              </label>
              <input
                id="log-clinic-site"
                type="text"
                required
                placeholder="e.g., Office of Legal Aid — Ermita Desk"
                value={clinicOrSite}
                onChange={(e) => setClinicOrSite(e.target.value)}
                className="notion-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="log-evidence-ref"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Logbook / Docket Ref (optional)
              </label>
              <input
                id="log-evidence-ref"
                type="text"
                placeholder="e.g., OLA-LOG-2026-418 (avoid client names)"
                value={evidenceReference}
                onChange={(e) => setEvidenceReference(e.target.value)}
                className="notion-input w-full px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Row 5: Description */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="log-description" className="text-xs font-medium text-slate-700">
                Work Summary &amp; Legal Aid Output <span className="text-rose-600">*</span>
              </label>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {description.trim().length} chars (min 10)
              </span>
            </div>
            <textarea
              id="log-description"
              rows={3}
              required
              placeholder="Summarize tasks performed under supervision (do not include confidential client names or privileged facts)."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="notion-input w-full px-3 py-2 text-sm leading-relaxed"
            />
          </div>

          {/* Mandatory Verification Consent Panel */}
          <div className="rounded-xl border border-slate-200/90 bg-stone-50/85 p-4">
            <div className="flex items-start gap-3">
              <input
                id="log-consent-checkbox"
                type="checkbox"
                checked={consentRecorded}
                onChange={(e) => setConsentRecorded(e.target.checked)}
                className="mt-1 h-4 w-4 cursor-pointer rounded border-slate-300 accent-[#1d3557]"
              />
              <label
                htmlFor="log-consent-checkbox"
                className="cursor-pointer space-y-2 text-xs leading-relaxed text-slate-700"
              >
                <span className="flex items-center gap-1.5 font-semibold text-slate-900">
                  <ShieldCheck className="h-4 w-4 text-[#1d3557]" />
                  Mandatory Verification &amp; Data Privacy Consent ({CONSENT_VERSION})
                </span>
                <span className="block">{CONSENT_STATEMENT}</span>
              </label>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-200/70 pt-2.5 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" />
                Manila clock: <strong className="mono-meta font-medium text-slate-700">{manilaClock}</strong>
              </span>
              <span>
                Device: <strong className="font-medium text-slate-700">{deviceSummary}</strong>
              </span>
              <span>Server IP captured on submit</span>
            </div>
          </div>

          </div>

          {/* Sticky Footer Actions */}
          <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-slate-200/80 bg-white/90 px-6 py-3.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="cursor-pointer rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-stone-50"
            >
              Cancel
            </button>
            <button
              id="submit-log-hours-btn"
              type="submit"
              disabled={isSubmitting || !consentRecorded}
              className="cursor-pointer rounded-lg bg-[#1d3557] px-5 py-2 text-sm font-medium text-white shadow-xs transition-all hover:bg-[#152843] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isSubmitting
                ? 'Recording & Verifying...'
                : editingLog
                  ? 'Save Pending Changes'
                  : 'Submit for Verification'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
