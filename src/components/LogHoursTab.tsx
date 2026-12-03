import { type ChangeEvent, type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Loader2,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { createClepLog, uploadClepPhoto } from '../lib/api';
import {
  compressImageToJpeg,
  formatBytes,
  type CompressedPhotoResult,
} from '../lib/imageCompression';
import { CLEP_ACTIVITY_CHIPS } from '../lib/places';
import { captureClientTelemetry } from '../lib/telemetry';
import {
  calculateExactDuration,
  formatHoursNumber,
  formatTimeParts,
  getManilaTodayIso,
  parseTimeString,
} from '../lib/time';
import type {
  CohortFeedItem,
  PrefillShiftPayload,
  StudentProfile,
  TimeParts,
} from '../types';
import { ExactTimePicker } from './ExactTimePicker';
import { PlaceAutosuggest } from './PlaceAutosuggest';

interface LogHoursTabProps {
  student: StudentProfile;
  prefill: PrefillShiftPayload | null;
  onClearPrefill: () => void;
  onLogCreated: (created: CohortFeedItem, completedShiftId?: string) => void;
}

const DEFAULT_TIME_IN: TimeParts = { hour: 8, minute: 0, period: 'AM' };
const DEFAULT_TIME_OUT: TimeParts = { hour: 12, minute: 0, period: 'PM' };

export function LogHoursTab({
  student,
  prefill,
  onClearPrefill,
  onLogCreated,
}: LogHoursTabProps) {
  const [clepDate, setClepDate] = useState<string>(() => prefill?.date || getManilaTodayIso());
  const [timeIn, setTimeIn] = useState<TimeParts>(() =>
    parseTimeString(prefill?.timeIn, DEFAULT_TIME_IN),
  );
  const [timeOut, setTimeOut] = useState<TimeParts>(() =>
    parseTimeString(prefill?.timeOut, DEFAULT_TIME_OUT),
  );
  const [placeName, setPlaceName] = useState<string>(() => prefill?.placeName || '');
  const [placeAddress, setPlaceAddress] = useState<string>(() => prefill?.placeAddress || '');
  const [activity, setActivity] = useState<string>(() => prefill?.activity || '');
  const [photo, setPhoto] = useState<CompressedPhotoResult | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!prefill) return;
    setClepDate(prefill.date || getManilaTodayIso());
    setTimeIn(parseTimeString(prefill.timeIn, DEFAULT_TIME_IN));
    setTimeOut(parseTimeString(prefill.timeOut, DEFAULT_TIME_OUT));
    setPlaceName(prefill.placeName || '');
    setPlaceAddress(prefill.placeAddress || '');
    setActivity(prefill.activity || '');
    setError(null);
  }, [prefill]);

  const duration = useMemo(() => calculateExactDuration(timeIn, timeOut), [timeIn, timeOut]);

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setCompressing(true);
    try {
      const result = await compressImageToJpeg(file, 1280, 0.82);
      setPhoto(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process the selected photo.');
    } finally {
      setCompressing(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!duration.valid) {
      setError(duration.error || 'Please choose a valid Time In and Time Out.');
      return;
    }
    if (placeName.trim().length < 2 || placeAddress.trim().length < 2) {
      setError('Please select or enter both the CLEP site name and address.');
      return;
    }
    if (activity.trim().length < 3) {
      setError('Please describe the CLEP legal aid activity rendered.');
      return;
    }

    setSubmitting(true);
    try {
      // Run client telemetry (3s timeout) and optional photo upload in parallel
      const [telemetry, photoUrl] = await Promise.all([
        captureClientTelemetry(3000),
        photo ? uploadClepPhoto(student.id, photo.blob, photo.filename) : Promise.resolve(null),
      ]);

      const created = await createClepLog({
        studentId: student.id,
        clepDate,
        timeIn: formatTimeParts(timeIn),
        timeOut: formatTimeParts(timeOut),
        exactMinutes: duration.exactMinutes,
        exactHours: duration.exactHours,
        placeName,
        placeAddress,
        activity,
        photoUrl,
        telemetry,
      });

      const shiftId = prefill?.shiftId;
      // Reset form cleanly for the next log
      setClepDate(getManilaTodayIso());
      setTimeIn(DEFAULT_TIME_IN);
      setTimeOut(DEFAULT_TIME_OUT);
      setPlaceName('');
      setPlaceAddress('');
      setActivity('');
      setPhoto(null);
      onClearPrefill();
      onLogCreated(created, shiftId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save volunteer hours right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5 animate-fade-up">
      <div>
        <p className="text-xs font-bold tracking-wide text-[#00A35F] uppercase">
          Ultra-Fast Mobile Entry
        </p>
        <h1 className="font-display mt-0.5 text-2xl font-extrabold text-[#323338]">
          Log CLEP Volunteer Hours
        </h1>
        <p className="mt-0.5 text-sm text-[#676879]">
          Exact minute-level time dropdowns · Credits automatically to your 60-hour total
        </p>
      </div>

      {prefill && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#FDAB3D]/40 bg-[#FFF8EB] px-4 py-3 text-xs text-[#8A5300]">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 shrink-0 text-[#D9820B]" />
            <span>
              <strong>Pre-filled from Shift Planner:</strong> review exact Time In/Out, add an
              optional photo, and tap Submit!
            </span>
          </div>
          <button
            type="button"
            onClick={onClearPrefill}
            className="shrink-0 font-bold underline hover:text-[#323338]"
          >
            Dismiss
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="monday-card space-y-5 p-5 sm:p-6">
        {/* Date Picker */}
        <div>
          <label
            htmlFor="clep-date"
            className="mb-1.5 flex items-center justify-between text-xs font-bold tracking-wide text-[#323338] uppercase"
          >
            <span>CLEP Duty Date</span>
            <span className="text-[11px] font-medium normal-case text-[#676879]">
              Asia/Manila (PHT)
            </span>
          </label>
          <div className="relative">
            <Calendar className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#0073EA]" />
            <input
              id="clep-date"
              type="date"
              required
              value={clepDate}
              onChange={(e) => setClepDate(e.target.value)}
              className="monday-input mono-num min-h-[46px] py-2.5 pr-3.5 pl-10 text-sm font-semibold"
            />
          </div>
        </div>

        {/* Exact-Minute Time In & Time Out Dropdowns */}
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <ExactTimePicker
              idPrefix="time-in"
              label="Time In"
              accentColor="#0073EA"
              value={timeIn}
              onChange={setTimeIn}
            />
            <ExactTimePicker
              idPrefix="time-out"
              label="Time Out"
              accentColor="#00C875"
              value={timeOut}
              onChange={setTimeOut}
            />
          </div>

          {/* Real-Time Auto-Calculated Exact Duration Pill */}
          <div
            data-testid="exact-duration-preview"
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3 ${
              duration.valid
                ? 'border border-[#00C875]/35 bg-[#E9FBF3] text-[#006B3E]'
                : 'border border-[#E2445C]/35 bg-[#FDECEF] text-[#B81D38]'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-bold">
              <Clock className="h-4 w-4 shrink-0" />
              {duration.valid ? (
                <span>
                  {formatTimeParts(timeIn)} → {formatTimeParts(timeOut)}
                </span>
              ) : (
                <span>{duration.error}</span>
              )}
            </div>

            {duration.valid && (
              <div className="mono-num flex items-center gap-2 text-sm font-extrabold">
                <span>{duration.humanLabel}</span>
                <span className="rounded-full bg-[#00C875] px-2.5 py-0.5 text-xs text-white">
                  {formatHoursNumber(duration.exactHours)} hrs
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Place / Address Auto-Suggest */}
        <PlaceAutosuggest
          idPrefix="log"
          placeName={placeName}
          placeAddress={placeAddress}
          onChangePlaceName={setPlaceName}
          onChangePlaceAddress={setPlaceAddress}
        />

        {/* Activity Textarea + Quick Chips */}
        <div>
          <label
            htmlFor="log-activity"
            className="mb-1.5 block text-xs font-bold tracking-wide text-[#323338] uppercase"
          >
            CLEP Legal Aid Activity
          </label>
          <textarea
            id="log-activity"
            required
            rows={3}
            value={activity}
            onChange={(e) => setActivity(e.target.value)}
            placeholder="Describe the legal aid work, court duty, client intake, or pleading drafted…"
            className="monday-input px-3.5 py-2.5 text-sm leading-relaxed"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {CLEP_ACTIVITY_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() =>
                  setActivity((prev) =>
                    prev.trim() ? `${prev.trim()}; ${chip.toLowerCase()}` : chip,
                  )
                }
                className="rounded-full border border-[#E6E9EF] bg-[#FAFBFD] px-2.5 py-1 text-[11px] font-semibold text-[#676879] transition hover:border-[#0073EA]/40 hover:bg-[#E5F2FF] hover:text-[#0073EA]"
              >
                + {chip}
              </button>
            ))}
          </div>
        </div>

        {/* Optional Proof Photo Upload with Client-Side 1280px JPEG Compression */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-bold tracking-wide text-[#323338] uppercase">
              Volunteer Proof Photo (Optional)
            </span>
            <span className="text-[11px] text-[#676879]">Auto-compressed to 1280px JPEG</span>
          </div>

          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoChange}
            className="hidden"
          />

          {!photo ? (
            <button
              type="button"
              disabled={compressing}
              onClick={() => photoInputRef.current?.click()}
              className="flex min-h-[84px] w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-[#D0D4E4] bg-[#FAFBFD] px-4 py-4 text-center transition hover:border-[#0073EA] hover:bg-[#F0F7FF]"
            >
              {compressing ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin text-[#0073EA]" />
                  <span className="text-xs font-bold text-[#0073EA]">Compressing photo…</span>
                </>
              ) : (
                <>
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#E5F2FF] text-[#0073EA]">
                    <Camera className="h-5 w-5" />
                  </span>
                  <span className="text-sm font-bold text-[#323338]">
                    Tap to Take Photo or Pick from Gallery
                  </span>
                  <span className="text-xs text-[#676879]">
                    Clinic logbook, court appearance snapshot, or desk photo
                  </span>
                </>
              )}
            </button>
          ) : (
            <div className="flex items-center gap-3 rounded-xl border border-[#00C875]/40 bg-[#F3FCF7] p-3">
              <img
                src={photo.previewDataUrl}
                alt="Compressed volunteer proof preview"
                className="h-16 w-16 shrink-0 rounded-xl object-cover shadow-sm"
              />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1 text-xs font-bold text-[#008A50]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Ready to upload
                </p>
                <p className="truncate text-xs font-medium text-[#323338]">{photo.filename}</p>
                <p className="mono-num text-[11px] text-[#676879]">
                  {formatBytes(photo.originalBytes)} → {formatBytes(photo.compressedBytes)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPhoto(null)}
                aria-label="Remove attached photo"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#E2445C] shadow-xs hover:bg-[#FDECEF]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-[#E2445C]/30 bg-[#FDECEF] px-3.5 py-2.5 text-xs font-semibold text-[#B81D38]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || !duration.valid}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#00C875] px-5 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#00AF66] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Crediting Volunteer Hours…
            </>
          ) : (
            <>
              <Zap className="h-4 w-4" />
              Submit &amp; Credit {duration.valid ? `${formatHoursNumber(duration.exactHours)} hrs` : 'Hours'}
            </>
          )}
        </button>
      </form>
    </div>
  );
}
