import { useEffect, useMemo } from 'react';
import { Printer, Scale, X } from 'lucide-react';
import { CLEP_TARGET_HOURS, type ClepLog, type StudentProfile } from '../types';
import {
  formatDisplayDate,
  formatHoursNumber,
  formatMinutesAsHoursMins,
  getManilaTimestampNow,
} from '../lib/time';

interface OfficialDtrModalProps {
  open: boolean;
  student: StudentProfile;
  logs: ClepLog[];
  totalMinutes: number;
  totalHours: number;
  onClose: () => void;
}

export function OfficialDtrModal({
  open,
  student,
  logs,
  totalMinutes,
  totalHours,
  onClose,
}: OfficialDtrModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const chronologicalLogs = useMemo(
    () =>
      [...logs].sort(
        (a, b) =>
          a.clep_date.localeCompare(b.clep_date) || a.created_at.localeCompare(b.created_at),
      ),
    [logs],
  );

  if (!open) return null;

  const exactHours = Math.round((totalMinutes / 60) * 100) / 100;
  const creditedHours = Math.max(exactHours, Number(totalHours || 0));
  const isCompleted = creditedHours >= CLEP_TARGET_HOURS || totalMinutes >= 3600;
  const generatedAt = getManilaTimestampNow();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Official CLEP / IBP-LODI Daily Time Record"
      onClick={onClose}
      className="dtr-print-overlay fixed inset-0 z-50 flex items-center justify-center bg-[#09090B]/85 p-3 backdrop-blur-md sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="dtr-print-sheet flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-white/25 bg-[#FAF9F6] text-[#09090B] shadow-2xl"
      >
        {/* Modal Toolbar (Hidden when printing) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[#09090B]/10 bg-[#09090B] px-5 py-3.5 text-[#FAF9F6]">
          <div className="flex items-center gap-2.5">
            <Scale className="h-4.5 w-4.5 text-[#C69214]" />
            <span className="text-xs font-bold tracking-wide uppercase">
              Official CLEP / IBP-LODI Daily Time Record (DTR)
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#C69214] px-4 py-1.5 text-xs font-extrabold text-[#09090B] transition hover:bg-[#B38311]"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Save as PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close DTR preview"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#FAF9F6]/20 text-[#FAF9F6] hover:bg-[#FAF9F6]/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Printable Official Document Body */}
        <div className="flex-1 overflow-y-auto bg-white p-6 sm:p-10">
          {/* Formal Institutional Header */}
          <div className="border-b-2 border-[#09090B] pb-5 text-center">
            <p className="text-[11px] font-extrabold tracking-[0.2em] text-[#C69214] uppercase">
              Philippine Law School (PLS)
            </p>
            <h1 className="font-editorial mt-1 text-2xl font-bold text-[#09090B] sm:text-3xl">
              Clinical Legal Education Program (CLEP)
            </h1>
            <p className="mt-0.5 text-xs font-bold tracking-[0.12em] text-[#09090B]/70 uppercase">
              IBP Lawyer of the Day Initiative (LODI) · Official Daily Time Record (DTR)
            </p>
          </div>

          {/* Student & Summary Metadata Block */}
          <div className="mt-5 grid gap-3 rounded-xl border border-[#09090B]/15 bg-[#FAF9F6] p-4 sm:grid-cols-2">
            <div className="space-y-1 text-xs">
              <p>
                <span className="font-bold text-[#09090B]/60 uppercase">Law Student Practitioner:</span>{' '}
                <strong className="text-sm text-[#09090B]">{student.full_name}</strong>
              </p>
              <p>
                <span className="font-bold text-[#09090B]/60 uppercase">Account Handle:</span>{' '}
                <span className="font-semibold text-[#09090B]">@{student.username}</span>
              </p>
              <p>
                <span className="font-bold text-[#09090B]/60 uppercase">Date Generated:</span>{' '}
                <span className="tabular-nums font-medium text-[#09090B]">{generatedAt}</span>
              </p>
            </div>

            <div className="space-y-1 text-xs sm:text-right">
              <p>
                <span className="font-bold text-[#09090B]/60 uppercase">Total Credited Hours:</span>{' '}
                <strong className="tabular-nums text-base font-extrabold text-[#09090B]">
                  {formatHoursNumber(creditedHours)} / {CLEP_TARGET_HOURS}.00 hrs
                </strong>
              </p>
              <p>
                <span className="font-bold text-[#09090B]/60 uppercase">Exact Rendered Time:</span>{' '}
                <span className="tabular-nums font-semibold text-[#09090B]">
                  {formatMinutesAsHoursMins(totalMinutes)} ({chronologicalLogs.length}{' '}
                  {chronologicalLogs.length === 1 ? 'session' : 'sessions'})
                </span>
              </p>
              <p>
                <span className="font-bold text-[#09090B]/60 uppercase">Requirement Status:</span>{' '}
                <span className="inline-flex rounded-full border border-[#09090B] px-2 py-0.5 text-[10px] font-extrabold uppercase">
                  {isCompleted ? 'Completed (60+ Hours Met)' : 'In Progress'}
                </span>
              </p>
            </div>
          </div>

          {/* Chronological Table of All Logged Shifts */}
          <div className="mt-6">
            <table className="w-full border-collapse border border-[#09090B]/25 text-left text-xs">
              <thead>
                <tr className="bg-[#09090B] text-[10px] font-bold tracking-wider text-[#FAF9F6] uppercase">
                  <th className="border border-[#09090B]/25 px-3 py-2.5">Date</th>
                  <th className="border border-[#09090B]/25 px-3 py-2.5">Venue &amp; Address</th>
                  <th className="border border-[#09090B]/25 px-3 py-2.5">Time In</th>
                  <th className="border border-[#09090B]/25 px-3 py-2.5">Time Out</th>
                  <th className="border border-[#09090B]/25 px-3 py-2.5 text-right">Exact Hours</th>
                  <th className="border border-[#09090B]/25 px-3 py-2.5">Activity Rendered</th>
                </tr>
              </thead>
              <tbody>
                {chronologicalLogs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="border border-[#09090B]/20 px-4 py-8 text-center text-[#09090B]/60"
                    >
                      No CLEP sessions have been logged yet.
                    </td>
                  </tr>
                ) : (
                  chronologicalLogs.map((log, index) => (
                    <tr key={log.id} className={index % 2 === 1 ? 'bg-[#FAF9F6]' : 'bg-white'}>
                      <td className="tabular-nums border border-[#09090B]/15 px-3 py-2 align-top whitespace-nowrap font-bold">
                        {formatDisplayDate(log.clep_date)}
                      </td>
                      <td className="border border-[#09090B]/15 px-3 py-2 align-top">
                        <p className="font-bold text-[#09090B]">{log.place_name}</p>
                        <p className="text-[11px] text-[#09090B]/65">{log.place_address}</p>
                      </td>
                      <td className="tabular-nums border border-[#09090B]/15 px-3 py-2 align-top whitespace-nowrap">
                        {log.time_in}
                      </td>
                      <td className="tabular-nums border border-[#09090B]/15 px-3 py-2 align-top whitespace-nowrap">
                        {log.time_out}
                      </td>
                      <td className="tabular-nums border border-[#09090B]/15 px-3 py-2 text-right align-top whitespace-nowrap font-bold">
                        {formatHoursNumber(log.exact_hours)} hrs
                        <span className="block text-[10px] font-normal text-[#09090B]/60">
                          {formatMinutesAsHoursMins(log.exact_minutes)}
                        </span>
                      </td>
                      <td className="border border-[#09090B]/15 px-3 py-2 align-top leading-relaxed">
                        {log.activity}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {chronologicalLogs.length > 0 && (
                <tfoot>
                  <tr className="bg-[#FAF9F6] font-extrabold">
                    <td
                      colSpan={4}
                      className="border border-[#09090B]/25 px-3 py-2.5 text-right text-[11px] uppercase"
                    >
                      Total Credited CLEP / IBP-LODI Hours
                    </td>
                    <td className="tabular-nums border border-[#09090B]/25 px-3 py-2.5 text-right text-sm">
                      {formatHoursNumber(creditedHours)} hrs
                    </td>
                    <td className="tabular-nums border border-[#09090B]/25 px-3 py-2.5 text-[11px] font-semibold">
                      {formatMinutesAsHoursMins(totalMinutes)} total
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          {/* Certification Statement & Formal Signature Blocks */}
          <p className="mt-6 text-[11px] leading-relaxed text-[#09090B]/75">
            <strong>CERTIFICATION:</strong> I hereby certify upon my honor as a Law Student
            Practitioner under Rule 138-A of the Revised Rules of Court that the entries recorded
            above represent true, accurate, and actual legal aid service rendered in compliance
            with the Philippine Law School (PLS) Clinical Legal Education Program and IBP Legal Aid
            guidelines.
          </p>

          <div className="mt-12 grid gap-10 sm:grid-cols-2">
            <div className="text-center">
              <div className="mx-auto w-4/5 border-b border-[#09090B]" />
              <p className="mt-2 text-xs font-extrabold text-[#09090B] uppercase">
                {student.full_name}
              </p>
              <p className="text-[11px] font-semibold text-[#09090B]/65">
                Law Student Practitioner (@{student.username})
              </p>
              <p className="mt-1 text-[10px] text-[#09090B]/50">Signature over Printed Name &amp; Date</p>
            </div>

            <div className="text-center">
              <div className="mx-auto w-4/5 border-b border-[#09090B]" />
              <p className="mt-2 text-xs font-extrabold text-[#09090B] uppercase">
                Supervising Lawyer
              </p>
              <p className="text-[11px] font-semibold text-[#09090B]/65">
                PLS CLEP Supervising Lawyer / IBP-LODI Coordinator
              </p>
              <p className="mt-1 text-[10px] text-[#09090B]/50">
                Signature over Printed Name, Roll No. &amp; Date
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
