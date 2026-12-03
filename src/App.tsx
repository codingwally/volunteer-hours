import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { AdminMonitorPortal } from './components/AdminMonitorPortal';
import { AuthGate } from './components/AuthGate';
import { CohortFeedTab } from './components/CohortFeedTab';
import { DashboardTab } from './components/DashboardTab';
import { LogHoursTab } from './components/LogHoursTab';
import { PhotoLightbox, type LightboxImage } from './components/PhotoLightbox';
import { ShiftPlannerTab } from './components/ShiftPlannerTab';
import { StudentHeader } from './components/StudentHeader';
import {
  deleteOwnClepLog,
  fetchStudentPortalData,
  movePlannedShiftStage,
} from './lib/api';
import { isSupabaseConfigured } from './lib/supabase';
import type {
  CohortFeedItem,
  PlannedShift,
  PrefillShiftPayload,
  StudentPortalData,
  StudentProfile,
  StudentTab,
} from './types';

const SESSION_STORAGE_KEY = 'clep_volunteer_student_session_v2';

function isAdminMonitorRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const normalized = window.location.pathname.replace(/\/+$/, '');
  return normalized === '/clep-admin-monitor';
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

export default function App() {
  // Exclusive unlisted route for clinic monitoring — zero links/hints in student UI
  if (isAdminMonitorRoute()) {
    return <AdminMonitorPortal />;
  }

  return <StudentWorkspace />;
}

function StudentWorkspace() {
  const [student, setStudent] = useState<StudentProfile | null>(() => readStoredStudent());
  const [portalData, setPortalData] = useState<StudentPortalData | null>(null);
  const [loadingPortal, setLoadingPortal] = useState<boolean>(Boolean(student && isSupabaseConfigured));
  const [refreshing, setRefreshing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<StudentTab>('dashboard');
  const [shiftPrefill, setShiftPrefill] = useState<PrefillShiftPayload | null>(null);
  const [lightboxImage, setLightboxImage] = useState<LightboxImage | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const hydratePortal = useCallback(
    async (studentId: string, silent = false) => {
      if (!isSupabaseConfigured) {
        setLoadingPortal(false);
        return;
      }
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
    },
    [],
  );

  useEffect(() => {
    if (!student) return;
    void hydratePortal(student.id, false);
  }, [student?.id, hydratePortal]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleAuthenticated = (authenticatedStudent: StudentProfile) => {
    writeStoredStudent(authenticatedStudent);
    setStudent(authenticatedStudent);
    setActiveTab('dashboard');
    showToast(`Welcome, ${authenticatedStudent.full_name}!`);
    void hydratePortal(authenticatedStudent.id, false);
  };

  const handleSignOut = () => {
    writeStoredStudent(null);
    setStudent(null);
    setPortalData(null);
    setShiftPrefill(null);
    setActiveTab('dashboard');
  };

  const handleLogCreated = async (created: CohortFeedItem, completedShiftId?: string) => {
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
        cohort_feed: [created, ...prev.cohort_feed],
      };
    });

    if (completedShiftId && student) {
      void movePlannedShiftStage(student.id, completedShiftId, 'completed').catch(() => {
        // Shift stage may already be completed
      });
    }

    setActiveTab('dashboard');
    showToast(
      `+${Number(created.exact_hours).toFixed(2)} hrs credited immediately to your 60-hour total!`,
    );
    if (student) {
      void hydratePortal(student.id, true);
    }
  };

  const handleDeleteOwnLog = async (logId: string) => {
    if (!student) return;
    await deleteOwnClepLog(logId, student.id);
    showToast('Session removed and 60-hour progress updated.');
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

  const handleFeedChange = (nextFeed: CohortFeedItem[]) => {
    setPortalData((prev) => (prev ? { ...prev, cohort_feed: nextFeed } : prev));
  };

  const handleLogShiftPrefill = (payload: PrefillShiftPayload) => {
    setShiftPrefill(payload);
    setActiveTab('log');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!student) {
    return <AuthGate onAuthenticated={handleAuthenticated} />;
  }

  if (loadingPortal && !portalData) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#F6F7FB] p-6 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#0073EA]" />
        <p className="text-sm font-bold text-[#323338]">Loading your CLEP 60-hour workspace…</p>
      </main>
    );
  }

  const activeStudent = portalData?.student ?? student;
  const ownLogs = portalData?.own_logs ?? [];
  const plannedShifts = portalData?.planned_shifts ?? [];
  const cohortFeed = portalData?.cohort_feed ?? [];
  const totalMinutes = portalData?.total_minutes ?? 0;
  const totalHours = portalData?.total_hours ?? 0;

  return (
    <div className="min-h-screen bg-[#F6F7FB] pb-24 md:pb-12">
      <StudentHeader
        student={activeStudent}
        totalHours={totalHours}
        activeTab={activeTab}
        onChangeTab={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onRefresh={() => void hydratePortal(activeStudent.id, true)}
        refreshing={refreshing}
        onSignOut={handleSignOut}
      />

      <main className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
        {syncError && (
          <div className="mb-5 flex items-center gap-2 rounded-xl border border-[#E2445C]/30 bg-[#FDECEF] px-4 py-3 text-xs font-semibold text-[#B81D38]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{syncError}</span>
          </div>
        )}

        {activeTab === 'dashboard' && (
          <DashboardTab
            student={activeStudent}
            logs={ownLogs}
            totalMinutes={totalMinutes}
            totalHours={totalHours}
            onGoToLogHours={() => {
              setShiftPrefill(null);
              setActiveTab('log');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onDeleteLog={handleDeleteOwnLog}
            onCompletionProofSaved={handleCompletionProofSaved}
            onInspectPhoto={setLightboxImage}
            onToast={showToast}
          />
        )}

        {activeTab === 'log' && (
          <LogHoursTab
            student={activeStudent}
            prefill={shiftPrefill}
            onClearPrefill={() => setShiftPrefill(null)}
            onLogCreated={(created, shiftId) => void handleLogCreated(created, shiftId)}
          />
        )}

        {activeTab === 'planner' && (
          <ShiftPlannerTab
            student={activeStudent}
            shifts={plannedShifts}
            ownLogs={ownLogs}
            onShiftsChange={handleShiftsChange}
            onLogShiftPrefill={handleLogShiftPrefill}
            onToast={showToast}
          />
        )}

        {activeTab === 'feed' && (
          <CohortFeedTab
            student={activeStudent}
            feed={cohortFeed}
            onFeedChange={handleFeedChange}
            onRefresh={() => void hydratePortal(activeStudent.id, true)}
            refreshing={refreshing}
            onInspectPhoto={setLightboxImage}
          />
        )}

        <footer className="mt-12 border-t border-[#E6E9EF] pt-5 text-center text-xs text-[#8D90A1] sm:flex sm:items-center sm:justify-between sm:text-left">
          <p>CLEP Volunteer Hours Tracker · Clinical Legal Education Program (60-Hour Target)</p>
          <p className="mono-num mt-1 sm:mt-0">Asia/Manila (UTC+08:00)</p>
        </footer>
      </main>

      <PhotoLightbox image={lightboxImage} onClose={() => setLightboxImage(null)} />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="animate-fade-up fixed right-4 bottom-20 z-50 flex items-center gap-2 rounded-xl bg-[#323338] px-4 py-3 text-xs font-bold text-white shadow-xl md:right-5 md:bottom-5"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#00C875]" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
