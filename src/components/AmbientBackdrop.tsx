/**
 * Global full-screen looping motion video mounted once at the App root so it stays
 * continuously visible across Login, Feed, My Hours, Schedule, and /clep-admin-monitor.
 */
export function AmbientBackdrop() {
  return (
    <div aria-hidden="true" className="no-print pointer-events-none">
      {/* Fallback Obsidian gradient behind video */}
      <div className="obsidian-ambient fixed inset-0 -z-30 h-screen w-screen" />

      {/* Full-viewport looping local MP4 */}
      <video
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        src="/bg-motion.mp4"
        className="pointer-events-none fixed inset-0 -z-20 h-screen w-screen object-cover"
      />

      {/* Translucent Obsidian editorial gradient veil */}
      <div className="pointer-events-none fixed inset-0 -z-10 bg-gradient-to-b from-[#09090B]/72 via-[#09090B]/62 to-[#09090B]/80" />
    </div>
  );
}
