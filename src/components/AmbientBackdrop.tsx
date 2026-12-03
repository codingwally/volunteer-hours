import { useEffect, useRef } from 'react';

/**
 * Global lag-free full-screen looping background video mounted once at App root.
 * Isolated on its own GPU compositor layer (translateZ(0) + contain: strict) and
 * automatically pauses when the browser tab is hidden to eliminate background CPU/GPU drain.
 */
export function AmbientBackdrop() {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      video.pause();
      return;
    }

    const syncPlayback = () => {
      if (document.hidden) {
        video.pause();
      } else {
        const playPromise = video.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            // Autoplay may wait for first gesture on strict mobile power-saving modes
          });
        }
      }
    };

    syncPlayback();
    document.addEventListener('visibilitychange', syncPlayback);
    return () => {
      document.removeEventListener('visibilitychange', syncPlayback);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="no-print backdrop-contain pointer-events-none fixed inset-0 -z-20 h-full w-full overflow-hidden bg-[#09090B]"
    >
      {/* Full-bleed hardware-accelerated looping local MP4 */}
      <video
        ref={videoRef}
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        disablePictureInPicture
        src="/bg-motion.mp4"
        style={{ transform: 'translateZ(0)', willChange: 'transform' }}
        className="pointer-events-none fixed inset-0 -z-20 h-full w-full object-cover"
      />

      {/* Translucent Obsidian editorial gradient scrim */}
      <div className="pointer-events-none fixed inset-0 -z-10 bg-gradient-to-b from-[#09090B]/72 via-[#09090B]/62 to-[#09090B]/80" />
    </div>
  );
}
