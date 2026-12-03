import { useEffect } from 'react';
import { ExternalLink, X } from 'lucide-react';

export interface LightboxImage {
  url: string;
  title: string;
  subtitle?: string;
}

interface PhotoLightboxProps {
  image: LightboxImage | null;
  onClose: () => void;
}

export function PhotoLightbox({ image, onClose }: PhotoLightboxProps) {
  useEffect(() => {
    if (!image) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [image, onClose]);

  if (!image) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={image.title}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#09090B]/92 p-4 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#FAF9F6]/15 bg-[#09090B] shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#FAF9F6]/10 px-4 py-3 text-[#FAF9F6]">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">{image.title}</p>
            {image.subtitle && (
              <p className="tabular-nums truncate text-xs text-[#FAF9F6]/65">{image.subtitle}</p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <a
              href={image.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#C69214]/45 bg-[#C69214]/15 px-3 py-1.5 text-xs font-bold text-[#C69214] transition hover:bg-[#C69214] hover:text-[#09090B]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close photo preview"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#FAF9F6]/15 text-[#FAF9F6] transition hover:bg-[#FAF9F6]/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center overflow-auto bg-[#09090B] p-3">
          <img
            src={image.url}
            alt={image.title}
            className="max-h-[76vh] max-w-full rounded-lg object-contain"
          />
        </div>
      </div>
    </div>
  );
}
