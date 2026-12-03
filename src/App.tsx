import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { AdminMonitorPortal } from './components/AdminMonitorPortal';
import { AmbientPhotoBackdrop } from './components/AmbientPhotoBackdrop';
import { AuthGate } from './components/AuthGate';
import { CalendarTab } from './components/CalendarTab';
import { FeedTab } from './components/FeedTab';
import { MyHoursTab } from './components/MyHoursTab';
import { OfficialDtrModal } from './components/OfficialDtrModal';
import { PhotoLightbox, type LightboxImage } from './components/PhotoLightbox';
import { StudentHeader } from './components/StudentHeader';
import {
  deleteOwnClepLog,
  fetchStudentPortalData,
  movePlannedShiftStage,
} from './lib/api';
import {
  dateToManilaTimeParts,
  formatTimeParts,
  getManilaTodayIso,
  timePartsToMinutes,
} from './lib/time';
import type {
  FeedPostItem,
  PlannedShift,
  PrefillShiftPayload,
  StudentPortalData,
  StudentProfile,
  StudentTab,
} from './types';

const SESSION_STORAGE_KEY = 'clep_volunteer_student_session_v2';
const DUTY_START_STORAGE_KEY = 'duty_start_iso';

function isAdminMonitorRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const normalized = window.location.pathname.replace(/\/+$/, '');
  return normalized === '/clep-admin-monitor';
}

function readSharedPostId(): string | null {
  if (typeof window === 'undefined') return null;
  const id = new URLSearchParams(window.location.search).get('post')?.trim();
  return id || null;
}

function readStoredStudent(): StudentProfile | null {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StudentProfile>;
    if (!parsed || typeof parsed.id !== 'string' || typeof parsed.username !== 'string') {
      return null;
    }
    return parsed as StudentProfile;
  } catch {
    return null;
  }
}

function writeStoredStudent(student: StudentProfile | null): void {
  try {
    if (!student) {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(student));
    }
  } catch {
    // Ignore storage quota issues in restricted browsers
  }
}

function readDutyStartIso(): string | null {
  try {
    const raw = window.localStorage.getItem(DUTY_START_STORAGE_KEY);
    if (!raw) return null;
    const ms = new Date(raw).getTime();
    return Number.isNaN(ms) ? null : raw;
  } catch {
    return null;
  }
}

function writeDutyStartIso(iso: string | null): void {
  try {
    if (!iso) {
      window.localStorage.removeItem(DUTY_START_STORAGE_KEY);
    } else {
      window.localStorage.setItem(DUTY_START_STORAGE_KEY, iso);
    }
  } catch {
    // Ignore storage quota issues
  }
}

export default function App() {
  if (isAdminMonitorRoute()) {
    return (
      <>
        <AmbientPhotoBackdrop scrim="app" />
        <AdminMonitorPortal />
      </>
    );
  }
  return <StudentWorkspace />;
}

function StudentWorkspace() {
  const [student, setStudent] = useState<StudentProfile | null>(() => readStoredStudent());
  const [slideIndex, setSlideIndex] = useState(0);
  const [portalData, setPortalData] = useState<StudentPortalData | null>(null);
  const [loadingPortal, setLoadingPortal] = useState<boolean>(Boolean(student));
  const [refreshing, setRefreshing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<StudentTab>('feed');
  const [highlightedPostId] = useState<string | null>(() => readSharedPostId());
  const [shiftPrefill, setShiftPrefill] = useState<PrefillShiftPayload | null>(null);
  const [dutyStartIso, setDutyStartIso] = useState<string | null>(() => readDutyStartIso());
  const [dtrOpen, setDtrOpen] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<LightboxImage | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const hydratePortal = useCallback(async (studentId: string, silent = false) => {
    if (silent) {
      setRefreshing(true);
    } else {
      setLoadingPortal(true);
    }
    setSyncError(null);
    try {
      const data = await fetchStudentPortalData(studentId);
      setPortalData(data);
      setStudent(data.student);
      writeStoredStudent(data.student);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sync CLEP records.';
      if (/not found/i.test(msg)) {
        writeStoredStudent(null);
        setStudent(null);
        setPortalData(null);
      } else {
        setSyncError(msg);
      }
    } finally {
      setLoadingPortal(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!student) return;
    void hydratePortal(student.id, false);
  }, [student?.id, hydratePortal]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleAuthenticated = (authenticatedStudent: StudentProfile) => {
    writeStoredStudent(authenticatedStudent);
    setStudent(authenticatedStudent);
    setActiveTab('feed');
    showToast(`Welcome, ${authenticatedStudent.full_name}.`);
    void hydratePortal(authenticatedStudent.id, false);
  };

  const handleSignOut = () => {
    writeStoredStudent(null);
    setStudent(null);
    setPortalData(null);
    setShiftPrefill(null);
    setDtrOpen(false);
    setActiveTab('feed');
  };

  const handleStartDuty = () => {
    const nowIso = new Date().toISOString();
    writeDutyStartIso(nowIso);
    setDutyStartIso(nowIso);
    showToast('Duty Timer started.');
  };

  const handleEndDutyAndLog = () => {
    const startDate = dutyStartIso ? new Date(dutyStartIso) : new Date();
    const endDate = new Date();
    const startParts = dateToManilaTimeParts(startDate);
    let endParts = dateToManilaTimeParts(endDate);

    if (timePartsToMinutes(endParts) <= timePartsToMinutes(startParts)) {
      const adjustedEnd = new Date(startDate.getTime() + 60_000);
      endParts = dateToManilaTimeParts(adjustedEnd);
    }

    writeDutyStartIso(null);
    setDutyStartIso(null);

    setShiftPrefill({
      date: getManilaTodayIso(startDate),
      timeIn: formatTimeParts(startParts),
      timeOut: formatTimeParts(endParts),
      placeName: '',
      placeAddress: '',
      activity: '',
    });
    setActiveTab('feed');
    showToast(`Duty ended (${formatTimeParts(startParts)} – ${formatTimeParts(endParts)}).`);
  };

  const handleLogCreated = async (created: FeedPostItem, completedShiftId?: string) => {
    setPortalData((prev) => {
      if (!prev) return prev;
      const nextOwnLogs = [
        {
          id: created.id,
          student_id: created.student_id,
          clep_date: created.clep_date,
          time_in: created.time_in,
          time_out: created.time_out,
          exact_minutes: created.exact_minutes,
          exact_hours: created.exact_hours,
          place_name: created.place_name,
          place_address: created.place_address,
          activity: created.activity,
          photo_url: created.photo_url,
          logged_at_manila: created.logged_at_manila,
          created_at: created.created_at,
        },
        ...prev.own_logs,
      ];
      const nextTotalMinutes = prev.total_minutes + created.exact_minutes;
      const nextTotalHours = Math.round((nextTotalMinutes / 60) * 100) / 100;
      return {
        ...prev,
        total_minutes: nextTotalMinutes,
        total_hours: nextTotalHours,
        own_logs: nextOwnLogs,
        feed_posts: [created, ...prev.feed_posts],
      };
    });

    if (completedShiftId && student) {
      void movePlannedShiftStage(student.id, completedShiftId, 'completed').catch(() => {
        // Shift may already be marked completed
      });
    }

    setActiveTab('feed');
    showToast(`+${Number(created.exact_hours).toFixed(2)} hrs credited.`);
    if (student) {
      void hydratePortal(student.id, true);
    }
  };

  const handleDeleteOwnLog = async (logId: string) => {
    if (!student) return;
    await deleteOwnClepLog(logId, student.id);
    showToast('Session removed.');
    await hydratePortal(student.id, true);
  };

  const handleCompletionProofSaved = (updatedStudent: StudentProfile) => {
    setStudent(updatedStudent);
    writeStoredStudent(updatedStudent);
    setPortalData((prev) => (prev ? { ...prev, student: updatedStudent } : prev));
  };

  const handleShiftsChange = (nextShifts: PlannedShift[]) => {
    setPortalData((prev) => (prev ? { ...prev, planned_shifts: nextShifts } : prev));
  };

  const handleFeedChange = (nextFeed: FeedPostItem[]) => {
    setPortalData((prev) => (prev ? { ...prev, feed_posts: nextFeed } : prev));
  };

  const handleLogShiftPrefill = (payload: PrefillShiftPayload) => {
    setShiftPrefill(payload);
    setActiveTab('feed');
  };

  const activeStudent = portalData?.student ?? student;
  const ownLogs = portalData?.own_logs ?? [];
  const plannedShifts = portalData?.planned_shifts ?? [];
  const feedPosts = portalData?.feed_posts ?? [];
  const totalMinutes = portalData?.total_minutes ?? 0;
  const totalHours = portalData?.total_hours ?? 0;
  const programImpact = portalData?.program_impact;

  return (
    <>
      <AmbientPhotoBackdrop
        scrim={student ? 'app' : 'login'}
        onSlideChange={!student ? setSlideIndex : undefined}
      />

      {!student ? (
        <AuthGate slideIndex={slideIndex} onAuthenticated={handleAuthenticated} />
      ) : loadingPortal && !portalData ? (
        <main className="relative flex min-h-dvh flex-col items-center justify-center gap-3 p-6 text-center text-[#FAF9F6]">
          <Loader2 className="h-7 w-7 animate-spin text-[#C69214]" />
          <p className="text-xs font-bold tracking-wider uppercase">Loading PLS CLEP…</p>
        </main>
      ) : (
        <div className="min-h-screen bg-transparent pb-24 md:pb-12">
          <StudentHeader
            student={activeStudent!}
            totalHours={totalHours}
            activeTab={activeTab}
            dutyStartIso={dutyStartIso}
            onStartDuty={handleStartDuty}
            onEndDutyAndLog={handleEndDutyAndLog}
            onChangeTab={(tab) => {
              setActiveTab(tab);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onRefresh={() => void hydratePortal(activeStudent!.id, true)}
            refreshing={refreshing}
            onSignOut={handleSignOut}
          />

          <main className="no-print mx-auto max-w-4xl px-4 pt-5 sm:px-6">
            {syncError && (
              <div className="mb-4 flex items-center gap-2 rounded-2xl border border-[#C69214] bg-[#09090B]/95 px-4 py-2.5 text-xs font-semibold text-[#FAF9F6]">
                <AlertCircle className="h-4 w-4 shrink-0 text-[#C69214]" />
                <span>{syncError}</span>
              </div>
            )}

            {activeTab === 'feed' && (
              <FeedTab
                student={activeStudent!}
                totalMinutes={totalMinutes}
                totalHours={totalHours}
                ownLogCount={ownLogs.length}
                feed={feedPosts}
                programImpact={programImpact}
                highlightedPostId={highlightedPostId}
                prefill={shiftPrefill}
                onClearPrefill={() => setShiftPrefill(null)}
                onOpenDtr={() => setDtrOpen(true)}
                onFeedChange={handleFeedChange}
                onLogCreated={(created, shiftId) => void handleLogCreated(created, shiftId)}
                onCompletionProofSaved={handleCompletionProofSaved}
                onInspectPhoto={setLightboxImage}
                onToast={showToast}
              />
            )}

            {activeTab === 'hours' && (
              <MyHoursTab
                student={activeStudent!}
                logs={ownLogs}
                totalMinutes={totalMinutes}
                totalHours={totalHours}
                onOpenDtr={() => setDtrOpen(true)}
                onJumpToComposer={() => {
                  setShiftPrefill({
                    date: '',
                    timeIn: '8:00 AM',
                    timeOut: '12:00 PM',
                    placeName: '',
                    placeAddress: '',
                    activity: '',
                  });
                  setActiveTab('feed');
                }}
                onDeleteLog={handleDeleteOwnLog}
                onInspectPhoto={setLightboxImage}
              />
            )}

            {activeTab === 'schedule' && (
              <CalendarTab
                student={activeStudent!}
                shifts={plannedShifts}
                ownLogs={ownLogs}
                onShiftsChange={handleShiftsChange}
                onLogShiftPrefill={handleLogShiftPrefill}
                onToast={showToast}
              />
            )}

            <footer className="mt-12 flex items-center justify-between border-t border-[#FAF9F6]/15 pt-4 text-[11px] text-[#FAF9F6]/55">
              <span>PLS CLEP · IBP NCLA</span>
              <span className="tabular-nums">Asia/Manila</span>
            </footer>
          </main>

          <OfficialDtrModal
            open={dtrOpen}
            student={activeStudent!}
            logs={ownLogs}
            totalMinutes={totalMinutes}
            totalHours={totalHours}
            onClose={() => setDtrOpen(false)}
          />

          <PhotoLightbox image={lightboxImage} onClose={() => setLightboxImage(null)} />

          {toast && (
            <div
              role="status"
              aria-live="polite"
              className="no-print fixed right-4 bottom-20 z-50 flex items-center gap-2 rounded-full border border-[#C69214]/60 bg-[#09090B]/95 px-4 py-2 text-xs font-bold text-[#FAF9F6] shadow-2xl md:right-5 md:bottom-5"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#C69214]" />
              <span>{toast}</span>
            </div>
          )}
        </div>
      )}
    </>
  );
}
