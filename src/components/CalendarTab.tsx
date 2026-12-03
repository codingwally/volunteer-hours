import { type FormEvent, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  MapPin,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { createPlannedShift, deletePlannedShift } from '../lib/api';
import {
  calculateExactDuration,
  formatDisplayDate,
  formatHoursNumber,
  formatTimeParts,
  getManilaTodayIso,
  pad2,
} from '../lib/time';
import type {
  ClepLog,
  PlannedShift,
  PrefillShiftPayload,
  StudentProfile,
  TimeParts,
} from '../types';
import { ExactTimePicker } from './ExactTimePicker';
import { PlaceAutosuggest } from './PlaceAutosuggest';

interface CalendarTabProps {
  student: StudentProfile;
  shifts: PlannedShift[];
  ownLogs: ClepLog[];
  onShiftsChange: (nextShifts: PlannedShift[]) => void;
  onLogShiftPrefill: (payload: PrefillShiftPayload) => void;
  onToast: (message: string) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function CalendarTab({
  student,
  shifts,
  ownLogs,
  onShiftsChange,
  onLogShiftPrefill,
  onToast,
}: CalendarTabProps) {
  const todayIso = getManilaTodayIso();
  const [calYear, setCalYear] = useState(() => Number(todayIso.slice(0, 4)));
  const [calMonth, setCalMonth] = useState(() => Number(todayIso.slice(5, 7)) - 1);
  const [selectedDayIso, setSelectedDayIso] = useState<string>(todayIso);
  const [modalOpen, setModalOpen] = useState(false);

  // Add Shift Form
  const [shiftDate, setShiftDate] = useState<string>(todayIso);
  const [timeIn, setTimeIn] = useState<TimeParts>({ hour: 8, minute: 0, period: 'AM' });
  const [timeOut, setTimeOut] = useState<TimeParts>({ hour: 12, minute: 0, period: 'PM' });
  const [placeName, setPlaceName] = useState('');
  const [placeAddress, setPlaceAddress] = useState('');
  const [plannedActivity, setPlannedActivity] = useState('');
  const [savingShift, setSavingShift] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const duration = useMemo(() => calculateExactDuration(timeIn, timeOut), [timeIn, timeOut]);

  const openModalForDate = (isoDate: string) => {
    setShiftDate(isoDate);
    setFormError(null);
    setModalOpen(true);
  };

  const triggerLogPrefill = (shift: PlannedShift) => {
    onLogShiftPrefill({
      shiftId: shift.id,
      date: shift.shift_date,
      timeIn: shift.time_in,
      timeOut: shift.time_out,
      placeName: shift.place_name,
      placeAddress: shift.place_address,
      activity: shift.planned_activity,
    });
  };

  const handleDeleteShift = async (shiftId: string) => {
    const previous = shifts;
    onShiftsChange(shifts.filter((s) => s.id !== shiftId));
    try {
      await deletePlannedShift(student.id, shiftId);
      onToast('Scheduled shift removed.');
    } catch (err) {
      onShiftsChange(previous);
      onToast(err instanceof Error ? err.message : 'Could not delete shift.');
    }
  };

  const handleCreateShift = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!duration.valid) {
      setFormError(duration.error || 'Time Out must be later than Time In.');
      return;
    }
    if (placeName.trim().length < 2 || placeAddress.trim().length < 2) {
      setFormError('Please select or enter the legal aid site and address.');
      return;
    }
    if (plannedActivity.trim().length < 2) {
      setFormError('Please enter your planned legal aid duty.');
      return;
    }

    setSavingShift(true);
    try {
      const created = await createPlannedShift({
        studentId: student.id,
        shiftDate,
        timeIn: formatTimeParts(timeIn),
        timeOut: formatTimeParts(timeOut),
        placeName,
        placeAddress,
        plannedActivity,
        stage: 'upcoming',
      });
      onShiftsChange([...shifts, created].sort((a, b) => a.shift_date.localeCompare(b.shift_date)));
      setSelectedDayIso(created.shift_date);
      setPlaceName('');
      setPlaceAddress('');
      setPlannedActivity('');
      setModalOpen(false);
      onToast('CLEP shift scheduled on your calendar.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not create shift.');
    } finally {
      setSavingShift(false);
    }
  };

  const calendarData = useMemo(() => {
    const firstDay = new Date(Date.UTC(calYear, calMonth, 1));
    const startWeekday = firstDay.getUTCDay();
    const daysInMonth = new Date(Date.UTC(calYear, calMonth + 1, 0)).getUTCDate();
    const cells: Array<{ iso: string | null; dayNum: number | null }> = [];

    for (let i = 0; i < startWeekday; i += 1) {
      cells.push({ iso: null, dayNum: null });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push({
        iso: `${calYear}-${pad2(calMonth + 1)}-${pad2(day)}`,
        dayNum: day,
      });
    }
    const monthLabel = new Intl.DateTimeFormat('en-US', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(firstDay);

    return { cells, monthLabel };
  }, [calYear, calMonth]);

  const shiftsByDate = useMemo(() => {
    const map = new Map<string, PlannedShift[]>();
    for (const s of shifts) {
      const list = map.get(s.shift_date) ?? [];
      list.push(s);
      map.set(s.shift_date, list);
    }
    return map;
  }, [shifts]);

  const logsByDate = useMemo(() => {
    const map = new Map<string, ClepLog[]>();
    for (const l of ownLogs) {
      const list = map.get(l.clep_date) ?? [];
      list.push(l);
      map.set(l.clep_date, list);
    }
    return map;
  }, [ownLogs]);

  const upcomingShifts = useMemo(
    () => [...shifts].sort((a, b) => a.shift_date.localeCompare(b.shift_date)),
    [shifts],
  );

  const stepMonth = (delta: number) => {
    const d = new Date(Date.UTC(calYear, calMonth + delta, 1));
    setCalYear(d.getUTCFullYear());
    setCalMonth(d.getUTCMonth());
  };

  const selectedDayShifts = shiftsByDate.get(selectedDayIso) ?? [];
  const selectedDayLogs = logsByDate.get(selectedDayIso) ?? [];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 240, damping: 24 }}
      className="space-y-6"
    >
      {/* Header over full-screen video */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="text-[#FAF9F6]">
          <p className="text-[11px] font-bold tracking-[0.14em] text-[#C69214] uppercase">
            Philippine Law School · Monthly Planner
          </p>
          <h1 className="display-tight mt-1 text-2xl font-extrabold text-[#FAF9F6] sm:text-3xl">
            CLEP Schedule
          </h1>
          <p className="mt-0.5 text-xs text-[#FAF9F6]/70 sm:text-sm">
            Plan upcoming legal aid duties and tap{' '}
            <strong className="text-[#C69214]">Log This Shift</strong> to pre-fill your Feed post in
            one tap.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openModalForDate(selectedDayIso)}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-full bg-[#C69214] px-5 py-2.5 text-xs font-extrabold text-[#09090B] shadow-md transition hover:bg-[#B38311]"
        >
          <Plus className="h-4 w-4" />
          Schedule Shift
        </button>
      </div>

      {/* Monthly Calendar + Day Agenda */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section className="ot-card p-4 sm:p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="font-editorial text-xl font-bold text-[#09090B]">
              {calendarData.monthLabel}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => stepMonth(-1)}
                aria-label="Previous month"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#09090B]/12 text-[#09090B] hover:bg-[#FAF9F6]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setCalYear(Number(todayIso.slice(0, 4)));
                  setCalMonth(Number(todayIso.slice(5, 7)) - 1);
                  setSelectedDayIso(todayIso);
                }}
                className="rounded-full border border-[#09090B]/12 px-3 py-1.5 text-xs font-bold text-[#09090B] hover:bg-[#FAF9F6]"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => stepMonth(1)}
                aria-label="Next month"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#09090B]/12 text-[#09090B] hover:bg-[#FAF9F6]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-[#09090B]/45">
            {WEEKDAYS.map((day) => (
              <div key={day} className="py-1.5">
                {day}
              </div>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1.5">
            {calendarData.cells.map((cell, idx) => {
              if (!cell.iso || cell.dayNum === null) {
                return <div key={`empty-${idx}`} className="h-14 rounded-xl bg-[#FAF9F6] sm:h-16" />;
              }
              const dayShifts = shiftsByDate.get(cell.iso) ?? [];
              const dayLogs = logsByDate.get(cell.iso) ?? [];
              const isToday = cell.iso === todayIso;
              const isSelected = cell.iso === selectedDayIso;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDayIso(cell.iso!)}
                  className={`flex h-14 flex-col items-start justify-between rounded-xl border p-1.5 text-left transition sm:h-16 sm:p-2 ${
                    isSelected
                      ? 'border-[#09090B] bg-[#09090B] text-[#FAF9F6]'
                      : isToday
                        ? 'border-[#C69214] bg-[#C69214]/12 text-[#09090B]'
                        : 'border-[#09090B]/8 bg-white text-[#09090B] hover:border-[#C69214]'
                  }`}
                >
                  <span
                    className={`tabular-nums text-xs font-bold ${
                      isSelected ? 'text-[#C69214]' : 'text-[#09090B]'
                    }`}
                  >
                    {cell.dayNum}
                  </span>

                  <div className="flex flex-wrap gap-1">
                    {dayShifts.slice(0, 3).map((s) => (
                      <span
                        key={s.id}
                        className="h-2 w-2 rounded-full bg-[#C69214]"
                        title={`Planned: ${s.place_name}`}
                      />
                    ))}
                    {dayLogs.slice(0, 2).map((l) => (
                      <span
                        key={l.id}
                        className={`h-2 w-2 rounded-sm ${
                          isSelected ? 'bg-[#FAF9F6]' : 'bg-[#09090B]'
                        }`}
                        title={`Logged: ${formatHoursNumber(l.exact_hours)} hrs`}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[#09090B]/8 pt-3 text-[11px] font-semibold text-[#09090B]/55">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#C69214]" /> Planned Shift
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#09090B]" /> Credited Session
            </span>
          </div>
        </section>

        {/* Selected Day Panel */}
        <aside className="ot-card flex flex-col justify-between p-5 sm:p-6 lg:col-span-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#09090B]/8 pb-3">
              <div>
                <p className="text-[10px] font-bold tracking-[0.12em] text-[#C69214] uppercase">
                  Selected Date
                </p>
                <h3 className="font-editorial text-lg font-bold text-[#09090B]">
                  {formatDisplayDate(selectedDayIso)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => openModalForDate(selectedDayIso)}
                className="inline-flex items-center gap-1 rounded-full bg-[#09090B] px-3 py-1.5 text-xs font-bold text-[#C69214]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>

            {selectedDayShifts.length === 0 && selectedDayLogs.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#09090B]/15 bg-[#FAF9F6] p-6 text-center">
                <CalendarIcon className="mx-auto h-6 w-6 text-[#09090B]/30" />
                <p className="mt-2 text-xs font-medium text-[#09090B]/55">
                  No CLEP shifts scheduled or logged on this date.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {selectedDayShifts.map((shift) => (
                  <div
                    key={shift.id}
                    className="rounded-2xl border border-[#C69214]/45 bg-[#FAF9F6] p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="tabular-nums inline-flex items-center gap-1 text-xs font-bold text-[#09090B]">
                        <Clock className="h-3.5 w-3.5 text-[#C69214]" />
                        {shift.time_in} – {shift.time_out}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleDeleteShift(shift.id)}
                        aria-label="Delete shift"
                        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[#09090B]/40 hover:bg-[#09090B]/10 hover:text-[#09090B]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-1.5 text-sm font-bold text-[#09090B]">{shift.place_name}</p>
                    <p className="mt-0.5 text-xs text-[#09090B]/60">{shift.planned_activity}</p>
                    <button
                      type="button"
                      onClick={() => triggerLogPrefill(shift)}
                      className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#C69214] px-3 py-2 text-xs font-extrabold text-[#09090B] transition hover:bg-[#B38311]"
                    >
                      Log This Shift
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}

                {selectedDayLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-2xl border border-[#09090B]/10 bg-[#FAF9F6] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="tabular-nums text-xs font-bold text-[#09090B]/60">
                        {log.time_in} – {log.time_out}
                      </span>
                      <span className="tabular-nums rounded-full bg-[#09090B] px-2.5 py-0.5 text-[10px] font-bold text-[#C69214]">
                        +{formatHoursNumber(log.exact_hours)} hrs
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-bold text-[#09090B]">{log.place_name}</p>
                    <p className="mt-0.5 text-xs text-[#09090B]/60">{log.activity}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Upcoming Shifts List */}
      <section className="ot-card overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-[#09090B]/8 px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-base font-extrabold text-[#09090B]">Upcoming Shifts</h2>
            <p className="text-xs text-[#09090B]/55">
              Tap &ldquo;Log This Shift&rdquo; on any shift to open the pre-filled Feed composer
            </p>
          </div>
          <span className="tabular-nums rounded-full bg-[#FAF9F6] px-3 py-1 text-xs font-bold text-[#09090B] ring-1 ring-[#09090B]/10">
            {upcomingShifts.length} {upcomingShifts.length === 1 ? 'Shift' : 'Shifts'}
          </span>
        </div>

        {upcomingShifts.length === 0 ? (
          <div className="px-6 py-10 text-center text-xs text-[#09090B]/55">
            No upcoming shifts yet. Click <strong>Schedule Shift</strong> to plan your next PLS
            Legal Aid Clinic, IBP NCLA, Pasay/Manila court, or PAO duty.
          </div>
        ) : (
          <div className="divide-y divide-[#09090B]/8">
            {upcomingShifts.map((shift) => (
              <div
                key={shift.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                    <span className="tabular-nums font-extrabold text-[#09090B]">
                      {formatDisplayDate(shift.shift_date)}
                    </span>
                    <span className="tabular-nums inline-flex items-center gap-1 font-semibold text-[#09090B]/60">
                      <Clock className="h-3.5 w-3.5 text-[#C69214]" />
                      {shift.time_in} – {shift.time_out}
                    </span>
                  </div>
                  <p className="flex items-start gap-1.5 text-sm font-bold text-[#09090B]">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C69214]" />
                    <span>{shift.place_name}</span>
                  </p>
                  <p className="pl-5 text-xs text-[#09090B]/60">{shift.planned_activity}</p>
                </div>

                <div className="flex shrink-0 items-center gap-2 pl-5 sm:pl-0">
                  <button
                    type="button"
                    onClick={() => triggerLogPrefill(shift)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#C69214] px-4 py-2 text-xs font-extrabold text-[#09090B] transition hover:bg-[#B38311]"
                  >
                    Log This Shift
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteShift(shift.id)}
                    aria-label="Remove scheduled shift"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#09090B]/12 text-[#09090B]/50 hover:bg-[#09090B]/8 hover:text-[#09090B]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Schedule New Shift Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Schedule CLEP Shift"
          onClick={() => setModalOpen(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#09090B]/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-[#09090B]/12 bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6"
          >
            <div className="mb-4 flex items-center justify-between border-b border-[#09090B]/8 pb-3">
              <div>
                <h2 className="font-editorial text-xl font-bold text-[#09090B]">
                  Schedule a CLEP Shift
                </h2>
                <p className="text-xs text-[#09090B]/55">
                  Add an upcoming clinic, IBP NCLA, PAO, or court duty
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close shift modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#09090B]/12 text-[#09090B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateShift} className="space-y-4">
              <div>
                <label
                  htmlFor="shift-date"
                  className="mb-1.5 block text-[11px] font-bold tracking-[0.08em] text-[#09090B] uppercase"
                >
                  Shift Date
                </label>
                <input
                  id="shift-date"
                  type="date"
                  required
                  value={shiftDate}
                  onChange={(e) => setShiftDate(e.target.value)}
                  className="ot-input tabular-nums min-h-[44px] px-3.5 py-2 text-sm font-bold"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <ExactTimePicker
                  idPrefix="shift-in"
                  label="Planned Time In"
                  value={timeIn}
                  onChange={setTimeIn}
                />
                <ExactTimePicker
                  idPrefix="shift-out"
                  label="Planned Time Out"
                  value={timeOut}
                  onChange={setTimeOut}
                />
              </div>

              <PlaceAutosuggest
                idPrefix="shift"
                placeName={placeName}
                placeAddress={placeAddress}
                onChangePlaceName={setPlaceName}
                onChangePlaceAddress={setPlaceAddress}
              />

              <div>
                <label
                  htmlFor="shift-activity"
                  className="mb-1.5 block text-[11px] font-bold tracking-[0.08em] text-[#09090B] uppercase"
                >
                  Planned Legal Aid Duty
                </label>
                <textarea
                  id="shift-activity"
                  required
                  rows={2}
                  value={plannedActivity}
                  onChange={(e) => setPlannedActivity(e.target.value)}
                  placeholder="e.g., Client intake & affidavit preparation at IBP NCLA / PLS Legal Aid Clinic"
                  className="ot-input px-3.5 py-2.5 text-sm"
                />
              </div>

              {formError && (
                <p className="rounded-xl border border-[#C69214] bg-[#09090B] px-3.5 py-2 text-xs font-semibold text-[#FAF9F6]">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-full border border-[#09090B]/15 px-4 py-2 text-xs font-bold text-[#09090B]/65 hover:text-[#09090B]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingShift}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#09090B] px-5 py-2 text-xs font-extrabold text-[#FAF9F6] hover:bg-[#1A1A1F] disabled:opacity-60"
                >
                  {savingShift ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C69214]" />
                      Saving…
                    </>
                  ) : (
                    'Save Shift'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </motion.div>
  );
}
