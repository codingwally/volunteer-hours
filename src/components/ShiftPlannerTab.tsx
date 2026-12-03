import { type DragEvent, type FormEvent, useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  GripVertical,
  LayoutGrid,
  Loader2,
  MapPin,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { createPlannedShift, deletePlannedShift, movePlannedShiftStage } from '../lib/api';
import {
  calculateExactDuration,
  formatDisplayDate,
  formatTimeParts,
  getManilaTodayIso,
  pad2,
} from '../lib/time';
import type {
  ClepLog,
  PlannedShift,
  PlannedShiftStage,
  PrefillShiftPayload,
  StudentProfile,
  TimeParts,
} from '../types';
import { ExactTimePicker } from './ExactTimePicker';
import { PlaceAutosuggest } from './PlaceAutosuggest';

interface ShiftPlannerTabProps {
  student: StudentProfile;
  shifts: PlannedShift[];
  ownLogs: ClepLog[];
  onShiftsChange: (nextShifts: PlannedShift[]) => void;
  onLogShiftPrefill: (payload: PrefillShiftPayload) => void;
  onToast: (message: string) => void;
}

const COLUMNS: ReadonlyArray<{
  stage: PlannedShiftStage;
  title: string;
  color: string;
  bgTint: string;
  hint: string;
}> = [
  {
    stage: 'upcoming',
    title: 'Upcoming',
    color: '#0073EA',
    bgTint: '#EEF6FF',
    hint: 'Scheduled CLEP shifts ahead',
  },
  {
    stage: 'in_progress',
    title: 'In Progress',
    color: '#FDAB3D',
    bgTint: '#FFF6E8',
    hint: 'On-duty today at clinic or court',
  },
  {
    stage: 'completed',
    title: 'Completed',
    color: '#00C875',
    bgTint: '#E9FBF3',
    hint: 'Drop a card here to pre-fill Log Hours!',
  },
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function ShiftPlannerTab({
  student,
  shifts,
  ownLogs,
  onShiftsChange,
  onLogShiftPrefill,
  onToast,
}: ShiftPlannerTabProps) {
  const [viewMode, setViewMode] = useState<'board' | 'calendar'>('board');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTargetStage, setDropTargetStage] = useState<PlannedShiftStage | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Calendar state
  const todayIso = getManilaTodayIso();
  const [calYear, setCalYear] = useState(() => Number(todayIso.slice(0, 4)));
  const [calMonth, setCalMonth] = useState(() => Number(todayIso.slice(5, 7)) - 1); // 0-indexed
  const [selectedDayIso, setSelectedDayIso] = useState<string>(todayIso);

  // Add Shift form state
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

  const handleStageTransition = async (shift: PlannedShift, nextStage: PlannedShiftStage) => {
    const previous = shifts;
    const optimistic = shifts.map((s) => (s.id === shift.id ? { ...s, stage: nextStage } : s));
    onShiftsChange(optimistic);

    try {
      await movePlannedShiftStage(student.id, shift.id, nextStage);
      if (nextStage === 'completed') {
        onToast('Shift moved to Completed — pre-filling Log Volunteer Hours!');
        triggerLogPrefill({ ...shift, stage: 'completed' });
      }
    } catch (err) {
      onShiftsChange(previous);
      onToast(err instanceof Error ? err.message : 'Could not move shift.');
    }
  };

  const handleDeleteShift = async (shiftId: string) => {
    const previous = shifts;
    onShiftsChange(shifts.filter((s) => s.id !== shiftId));
    try {
      await deletePlannedShift(student.id, shiftId);
      onToast('Planned shift removed.');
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
      setFormError('Please select or type the CLEP site and address.');
      return;
    }
    if (plannedActivity.trim().length < 2) {
      setFormError('Please enter your planned legal aid task.');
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
      setPlaceName('');
      setPlaceAddress('');
      setPlannedActivity('');
      setModalOpen(false);
      onToast('CLEP shift added to your planner.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not create shift.');
    } finally {
      setSavingShift(false);
    }
  };

  const handleDragStart = (e: DragEvent<HTMLElement>, shiftId: string) => {
    setDraggedId(shiftId);
    e.dataTransfer.setData('text/plain', shiftId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDropOnColumn = (e: DragEvent<HTMLElement>, stage: PlannedShiftStage) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || draggedId;
    setDraggedId(null);
    setDropTargetStage(null);
    if (!id) return;
    const shift = shifts.find((s) => s.id === id);
    if (!shift) return;
    if (shift.stage === stage) {
      if (stage === 'completed') triggerLogPrefill(shift);
      return;
    }
    void handleStageTransition(shift, stage);
  };

  // Monthly calendar cells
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

  const stepMonth = (delta: number) => {
    const d = new Date(Date.UTC(calYear, calMonth + delta, 1));
    setCalYear(d.getUTCFullYear());
    setCalMonth(d.getUTCMonth());
  };

  const selectedDayShifts = shiftsByDate.get(selectedDayIso) ?? [];
  const selectedDayLogs = logsByDate.get(selectedDayIso) ?? [];

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold tracking-wide text-[#D9820B] uppercase">
            Draggable Shift Board &amp; Monthly Calendar
          </p>
          <h1 className="font-display mt-0.5 text-2xl font-extrabold text-[#323338]">
            CLEP Shift Planner
          </h1>
          <p className="mt-0.5 text-sm text-[#676879]">
            Drag any shift into <strong className="text-[#008A50]">Completed</strong> (or tap{' '}
            <strong>Log Shift</strong>) to pre-fill Log Hours in one tap.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[#E6E9EF] bg-white p-1">
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                viewMode === 'board'
                  ? 'bg-[#E5F2FF] text-[#0073EA]'
                  : 'text-[#676879] hover:text-[#323338]'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Drag Board
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                viewMode === 'calendar'
                  ? 'bg-[#E5F2FF] text-[#0073EA]'
                  : 'text-[#676879] hover:text-[#323338]'
              }`}
            >
              <CalendarIcon className="h-3.5 w-3.5" />
              Calendar
            </button>
          </div>

          <button
            type="button"
            onClick={() => openModalForDate(selectedDayIso)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#0073EA] px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-[#0060B9]"
          >
            <Plus className="h-4 w-4" />
            Plan Shift
          </button>
        </div>
      </div>

      {/* VIEW 1: Draggable monday.com 3-Column Board */}
      {viewMode === 'board' && (
        <div className="grid gap-4 lg:grid-cols-3">
          {COLUMNS.map((col) => {
            const columnShifts = shifts.filter((s) => s.stage === col.stage);
            const isOver = dropTargetStage === col.stage;

            return (
              <section
                key={col.stage}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dropTargetStage !== col.stage) setDropTargetStage(col.stage);
                }}
                onDragLeave={() => {
                  if (dropTargetStage === col.stage) setDropTargetStage(null);
                }}
                onDrop={(e) => handleDropOnColumn(e, col.stage)}
                className={`flex min-h-[340px] flex-col rounded-2xl border-2 transition ${
                  isOver
                    ? 'border-[#0073EA] bg-[#EEF6FF]/70 shadow-md'
                    : 'border-[#E6E9EF] bg-white/80'
                }`}
              >
                {/* Column Header */}
                <div
                  className="flex items-center justify-between rounded-t-2xl border-b border-[#E6E9EF] px-4 py-3"
                  style={{ backgroundColor: col.bgTint }}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: col.color }}
                    />
                    <h2 className="font-display text-sm font-extrabold text-[#323338]">
                      {col.title}
                    </h2>
                  </div>
                  <span
                    className="mono-num rounded-full px-2.5 py-0.5 text-xs font-extrabold text-white"
                    style={{ backgroundColor: col.color }}
                  >
                    {columnShifts.length}
                  </span>
                </div>

                <p className="px-4 pt-2.5 text-[11px] font-medium text-[#676879]">{col.hint}</p>

                {/* Cards */}
                <div className="flex flex-1 flex-col gap-3 p-3.5">
                  {columnShifts.length === 0 ? (
                    <div className="flex flex-1 flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#D9DCE6] px-4 py-8 text-center text-xs text-[#8D90A1]">
                      {col.stage === 'completed' ? (
                        <>
                          <CheckCircle2 className="mb-1.5 h-6 w-6 text-[#00C875]" />
                          <span className="font-semibold text-[#555866]">
                            Drop a shift here to log hours immediately
                          </span>
                        </>
                      ) : (
                        <span>No shifts in {col.title.toLowerCase()}</span>
                      )}
                    </div>
                  ) : (
                    columnShifts.map((shift) => (
                      <article
                        key={shift.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, shift.id)}
                        onDragEnd={() => {
                          setDraggedId(null);
                          setDropTargetStage(null);
                        }}
                        className={`monday-card monday-card-hover cursor-grab border-l-4 p-3.5 active:cursor-grabbing ${
                          draggedId === shift.id ? 'opacity-50' : ''
                        }`}
                        style={{ borderLeftColor: col.color }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-[#323338]">
                            <GripVertical className="h-3.5 w-3.5 shrink-0 text-[#9AA0B4]" />
                            <span>{formatDisplayDate(shift.shift_date)}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleDeleteShift(shift.id)}
                            aria-label="Delete planned shift"
                            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#9AA0B4] hover:bg-[#FDECEF] hover:text-[#E2445C]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <p className="mono-num mt-1 flex items-center gap-1 text-xs font-semibold text-[#0073EA]">
                          <Clock className="h-3 w-3" />
                          {shift.time_in} – {shift.time_out}
                        </p>

                        <p className="mt-2 flex items-start gap-1.5 text-sm font-bold text-[#323338]">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#676879]" />
                          <span>{shift.place_name}</span>
                        </p>
                        <p className="mt-0.5 pl-5 text-[11px] text-[#676879]">
                          {shift.place_address}
                        </p>

                        <p className="mt-2 rounded-lg bg-[#F6F7FB] px-2.5 py-1.5 text-xs text-[#323338]">
                          {shift.planned_activity}
                        </p>

                        {/* Mobile & Desktop Quick Actions */}
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5 border-t border-[#EEF0F5] pt-2.5">
                          <div className="flex gap-1">
                            {col.stage !== 'upcoming' && (
                              <button
                                type="button"
                                onClick={() => void handleStageTransition(shift, 'upcoming')}
                                className="rounded-lg bg-[#EEF6FF] px-2 py-1 text-[11px] font-bold text-[#0073EA]"
                              >
                                Upcoming
                              </button>
                            )}
                            {col.stage !== 'in_progress' && (
                              <button
                                type="button"
                                onClick={() => void handleStageTransition(shift, 'in_progress')}
                                className="rounded-lg bg-[#FFF6E8] px-2 py-1 text-[11px] font-bold text-[#C77600]"
                              >
                                In Progress
                              </button>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              col.stage === 'completed'
                                ? triggerLogPrefill(shift)
                                : void handleStageTransition(shift, 'completed')
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-[#00C875] px-2.5 py-1 text-[11px] font-extrabold text-white transition hover:bg-[#00AF66]"
                          >
                            Log Shift
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* VIEW 2: Interactive Monthly Calendar */}
      {viewMode === 'calendar' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <section className="monday-card p-4 sm:p-5 lg:col-span-8">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-extrabold text-[#323338]">
                {calendarData.monthLabel}
              </h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => stepMonth(-1)}
                  aria-label="Previous month"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E6E9EF] hover:bg-[#F6F7FB]"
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
                  className="rounded-xl border border-[#E6E9EF] px-3 py-1.5 text-xs font-bold text-[#323338] hover:bg-[#F6F7FB]"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => stepMonth(1)}
                  aria-label="Next month"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E6E9EF] hover:bg-[#F6F7FB]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-[#676879]">
              {WEEKDAYS.map((day) => (
                <div key={day} className="py-1.5">
                  {day}
                </div>
              ))}
            </div>

            <div className="mt-1 grid grid-cols-7 gap-1.5">
              {calendarData.cells.map((cell, idx) => {
                if (!cell.iso || cell.dayNum === null) {
                  return <div key={`empty-${idx}`} className="h-14 rounded-xl bg-[#FAFBFD] sm:h-20" />;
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
                    className={`flex h-14 flex-col items-start justify-between rounded-xl border p-1.5 text-left transition sm:h-20 sm:p-2 ${
                      isSelected
                        ? 'border-[#0073EA] bg-[#EEF6FF] ring-2 ring-[#0073EA]/20'
                        : isToday
                          ? 'border-[#00C875] bg-[#F3FCF7]'
                          : 'border-[#E6E9EF] bg-white hover:border-[#C5C7D0]'
                    }`}
                  >
                    <span
                      className={`mono-num text-xs font-bold ${
                        isSelected
                          ? 'text-[#0073EA]'
                          : isToday
                            ? 'text-[#008A50]'
                            : 'text-[#323338]'
                      }`}
                    >
                      {cell.dayNum}
                    </span>

                    <div className="flex flex-wrap gap-1">
                      {dayShifts.slice(0, 3).map((s) => (
                        <span
                          key={s.id}
                          className="h-2 w-2 rounded-full"
                          style={{
                            backgroundColor:
                              s.stage === 'completed'
                                ? '#00C875'
                                : s.stage === 'in_progress'
                                  ? '#FDAB3D'
                                  : '#0073EA',
                          }}
                        />
                      ))}
                      {dayLogs.slice(0, 2).map((l) => (
                        <span
                          key={l.id}
                          className="h-2 w-2 rounded-sm bg-[#A25DDC]"
                          title={`Logged ${l.exact_hours} hrs`}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[#EEF0F5] pt-3 text-[11px] font-semibold text-[#676879]">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#0073EA]" /> Upcoming Shift
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#FDAB3D]" /> In Progress
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#00C875]" /> Completed Shift
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#A25DDC]" /> Credited Log
              </span>
            </div>
          </section>

          {/* Day Detail Side Card */}
          <aside className="monday-card flex flex-col justify-between p-5 lg:col-span-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold tracking-wide text-[#0073EA] uppercase">
                    Selected Date
                  </p>
                  <h3 className="font-display text-base font-extrabold text-[#323338]">
                    {formatDisplayDate(selectedDayIso)}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => openModalForDate(selectedDayIso)}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#E5F2FF] px-3 py-1.5 text-xs font-bold text-[#0073EA] hover:bg-[#D4E7FF]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Plan
                </button>
              </div>

              {selectedDayShifts.length === 0 && selectedDayLogs.length === 0 ? (
                <p className="rounded-xl bg-[#F6F7FB] p-4 text-xs text-[#676879]">
                  No planned shifts or credited logs on this date yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {selectedDayShifts.map((shift) => (
                    <div
                      key={shift.id}
                      className="rounded-xl border border-[#E6E9EF] bg-[#FAFBFD] p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="mono-num text-xs font-bold text-[#0073EA]">
                          {shift.time_in} – {shift.time_out}
                        </span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold uppercase text-[#676879]">
                          {shift.stage.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-bold text-[#323338]">{shift.place_name}</p>
                      <p className="mt-0.5 text-xs text-[#676879]">{shift.planned_activity}</p>
                      <button
                        type="button"
                        onClick={() => triggerLogPrefill(shift)}
                        className="mt-2.5 inline-flex items-center gap-1 rounded-lg bg-[#00C875] px-2.5 py-1 text-xs font-bold text-white hover:bg-[#00AF66]"
                      >
                        Log This Shift
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                  ))}

                  {selectedDayLogs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-xl border border-[#A25DDC]/30 bg-[#F9F4FE] p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="mono-num text-xs font-bold text-[#7A32B8]">
                          {log.time_in} – {log.time_out}
                        </span>
                        <span className="mono-num rounded-full bg-[#00C875] px-2 py-0.5 text-[10px] font-bold text-white">
                          +{Number(log.exact_hours).toFixed(2)} hrs
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-bold text-[#323338]">{log.place_name}</p>
                      <p className="mt-0.5 text-xs text-[#676879]">{log.activity}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Plan New Shift Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Plan CLEP Shift"
          onClick={() => setModalOpen(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#10131C]/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-fade-up max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
          >
            <div className="mb-4 flex items-center justify-between border-b border-[#E6E9EF] pb-3">
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#323338]">
                  Plan a Future CLEP Shift
                </h2>
                <p className="text-xs text-[#676879]">
                  Schedule your court, PAO, or legal aid clinic duty ahead of time
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close shift modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#F0F2F7] text-[#676879] hover:text-[#323338]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateShift} className="space-y-4">
              <div>
                <label
                  htmlFor="shift-date"
                  className="mb-1.5 block text-xs font-bold tracking-wide text-[#323338] uppercase"
                >
                  Shift Date
                </label>
                <input
                  id="shift-date"
                  type="date"
                  required
                  value={shiftDate}
                  onChange={(e) => setShiftDate(e.target.value)}
                  className="monday-input mono-num min-h-[44px] px-3.5 py-2 text-sm font-semibold"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <ExactTimePicker
                  idPrefix="shift-in"
                  label="Planned Time In"
                  accentColor="#0073EA"
                  value={timeIn}
                  onChange={setTimeIn}
                />
                <ExactTimePicker
                  idPrefix="shift-out"
                  label="Planned Time Out"
                  accentColor="#FDAB3D"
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
                  className="mb-1.5 block text-xs font-bold tracking-wide text-[#323338] uppercase"
                >
                  Planned Activity
                </label>
                <textarea
                  id="shift-activity"
                  required
                  rows={2}
                  value={plannedActivity}
                  onChange={(e) => setPlannedActivity(e.target.value)}
                  placeholder="e.g., Client intake shift & affidavit preparation at PamSU Legal Aid Clinic"
                  className="monday-input px-3.5 py-2.5 text-sm"
                />
              </div>

              {formError && (
                <p className="rounded-xl bg-[#FDECEF] px-3.5 py-2 text-xs font-semibold text-[#B81D38]">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-[#D0D4E4] px-4 py-2.5 text-sm font-bold text-[#676879] hover:bg-[#F6F7FB]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingShift}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0073EA] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0060B9] disabled:opacity-60"
                >
                  {savingShift ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving…
                    </>
                  ) : (
                    'Add to Shift Board'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
