import { useState } from 'react';

const AMBIENT_VIDEO_PRIMARY = 'https://assets.mixkit.co/videos/50726/50726-720.mp4';
const AMBIENT_VIDEO_SECONDARY = 'https://assets.mixkit.co/videos/45831/45831-720.mp4';

/**
 * Full-bleed GPU-light ambient library/architectural video background layered over
 * an animated Midnight Ink (#0B1120) CSS fallback and sealed with an 80% Midnight Ink
 * gradient scrim so frosted Warm Alabaster (#FAF9F6) cards stay effortless to read.
 */
export function AmbientBackdrop() {
  const [videoReady, setVideoReady] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  return (
    <div
      aria-hidden="true"
      className="ambient-ink-fallback pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#0B1120]"
    >
      {!videoFailed && (
        <video
          autoPlay
          loop
          muted
          playsInline
          preload="metadata"
          onCanPlay={() => setVideoReady(true)}
          onError={() => setVideoFailed(true)}
          className={`h-full w-full scale-105 object-cover transition-opacity duration-1000 ${
            videoReady ? 'opacity-45' : 'opacity-0'
          }`}
        >
          <source src={AMBIENT_VIDEO_PRIMARY} type="video/mp4" />
          <source src={AMBIENT_VIDEO_SECONDARY} type="video/mp4" />
        </video>
      )}

      {/* Rich Midnight Ink (#0B1120/80) scrim + subtle Legal Gold horizon glow */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#0B1120]/85 via-[#0B1120]/78 to-[#0B1120]/90" />
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 75% 40% at 50% 0%, rgba(198, 146, 20, 0.14), transparent 70%)',
        }}
      />
    </div>
  );
}
