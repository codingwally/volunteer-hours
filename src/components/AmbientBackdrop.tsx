import { useState } from 'react';

interface AmbientBackdropProps {
  /** 'fixed' fills viewport (Login/Admin), 'contained' fills a hero banner container */
  mode?: 'fixed' | 'contained';
}

/**
 * Local looping MP4 background video served directly from Cloudflare Pages
 * (`/bg-motion.mp4`, >2.5 MB, zero external blocking) behind an Obsidian Ink
 * `#09090B/82` editorial gradient veil.
 */
export function AmbientBackdrop({ mode = 'fixed' }: AmbientBackdropProps) {
  const [videoReady, setVideoReady] = useState(false);

  return (
    <div
      aria-hidden="true"
      className={`obsidian-ambient pointer-events-none overflow-hidden bg-[#09090B] ${
        mode === 'fixed' ? 'fixed inset-0 -z-10' : 'absolute inset-0 z-0'
      }`}
    >
      <video
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        src="/bg-motion.mp4"
        onCanPlay={() => setVideoReady(true)}
        className={`h-full w-full scale-105 object-cover transition-opacity duration-700 ${
          videoReady ? 'opacity-45' : 'opacity-0'
        }`}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#09090B]/82 via-[#09090B]/78 to-[#09090B]/92" />
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 70% 45% at 50% 0%, rgba(198, 146, 20, 0.14), transparent 72%)',
        }}
      />
    </div>
  );
}
