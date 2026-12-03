import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Info, Sparkles } from 'lucide-react';
import {
  DEMO_ACTIVE_STUDENT_ID,
  DEMO_ADMIN_PROFILE,
  DEMO_PROFILES,
} from './data/demoData';
import {
  createDemoHourLog,
  deleteLivePendingLog,
  fetchLiveState,
  joinLogsWithProfiles,
  loadDemoLogs,
  resetDemoLogs,
  reviewLiveLog,
  saveDemoLogs,
  submitLiveLog,
  updateLivePendingLog,
} from './lib/repository';
import { getSupabaseClient, isLiveSupabaseConfigured } from './lib/supabase';
import type {
  HourLog,
  HourLogWithParticipant,
  NewLogInput,
  Profile,
  ReviewDecisionInput,
} from './types';
import { AdminDashboard } from './components/AdminDashboard';
import { LiveAuthGate } from './components/LiveAuthGate';
import { LogDetailModal } from './components/LogDetailModal';
import { LogHoursModal } from './components/LogHoursModal';
import { ReviewModal } from './components/ReviewModal';
import { StudentDashboard } from './components/StudentDashboard';
import { TopBar, type WorkspaceView } from './components/TopBar';

export default function App() {
  const isDemoMode = !isLiveSupabaseConfigured;

  // Demo mode state
  const [demoStudentId, setDemoStudentId] = useState<string>(DEMO_ACTIVE_STUDENT_ID);
  const [logs, setLogs] = useState<HourLog[]>(() => (isDemoMode ? loadDemoLogs() : []));
  const [profiles, setProfiles] = useState<Profile[]>(() => (isDemoMode ? DEMO_PROFILES : []));

  // Live mode state
  const [liveProfile, setLiveProfile] = useState<Profile | null>(null);
  const [liveLoading, setLiveLoading] = useState<boolean>(!isDemoMode);
  const [liveError, setLiveError] = useState<string | null>(null);

  // Shared UI state
  const [activeView, setActiveView] = useState<WorkspaceView>('student');
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<HourLog | null>(null);
  const [inspectingLog, setInspectingLog] = useState<HourLogWithParticipant | null>(null);
  const [reviewTarget, setReviewTarget] = useState<{
    log: HourLogWithParticipant;
    intent: 'approved' | 'rejected' | null;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const hydrateLive = useCallback(async () => {
    if (isDemoMode) return;
    setLiveLoading(true);
    setLiveError(null);
    try {
      const state = await fetchLiveState();
      if (!state) {
        setLiveProfile(null);
        setProfiles([]);
        setLogs([]);
      } else {
        setLiveProfile(state.currentProfile);
        setProfiles(state.profiles);
        setLogs(state.logs);
        if (state.currentProfile.role === 'admin') {
          setActiveView('admin');
        } else {
          setActiveView('student');
        }
      }
    } catch (error) {
      setLiveError(error instanceof Error ? error.message : 'Unable to sync with Supabase.');
    } finally {
      setLiveLoading(false);
    }
  }, [isDemoMode]);

  useEffect(() => {
    if (isDemoMode) return;
    void hydrateLive();
    const supabase = getSupabaseClient();
    if (!supabase) return;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      void hydrateLive();
    });
    return () => subscription.unsubscribe();
  }, [isDemoMode, hydrateLive]);

  const activeProfile: Profile = useMemo(() => {
    if (!isDemoMode && liveProfile) return liveProfile;
    if (activeView === 'admin') return DEMO_ADMIN_PROFILE;
    return profiles.find((p) => p.id === demoStudentId) ?? DEMO_PROFILES[1];
  }, [isDemoMode, liveProfile, activeView, profiles, demoStudentId]);

  const canSwitchToAdmin = isDemoMode || liveProfile?.role === 'admin';

  const joinedLogs = useMemo(
    () => joinLogsWithProfiles(logs, profiles),
    [logs, profiles],
  );

  const studentLogs = useMemo(
    () => joinedLogs.filter((l) => l.user_id === activeProfile.id),
    [joinedLogs, activeProfile.id],
  );

  const pendingCount = useMemo(
    () => logs.filter((l) => l.status === 'pending').length,
    [logs],
  );

  const approvedHoursForReviewTarget = useMemo(() => {
    if (!reviewTarget) return 0;
    return logs
      .filter((l) => l.user_id === reviewTarget.log.user_id && l.status === 'approved')
      .reduce((sum, l) => sum + Number(l.hours), 0);
  }, [logs, reviewTarget]);

  const handleSubmitLog = async (input: NewLogInput, editingId?: string) => {
    if (isDemoMode) {
      if (editingId) {
        setLogs((prev) => {
          const next = prev.map((item) =>
            item.id === editingId && item.status === 'pending'
              ? {
                  ...item,
                  program_track: input.program_track,
                  activity_date: input.activity_date,
                  start_time: input.start_time,
                  end_time: input.end_time,
                  hours: Math.round(input.hours * 100) / 100,
                  category: input.category,
                  clinic_or_site: input.clinic_or_site,
                  supervising_lawyer: input.supervising_lawyer,
                  description: input.description,
                  evidence_reference: input.evidence_reference,
                }
              : item,
          );
          saveDemoLogs(next);
          return next;
        });
        showToast('Pending CLEP hour entry updated.');
        return;
      }

      const created = createDemoHourLog(input, activeProfile.id);
      setLogs((prev) => {
        const next = [created, ...prev];
        saveDemoLogs(next);
        return next;
      });
      showToast('Hours logged with Asia/Manila timestamp & consent recorded.');
      return;
    }

    if (editingId) {
      const updated = await updateLivePendingLog(editingId, input);
      setLogs((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      showToast('Pending entry updated.');
    } else {
      const created = await submitLiveLog(input);
      setLogs((prev) => [created, ...prev]);
      showToast('Hours submitted & verified for clinic review.');
    }
  };

  const handleWithdrawPendingLog = async (logId: string) => {
    if (isDemoMode) {
      setLogs((prev) => {
        const next = prev.filter((item) => !(item.id === logId && item.status === 'pending'));
        saveDemoLogs(next);
        return next;
      });
      showToast('Pending entry withdrawn from ledger.');
      return;
    }

    try {
      await deleteLivePendingLog(logId);
      setLogs((prev) => prev.filter((item) => item.id !== logId));
      showToast('Pending entry withdrawn.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Unable to withdraw entry.');
    }
  };

  const handleReviewDecision = async (decision: ReviewDecisionInput) => {
    if (isDemoMode) {
      setLogs((prev) => {
        const next = prev.map((item) =>
          item.id === decision.logId
            ? {
                ...item,
                status: decision.status,
                reviewed_by: DEMO_ADMIN_PROFILE.id,
                reviewed_at: new Date().toISOString(),
                review_notes: decision.review_notes || null,
              }
            : item,
        );
        saveDemoLogs(next);
        return next;
      });
      showToast(
        decision.status === 'approved'
          ? 'Volunteer hours approved and credited to participant.'
          : 'Entry marked rejected with reviewer feedback.',
      );
      return;
    }

    const updated = await reviewLiveLog(decision);
    setLogs((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    showToast(
      decision.status === 'approved'
        ? 'Volunteer hours approved.'
        : 'Entry rejected with review notes.',
    );
  };

  const handleResetDemo = () => {
    const restored = resetDemoLogs();
    setLogs(restored);
    setDemoStudentId(DEMO_ACTIVE_STUDENT_ID);
    showToast('Demo CLEP 1 cohort dataset restored.');
  };

  const handleSignOut = async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    setLiveProfile(null);
    setLogs([]);
    setProfiles([]);
  };

  if (!isDemoMode && liveLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <div className="glass-panel rounded-2xl px-6 py-4 text-sm text-slate-600">
          Connecting to Supabase legal aid ledger…
        </div>
      </main>
    );
  }

  if (!isDemoMode && !liveProfile) {
    return <LiveAuthGate onAuthenticated={() => void hydrateLive()} />;
  }

  const demoParticipants = DEMO_PROFILES.filter((p) => p.role !== 'admin');

  return (
    <div className="min-h-screen pb-16">
      <TopBar
        activeView={activeView}
        onChangeView={setActiveView}
        canSwitchToAdmin={canSwitchToAdmin}
        isDemoMode={isDemoMode}
        activeProfile={activeProfile}
        pendingCount={pendingCount}
        onResetDemo={isDemoMode ? handleResetDemo : undefined}
        onSignOut={!isDemoMode ? () => void handleSignOut() : undefined}
      />

      <main className="mx-auto max-w-7xl space-y-6 px-4 pt-6 sm:px-6 lg:px-8">
        {/* Dev Preview / Demo Mode Callout */}
        {isDemoMode && (
          <div className="glass-panel flex flex-col gap-3 rounded-xl px-4 py-3 text-xs text-slate-700 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5 sm:items-center">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#8c6d32] sm:mt-0" />
              <p className="leading-relaxed">
                <strong className="font-semibold text-slate-900">Dev Preview / Demo Mode</strong>{' '}
                — <code className="mono-meta rounded bg-stone-100 px-1 py-0.5 text-[11px]">VITE_SUPABASE_URL</code>{' '}
                is not set yet, so sample Philippine CLEP 1 &amp; IBP cohort records are active
                locally. Switch freely between Student and Admin dashboards.
              </p>
            </div>

            {activeView === 'student' && (
              <label className="flex shrink-0 items-center gap-2 text-xs text-slate-600">
                <span>Preview as:</span>
                <select
                  id="demo-participant-select"
                  value={demoStudentId}
                  onChange={(e) => setDemoStudentId(e.target.value)}
                  className="notion-input px-2.5 py-1 text-xs font-medium"
                >
                  {demoParticipants.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name} ({p.program_track === 'ibp_volunteer' ? 'IBP' : 'CLEP 1'})
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        )}

        {liveError && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
            <Info className="h-4 w-4 shrink-0" />
            <span>{liveError}</span>
          </div>
        )}

        {/* Active Dashboard */}
        {activeView === 'student' ? (
          <StudentDashboard
            profile={activeProfile}
            logs={studentLogs}
            onOpenNewLog={() => {
              setEditingLog(null);
              setIsLogModalOpen(true);
            }}
            onEditPendingLog={(log) => {
              setEditingLog(log);
              setIsLogModalOpen(true);
            }}
            onWithdrawPendingLog={(id) => void handleWithdrawPendingLog(id)}
            onInspectLog={setInspectingLog}
          />
        ) : (
          <AdminDashboard
            profiles={profiles}
            logs={joinedLogs}
            onOpenReview={(log, intent) => setReviewTarget({ log, intent })}
          />
        )}

        {/* Quiet Legal Footer */}
        <footer className="border-t border-slate-200/70 pt-6 text-xs text-slate-500">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <p>
              Volunteer Hours Tracker (Phase 1) · Built for Philippine CLEP 1 Law Student Practice
              (Rule 138-A) and extensible to IBP Volunteer Lawyers.
            </p>
            <p className="mono-meta text-[11px] text-slate-400">
              Timezone: Asia/Manila (UTC+08:00) · RLS Enforced
            </p>
          </div>
        </footer>
      </main>

      {/* Modals */}
      <LogHoursModal
        isOpen={isLogModalOpen}
        defaultTrack={activeProfile.program_track}
        editingLog={editingLog}
        onClose={() => {
          setIsLogModalOpen(false);
          setEditingLog(null);
        }}
        onSubmit={handleSubmitLog}
      />

      <LogDetailModal log={inspectingLog} onClose={() => setInspectingLog(null)} />

      <ReviewModal
        log={reviewTarget?.log ?? null}
        initialIntent={reviewTarget?.intent ?? null}
        participantApprovedHours={approvedHoursForReviewTarget}
        onClose={() => setReviewTarget(null)}
        onSubmitDecision={handleReviewDecision}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="glass-modal animate-fade-up fixed right-5 bottom-5 z-50 flex items-center gap-2 rounded-xl px-4 py-3 text-xs font-medium text-slate-900"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-700" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
