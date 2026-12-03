import { useState } from 'react';
import {
  Calendar,
  Clock,
  FileText,
  Image as ImageIcon,
  MapPin,
  PlusCircle,
  Trash2,
} from 'lucide-react';
import { CLEP_TARGET_HOURS, CLEP_TARGET_MINUTES, type ClepLog, type StudentProfile } from '../types';
import {
  formatDisplayDate,
  formatHoursNumber,
  formatMinutesAsHoursMins,
} from '../lib/time';
import { AnimatedCounter } from './AnimatedCounter';
import type { LightboxImage } from './PhotoLightbox';

interface MyHoursTabProps {
  student: StudentProfile;
  logs: ClepLog[];
  totalMinutes: number;
  totalHours: number;
  onOpenDtr: () => void;
  onJumpToComposer: () => void;
  onDeleteLog: (logId: string) => Promise<void>;
  onInspectPhoto: (image: LightboxImage) => void;
}

export function MyHoursTab({
  student,
  logs,
  totalMinutes,
  totalHours,
  onOpenDtr,
  onJumpToComposer,
  onDeleteLog,
  onInspectPhoto,
}: MyHoursTabProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const exactHours = Math.round((totalMinutes / 60) * 100) / 100;
  const creditedHours = Math.max(exactHours, Number(totalHours || 0));
  const remainingMinutes = Math.max(0, CLEP_TARGET_MINUTES - totalMinutes);

  const handleConfirmDelete = async (logId: string) => {
    setDeletingId(logId);
    try {
      await onDeleteLog(logId);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Compact Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="text-[#FAF9F6]">
          <h1 className="display-tight text-2xl font-extrabold text-[#FAF9F6]">My Hours</h1>
          <p className="text-xs text-[#FAF9F6]/65">
            {student.full_name} · @{student.username}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenDtr}
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#FAF9F6]/25 bg-[#09090B]/85 px-4 py-2 text-xs font-bold text-[#FAF9F6] transition hover:border-[#C69214] hover:text-[#C69214]"
          >
            <FileText className="h-3.5 w-3.5 text-[#C69214]" />
            Print DTR
          </button>
          <button
            type="button"
            onClick={onJumpToComposer}
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#C69214] px-4 py-2 text-xs font-extrabold text-[#09090B] transition hover:bg-[#B38311]"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            Log Duty
          </button>
        </div>
      </div>

      {/* 3 Metric Cards */}
      <div className="grid grid-cols-3 gap-3">
        <div className="ot-card p-4">
          <p className="text-[10px] font-bold tracking-[0.12em] text-[#09090B]/55 uppercase">
            Credited
          </p>
          <p className="mt-1 text-xl font-extrabold text-[#09090B] sm:text-2xl">
            <AnimatedCounter value={creditedHours} decimals={2} />
            <span className="ml-1 text-xs font-semibold text-[#09090B]/45">hrs</span>
          </p>
        </div>
        <div className="ot-card p-4">
          <p className="text-[10px] font-bold tracking-[0.12em] text-[#09090B]/55 uppercase">
            Remaining
          </p>
          <p className="tabular-nums mt-1 text-xl font-extrabold text-[#09090B] sm:text-2xl">
            {remainingMinutes === 0 ? 'Done' : formatMinutesAsHoursMins(remainingMinutes)}
          </p>
        </div>
        <div className="ot-card p-4">
          <p className="text-[10px] font-bold tracking-[0.12em] text-[#09090B]/55 uppercase">
            Target
          </p>
          <p className="tabular-nums mt-1 text-xl font-extrabold text-[#C69214] sm:text-2xl">
            {CLEP_TARGET_HOURS}.00
            <span className="ml-1 text-xs font-semibold text-[#09090B]/45">hrs</span>
          </p>
        </div>
      </div>

      {/* Personal Session Table */}
      <section className="ot-card overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-[#09090B]/8 px-5 py-3.5">
          <h2 className="text-sm font-extrabold text-[#09090B]">Sessions</h2>
          <span className="tabular-nums rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-[#09090B] ring-1 ring-[#09090B]/10">
            {logs.length}
          </span>
        </div>

        {logs.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#09090B] text-[#C69214]">
              <Clock className="h-4 w-4" />
            </span>
            <p className="mt-3 text-sm font-bold text-[#09090B]">No sessions yet.</p>
            <button
              type="button"
              onClick={onJumpToComposer}
              className="mt-3 inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#C69214] px-4 py-1.5 text-xs font-extrabold text-[#09090B] hover:bg-[#B38311]"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              Log First Session
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#09090B]/8 bg-white/70 text-[10px] font-bold tracking-[0.1em] text-[#09090B]/55 uppercase">
                    <th className="py-3 pr-3 pl-5">Date &amp; Time</th>
                    <th className="px-3 py-3">Site</th>
                    <th className="px-3 py-3">Activity</th>
                    <th className="px-3 py-3">Hours</th>
                    <th className="px-3 py-3">Photo</th>
                    <th className="py-3 pr-5 pl-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#09090B]/6">
                  {logs.map((log) => (
                    <tr key={log.id} className="transition hover:bg-white/70">
                      <td className="py-3 pr-3 pl-5 align-top whitespace-nowrap">
                        <p className="tabular-nums font-bold text-[#09090B]">
                          {formatDisplayDate(log.clep_date)}
                        </p>
                        <p className="tabular-nums mt-0.5 text-xs text-[#09090B]/55">
                          {log.time_in} – {log.time_out}
                        </p>
                      </td>
                      <td className="max-w-[220px] px-3 py-3 align-top">
                        <p className="font-semibold text-[#09090B]">{log.place_name}</p>
                        <p className="mt-0.5 line-clamp-2 text-xs text-[#09090B]/55">
                          {log.place_address}
                        </p>
                      </td>
                      <td className="max-w-[240px] px-3 py-3 align-top">
                        <p className="line-clamp-3 text-xs leading-relaxed text-[#09090B]/85">
                          {log.activity}
                        </p>
                      </td>
                      <td className="px-3 py-3 align-top whitespace-nowrap">
                        <span className="tabular-nums inline-flex rounded-full bg-[#C69214] px-2.5 py-0.5 text-xs font-extrabold text-[#09090B]">
                          +{formatHoursNumber(log.exact_hours)} hrs
                        </span>
                        <p className="tabular-nums mt-1 text-[11px] font-medium text-[#09090B]/55">
                          {formatMinutesAsHoursMins(log.exact_minutes)}
                        </p>
                      </td>
                      <td className="px-3 py-3 align-top">
                        {log.photo_url ? (
                          <button
                            type="button"
                            onClick={() =>
                              onInspectPhoto({
                                url: log.photo_url!,
                                title: `${log.place_name} (${formatDisplayDate(log.clep_date)})`,
                                subtitle: `${log.time_in} – ${log.time_out}`,
                              })
                            }
                            className="block h-10 w-10 overflow-hidden rounded-xl border border-[#09090B]/12"
                          >
                            <img
                              src={log.photo_url}
                              alt={log.place_name}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-[#09090B]/30">
                            <ImageIcon className="h-3.5 w-3.5" />—
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-5 pl-3 text-right align-top whitespace-nowrap">
                        {confirmDeleteId === log.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingId === log.id}
                              onClick={() => void handleConfirmDelete(log.id)}
                              className="rounded-full bg-[#09090B] px-3 py-1 text-xs font-bold text-[#C69214]"
                            >
                              {deletingId === log.id ? '…' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-full border border-[#09090B]/15 px-2.5 py-1 text-xs font-semibold text-[#09090B]/65"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(log.id)}
                            aria-label="Delete session"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#09090B]/45 transition hover:bg-[#09090B]/8 hover:text-[#09090B]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="divide-y divide-[#09090B]/8 md:hidden">
              {logs.map((log) => (
                <article key={log.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="tabular-nums flex items-center gap-1.5 text-xs font-bold text-[#09090B]">
                        <Calendar className="h-3.5 w-3.5 text-[#C69214]" />
                        {formatDisplayDate(log.clep_date)}
                      </p>
                      <p className="tabular-nums mt-0.5 text-xs text-[#09090B]/55">
                        {log.time_in} – {log.time_out}
                      </p>
                    </div>
                    <span className="tabular-nums inline-flex rounded-full bg-[#C69214] px-2.5 py-0.5 text-xs font-extrabold text-[#09090B]">
                      +{formatHoursNumber(log.exact_hours)} hrs
                    </span>
                  </div>

                  <div className="mt-2 flex items-start gap-1.5">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C69214]" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#09090B]">{log.place_name}</p>
                      <p className="text-xs text-[#09090B]/55">{log.place_address}</p>
                    </div>
                  </div>

                  <p className="mt-2 rounded-xl bg-white px-3 py-2 text-xs leading-relaxed text-[#09090B]/85">
                    {log.activity}
                  </p>

                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    {log.photo_url ? (
                      <button
                        type="button"
                        onClick={() =>
                          onInspectPhoto({
                            url: log.photo_url!,
                            title: `${log.place_name} (${formatDisplayDate(log.clep_date)})`,
                            subtitle: `${log.time_in} – ${log.time_out}`,
                          })
                        }
                        className="inline-flex items-center gap-2 rounded-full border border-[#09090B]/12 bg-white py-0.5 pr-3 pl-1 text-xs font-bold text-[#09090B]"
                      >
                        <img
                          src={log.photo_url}
                          alt={log.place_name}
                          loading="lazy"
                          className="h-6 w-6 rounded-full object-cover"
                        />
                        <span>Photo</span>
                      </button>
                    ) : (
                      <span className="text-xs text-[#09090B]/35">—</span>
                    )}

                    {confirmDeleteId === log.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={deletingId === log.id}
                          onClick={() => void handleConfirmDelete(log.id)}
                          className="rounded-full bg-[#09090B] px-3 py-1 text-xs font-bold text-[#C69214]"
                        >
                          {deletingId === log.id ? '…' : 'Delete'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-full border border-[#09090B]/15 px-2.5 py-1 text-xs font-semibold text-[#09090B]/65"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(log.id)}
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-[#09090B]/55 hover:bg-[#09090B]/8 hover:text-[#09090B]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
