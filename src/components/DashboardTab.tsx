import { type ChangeEvent, useRef, useState } from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  Image as ImageIcon,
  Loader2,
  Lock,
  MapPin,
  PlusCircle,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import {
  CLEP_TARGET_HOURS,
  CLEP_TARGET_MINUTES,
  type ClepLog,
  type StudentProfile,
} from '../types';
import { saveCompletionProof, uploadCompletionProof } from '../lib/api';
import { compressImageToJpeg } from '../lib/imageCompression';
import {
  formatDisplayDate,
  formatHoursNumber,
  formatMinutesAsHoursMins,
} from '../lib/time';
import type { LightboxImage } from './PhotoLightbox';

interface DashboardTabProps {
  student: StudentProfile;
  logs: ClepLog[];
  totalMinutes: number;
  totalHours: number;
  onGoToLogHours: () => void;
  onDeleteLog: (logId: string) => Promise<void>;
  onCompletionProofSaved: (updatedStudent: StudentProfile) => void;
  onInspectPhoto: (image: LightboxImage) => void;
  onToast: (message: string) => void;
}

export function DashboardTab({
  student,
  logs,
  totalMinutes,
  totalHours,
  onGoToLogHours,
  onDeleteLog,
  onCompletionProofSaved,
  onInspectPhoto,
  onToast,
}: DashboardTabProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [proofError, setProofError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const exactHours = Math.round((totalMinutes / 60) * 100) / 100;
  const creditedHours = Math.max(exactHours, Number(totalHours || 0));
  const remainingMinutes = Math.max(0, CLEP_TARGET_MINUTES - totalMinutes);
  const remainingHours = Math.max(0, CLEP_TARGET_HOURS - creditedHours);
  const progressPct = Math.min(100, Math.round((totalMinutes / CLEP_TARGET_MINUTES) * 1000) / 10);
  const isUnlocked = totalMinutes >= CLEP_TARGET_MINUTES || creditedHours >= CLEP_TARGET_HOURS;

  const handleCompletionFileSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !isUnlocked) return;

    setProofError(null);
    setUploadingProof(true);

    try {
      let uploadBlob: Blob = file;
      let uploadName = file.name;

      if (file.type.startsWith('image/')) {
        const compressed = await compressImageToJpeg(file, 1400, 0.84);
        uploadBlob = compressed.blob;
        uploadName = compressed.filename;
      } else if (file.type !== 'application/pdf') {
        throw new Error(
          'Please upload a PDF or image (JPG, PNG, WebP) of your Certificate or Final DTR.',
        );
      }

      const publicUrl = await uploadCompletionProof(student.id, uploadBlob, uploadName);
      const updated = await saveCompletionProof(student.id, publicUrl);
      onCompletionProofSaved(updated);
      onToast('Proof of Completion uploaded and recorded.');
    } catch (err) {
      setProofError(err instanceof Error ? err.message : 'Upload failed. Please try again.');
    } finally {
      setUploadingProof(false);
    }
  };

  const handleConfirmDelete = async (logId: string) => {
    setDeletingId(logId);
    try {
      await onDeleteLog(logId);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const isPdfUrl = (url: string) => /\.pdf($|\?)|ext=pdf/i.test(url);

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Editorial Welcome Header on Midnight Ink Backdrop */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="text-[#FAF9F6]">
          <p className="text-[11px] font-bold tracking-[0.14em] text-[#C69214] uppercase">
            Philippine Law School · CLEP Dashboard
          </p>
          <h1 className="font-editorial mt-1 text-2xl font-bold text-[#FAF9F6] sm:text-4xl">
            {student.full_name}
          </h1>
          <p className="mt-1 text-xs font-medium text-[#FAF9F6]/70 sm:text-sm">
            @{student.username} · Automatic instant credit toward 60-hour practicum requirement
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToLogHours}
          className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#C69214] px-5 py-2.5 text-sm font-extrabold text-[#0B1120] shadow-md transition hover:bg-[#B38311] active:scale-[0.99]"
        >
          <PlusCircle className="h-4 w-4" />
          Log Volunteer Hours
        </button>
      </div>

      {/* Top Grid: 60-Hour Progress Card + Locked/Unlocked Proof of Completion Card */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* 60-Hour Progress Card */}
        <section className="pls-card p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold tracking-[0.12em] text-[#C69214] uppercase">
                Practicum Requirement
              </p>
              <h2 className="font-editorial mt-0.5 text-xl font-bold text-[#0B1120]">
                60-Hour Credit Progress
              </h2>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C69214]/45 bg-[#C69214]/15 px-3 py-1 text-[11px] font-bold text-[#0B1120]">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#C69214]" />
              Automatic Credit
            </span>
          </div>

          {/* Numeric Readout */}
          <div className="mt-5 flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="tabular-nums text-4xl font-extrabold tracking-tight text-[#0B1120]">
                {formatHoursNumber(creditedHours)}
              </span>
              <span className="tabular-nums text-base font-semibold text-[#0B1120]/55">
                / {CLEP_TARGET_HOURS}.00 hrs
              </span>
            </div>
            <span className="tabular-nums rounded-full bg-[#0B1120] px-3 py-1 text-xs font-extrabold text-[#C69214]">
              {progressPct.toFixed(1)}%
            </span>
          </div>

          {/* Sharp Legal Gold Progress Bar */}
          <div className="mt-4">
            <div
              role="progressbar"
              aria-valuenow={Math.min(60, creditedHours)}
              aria-valuemin={0}
              aria-valuemax={60}
              aria-label="PLS CLEP 60-hour completion progress"
              className="relative h-4 w-full overflow-hidden rounded-full border border-[#0B1120]/15 bg-[#0B1120]/[0.08]"
            >
              <div
                className="h-full rounded-full bg-[#C69214] transition-all duration-500 ease-out"
                style={{ width: `${Math.max(progressPct > 0 ? 2 : 0, progressPct)}%` }}
              />
            </div>

            <div className="tabular-nums mt-2 flex justify-between text-[11px] font-semibold text-[#0B1120]/50">
              <span>0 hrs</span>
              <span>15 hrs</span>
              <span>30 hrs</span>
              <span>45 hrs</span>
              <span className={isUnlocked ? 'font-bold text-[#C69214]' : ''}>60 hrs</span>
            </div>
          </div>

          {/* 3 Clean Summary Metrics */}
          <div className="mt-6 grid grid-cols-3 gap-2.5 border-t border-[#0B1120]/10 pt-5">
            <div className="rounded-xl border border-[#0B1120]/8 bg-[#0B1120]/[0.03] p-3">
              <p className="text-[10px] font-bold tracking-wider text-[#0B1120]/55 uppercase">
                Rendered
              </p>
              <p className="tabular-nums mt-1 text-sm font-extrabold text-[#0B1120]">
                {formatMinutesAsHoursMins(totalMinutes)}
              </p>
            </div>
            <div className="rounded-xl border border-[#0B1120]/8 bg-[#0B1120]/[0.03] p-3">
              <p className="text-[10px] font-bold tracking-wider text-[#0B1120]/55 uppercase">
                Remaining
              </p>
              <p className="tabular-nums mt-1 text-sm font-extrabold text-[#0B1120]">
                {isUnlocked ? '0 mins' : formatMinutesAsHoursMins(remainingMinutes)}
              </p>
            </div>
            <div className="rounded-xl border border-[#0B1120]/8 bg-[#0B1120]/[0.03] p-3">
              <p className="text-[10px] font-bold tracking-wider text-[#0B1120]/55 uppercase">
                Sessions
              </p>
              <p className="tabular-nums mt-1 text-sm font-extrabold text-[#0B1120]">
                {logs.length} {logs.length === 1 ? 'entry' : 'entries'}
              </p>
            </div>
          </div>
        </section>

        {/* Locked Grey Box -> Auto-Unlocks into Legal Gold Card at >= 60.00 hrs */}
        <section
          data-testid="completion-proof-box"
          data-unlocked={isUnlocked ? 'true' : 'false'}
          className={`flex flex-col justify-between rounded-2xl border p-5 backdrop-blur-md transition-all sm:p-6 lg:col-span-5 ${
            isUnlocked
              ? 'border-[#C69214] bg-[#FAF9F6]/98 shadow-[0_18px_42px_-20px_rgba(198,146,20,0.45)]'
              : 'border-dashed border-[#0B1120]/25 bg-[#E8E6DF]/92 text-[#0B1120]/70'
          }`}
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <span
                className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${
                  isUnlocked
                    ? 'bg-[#C69214] text-[#0B1120]'
                    : 'bg-[#0B1120]/12 text-[#0B1120]/55'
                }`}
              >
                {isUnlocked ? <Unlock className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
              </span>

              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold ${
                  isUnlocked
                    ? 'bg-[#0B1120] text-[#C69214]'
                    : 'bg-[#0B1120]/10 text-[#0B1120]/60'
                }`}
              >
                {isUnlocked ? (
                  <>
                    <Award className="h-3.5 w-3.5" />
                    Unlocked · 60+ hrs
                  </>
                ) : (
                  <>
                    <Lock className="h-3 w-3" />
                    Locked
                  </>
                )}
              </span>
            </div>

            <h2
              className={`font-editorial mt-4 text-xl font-bold ${
                isUnlocked ? 'text-[#0B1120]' : 'text-[#0B1120]/65'
              }`}
            >
              Proof of Completion
            </h2>

            {!isUnlocked ? (
              <div className="mt-2 space-y-3">
                <p className="text-sm leading-relaxed text-[#0B1120]/65">
                  Unlocks automatically upon completing 60 hours. Once reached, upload your signed
                  Certificate of Completion or Final Daily Time Record (DTR).
                </p>
                <div className="rounded-xl border border-[#0B1120]/10 bg-[#0B1120]/[0.05] px-3.5 py-2.5 text-xs font-semibold text-[#0B1120]/70">
                  <span className="tabular-nums font-extrabold text-[#0B1120]">
                    {formatHoursNumber(remainingHours)} hrs
                  </span>{' '}
                  ({formatMinutesAsHoursMins(remainingMinutes)}) remaining to unlock
                </div>
              </div>
            ) : (
              <div className="mt-2 space-y-3">
                <p className="text-sm leading-relaxed text-[#0B1120]/80">
                  You have completed{' '}
                  <strong className="tabular-nums text-[#0B1120]">
                    {formatHoursNumber(creditedHours)} hrs
                  </strong>
                  . Upload your signed <strong>Certificate of Completion / Final DTR</strong> (Photo
                  or PDF).
                </p>

                {student.completion_proof_url && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#C69214]/45 bg-[#C69214]/10 p-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileCheck2 className="h-5 w-5 shrink-0 text-[#C69214]" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[#0B1120]">
                          Completion Proof Submitted
                        </p>
                        <p className="truncate text-[11px] text-[#0B1120]/65">
                          On file with PLS CLEP records
                        </p>
                      </div>
                    </div>
                    {isPdfUrl(student.completion_proof_url) ? (
                      <a
                        href={student.completion_proof_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#0B1120] px-2.5 py-1.5 text-xs font-bold text-[#C69214]"
                      >
                        View PDF
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          onInspectPhoto({
                            url: student.completion_proof_url!,
                            title: `${student.full_name} — Proof of Completion`,
                            subtitle: 'Signed Certificate of Completion / Final DTR',
                          })
                        }
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#0B1120] px-2.5 py-1.5 text-xs font-bold text-[#C69214]"
                      >
                        Preview
                      </button>
                    )}
                  </div>
                )}

                {proofError && (
                  <p className="rounded-lg bg-[#0B1120] px-3 py-2 text-xs font-semibold text-[#FAF9F6]">
                    {proofError}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="mt-5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf"
              onChange={handleCompletionFileSelect}
              className="hidden"
            />
            <button
              type="button"
              disabled={!isUnlocked || uploadingProof}
              onClick={() => fileInputRef.current?.click()}
              className={`flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold transition ${
                isUnlocked
                  ? 'bg-[#C69214] text-[#0B1120] shadow-xs hover:bg-[#B38311]'
                  : 'cursor-not-allowed bg-[#0B1120]/12 text-[#0B1120]/45'
              }`}
            >
              {uploadingProof ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Uploading Completion Proof…
                </>
              ) : isUnlocked ? (
                <>
                  <Upload className="h-4 w-4" />
                  {student.completion_proof_url
                    ? 'Replace Certificate / Final DTR'
                    : 'Upload Certificate / Final DTR'}
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  Locked Until 60.00 Hours
                </>
              )}
            </button>
          </div>
        </section>
      </div>

      {/* Session Log Ledger */}
      <section className="pls-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#0B1120]/10 px-5 py-4 sm:px-6">
          <div>
            <h2 className="font-editorial text-lg font-bold text-[#0B1120]">
              Session Log Ledger
            </h2>
            <p className="text-xs text-[#0B1120]/60">
              Chronological record of rendered PLS CLEP volunteer hours
            </p>
          </div>
          <span className="tabular-nums rounded-full border border-[#0B1120]/12 bg-[#0B1120]/[0.04] px-3 py-1 text-xs font-bold text-[#0B1120]">
            {logs.length} Credited {logs.length === 1 ? 'Session' : 'Sessions'}
          </span>
        </div>

        {logs.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#0B1120] text-[#C69214]">
              <Clock className="h-6 w-6" />
            </span>
            <h3 className="font-editorial mt-3 text-lg font-bold text-[#0B1120]">
              No volunteer hours logged yet
            </h3>
            <p className="mt-1 max-w-sm text-sm text-[#0B1120]/65">
              Begin your 60-hour PLS CLEP ledger by recording your first legal aid clinic, court, or
              PAO duty.
            </p>
            <button
              type="button"
              onClick={onGoToLogHours}
              className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#C69214] px-5 py-2.5 text-sm font-extrabold text-[#0B1120] hover:bg-[#B38311]"
            >
              <PlusCircle className="h-4 w-4" />
              Log Your First Session
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Minimalist Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#0B1120]/10 bg-[#0B1120]/[0.03] text-[10px] font-bold tracking-[0.1em] text-[#0B1120]/60 uppercase">
                    <th className="py-3 pr-3 pl-6">Date &amp; Time</th>
                    <th className="px-3 py-3">Venue &amp; Address</th>
                    <th className="px-3 py-3">Legal Aid Activity</th>
                    <th className="px-3 py-3">Exact Duration</th>
                    <th className="px-3 py-3">Proof</th>
                    <th className="py-3 pr-6 pl-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#0B1120]/8">
                  {logs.map((log) => (
                    <tr key={log.id} className="transition hover:bg-[#0B1120]/[0.025]">
                      <td className="py-3.5 pr-3 pl-6 align-top whitespace-nowrap">
                        <p className="tabular-nums font-bold text-[#0B1120]">
                          {formatDisplayDate(log.clep_date)}
                        </p>
                        <p className="tabular-nums mt-0.5 text-xs text-[#0B1120]/60">
                          {log.time_in} – {log.time_out}
                        </p>
                      </td>
                      <td className="max-w-[240px] px-3 py-3.5 align-top">
                        <p className="font-semibold text-[#0B1120]">{log.place_name}</p>
                        <p className="mt-0.5 line-clamp-2 text-xs text-[#0B1120]/60">
                          {log.place_address}
                        </p>
                      </td>
                      <td className="max-w-[260px] px-3 py-3.5 align-top">
                        <p className="line-clamp-3 text-xs leading-relaxed text-[#0B1120]/85">
                          {log.activity}
                        </p>
                      </td>
                      <td className="px-3 py-3.5 align-top whitespace-nowrap">
                        <span className="tabular-nums inline-flex rounded-full bg-[#C69214] px-2.5 py-0.5 text-xs font-extrabold text-[#0B1120]">
                          +{formatHoursNumber(log.exact_hours)} hrs
                        </span>
                        <p className="tabular-nums mt-1 text-[11px] font-medium text-[#0B1120]/60">
                          {formatMinutesAsHoursMins(log.exact_minutes)}
                        </p>
                      </td>
                      <td className="px-3 py-3.5 align-top">
                        {log.photo_url ? (
                          <button
                            type="button"
                            onClick={() =>
                              onInspectPhoto({
                                url: log.photo_url!,
                                title: `${log.place_name} (${formatDisplayDate(log.clep_date)})`,
                                subtitle: `${log.time_in} – ${log.time_out} · ${formatMinutesAsHoursMins(log.exact_minutes)}`,
                              })
                            }
                            className="group relative block h-11 w-11 overflow-hidden rounded-lg border border-[#0B1120]/15"
                          >
                            <img
                              src={log.photo_url}
                              alt={log.place_name}
                              className="h-full w-full object-cover transition group-hover:scale-105"
                            />
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-[#0B1120]/35">
                            <ImageIcon className="h-3.5 w-3.5" />
                            —
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 pr-6 pl-3 text-right align-top whitespace-nowrap">
                        {confirmDeleteId === log.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingId === log.id}
                              onClick={() => void handleConfirmDelete(log.id)}
                              className="rounded-lg bg-[#0B1120] px-2.5 py-1 text-xs font-bold text-[#C69214]"
                            >
                              {deletingId === log.id ? 'Removing…' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border border-[#0B1120]/15 px-2 py-1 text-xs font-semibold text-[#0B1120]/70"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(log.id)}
                            aria-label="Delete session"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#0B1120]/50 transition hover:bg-[#0B1120]/8 hover:text-[#0B1120]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Minimalist Cards */}
            <div className="divide-y divide-[#0B1120]/10 md:hidden">
              {logs.map((log) => (
                <article key={log.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="tabular-nums flex items-center gap-1.5 text-xs font-bold text-[#0B1120]">
                        <Calendar className="h-3.5 w-3.5 text-[#C69214]" />
                        <span>{formatDisplayDate(log.clep_date)}</span>
                      </div>
                      <p className="tabular-nums mt-0.5 text-xs text-[#0B1120]/65">
                        {log.time_in} – {log.time_out}
                      </p>
                    </div>

                    <div className="text-right">
                      <span className="tabular-nums inline-flex rounded-full bg-[#C69214] px-2.5 py-0.5 text-xs font-extrabold text-[#0B1120]">
                        +{formatHoursNumber(log.exact_hours)} hrs
                      </span>
                      <p className="tabular-nums mt-0.5 text-[11px] text-[#0B1120]/60">
                        {formatMinutesAsHoursMins(log.exact_minutes)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-start gap-2">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C69214]" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#0B1120]">{log.place_name}</p>
                      <p className="text-xs text-[#0B1120]/60">{log.place_address}</p>
                    </div>
                  </div>

                  <p className="mt-2 rounded-xl border border-[#0B1120]/8 bg-[#0B1120]/[0.03] px-3 py-2 text-xs leading-relaxed text-[#0B1120]/85">
                    {log.activity}
                  </p>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    {log.photo_url ? (
                      <button
                        type="button"
                        onClick={() =>
                          onInspectPhoto({
                            url: log.photo_url!,
                            title: `${log.place_name} (${formatDisplayDate(log.clep_date)})`,
                            subtitle: `${log.time_in} – ${log.time_out} · ${formatMinutesAsHoursMins(log.exact_minutes)}`,
                          })
                        }
                        className="inline-flex items-center gap-2 rounded-xl border border-[#0B1120]/12 bg-[#FAF9F6] p-1 pr-3 text-xs font-bold text-[#0B1120]"
                      >
                        <img
                          src={log.photo_url}
                          alt={log.place_name}
                          className="h-8 w-8 rounded-lg object-cover"
                        />
                        <span>View Photo</span>
                      </button>
                    ) : (
                      <span className="text-xs text-[#0B1120]/40">No photo attached</span>
                    )}

                    {confirmDeleteId === log.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={deletingId === log.id}
                          onClick={() => void handleConfirmDelete(log.id)}
                          className="rounded-lg bg-[#0B1120] px-3 py-1.5 text-xs font-bold text-[#C69214]"
                        >
                          {deletingId === log.id ? 'Removing…' : 'Delete'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-[#0B1120]/15 px-2.5 py-1.5 text-xs font-semibold text-[#0B1120]/70"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(log.id)}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#0B1120]/60 hover:bg-[#0B1120]/8 hover:text-[#0B1120]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
