import { CheckCircle2, Clock3, XCircle } from 'lucide-react';
import type { ActivityCategory, LogStatus, ProgramTrack } from '../types';
import { CATEGORY_LABELS, TRACK_LABELS } from '../types';

export function StatusBadge({ status }: { status: LogStatus }) {
  if (status === 'approved') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/90 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
        <CheckCircle2 className="h-3.5 w-3.5 stroke-[1.75]" />
        Approved
      </span>
    );
  }

  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200/80 bg-rose-50/90 px-2.5 py-0.5 text-xs font-medium text-rose-800">
        <XCircle className="h-3.5 w-3.5 stroke-[1.75]" />
        Rejected
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/90 bg-amber-50/90 px-2.5 py-0.5 text-xs font-medium text-amber-800">
      <Clock3 className="h-3.5 w-3.5 stroke-[1.75]" />
      Pending
    </span>
  );
}

export function TrackBadge({ track }: { track: ProgramTrack }) {
  const styles: Record<ProgramTrack, string> = {
    clep_1: 'border-slate-200/90 bg-slate-100/80 text-slate-700',
    clep_2: 'border-sky-200/90 bg-sky-50/80 text-sky-800',
    ibp_volunteer: 'border-amber-300/70 bg-amber-50/70 text-amber-900',
  };

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium tracking-wide ${styles[track]}`}
    >
      {TRACK_LABELS[track].short}
    </span>
  );
}

export function CategoryTag({ category }: { category: ActivityCategory }) {
  return (
    <span className="inline-flex items-center rounded-md bg-stone-100/90 px-2 py-0.5 text-[11px] font-medium text-stone-700">
      {CATEGORY_LABELS[category]}
    </span>
  );
}
