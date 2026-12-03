import { motion } from 'framer-motion';
import { Scale } from 'lucide-react';
import type { LightboxImage } from './PhotoLightbox';

const IBP_NCLA_PHOTOS: ReadonlyArray<{
  src: string;
  title: string;
  caption: string;
}> = [
  {
    src: '/ibp-ncla/ibp-1.jpg',
    title: 'Lawyer of the Day Initiative (LODI)',
    caption: 'IBP National Center for Legal Aid — One-on-one indigent client consultation',
  },
  {
    src: '/ibp-ncla/ibp-2.jpg',
    title: 'Idulog Mo Kay Atorni Outreach',
    caption: 'IBP NCLA legal aid clinics connecting volunteer practitioners with communities',
  },
  {
    src: '/ibp-ncla/ibp-3.jpg',
    title: 'CLEP Orientation at IBP-NCLA',
    caption: 'Law student practitioners briefed at the IBP National Center for Legal Aid',
  },
  {
    src: '/ibp-ncla/ibp-4.jpg',
    title: 'IBP Legal Aid Delegation',
    caption: 'Integrated Bar of the Philippines National Center for Legal Aid mission team',
  },
  {
    src: '/ibp-ncla/ibp-5.jpg',
    title: 'Legal Aid Consultation Desk',
    caption: 'Pro bono intake and legal counseling desk in action',
  },
];

interface IbpShowcaseStripProps {
  variant?: 'hero' | 'feed';
  onInspectPhoto?: (image: LightboxImage) => void;
}

export function IbpShowcaseStrip({
  variant = 'feed',
  onInspectPhoto,
}: IbpShowcaseStripProps) {
  if (variant === 'hero') {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.12em] text-[#C69214] uppercase">
            <Scale className="h-3.5 w-3.5" />
            PLS × IBP National Center for Legal Aid
          </span>
          <span className="text-[11px] font-medium text-[#FAF9F6]/50">Official Field Photos</span>
        </div>

        <div className="grid grid-cols-5 gap-2">
          {IBP_NCLA_PHOTOS.map((photo, idx) => (
            <motion.div
              key={photo.src}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 * idx, type: 'spring', stiffness: 260, damping: 24 }}
              className={`group relative overflow-hidden rounded-xl border border-[#FAF9F6]/15 bg-[#09090B] ${
                idx < 2 ? 'col-span-5 h-32 sm:col-span-2 sm:h-36' : 'col-span-5 h-24 sm:col-span-1 sm:h-36'
              } ${idx >= 2 ? 'hidden sm:block' : idx === 1 ? 'hidden sm:block' : ''}`}
            >
              <img
                src={photo.src}
                alt={photo.title}
                loading="lazy"
                className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#09090B]/85 via-[#09090B]/15 to-transparent" />
              <div className="absolute right-2.5 bottom-2 left-2.5">
                <p className="truncate text-[11px] font-bold text-[#FAF9F6]">{photo.title}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
      {IBP_NCLA_PHOTOS.map((photo) => (
        <button
          key={photo.src}
          type="button"
          onClick={() =>
            onInspectPhoto?.({
              url: photo.src,
              title: photo.title,
              subtitle: photo.caption,
            })
          }
          className="group relative h-24 w-40 shrink-0 overflow-hidden rounded-xl border border-[#FAF9F6]/15 bg-[#09090B] text-left transition hover:border-[#C69214] sm:h-28 sm:w-48"
        >
          <img
            src={photo.src}
            alt={photo.title}
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#09090B]/90 via-[#09090B]/20 to-transparent" />
          <div className="absolute right-2.5 bottom-2 left-2.5">
            <p className="truncate text-[11px] font-bold text-[#FAF9F6]">{photo.title}</p>
          </div>
        </button>
      ))}
    </div>
  );
}
