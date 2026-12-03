import { type ChangeEvent, type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Award,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  Loader2,
  Lock,
  MapPin,
  MessageCircle,
  Search,
  Send,
  Share2,
  ThumbsUp,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import {
  addLogComment,
  createClepLog,
  deleteLogComment,
  saveCompletionProof,
  toggleLogReaction,
  uploadClepPhoto,
  uploadCompletionProof,
} from '../lib/api';
import {
  compressImageToJpeg,
  formatBytes,
  type CompressedPhotoResult,
} from '../lib/imageCompression';
import { CLEP_ACTIVITY_CHIPS } from '../lib/places';
import { captureClientTelemetry } from '../lib/telemetry';
import {
  calculateExactDuration,
  formatDisplayDate,
  formatHoursNumber,
  formatMinutesAsHoursMins,
  formatTimeParts,
  getInitials,
  getManilaTodayIso,
  parseTimeString,
} from '../lib/time';
import {
  CLEP_TARGET_HOURS,
  CLEP_TARGET_MINUTES,
  type FeedPostItem,
  type PrefillShiftPayload,
  type StudentProfile,
  type TimeParts,
} from '../types';
import { AmbientBackdrop } from './AmbientBackdrop';
import { AnimatedCounter } from './AnimatedCounter';
import { ExactTimePicker } from './ExactTimePicker';
import { IbpShowcaseStrip } from './IbpShowcaseStrip';
import type { LightboxImage } from './PhotoLightbox';
import { PlaceAutosuggest } from './PlaceAutosuggest';

interface FeedTabProps {
  student: StudentProfile;
  totalMinutes: number;
  totalHours: number;
  ownLogCount: number;
  feed: FeedPostItem[];
  highlightedPostId: string | null;
  prefill: PrefillShiftPayload | null;
  onClearPrefill: () => void;
  onFeedChange: (nextFeed: FeedPostItem[]) => void;
  onLogCreated: (created: FeedPostItem, completedShiftId?: string) => void;
  onCompletionProofSaved: (updatedStudent: StudentProfile) => void;
  onInspectPhoto: (image: LightboxImage) => void;
  onToast: (message: string) => void;
}

const DEFAULT_TIME_IN: TimeParts = { hour: 8, minute: 0, period: 'AM' };
const DEFAULT_TIME_OUT: TimeParts = { hour: 12, minute: 0, period: 'PM' };

function formatRelativeCommentTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - dt.getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h`;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'Asia/Manila',
  }).format(dt);
}

export function FeedTab({
  student,
  totalMinutes,
  totalHours,
  ownLogCount,
  feed,
  highlightedPostId,
  prefill,
  onClearPrefill,
  onFeedChange,
  onLogCreated,
  onCompletionProofSaved,
  onInspectPhoto,
  onToast,
}: FeedTabProps) {
  // 60-hour progress & completion proof
  const proofInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [proofError, setProofError] = useState<string | null>(null);

  const exactHours = Math.round((totalMinutes / 60) * 100) / 100;
  const creditedHours = Math.max(exactHours, Number(totalHours || 0));
  const remainingMinutes = Math.max(0, CLEP_TARGET_MINUTES - totalMinutes);
  const remainingHours = Math.max(0, CLEP_TARGET_HOURS - creditedHours);
  const progressPct = Math.min(100, Math.round((totalMinutes / CLEP_TARGET_MINUTES) * 1000) / 10);
  const isUnlocked = totalMinutes >= CLEP_TARGET_MINUTES || creditedHours >= CLEP_TARGET_HOURS;

  // Inline Facebook-Style Composer State
  const composerRef = useRef<HTMLDivElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [composerOpen, setComposerOpen] = useState<boolean>(Boolean(prefill));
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
  const [composerError, setComposerError] = useState<string | null>(null);

  // Feed Search, Likes & Comments State
  const [searchQuery, setSearchQuery] = useState('');
  const [togglingLikeId, setTogglingLikeId] = useState<string | null>(null);
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [submittingCommentId, setSubmittingCommentId] = useState<string | null>(null);

  useEffect(() => {
    if (!prefill) return;
    setComposerOpen(true);
    setClepDate(prefill.date || getManilaTodayIso());
    setTimeIn(parseTimeString(prefill.timeIn, DEFAULT_TIME_IN));
    setTimeOut(parseTimeString(prefill.timeOut, DEFAULT_TIME_OUT));
    setPlaceName(prefill.placeName || '');
    setPlaceAddress(prefill.placeAddress || '');
    setActivity(prefill.activity || '');
    setComposerError(null);
    window.setTimeout(() => {
      composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  }, [prefill]);

  useEffect(() => {
    if (!highlightedPostId) return;
    const el = document.getElementById(`post-${highlightedPostId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightedPostId, feed.length]);

  const duration = useMemo(() => calculateExactDuration(timeIn, timeOut), [timeIn, timeOut]);

  const filteredFeed = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return feed;
    return feed.filter(
      (item) =>
        item.full_name.toLowerCase().includes(q) ||
        item.username.toLowerCase().includes(q) ||
        item.place_name.toLowerCase().includes(q) ||
        item.place_address.toLowerCase().includes(q) ||
        item.activity.toLowerCase().includes(q),
    );
  }, [feed, searchQuery]);

  const isPdfUrl = (url: string) => /\.pdf($|\?)|ext=pdf/i.test(url);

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
        throw new Error('Upload a PDF or image (JPG, PNG, WebP) of your Certificate or Final DTR.');
      }
      const publicUrl = await uploadCompletionProof(student.id, uploadBlob, uploadName);
      const updated = await saveCompletionProof(student.id, publicUrl);
      onCompletionProofSaved(updated);
      onToast('Proof of Completion uploaded and saved.');
    } catch (err) {
      setProofError(err instanceof Error ? err.message : 'Upload failed. Please try again.');
    } finally {
      setUploadingProof(false);
    }
  };

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setComposerOpen(true);
    setComposerError(null);
    setCompressing(true);
    try {
      const result = await compressImageToJpeg(file, 1280, 0.82);
      setPhoto(result);
    } catch (err) {
      setComposerError(err instanceof Error ? err.message : 'Could not process the selected photo.');
    } finally {
      setCompressing(false);
    }
  };

  const handleCreatePost = async (e: FormEvent) => {
    e.preventDefault();
    setComposerError(null);

    if (!duration.valid) {
      setComposerError(duration.error || 'Time Out must be later than Time In.');
      return;
    }
    if (placeName.trim().length < 2 || placeAddress.trim().length < 2) {
      setComposerError('Please select or enter both the legal aid site and address.');
      return;
    }
    if (activity.trim().length < 3) {
      setComposerError('Please describe the CLEP legal aid activity rendered.');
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
      setComposerOpen(false);
      onClearPrefill();
      onLogCreated(created, shiftId);
    } catch (err) {
      setComposerError(err instanceof Error ? err.message : 'Unable to post activity right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleLike = async (item: FeedPostItem) => {
    if (togglingLikeId === item.id) return;
    setTogglingLikeId(item.id);

    const optimisticReacted = !item.reacted_by_me;
    const optimisticCount = Math.max(0, item.reaction_count + (optimisticReacted ? 1 : -1));
    const previous = feed;

    onFeedChange(
      feed.map((row) =>
        row.id === item.id
          ? { ...row, reacted_by_me: optimisticReacted, reaction_count: optimisticCount }
          : row,
      ),
    );

    try {
      const result = await toggleLogReaction(item.id, student.id);
      onFeedChange(
        feed.map((row) =>
          row.id === item.id
            ? {
                ...row,
                reacted_by_me: result.reacted,
                reaction_count: result.reaction_count,
              }
            : row,
        ),
      );
    } catch {
      onFeedChange(previous);
    } finally {
      setTogglingLikeId(null);
    }
  };

  const handleSubmitComment = async (e: FormEvent, postId: string) => {
    e.preventDefault();
    const draft = (commentDrafts[postId] ?? '').trim();
    if (!draft || submittingCommentId === postId) return;

    setSubmittingCommentId(postId);
    try {
      const created = await addLogComment(postId, student.id, draft);
      onFeedChange(
        feed.map((row) =>
          row.id === postId ? { ...row, comments: [...(row.comments ?? []), created] } : row,
        ),
      );
      setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
      setOpenComments((prev) => ({ ...prev, [postId]: true }));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not post comment.');
    } finally {
      setSubmittingCommentId(null);
    }
  };

  const handleDeleteComment = async (postId: string, commentId: string) => {
    const previous = feed;
    onFeedChange(
      feed.map((row) =>
        row.id === postId
          ? { ...row, comments: (row.comments ?? []).filter((c) => c.id !== commentId) }
          : row,
      ),
    );
    try {
      await deleteLogComment(commentId, student.id);
    } catch {
      onFeedChange(previous);
      onToast('Could not remove comment.');
    }
  };

  const handleSharePost = async (item: FeedPostItem) => {
    const shareUrl = `${window.location.origin}/?post=${encodeURIComponent(item.id)}`;
    const shareText = `${item.full_name} rendered +${formatHoursNumber(item.exact_hours)} CLEP hrs at ${item.place_name} (Philippine Law School CLEP)`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Philippine Law School (PLS) — CLEP Activity',
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch {
        // User dismissed or share unavailable; fall back to copy
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      onToast('Direct link to CLEP post copied to clipboard.');
    } catch {
      onToast(shareUrl);
    }
  };

  const studentInitials = getInitials(student.full_name);

  return (
    <div className="space-y-6">
      {/* Top Video-Backed Hero Showcase Frame: PLS × IBP National Center for Legal Aid */}
      <section className="relative overflow-hidden rounded-3xl border border-[#09090B]/10 bg-[#09090B] px-5 py-6 text-[#FAF9F6] shadow-xl sm:px-7 sm:py-7">
        <AmbientBackdrop mode="contained" />
        <div className="relative z-10 space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[10px] font-bold tracking-[0.14em] text-[#C69214] uppercase">
                Philippine Law School (PLS) × IBP National Center for Legal Aid
              </p>
              <h1 className="display-tight mt-1 text-2xl font-extrabold text-[#FAF9F6] sm:text-3xl">
                Welcome back, {student.full_name.split(' ')[0]}
              </h1>
              <p className="mt-1 text-xs text-[#FAF9F6]/70">
                @{student.username} · Post your legal aid shift below for instant automatic credit
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setComposerOpen(true);
                window.setTimeout(() => {
                  composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }, 60);
              }}
              className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-full bg-[#C69214] px-5 py-2 text-xs font-extrabold text-[#09090B] shadow-md transition hover:bg-[#B38311]"
            >
              + Post CLEP Activity
            </button>
          </div>

          <IbpShowcaseStrip variant="feed" onInspectPhoto={onInspectPhoto} />
        </div>
      </section>

      {/* Top Progress & Locked Grey Box Strip */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* 60-Hour Animated Progress Card */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 240, damping: 24 }}
          className="ot-card p-5 sm:p-6 lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold tracking-[0.14em] text-[#C69214] uppercase">
                60-Hour CLEP Requirement
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <AnimatedCounter
                  value={creditedHours}
                  decimals={2}
                  className="display-tight text-4xl font-extrabold text-[#09090B]"
                />
                <span className="tabular-nums text-sm font-semibold text-[#09090B]/50">
                  / {CLEP_TARGET_HOURS}.00 hrs
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-[#C69214]/40 bg-[#C69214]/12 px-2.5 py-1 text-[11px] font-bold text-[#09090B]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#C69214]" />
                Auto-Credit
              </span>
              <span className="tabular-nums rounded-full bg-[#09090B] px-3 py-1 text-xs font-extrabold text-[#C69214]">
                {progressPct.toFixed(1)}%
              </span>
            </div>
          </div>

          <div className="mt-4">
            <div
              role="progressbar"
              aria-valuenow={Math.min(60, creditedHours)}
              aria-valuemin={0}
              aria-valuemax={60}
              aria-label="PLS CLEP 60-hour completion progress"
              className="h-3.5 w-full overflow-hidden rounded-full bg-[#09090B]/[0.07]"
            >
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(progressPct > 0 ? 2 : 0, progressPct)}%` }}
                transition={{ type: 'spring', stiffness: 90, damping: 18 }}
                className="h-full rounded-full bg-[#C69214]"
              />
            </div>

            <div className="tabular-nums mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#09090B]/60">
              <span>
                <strong className="text-[#09090B]">{formatMinutesAsHoursMins(totalMinutes)}</strong>{' '}
                rendered · <strong className="text-[#09090B]">{ownLogCount}</strong>{' '}
                {ownLogCount === 1 ? 'session' : 'sessions'}
              </span>
              <span className="font-bold text-[#09090B]">
                {isUnlocked
                  ? '60-Hour Target Completed'
                  : `${formatMinutesAsHoursMins(remainingMinutes)} remaining`}
              </span>
            </div>
          </div>
        </motion.section>

        {/* Locked Grey Box -> Auto-Unlocks into Active Legal Gold Card at >= 60.00 hrs */}
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.04, type: 'spring', stiffness: 240, damping: 24 }}
          data-testid="completion-proof-box"
          data-unlocked={isUnlocked ? 'true' : 'false'}
          className={`flex flex-col justify-between rounded-[20px] border p-5 transition-all lg:col-span-5 ${
            isUnlocked
              ? 'border-[#C69214] bg-white shadow-[0_14px_34px_-16px_rgba(198,146,20,0.45)]'
              : 'border-dashed border-[#09090B]/20 bg-[#ECEAE4]'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span
                className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  isUnlocked
                    ? 'bg-[#C69214] text-[#09090B]'
                    : 'bg-[#09090B]/10 text-[#09090B]/45'
                }`}
              >
                {isUnlocked ? <Unlock className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
              </span>
              <div>
                <h2
                  className={`text-sm font-extrabold ${
                    isUnlocked ? 'text-[#09090B]' : 'text-[#09090B]/65'
                  }`}
                >
                  Proof of Completion
                </h2>
                <p className="text-[11px] font-medium text-[#09090B]/55">
                  {isUnlocked
                    ? 'Unlocked · Upload Certificate / Final DTR'
                    : 'Unlocks automatically upon completing 60 hours'}
                </p>
              </div>
            </div>

            <span
              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                isUnlocked
                  ? 'bg-[#09090B] text-[#C69214]'
                  : 'bg-[#09090B]/10 text-[#09090B]/55'
              }`}
            >
              {isUnlocked ? (
                <span className="inline-flex items-center gap-1">
                  <Award className="h-3 w-3" /> 60+ hrs
                </span>
              ) : (
                `${formatHoursNumber(remainingHours)} hrs left`
              )}
            </span>
          </div>

          {isUnlocked && student.completion_proof_url && (
            <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-[#C69214]/40 bg-[#FAF9F6] px-3 py-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#09090B]">
                <FileCheck2 className="h-4 w-4 text-[#C69214]" />
                Certificate on file
              </span>
              {isPdfUrl(student.completion_proof_url) ? (
                <a
                  href={student.completion_proof_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-[#C69214] hover:underline"
                >
                  View PDF <ExternalLink className="h-3 w-3" />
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
                  className="font-bold text-[#C69214] hover:underline"
                >
                  Preview
                </button>
              )}
            </div>
          )}

          {proofError && (
            <p className="mt-2 rounded-lg bg-[#09090B] px-3 py-1.5 text-[11px] font-semibold text-[#FAF9F6]">
              {proofError}
            </p>
          )}

          <div className="mt-4">
            <input
              ref={proofInputRef}
              type="file"
              accept="image/*,application/pdf"
              onChange={handleCompletionFileSelect}
              className="hidden"
            />
            <button
              type="button"
              disabled={!isUnlocked || uploadingProof}
              onClick={() => proofInputRef.current?.click()}
              className={`flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full px-4 py-2 text-xs font-extrabold transition ${
                isUnlocked
                  ? 'bg-[#C69214] text-[#09090B] hover:bg-[#B38311]'
                  : 'cursor-not-allowed bg-[#09090B]/10 text-[#09090B]/40'
              }`}
            >
              {uploadingProof ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Uploading…
                </>
              ) : isUnlocked ? (
                <>
                  <Upload className="h-3.5 w-3.5" />
                  {student.completion_proof_url
                    ? 'Replace Certificate / Final DTR'
                    : 'Upload Certificate / Final DTR'}
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5" />
                  Locked Until 60.00 Hours
                </>
              )}
            </button>
          </div>
        </motion.section>
      </div>

      {/* Main Facebook-Style Feed Column */}
      <div className="mx-auto max-w-2xl space-y-5">
        {/* Inline Facebook-Style "Post CLEP Activity" Composer */}
        <section ref={composerRef} className="ot-card overflow-hidden">
          <div className="p-4 sm:p-5">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#09090B] text-xs font-extrabold text-[#C69214]">
                {studentInitials}
              </span>
              <button
                type="button"
                onClick={() => setComposerOpen(true)}
                className="flex min-h-[46px] flex-1 items-center rounded-full border border-[#09090B]/10 bg-[#FAF9F6] px-4 text-left text-sm font-medium text-[#09090B]/55 transition hover:border-[#09090B]/20 hover:bg-[#F3F1EC]"
              >
                {activity.trim()
                  ? activity.slice(0, 64)
                  : 'What CLEP legal aid activity did you render today?'}
              </button>
            </div>

            {!composerOpen && (
              <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[#09090B]/8 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setComposerOpen(true);
                    window.setTimeout(() => photoInputRef.current?.click(), 120);
                  }}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl py-2 text-xs font-bold text-[#09090B]/75 transition hover:bg-[#FAF9F6] hover:text-[#09090B]"
                >
                  <Camera className="h-4 w-4 text-[#C69214]" />
                  Add Photo Proof
                </button>
                <div className="h-5 w-px bg-[#09090B]/10" />
                <button
                  type="button"
                  onClick={() => setComposerOpen(true)}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl py-2 text-xs font-bold text-[#09090B]/75 transition hover:bg-[#FAF9F6] hover:text-[#09090B]"
                >
                  <Clock className="h-4 w-4 text-[#C69214]" />
                  Log Exact Hours
                </button>
              </div>
            )}
          </div>

          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoChange}
            className="hidden"
          />

          <AnimatePresence initial={false}>
            {composerOpen && (
              <motion.form
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                onSubmit={handleCreatePost}
                className="overflow-hidden border-t border-[#09090B]/8 bg-[#FAF9F6]/60"
              >
                <div className="space-y-4 p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-extrabold tracking-wide text-[#09090B] uppercase">
                      New PLS CLEP Activity Post
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setComposerOpen(false);
                        onClearPrefill();
                      }}
                      aria-label="Collapse post composer"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#09090B]/12 bg-white text-[#09090B]/70 hover:text-[#09090B]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {prefill && (
                    <div className="rounded-xl border border-[#C69214]/50 bg-[#09090B] px-3.5 py-2.5 text-xs text-[#FAF9F6]">
                      <strong className="text-[#C69214]">Pre-filled from your Schedule:</strong>{' '}
                      confirm your exact Time In/Out, add an optional photo, and click Post!
                    </div>
                  )}

                  {/* Activity Narrative */}
                  <div>
                    <textarea
                      id="feed-activity-caption"
                      required
                      rows={3}
                      value={activity}
                      onChange={(e) => setActivity(e.target.value)}
                      placeholder="Describe the legal aid service, client consultation, court observation, or pleading you rendered today…"
                      className="ot-input bg-white px-3.5 py-2.5 text-sm leading-relaxed"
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
                          className="rounded-full border border-[#09090B]/10 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#09090B]/70 transition hover:border-[#C69214] hover:text-[#09090B]"
                        >
                          + {chip}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Date Picker */}
                  <div>
                    <label
                      htmlFor="composer-clep-date"
                      className="mb-1.5 flex items-center justify-between text-[11px] font-bold tracking-[0.08em] text-[#09090B] uppercase"
                    >
                      <span>CLEP Date</span>
                      <span className="font-medium normal-case tracking-normal text-[#09090B]/50">
                        Asia/Manila (PHT)
                      </span>
                    </label>
                    <div className="relative">
                      <Calendar className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#C69214]" />
                      <input
                        id="composer-clep-date"
                        type="date"
                        required
                        value={clepDate}
                        onChange={(e) => setClepDate(e.target.value)}
                        className="ot-input tabular-nums min-h-[44px] bg-white py-2 pr-3.5 pl-10 text-sm font-bold"
                      />
                    </div>
                  </div>

                  {/* Exact-Minute Time In & Time Out Dropdowns */}
                  <div className="space-y-2.5">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <ExactTimePicker
                        idPrefix="composer-in"
                        label="Time In"
                        value={timeIn}
                        onChange={setTimeIn}
                      />
                      <ExactTimePicker
                        idPrefix="composer-out"
                        label="Time Out"
                        value={timeOut}
                        onChange={setTimeOut}
                      />
                    </div>

                    <div
                      data-testid="exact-duration-preview"
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 ${
                        duration.valid
                          ? 'border-[#C69214]/45 bg-[#C69214]/12 text-[#09090B]'
                          : 'border-[#09090B] bg-[#09090B] text-[#FAF9F6]'
                      }`}
                    >
                      <span className="tabular-nums inline-flex items-center gap-1.5 text-xs font-bold">
                        <Clock className="h-3.5 w-3.5 text-[#C69214]" />
                        {duration.valid
                          ? `${formatTimeParts(timeIn)} → ${formatTimeParts(timeOut)}`
                          : duration.error}
                      </span>
                      {duration.valid && (
                        <span className="tabular-nums inline-flex items-center gap-2 text-xs font-extrabold">
                          <span>{duration.humanLabel}</span>
                          <span className="rounded-full bg-[#09090B] px-2.5 py-0.5 text-[#C69214]">
                            +{formatHoursNumber(duration.exactHours)} hrs
                          </span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Place / Address Auto-Suggest */}
                  <PlaceAutosuggest
                    idPrefix="composer"
                    placeName={placeName}
                    placeAddress={placeAddress}
                    onChangePlaceName={setPlaceName}
                    onChangePlaceAddress={setPlaceAddress}
                  />

                  {/* Photo Upload Preview */}
                  <div>
                    {!photo ? (
                      <button
                        type="button"
                        disabled={compressing}
                        onClick={() => photoInputRef.current?.click()}
                        className="flex min-h-[60px] w-full items-center justify-center gap-2.5 rounded-2xl border border-dashed border-[#09090B]/20 bg-white px-4 py-3 text-xs font-bold text-[#09090B] transition hover:border-[#C69214]"
                      >
                        {compressing ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin text-[#C69214]" />
                            Compressing photo…
                          </>
                        ) : (
                          <>
                            <Camera className="h-4 w-4 text-[#C69214]" />
                            Attach Volunteer Proof Photo (Optional · Auto-Compressed)
                          </>
                        )}
                      </button>
                    ) : (
                      <div className="flex items-center gap-3 rounded-2xl border border-[#C69214]/45 bg-white p-3">
                        <img
                          src={photo.previewDataUrl}
                          alt="Volunteer photo preview"
                          className="h-16 w-16 shrink-0 rounded-xl object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-[#09090B]">Photo ready to post</p>
                          <p className="truncate text-xs text-[#09090B]/60">{photo.filename}</p>
                          <p className="tabular-nums text-[11px] text-[#09090B]/50">
                            {formatBytes(photo.originalBytes)} → {formatBytes(photo.compressedBytes)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPhoto(null)}
                          aria-label="Remove photo"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#09090B]/12 text-[#09090B]/70 hover:bg-[#09090B] hover:text-[#FAF9F6]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {composerError && (
                    <div className="flex items-start gap-2 rounded-xl border border-[#C69214] bg-[#09090B] px-3.5 py-2.5 text-xs font-semibold text-[#FAF9F6]">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C69214]" />
                      <span>{composerError}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setComposerOpen(false);
                        onClearPrefill();
                      }}
                      className="rounded-full border border-[#09090B]/15 bg-white px-4 py-2.5 text-xs font-bold text-[#09090B]/70 hover:text-[#09090B]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting || !duration.valid}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#09090B] px-6 py-2.5 text-xs font-extrabold text-[#FAF9F6] shadow-md transition hover:bg-[#1A1A1F] disabled:opacity-55"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin text-[#C69214]" />
                          Posting &amp; Crediting…
                        </>
                      ) : (
                        <>
                          <span>
                            Post &amp; Credit{' '}
                            {duration.valid ? `+${formatHoursNumber(duration.exactHours)} hrs` : ''}
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </motion.form>
            )}
          </AnimatePresence>
        </section>

        {/* Feed Section Header & Search */}
        <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="display-tight text-lg font-extrabold text-[#09090B]">
              PLS CLEP Feed
            </h2>
            <p className="text-xs text-[#09090B]/55">
              Live legal aid updates from Philippine Law School students
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-[#09090B]/40" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search students or sites…"
              className="ot-input min-h-[38px] rounded-full bg-white py-1.5 pr-4 pl-9 text-xs font-medium"
            />
          </div>
        </div>

        {/* Facebook-Style Student Post Cards */}
        {filteredFeed.length === 0 ? (
          <div className="ot-card px-6 py-12 text-center">
            <p className="font-editorial text-lg font-bold text-[#09090B]">
              {searchQuery ? 'No matching posts found' : 'Be the first PLS student to post today'}
            </p>
            <p className="mt-1 text-xs text-[#09090B]/55">
              {searchQuery
                ? 'Try a different student name, court, or legal aid keyword.'
                : 'Click the composer above to log your CLEP legal aid hours and share a snapshot.'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredFeed.map((item) => {
              const initials = getInitials(item.full_name);
              const comments = item.comments ?? [];
              const commentsExpanded = Boolean(openComments[item.id]);
              const isHighlighted = highlightedPostId === item.id;

              return (
                <motion.article
                  key={item.id}
                  id={`post-${item.id}`}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 26 }}
                  className={`ot-card overflow-hidden ${
                    isHighlighted ? 'ring-2 ring-[#C69214]' : ''
                  }`}
                >
                  {/* Post Header */}
                  <div className="flex items-start justify-between gap-3 p-4 pb-3 sm:p-5 sm:pb-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#09090B] text-xs font-extrabold text-[#C69214]">
                        {initials}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-1.5">
                          <h3 className="truncate text-sm font-extrabold text-[#09090B]">
                            {item.full_name}
                          </h3>
                          <span className="text-xs font-medium text-[#09090B]/50">
                            @{item.username}
                          </span>
                        </div>
                        <p className="tabular-nums mt-0.5 text-[11px] text-[#09090B]/50">
                          {item.logged_at_manila}
                        </p>
                      </div>
                    </div>

                    <span className="tabular-nums shrink-0 rounded-full bg-[#C69214] px-3 py-1 text-xs font-extrabold text-[#09090B]">
                      +{formatHoursNumber(item.exact_hours)} hrs
                    </span>
                  </div>

                  {/* Location & Schedule Strip */}
                  <div className="mx-4 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 rounded-2xl border border-[#09090B]/6 bg-[#FAF9F6] px-3.5 py-2.5 text-xs sm:mx-5">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[#09090B]">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#C69214]" />
                      <span>{item.place_name}</span>
                    </span>
                    <span className="tabular-nums inline-flex items-center gap-1 text-[#09090B]/60">
                      <Calendar className="h-3.5 w-3.5 shrink-0" />
                      {formatDisplayDate(item.clep_date)}
                    </span>
                    <span className="tabular-nums inline-flex items-center gap-1 text-[#09090B]/60">
                      <Clock className="h-3.5 w-3.5 shrink-0" />
                      {item.time_in} – {item.time_out} ({formatMinutesAsHoursMins(item.exact_minutes)})
                    </span>
                  </div>

                  {/* Activity Narrative */}
                  <div className="px-4 pt-3 pb-3 sm:px-5">
                    <p className="text-[15px] leading-relaxed whitespace-pre-wrap text-[#09090B]/90">
                      {item.activity}
                    </p>
                    <p className="mt-1.5 text-xs text-[#09090B]/45">{item.place_address}</p>
                  </div>

                  {/* Crisp Uploaded Photo with Lightbox */}
                  {item.photo_url && (
                    <button
                      type="button"
                      onClick={() =>
                        onInspectPhoto({
                          url: item.photo_url!,
                          title: `${item.full_name} (@${item.username}) — ${item.place_name}`,
                          subtitle: `${formatDisplayDate(item.clep_date)} · ${item.time_in} – ${item.time_out} (+${formatHoursNumber(item.exact_hours)} hrs)`,
                        })
                      }
                      className="group relative block w-full overflow-hidden border-y border-[#09090B]/8 bg-[#09090B]/5 text-left"
                    >
                      <img
                        src={item.photo_url}
                        alt={`${item.full_name} volunteering at ${item.place_name}`}
                        loading="lazy"
                        className="max-h-[460px] w-full object-cover transition duration-300 group-hover:scale-[1.01]"
                      />
                      <span className="absolute right-3 bottom-3 rounded-full bg-[#09090B]/75 px-3 py-1 text-[11px] font-semibold text-[#FAF9F6] backdrop-blur-xs">
                        Tap to zoom
                      </span>
                    </button>
                  )}

                  {/* Engagement Counts Row */}
                  {(item.reaction_count > 0 || comments.length > 0) && (
                    <div className="flex items-center justify-between px-4 py-2 text-xs text-[#09090B]/55 sm:px-5">
                      <span className="tabular-nums inline-flex items-center gap-1.5 font-semibold">
                        {item.reaction_count > 0 && (
                          <>
                            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#C69214] text-[#09090B]">
                              <ThumbsUp className="h-3 w-3 fill-current" />
                            </span>
                            <span>
                              {item.reaction_count}{' '}
                              {item.reaction_count === 1 ? 'Like' : 'Likes'}
                            </span>
                          </>
                        )}
                      </span>
                      {comments.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setOpenComments((prev) => ({ ...prev, [item.id]: !commentsExpanded }))
                          }
                          className="tabular-nums font-semibold hover:underline"
                        >
                          {comments.length} {comments.length === 1 ? 'Comment' : 'Comments'}
                        </button>
                      )}
                    </div>
                  )}

                  {/* 3-Button Facebook Action Bar: Like · Comment · Share */}
                  <div className="grid grid-cols-3 border-t border-[#09090B]/8 px-2 py-1.5">
                    <motion.button
                      whileTap={{ scale: 0.94 }}
                      type="button"
                      onClick={() => void handleToggleLike(item)}
                      className={`flex min-h-[40px] items-center justify-center gap-2 rounded-xl text-xs font-bold transition ${
                        item.reacted_by_me
                          ? 'bg-[#C69214]/15 text-[#09090B]'
                          : 'text-[#09090B]/65 hover:bg-[#FAF9F6] hover:text-[#09090B]'
                      }`}
                    >
                      <ThumbsUp
                        className={`h-4 w-4 ${
                          item.reacted_by_me ? 'fill-[#C69214] text-[#C69214]' : ''
                        }`}
                      />
                      <span>{item.reacted_by_me ? 'Liked' : 'Like'}</span>
                    </motion.button>

                    <button
                      type="button"
                      onClick={() =>
                        setOpenComments((prev) => ({ ...prev, [item.id]: !commentsExpanded }))
                      }
                      className={`flex min-h-[40px] items-center justify-center gap-2 rounded-xl text-xs font-bold transition ${
                        commentsExpanded
                          ? 'bg-[#FAF9F6] text-[#09090B]'
                          : 'text-[#09090B]/65 hover:bg-[#FAF9F6] hover:text-[#09090B]'
                      }`}
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>Comment</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleSharePost(item)}
                      className="flex min-h-[40px] items-center justify-center gap-2 rounded-xl text-xs font-bold text-[#09090B]/65 transition hover:bg-[#FAF9F6] hover:text-[#09090B]"
                    >
                      <Share2 className="h-4 w-4" />
                      <span>Share</span>
                    </button>
                  </div>

                  {/* Inline Facebook-Style Comment Thread */}
                  <AnimatePresence initial={false}>
                    {commentsExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden border-t border-[#09090B]/8 bg-[#FAF9F6]/80"
                      >
                        <div className="space-y-3 p-4 sm:px-5">
                          {comments.length > 0 && (
                            <div className="space-y-2.5">
                              {comments.map((comment) => (
                                <div key={comment.id} className="flex items-start gap-2.5">
                                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#09090B] text-[10px] font-extrabold text-[#C69214]">
                                    {getInitials(comment.full_name)}
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <div className="inline-block max-w-full rounded-2xl border border-[#09090B]/8 bg-white px-3.5 py-2">
                                      <p className="text-xs font-extrabold text-[#09090B]">
                                        {comment.full_name}{' '}
                                        <span className="font-medium text-[#09090B]/45">
                                          @{comment.username}
                                        </span>
                                      </p>
                                      <p className="mt-0.5 text-xs leading-relaxed break-words text-[#09090B]/85">
                                        {comment.body}
                                      </p>
                                    </div>
                                    <div className="mt-1 flex items-center gap-3 pl-2 text-[10px] font-semibold text-[#09090B]/45">
                                      <span>{formatRelativeCommentTime(comment.created_at)}</span>
                                      {comment.student_id === student.id && (
                                        <button
                                          type="button"
                                          onClick={() => void handleDeleteComment(item.id, comment.id)}
                                          className="hover:text-[#09090B] hover:underline"
                                        >
                                          Delete
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Write a Comment Input */}
                          <form
                            onSubmit={(e) => void handleSubmitComment(e, item.id)}
                            className="flex items-center gap-2"
                          >
                            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#09090B] text-[10px] font-extrabold text-[#C69214]">
                              {studentInitials}
                            </span>
                            <input
                              type="text"
                              value={commentDrafts[item.id] ?? ''}
                              onChange={(e) =>
                                setCommentDrafts((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }))
                              }
                              placeholder="Write a comment…"
                              maxLength={1000}
                              className="ot-input min-h-[38px] flex-1 rounded-full bg-white px-3.5 py-1.5 text-xs"
                            />
                            <button
                              type="submit"
                              disabled={
                                submittingCommentId === item.id ||
                                !(commentDrafts[item.id] ?? '').trim()
                              }
                              aria-label="Send comment"
                              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#09090B] text-[#C69214] transition hover:bg-[#1A1A1F] disabled:opacity-40"
                            >
                              {submittingCommentId === item.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Send className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </form>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
