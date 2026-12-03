import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, Scale } from 'lucide-react';
import type { LightboxImage } from './PhotoLightbox';

interface ClepGalleryPhoto {
  src: string;
  dateLabel: string;
  title: string;
}

/**
 * Exact 20 verified class CLEP photos (Nov 19 – Dec 2, 2026),
 * strictly excluding Mayoora's photos (photo_25–29 & photo_41–43) and thumbnails.
 */
const CLEP_STUDENT_PHOTOS: readonly ClepGalleryPhoto[] = [
  { src: '/clep-gallery/clep-01.webp', dateLabel: 'Nov 19, 2026', title: 'PLS CLEP Duty · Nov 19' },
  { src: '/clep-gallery/clep-02.webp', dateLabel: 'Nov 19, 2026', title: 'PLS CLEP Duty · Nov 19' },
  { src: '/clep-gallery/clep-03.webp', dateLabel: 'Nov 19, 2026', title: 'PLS CLEP Duty · Nov 19' },
  { src: '/clep-gallery/clep-04.webp', dateLabel: 'Nov 20, 2026', title: 'PLS CLEP Duty · Nov 20' },
  { src: '/clep-gallery/clep-05.webp', dateLabel: 'Nov 23, 2026', title: 'PLS CLEP Duty · Nov 23' },
  { src: '/clep-gallery/clep-06.webp', dateLabel: 'Nov 23, 2026', title: 'PLS CLEP Duty · Nov 23' },
  { src: '/clep-gallery/clep-07.webp', dateLabel: 'Nov 25, 2026', title: 'PLS CLEP Duty · Nov 25' },
  { src: '/clep-gallery/clep-08.webp', dateLabel: 'Nov 26, 2026', title: 'PLS CLEP Duty · Nov 26' },
  { src: '/clep-gallery/clep-09.webp', dateLabel: 'Nov 26, 2026', title: 'PLS CLEP Duty · Nov 26' },
  { src: '/clep-gallery/clep-10.webp', dateLabel: 'Nov 27, 2026', title: 'PLS CLEP Duty · Nov 27' },
  { src: '/clep-gallery/clep-11.webp', dateLabel: 'Nov 27, 2026', title: 'PLS CLEP Duty · Nov 27' },
  { src: '/clep-gallery/clep-12.webp', dateLabel: 'Nov 27, 2026', title: 'PLS CLEP Duty · Nov 27' },
  { src: '/clep-gallery/clep-13.webp', dateLabel: 'Nov 27, 2026', title: 'PLS CLEP Duty · Nov 27' },
  { src: '/clep-gallery/clep-14.webp', dateLabel: 'Nov 27, 2026', title: 'PLS CLEP Duty · Nov 27' },
  { src: '/clep-gallery/clep-15.webp', dateLabel: 'Dec 01, 2026', title: 'PLS CLEP Duty · Dec 01' },
  { src: '/clep-gallery/clep-16.webp', dateLabel: 'Dec 01, 2026', title: 'PLS CLEP Duty · Dec 01' },
  { src: '/clep-gallery/clep-17.webp', dateLabel: 'Dec 01, 2026', title: 'PLS CLEP Duty · Dec 01' },
  { src: '/clep-gallery/clep-18.webp', dateLabel: 'Dec 02, 2026', title: 'PLS CLEP Duty · Dec 02' },
  { src: '/clep-gallery/clep-19.webp', dateLabel: 'Dec 02, 2026', title: 'PLS CLEP Duty · Dec 02' },
  { src: '/clep-gallery/clep-20.webp', dateLabel: 'Dec 02, 2026', title: 'PLS CLEP Duty · Dec 02' },
];

interface ClepGalleryFeedProps {
  variant?: 'hero' | 'feed';
  onInspectPhoto?: (image: LightboxImage) => void;
}

function isEditableElement(el: Element | null): boolean {
  if (!el || !(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

/**
 * Larger, smooth 60fps auto-scrolling real student CLEP photo feed.
 * Pauses automatically on hover, touch/pointer/wheel interaction, when typing/commenting,
 * or when the page tab is hidden — plus includes a manual Pause/Resume toggle.
 */
export function ClepGalleryFeed({ variant = 'feed', onInspectPhoto }: ClepGalleryFeedProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [userPaused, setUserPaused] = useState(false);

  const hoverPausedRef = useRef(false);
  const interactPausedRef = useRef(false);
  const typingPausedRef = useRef(false);
  const resumeTimerRef = useRef<number | null>(null);

  const pauseTemporarily = (ms = 2400) => {
    interactPausedRef.current = true;
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current);
    }
    resumeTimerRef.current = window.setTimeout(() => {
      interactPausedRef.current = false;
      resumeTimerRef.current = null;
    }, ms);
  };

  // Pause auto-scroll whenever user is typing/commenting in any form field
  useEffect(() => {
    const handleFocusIn = (e: FocusEvent) => {
      if (isEditableElement(e.target as Element | null)) {
        typingPausedRef.current = true;
      }
    };
    const handleFocusOut = () => {
      window.setTimeout(() => {
        typingPausedRef.current = isEditableElement(document.activeElement);
      }, 0);
    };

    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    return () => {
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
    };
  }, []);

  // Smooth rAF auto-scrolling loop with seamless infinite wrap
  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion || userPaused) return;

    let rafId = 0;
    let lastTs = 0;
    let fractionalCarry = 0;
    const speedPxPerSec = variant === 'feed' ? 42 : 34;

    const tick = (ts: number) => {
      const el = scrollerRef.current;
      if (
        el &&
        !document.hidden &&
        !hoverPausedRef.current &&
        !interactPausedRef.current &&
        !typingPausedRef.current
      ) {
        if (lastTs > 0) {
          const dt = Math.min(0.05, (ts - lastTs) / 1000);
          const halfWidth = el.scrollWidth / 2;
          if (halfWidth > 0) {
            fractionalCarry += speedPxPerSec * dt;
            const step = Math.floor(fractionalCarry);
            if (step >= 1) {
              fractionalCarry -= step;
              const next = el.scrollLeft + step;
              el.scrollLeft = next >= halfWidth ? next - halfWidth : next;
            }
          }
        }
      }
      lastTs = ts;
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (resumeTimerRef.current !== null) {
        window.clearTimeout(resumeTimerRef.current);
      }
    };
  }, [userPaused, variant]);

  const nudgeScroll = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    pauseTemporarily(2600);
    const delta = direction * (variant === 'feed' ? 360 : 280);
    el.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const isFeed = variant === 'feed';
  const cardClasses = isFeed
    ? 'h-56 w-72 sm:h-64 sm:w-[340px]'
    : 'h-44 w-60 sm:h-52 sm:w-72';

  // Duplicate list for seamless infinite auto-scroll wrap
  const loopedPhotos = [...CLEP_STUDENT_PHOTOS, ...CLEP_STUDENT_PHOTOS];

  return (
    <div className="space-y-3">
      {/* Concise Header + Pause/Resume + Nudge Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.12em] text-[#C69214] uppercase">
            <Scale className="h-3.5 w-3.5" />
            PLS CLEP Field Photos
          </span>
          <span className="rounded-full border border-[#FAF9F6]/15 bg-[#09090B]/60 px-2.5 py-0.5 text-[10px] font-semibold text-[#FAF9F6]/70">
            20 Photos · Nov 19 – Dec 2
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => nudgeScroll(-1)}
            aria-label="Scroll photos left"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#FAF9F6]/20 bg-[#09090B]/70 text-[#FAF9F6]/80 transition hover:border-[#C69214] hover:text-[#C69214]"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => nudgeScroll(1)}
            aria-label="Scroll photos right"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#FAF9F6]/20 bg-[#09090B]/70 text-[#FAF9F6]/80 transition hover:border-[#C69214] hover:text-[#C69214]"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            data-testid="toggle-gallery-autoscroll"
            onClick={() => setUserPaused((prev) => !prev)}
            className={`inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-[11px] font-bold transition ${
              userPaused
                ? 'border-[#C69214] bg-[#C69214] text-[#09090B]'
                : 'border-[#FAF9F6]/20 bg-[#09090B]/70 text-[#FAF9F6]/85 hover:border-[#C69214] hover:text-[#C69214]'
            }`}
          >
            {userPaused ? (
              <>
                <Play className="h-3 w-3 fill-current" />
                <span>Resume</span>
              </>
            ) : (
              <>
                <Pause className="h-3 w-3" />
                <span>Pause</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Smooth Auto-Scrolling Horizontal Photo Feed */}
      <div
        ref={scrollerRef}
        onMouseEnter={() => {
          hoverPausedRef.current = true;
        }}
        onMouseLeave={() => {
          hoverPausedRef.current = false;
        }}
        onPointerDown={() => pauseTemporarily(3000)}
        onTouchStart={() => pauseTemporarily(3000)}
        onWheel={() => pauseTemporarily(2500)}
        className="no-scrollbar flex gap-3 overflow-x-auto pb-1 select-none"
      >
        {loopedPhotos.map((photo, idx) => {
          const photoNum = (idx % CLEP_STUDENT_PHOTOS.length) + 1;
          return (
            <button
              key={`${photo.src}-${idx}`}
              type="button"
              onClick={() =>
                onInspectPhoto?.({
                  url: photo.src,
                  title: `Philippine Law School — CLEP Field Duty (#${photoNum})`,
                  subtitle: `${photo.dateLabel} · IBP National Center for Legal Aid / Court Duty`,
                })
              }
              className={`group relative shrink-0 overflow-hidden rounded-2xl border border-[#FAF9F6]/18 bg-[#09090B] text-left transition hover:border-[#C69214] ${cardClasses}`}
            >
              <img
                src={photo.src}
                alt={`${photo.title} #${photoNum}`}
                loading="lazy"
                decoding="async"
                draggable={false}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090B]/85 via-transparent to-transparent" />
              <div className="pointer-events-none absolute right-3 bottom-2.5 left-3 flex items-center justify-between gap-2">
                <span className="truncate text-xs font-bold text-[#FAF9F6]">{photo.dateLabel}</span>
                <span className="tabular-nums rounded-full bg-[#09090B]/75 px-2 py-0.5 text-[10px] font-bold text-[#C69214]">
                  {String(photoNum).padStart(2, '0')} / 20
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
