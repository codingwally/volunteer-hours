import { type ChangeEvent, useRef, useState } from 'react';
import {
  Award,
  BatteryCharging,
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
  Zap,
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

  const batteryColor =
    progressPct >= 100
      ? '#00C875'
      : progressPct >= 65
        ? '#00A87E'
        : progressPct >= 30
          ? '#0073EA'
          : '#579BFC';

  const handleCompletionFileSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !isUnlocked) return;

    setProofError(null);
    setUploadingProof(true);

    try {
      let uploadBlob: Blob = file;
      let uploadName = file.name;
      let contentType = file.type || 'application/octet-stream';

      if (file.type.startsWith('image/')) {
        const compressed = await compressImageToJpeg(file, 1600, 0.86);
        uploadBlob = compressed.blob;
        uploadName = compressed.filename;
        contentType = compressed.contentType;
      } else if (file.type !== 'application/pdf') {
        throw new Error('Please upload a PDF or image (JPG, PNG, WebP) of your Certificate or Final DTR.');
      }

      const publicUrl = await uploadCompletionProof(
        student.id,
        uploadBlob,
        uploadName,
        contentType,
      );
      const updated = await saveCompletionProof(student.id, publicUrl);
      onCompletionProofSaved(updated);
      onToast('Proof of Completion uploaded and verified!');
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

  const isPdfUrl = (url: string) => /\.pdf($|\?)/i.test(url);

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Hero Greeting + Quick Log CTA */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold tracking-wide text-[#0073EA] uppercase">
            CLEP 60-Hour Progress Dashboard
          </p>
          <h1 className="font-display mt-0.5 text-2xl font-extrabold text-[#323338] sm:text-3xl">
            Welcome back, {student.full_name.split(' ')[0]}
          </h1>
          <p className="mt-0.5 text-sm text-[#676879]">
            @{student.username} · Automatic instant credit on every submitted CLEP shift
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToLogHours}
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#0073EA] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#0060B9] active:scale-[0.99]"
        >
          <PlusCircle className="h-4 w-4" />
          Log Volunteer Hours
        </button>
      </div>

      {/* Top Grid: Battery Progress Tracker + Locked/Unlocked Proof of Completion Box */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Battery Progress Tracker Card */}
        <section className="monday-card p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-white"
                style={{ backgroundColor: batteryColor }}
              >
                <BatteryCharging className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-display text-base font-extrabold text-[#323338] sm:text-lg">
                  60-Hour Battery Tracker
                </h2>
                <p className="text-xs text-[#676879]">
                  Credited immediately upon submission — no approval gate
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1 rounded-full bg-[#E3FAF0] px-3 py-1 text-xs font-bold text-[#008A50]">
              <Zap className="h-3.5 w-3.5" />
              Automatic Credit
            </span>
          </div>

          {/* Big Numeric Readout */}
          <div className="mt-5 flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="mono-num text-3xl font-extrabold text-[#323338] sm:text-4xl">
                {formatHoursNumber(creditedHours)}
              </span>
              <span className="mono-num text-base font-bold text-[#676879]">
                / {CLEP_TARGET_HOURS}.00 hrs
              </span>
            </div>
            <span
              className="mono-num rounded-full px-3 py-1 text-xs font-extrabold text-white"
              style={{ backgroundColor: batteryColor }}
            >
              {progressPct.toFixed(1)}%
            </span>
          </div>

          {/* monday.com Battery Bar with Terminal Cap */}
          <div className="mt-4 flex items-center gap-1.5">
            <div
              role="progressbar"
              aria-valuenow={Math.min(60, creditedHours)}
              aria-valuemin={0}
              aria-valuemax={60}
              aria-label="CLEP 60-hour completion progress"
              className="relative h-12 flex-1 overflow-hidden rounded-2xl border-2 border-[#D0D4E4] bg-[#F0F2F7] p-1"
            >
              <div
                className="relative flex h-full items-center justify-end overflow-hidden rounded-xl transition-all duration-500 ease-out"
                style={{
                  width: `${Math.max(progressPct > 0 ? 4 : 0, progressPct)}%`,
                  backgroundColor: batteryColor,
                }}
              >
                <div
                  className="pointer-events-none absolute inset-0 opacity-20"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(135deg, rgba(255,255,255,0.4) 0px, rgba(255,255,255,0.4) 10px, transparent 10px, transparent 20px)',
                  }}
                />
              </div>

              {/* Subtle 15h / 30h / 45h segment markers */}
              <div className="pointer-events-none absolute inset-0 grid grid-cols-4">
                <div className="border-r border-white/50" />
                <div className="border-r border-white/50" />
                <div className="border-r border-white/50" />
                <div />
              </div>
            </div>
            {/* Battery Terminal Cap */}
            <div
              className="h-6 w-2 rounded-r-md transition-colors"
              style={{ backgroundColor: isUnlocked ? '#00C875' : '#C5C7D0' }}
            />
          </div>

          {/* Milestone Labels */}
          <div className="mono-num mt-1.5 flex justify-between text-[11px] font-medium text-[#676879]">
            <span>0h</span>
            <span>15h</span>
            <span>30h</span>
            <span>45h</span>
            <span className={isUnlocked ? 'font-bold text-[#008A50]' : ''}>60h Target</span>
          </div>

          {/* 3 Mini Metric Chips */}
          <div className="mt-5 grid grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-[#F6F7FB] p-3">
              <p className="text-[11px] font-semibold text-[#676879]">Rendered</p>
              <p className="mono-num mt-0.5 text-sm font-bold text-[#323338]">
                {formatMinutesAsHoursMins(totalMinutes)}
              </p>
            </div>
            <div className="rounded-xl bg-[#F6F7FB] p-3">
              <p className="text-[11px] font-semibold text-[#676879]">Remaining</p>
              <p
                className={`mono-num mt-0.5 text-sm font-bold ${
                  isUnlocked ? 'text-[#008A50]' : 'text-[#0073EA]'
                }`}
              >
                {isUnlocked ? 'Completed!' : formatMinutesAsHoursMins(remainingMinutes)}
              </p>
            </div>
            <div className="rounded-xl bg-[#F6F7FB] p-3">
              <p className="text-[11px] font-semibold text-[#676879]">Sessions</p>
              <p className="mono-num mt-0.5 text-sm font-bold text-[#323338]">
                {logs.length} {logs.length === 1 ? 'log' : 'logs'}
              </p>
            </div>
          </div>
        </section>

        {/* Locked Grey Box -> Auto-Unlocks at 60.00 hrs */}
        <section
          data-testid="completion-proof-box"
          data-unlocked={isUnlocked ? 'true' : 'false'}
          className={`flex flex-col justify-between rounded-2xl border-2 p-5 transition-all sm:p-6 lg:col-span-5 ${
            isUnlocked
              ? 'unlock-pulse border-[#00C875] bg-gradient-to-br from-white via-white to-[#E9FBF3] shadow-md'
              : 'border-dashed border-[#C5C7D0] bg-[#ECEEF4]'
          }`}
        >
          <div>
            <div className="flex items-start justify-between gap-3">
              <span
                className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl ${
                  isUnlocked
                    ? 'bg-[#00C875] text-white shadow-sm'
                    : 'bg-[#D6D9E2] text-[#676879]'
                }`}
              >
                {isUnlocked ? <Unlock className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
              </span>

              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                  isUnlocked
                    ? 'bg-[#00C875] text-white'
                    : 'bg-[#DCDEE6] text-[#5B5E6D]'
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
              className={`font-display mt-4 text-lg font-extrabold ${
                isUnlocked ? 'text-[#323338]' : 'text-[#555866]'
              }`}
            >
              Proof of Completion
            </h2>

            {!isUnlocked ? (
              <div className="mt-2 space-y-3">
                <p className="text-sm font-medium leading-relaxed text-[#676879]">
                  Unlocks automatically upon completing 60 hours. Upload your signed Certificate of
                  Completion or Final DTR once your battery hits 60.00 hrs.
                </p>
                <div className="rounded-xl bg-[#E1E4EC] px-3.5 py-2.5 text-xs font-semibold text-[#555866]">
                  <span className="mono-num font-bold text-[#323338]">
                    {formatHoursNumber(remainingHours)} hrs
                  </span>{' '}
                  ({formatMinutesAsHoursMins(remainingMinutes)}) left to unlock
                </div>
              </div>
            ) : (
              <div className="mt-2 space-y-3">
                <p className="text-sm leading-relaxed text-[#323338]">
                  Congratulations! You have reached{' '}
                  <strong className="mono-num text-[#008A50]">
                    {formatHoursNumber(creditedHours)} hrs
                  </strong>
                  . Upload your signed <strong>Certificate of Completion / Final DTR</strong>{' '}
                  (Photo or PDF).
                </p>

                {student.completion_proof_url && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#00C875]/40 bg-white p-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileCheck2 className="h-5 w-5 shrink-0 text-[#00A35F]" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[#323338]">
                          Completion Proof Submitted
                        </p>
                        <p className="truncate text-[11px] text-[#676879]">
                          Stored securely in CLEP records
                        </p>
                      </div>
                    </div>
                    {isPdfUrl(student.completion_proof_url) ? (
                      <a
                        href={student.completion_proof_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#E3FAF0] px-2.5 py-1.5 text-xs font-bold text-[#008A50] hover:bg-[#CFF5E4]"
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
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#E3FAF0] px-2.5 py-1.5 text-xs font-bold text-[#008A50] hover:bg-[#CFF5E4]"
                      >
                        Preview
                      </button>
                    )}
                  </div>
                )}

                {proofError && (
                  <p className="rounded-lg bg-[#FDECEF] px-3 py-2 text-xs font-semibold text-[#B81D38]">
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
              className={`flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                isUnlocked
                  ? 'bg-[#00C875] text-white shadow-sm hover:bg-[#00AF66]'
                  : 'cursor-not-allowed bg-[#D6D9E2] text-[#7B7E8E]'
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

      {/* Detailed Session Breakdown */}
      <section className="monday-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E9EF] px-5 py-4 sm:px-6">
          <div>
            <h2 className="font-display text-base font-extrabold text-[#323338] sm:text-lg">
              Detailed CLEP Session Breakdown
            </h2>
            <p className="text-xs text-[#676879]">
              Every rendered legal aid session with exact minute-level credit
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E5F2FF] px-3 py-1 text-xs font-bold text-[#0073EA]">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {logs.length} Credited {logs.length === 1 ? 'Session' : 'Sessions'}
          </span>
        </div>

        {logs.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E5F2FF] text-[#0073EA]">
              <Clock className="h-7 w-7" />
            </span>
            <h3 className="font-display mt-3 text-base font-bold text-[#323338]">
              No CLEP sessions logged yet
            </h3>
            <p className="mt-1 max-w-sm text-sm text-[#676879]">
              Start charging your 60-hour battery by logging your first legal aid clinic, court, or
              PAO duty.
            </p>
            <button
              type="button"
              onClick={onGoToLogHours}
              className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0073EA] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0060B9]"
            >
              <PlusCircle className="h-4 w-4" />
              Log Your First Session
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E6E9EF] bg-[#FAFBFD] text-[11px] font-bold tracking-wide text-[#676879] uppercase">
                    <th className="py-3 pr-3 pl-5">Date &amp; Time</th>
                    <th className="px-3 py-3">CLEP Site &amp; Address</th>
                    <th className="px-3 py-3">Activity Rendered</th>
                    <th className="px-3 py-3">Exact Duration</th>
                    <th className="px-3 py-3">Proof</th>
                    <th className="py-3 pr-5 pl-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF0F5]">
                  {logs.map((log) => (
                    <tr key={log.id} className="group transition hover:bg-[#FAFBFD]">
                      <td className="border-l-4 border-l-[#00C875] py-3.5 pr-3 pl-4 align-top whitespace-nowrap">
                        <p className="font-bold text-[#323338]">
                          {formatDisplayDate(log.clep_date)}
                        </p>
                        <p className="mono-num mt-0.5 text-xs text-[#676879]">
                          {log.time_in} – {log.time_out}
                        </p>
                      </td>
                      <td className="max-w-[230px] px-3 py-3.5 align-top">
                        <p className="font-semibold text-[#323338]">{log.place_name}</p>
                        <p className="mt-0.5 line-clamp-2 text-xs text-[#676879]">
                          {log.place_address}
                        </p>
                      </td>
                      <td className="max-w-[260px] px-3 py-3.5 align-top">
                        <p className="line-clamp-3 text-xs leading-relaxed text-[#323338]">
                          {log.activity}
                        </p>
                      </td>
                      <td className="px-3 py-3.5 align-top whitespace-nowrap">
                        <span className="mono-num inline-flex rounded-full bg-[#E3FAF0] px-2.5 py-1 text-xs font-extrabold text-[#008A50]">
                          +{formatHoursNumber(log.exact_hours)} hrs
                        </span>
                        <p className="mt-1 text-[11px] font-medium text-[#676879]">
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
                            className="group/thumb relative block h-12 w-12 overflow-hidden rounded-xl border border-[#D0D4E4]"
                          >
                            <img
                              src={log.photo_url}
                              alt={log.place_name}
                              className="h-full w-full object-cover transition group-hover/thumb:scale-105"
                            />
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-[#9AA0B4]">
                            <ImageIcon className="h-3.5 w-3.5" />
                            None
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 pr-5 pl-3 text-right align-top whitespace-nowrap">
                        {confirmDeleteId === log.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingId === log.id}
                              onClick={() => void handleConfirmDelete(log.id)}
                              className="rounded-lg bg-[#E2445C] px-2.5 py-1 text-xs font-bold text-white hover:bg-[#C63249]"
                            >
                              {deletingId === log.id ? 'Deleting…' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg bg-[#F0F2F7] px-2 py-1 text-xs font-semibold text-[#676879]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(log.id)}
                            aria-label="Delete session"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#676879] transition hover:bg-[#FDECEF] hover:text-[#E2445C]"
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

            {/* Mobile Stacked Cards */}
            <div className="divide-y divide-[#EEF0F5] md:hidden">
              {logs.map((log) => (
                <article
                  key={log.id}
                  className="border-l-4 border-l-[#00C875] p-4 transition active:bg-[#FAFBFD]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#676879]">
                        <Calendar className="h-3.5 w-3.5 text-[#0073EA]" />
                        <span>{formatDisplayDate(log.clep_date)}</span>
                      </div>
                      <p className="mono-num mt-0.5 text-xs font-semibold text-[#323338]">
                        {log.time_in} – {log.time_out}
                      </p>
                    </div>

                    <div className="text-right">
                      <span className="mono-num inline-flex rounded-full bg-[#E3FAF0] px-2.5 py-1 text-xs font-extrabold text-[#008A50]">
                        +{formatHoursNumber(log.exact_hours)} hrs
                      </span>
                      <p className="mt-0.5 text-[11px] text-[#676879]">
                        {formatMinutesAsHoursMins(log.exact_minutes)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-start gap-2">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0073EA]" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#323338]">{log.place_name}</p>
                      <p className="text-xs text-[#676879]">{log.place_address}</p>
                    </div>
                  </div>

                  <p className="mt-2 rounded-xl bg-[#F6F7FB] px-3 py-2 text-xs leading-relaxed text-[#323338]">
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
                        className="inline-flex items-center gap-2 rounded-xl border border-[#E6E9EF] bg-white p-1 pr-3 text-xs font-semibold text-[#323338]"
                      >
                        <img
                          src={log.photo_url}
                          alt={log.place_name}
                          className="h-9 w-9 rounded-lg object-cover"
                        />
                        <span>View Proof Photo</span>
                      </button>
                    ) : (
                      <span className="text-xs text-[#9AA0B4]">No photo attached</span>
                    )}

                    {confirmDeleteId === log.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={deletingId === log.id}
                          onClick={() => void handleConfirmDelete(log.id)}
                          className="rounded-lg bg-[#E2445C] px-3 py-1.5 text-xs font-bold text-white"
                        >
                          {deletingId === log.id ? 'Deleting…' : 'Delete'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg bg-[#F0F2F7] px-2.5 py-1.5 text-xs font-semibold text-[#676879]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(log.id)}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#E2445C] hover:bg-[#FDECEF]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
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
