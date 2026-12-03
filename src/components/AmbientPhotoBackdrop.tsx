import { useEffect, useState } from 'react';

export const CLEP_GALLERY_SLIDES: readonly string[] = Array.from(
  { length: 20 },
  (_, i) => `/clep-gallery/clep-${String(i + 1).padStart(2, '0')}.webp`,
);

const SLIDE_INTERVAL_MS = 7000;
const CROSSFADE_MS = 1200;
const PRELOAD_LEAD_MS = 2000;

interface AmbientPhotoBackdropProps {
  scrim: 'login' | 'app';
  onSlideChange?: (slideIndex: number) => void;
}

/**
 * 60fps GPU-composited full-viewport ambient photo slideshow.
 * Mounts at most 2 <img> elements in the DOM at any instant (current + outgoing during crossfade),
 * preloads the upcoming WebP 2 seconds ahead of each transition, and runs exclusively on
 * GPU transform/opacity with strict CSS containment.
 */
export function AmbientPhotoBackdrop({ scrim, onSlideChange }: AmbientPhotoBackdropProps) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [outgoingIdx, setOutgoingIdx] = useState<number | null>(null);
  const [incomingVisible, setIncomingVisible] = useState(true);

  useEffect(() => {
    onSlideChange?.(currentIdx);
  }, [currentIdx, onSlideChange]);

  // Preload the next WebP slide 2 seconds before transition (and immediately on initial mount)
  useEffect(() => {
    const nextIdx = (currentIdx + 1) % CLEP_GALLERY_SLIDES.length;
    const delay = currentIdx === 0 && outgoingIdx === null ? 300 : SLIDE_INTERVAL_MS - PRELOAD_LEAD_MS;
    const preloadTimer = window.setTimeout(() => {
      const img = new Image();
      img.decoding = 'async';
      img.src = CLEP_GALLERY_SLIDES[nextIdx];
    }, delay);

    return () => window.clearTimeout(preloadTimer);
  }, [currentIdx, outgoingIdx]);

  // Advance slide every 7 seconds with clean 1.2s opacity crossfade
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const nextIdx = (currentIdx + 1) % CLEP_GALLERY_SLIDES.length;
      setOutgoingIdx(currentIdx);
      setCurrentIdx(nextIdx);
      setIncomingVisible(false);
    }, SLIDE_INTERVAL_MS);

    return () => window.clearTimeout(timer);
  }, [currentIdx]);

  // Trigger CSS opacity transition on next paint and unmount outgoing slide after crossfade finishes
  useEffect(() => {
    if (outgoingIdx === null) return;

    let raf1 = 0;
    let raf2 = 0;
    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setIncomingVisible(true);
      });
    });

    const cleanupTimer = window.setTimeout(() => {
      setOutgoingIdx(null);
    }, CROSSFADE_MS + 80);

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      window.clearTimeout(cleanupTimer);
    };
  }, [outgoingIdx]);

  const slidesToRender: Array<{ idx: number; isIncoming: boolean }> =
    outgoingIdx !== null
      ? [
          { idx: outgoingIdx, isIncoming: false },
          { idx: currentIdx, isIncoming: true },
        ]
      : [{ idx: currentIdx, isIncoming: false }];

  return (
    <div
      aria-hidden="true"
      className="no-print backdrop-contain pointer-events-none fixed inset-0 -z-20 h-screen w-screen overflow-hidden bg-[#09090B]"
    >
      {slidesToRender.map(({ idx, isIncoming }) => (
        <img
          key={`clep-slide-${idx}`}
          src={CLEP_GALLERY_SLIDES[idx]}
          alt=""
          decoding="async"
          loading="eager"
          style={{
            opacity: isIncoming ? (incomingVisible ? 1 : 0) : 1,
            transition: `opacity ${CROSSFADE_MS}ms ease-in-out`,
          }}
          className="clep-ken-burns absolute inset-0 h-full w-full object-cover"
        />
      ))}

      {/* Refined Obsidian Ink scrim — clear enough on Login to showcase the class photos, slightly deeper on App for effortless reading */}
      <div
        className={`absolute inset-0 transition-colors duration-500 ${
          scrim === 'login' ? 'bg-[#09090B]/62' : 'bg-[#09090B]/78'
        }`}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 35%, transparent 0%, rgba(9, 9, 11, 0.42) 100%)',
        }}
      />
    </div>
  );
}
