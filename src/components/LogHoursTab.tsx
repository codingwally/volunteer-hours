import { type ChangeEvent, type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Loader2,
  Trash2,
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
      setError('Please select or enter both the legal aid site name and address.');
      return;
    }
    if (activity.trim().length < 3) {
      setError('Please describe the CLEP legal aid activity rendered.');
      return;
    }

    setSubmitting(true);
    try {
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
      <div className="text-[#FAF9F6]">
        <p className="text-[11px] font-bold tracking-[0.14em] text-[#C69214] uppercase">
          Exact-Minute Entry
        </p>
        <h1 className="font-editorial mt-1 text-2xl font-bold sm:text-3xl">
          Log CLEP Volunteer Hours
        </h1>
        <p className="mt-1 text-xs text-[#FAF9F6]/70 sm:text-sm">
          Philippine Law School (PLS) · Credits immediately toward your 60-hour total
        </p>
      </div>

      {prefill && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#C69214] bg-[#0B1120]/85 px-4 py-3 text-xs text-[#FAF9F6] backdrop-blur-sm">
          <span>
            <strong className="text-[#C69214]">Pre-filled from CLEP Calendar:</strong> confirm your
            exact Time In and Time Out below, attach an optional photo, and submit.
          </span>
          <button
            type="button"
            onClick={onClearPrefill}
            className="shrink-0 font-bold text-[#C69214] underline"
          >
            Clear
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="pls-card space-y-5 p-5 sm:p-6">
        {/* Date Picker */}
        <div>
          <label
            htmlFor="clep-date"
            className="mb-1.5 flex items-center justify-between text-[11px] font-bold tracking-[0.08em] text-[#0B1120] uppercase"
          >
            <span>CLEP Duty Date</span>
            <span className="font-medium normal-case tracking-normal text-[#0B1120]/55">
              Asia/Manila (PHT)
            </span>
          </label>
          <div className="relative">
            <Calendar className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#C69214]" />
            <input
              id="clep-date"
              type="date"
              required
              value={clepDate}
              onChange={(e) => setClepDate(e.target.value)}
              className="pls-input tabular-nums min-h-[46px] py-2.5 pr-3.5 pl-10 text-sm font-bold"
            />
          </div>
        </div>

        {/* Exact-Minute Time In & Time Out Dropdowns */}
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <ExactTimePicker
              idPrefix="time-in"
              label="Time In"
              value={timeIn}
              onChange={setTimeIn}
            />
            <ExactTimePicker
              idPrefix="time-out"
              label="Time Out"
              value={timeOut}
              onChange={setTimeOut}
            />
          </div>

          {/* Real-Time Auto-Calculated Exact Duration Pill */}
          <div
            data-testid="exact-duration-preview"
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 ${
              duration.valid
                ? 'border-[#C69214]/45 bg-[#C69214]/12 text-[#0B1120]'
                : 'border-[#0B1120] bg-[#0B1120] text-[#FAF9F6]'
            }`}
          >
            <div className="tabular-nums flex items-center gap-2 text-xs font-bold">
              <Clock className="h-4 w-4 shrink-0 text-[#C69214]" />
              {duration.valid ? (
                <span>
                  {formatTimeParts(timeIn)} → {formatTimeParts(timeOut)}
                </span>
              ) : (
                <span>{duration.error}</span>
              )}
            </div>

            {duration.valid && (
              <div className="tabular-nums flex items-center gap-2 text-sm font-extrabold">
                <span>{duration.humanLabel}</span>
                <span className="rounded-full bg-[#0B1120] px-2.5 py-0.5 text-xs text-[#C69214]">
                  {formatHoursNumber(duration.exactHours)} hrs
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Place / Address Auto-Suggest (PLS + Manila/Pasay Courts & Offices) */}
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
            className="mb-1.5 block text-[11px] font-bold tracking-[0.08em] text-[#0B1120] uppercase"
          >
            CLEP Legal Aid Activity
          </label>
          <textarea
            id="log-activity"
            required
            rows={3}
            value={activity}
            onChange={(e) => setActivity(e.target.value)}
            placeholder="Describe the legal aid service, court observation, client interview, or pleading drafted…"
            className="pls-input px-3.5 py-2.5 text-sm leading-relaxed"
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
                className="rounded-full border border-[#0B1120]/12 bg-[#0B1120]/[0.03] px-2.5 py-1 text-[11px] font-semibold text-[#0B1120]/75 transition hover:border-[#C69214] hover:bg-[#C69214]/15 hover:text-[#0B1120]"
              >
                + {chip}
              </button>
            ))}
          </div>
        </div>

        {/* Optional Auto-Compressed Proof Photo Upload */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-bold tracking-[0.08em] text-[#0B1120] uppercase">
              Volunteer Proof Photo (Optional)
            </span>
            <span className="text-[11px] text-[#0B1120]/55">Auto-compressed JPEG</span>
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
              className="flex min-h-[84px] w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#0B1120]/25 bg-[#0B1120]/[0.025] px-4 py-4 text-center transition hover:border-[#C69214] hover:bg-[#C69214]/8"
            >
              {compressing ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin text-[#C69214]" />
                  <span className="text-xs font-bold text-[#0B1120]">Compressing photo…</span>
                </>
              ) : (
                <>
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#0B1120] text-[#C69214]">
                    <Camera className="h-5 w-5" />
                  </span>
                  <span className="text-sm font-bold text-[#0B1120]">
                    Take Photo or Choose from Gallery
                  </span>
                  <span className="text-xs text-[#0B1120]/55">
                    Clinic logbook, court appearance, or legal aid desk proof
                  </span>
                </>
              )}
            </button>
          ) : (
            <div className="flex items-center gap-3 rounded-xl border border-[#C69214]/50 bg-[#C69214]/10 p-3">
              <img
                src={photo.previewDataUrl}
                alt="Compressed volunteer proof preview"
                className="h-16 w-16 shrink-0 rounded-lg object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1 text-xs font-bold text-[#0B1120]">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#C69214]" />
                  Ready to upload
                </p>
                <p className="truncate text-xs font-medium text-[#0B1120]/80">{photo.filename}</p>
                <p className="tabular-nums text-[11px] text-[#0B1120]/60">
                  {formatBytes(photo.originalBytes)} → {formatBytes(photo.compressedBytes)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPhoto(null)}
                aria-label="Remove attached photo"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#0B1120]/15 bg-[#FAF9F6] text-[#0B1120] hover:bg-[#0B1120] hover:text-[#FAF9F6]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-[#C69214] bg-[#0B1120] px-3.5 py-2.5 text-xs font-semibold text-[#FAF9F6]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C69214]" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || !duration.valid}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#C69214] px-5 py-3 text-sm font-extrabold text-[#0B1120] shadow-sm transition hover:bg-[#B38311] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Crediting Volunteer Hours…
            </>
          ) : (
            <>
              <CheckCircle2 className="h-4 w-4" />
              Submit &amp; Credit{' '}
              {duration.valid ? `${formatHoursNumber(duration.exactHours)} hrs` : 'Hours'}
            </>
          )}
        </button>
      </form>
    </div>
  );
}
