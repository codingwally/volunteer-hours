import { type MouseEvent, type ReactNode, useState } from 'react';

interface SpotlightCardProps {
  children: ReactNode;
  className?: string;
  id?: string;
}

/**
 * High-craft frosted Warm Alabaster card with subtle cursor-tracking Legal Gold
 * border & surface spotlight on desktop hover.
 */
export function SpotlightCard({ children, className = '', id }: SpotlightCardProps) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  return (
    <div
      id={id}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setPos(null)}
      className={`ot-card relative overflow-hidden ${className}`}
    >
      {pos && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 hidden transition-opacity duration-200 md:block"
          style={{
            background: `radial-gradient(340px circle at ${pos.x}px ${pos.y}px, rgba(198, 146, 20, 0.16), transparent 65%)`,
          }}
        />
      )}
      <div className="relative z-10">{children}</div>
    </div>
  );
}
