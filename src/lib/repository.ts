import {
  DEMO_ACTIVE_STUDENT_ID,
  DEMO_INITIAL_LOGS,
  DEMO_PROFILES,
} from '../data/demoData';
import type {
  HourLog,
  HourLogWithParticipant,
  NewLogInput,
  Profile,
  ReviewDecisionInput,
} from '../types';
import { CONSENT_VERSION } from '../types';
import { detectClientDeviceSummary, formatManilaIso } from './format';
import { getSupabaseClient, isLiveSupabaseConfigured, WORKER_API_URL } from './supabase';

const DEMO_STORAGE_KEY = 'volunteer_hours_demo_logs_v1';

export function loadDemoLogs(): HourLog[] {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return [...DEMO_INITIAL_LOGS];
    const parsed = JSON.parse(raw) as HourLog[];
    if (!Array.isArray(parsed)) return [...DEMO_INITIAL_LOGS];
    return parsed;
  } catch {
    return [...DEMO_INITIAL_LOGS];
  }
}

export function saveDemoLogs(logs: HourLog[]): void {
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(logs));
  } catch {
    // Ignore storage quota issues in restricted browsers
  }
}

export function resetDemoLogs(): HourLog[] {
  try {
    localStorage.removeItem(DEMO_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
  return [...DEMO_INITIAL_LOGS];
}

export function joinLogsWithProfiles(
  logs: HourLog[],
  profiles: Profile[],
): HourLogWithParticipant[] {
  const profileMap = new Map(profiles.map((p) => [p.id, p]));
  return logs.map((log) => {
    const found = profileMap.get(log.user_id);
    return {
      ...log,
      participant: found
        ? {
            id: found.id,
            full_name: found.full_name,
            email: found.email,
            program_track: found.program_track,
            school_or_chapter: found.school_or_chapter,
            student_or_roll_number: found.student_or_roll_number,
            cohort_label: found.cohort_label,
            required_hours: found.required_hours,
          }
        : {
            id: log.user_id,
            full_name: 'Unassigned Participant',
            email: 'unknown@clinic.local',
            program_track: log.program_track,
            school_or_chapter: 'Legal Aid Clinic',
            student_or_roll_number: null,
            cohort_label: 'CLEP 1',
            required_hours: 60,
          },
    };
  });
}

export function createDemoHourLog(
  input: NewLogInput,
  userId: string = DEMO_ACTIVE_STUDENT_ID,
): HourLog {
  if (input.consent_recorded !== true) {
    throw new Error('Explicit verification consent is required.');
  }

  const now = new Date();
  return {
    id: crypto.randomUUID(),
    user_id: userId,
    program_track: input.program_track,
    activity_date: input.activity_date,
    start_time: input.start_time,
    end_time: input.end_time,
    hours: Math.round(input.hours * 100) / 100,
    category: input.category,
    clinic_or_site: input.clinic_or_site.trim(),
    supervising_lawyer: input.supervising_lawyer.trim(),
    description: input.description.trim(),
    evidence_reference: input.evidence_reference?.trim() || null,
    status: 'pending',
    reviewed_by: null,
    reviewed_at: null,
    review_notes: null,
    consent_recorded: true,
    consent_version: CONSENT_VERSION,
    submitted_at_utc: now.toISOString(),
    submitted_at_manila: formatManilaIso(now),
    submitted_ip: '112.201.48.94 (demo preview)',
    submitted_user_agent: navigator.userAgent,
    submitted_device_summary: detectClientDeviceSummary(navigator.userAgent),
    verification_source: 'worker',
    sheets_synced_at: null,
    sheets_row_ref: null,
  };
}

export async function fetchLiveState(): Promise<{
  currentProfile: Profile;
  profiles: Profile[];
  logs: HourLog[];
} | null> {
  const supabase = getSupabaseClient();
  if (!supabase || !isLiveSupabaseConfigured) return null;

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError || !session?.user) {
    return null;
  }

  const { data: myProfile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', session.user.id)
    .single<Profile>();

  if (profileError || !myProfile) {
    throw new Error(profileError?.message ?? 'Unable to load your participant profile.');
  }

  const [profilesRes, logsRes] = await Promise.all([
    myProfile.role === 'admin'
      ? supabase.from('profiles').select('*').order('full_name', { ascending: true })
      : Promise.resolve({ data: [myProfile], error: null }),
    supabase
      .from('hour_logs')
      .select('*')
      .order('activity_date', { ascending: false })
      .order('created_at', { ascending: false }),
  ]);

  if (profilesRes.error) {
    throw new Error(profilesRes.error.message);
  }
  if (logsRes.error) {
    throw new Error(logsRes.error.message);
  }

  return {
    currentProfile: myProfile,
    profiles: (profilesRes.data as Profile[]) ?? [myProfile],
    logs: (logsRes.data as HourLog[]) ?? [],
  };
}

export async function submitLiveLog(input: NewLogInput): Promise<HourLog> {
  if (input.consent_recorded !== true) {
    throw new Error('Explicit verification consent is required.');
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token || !session.user) {
    throw new Error('Please sign in again before logging volunteer hours.');
  }

  // Prefer Cloudflare Worker for authoritative CF-Connecting-IP, User-Agent, Asia/Manila & Sheets sync
  if (WORKER_API_URL) {
    const res = await fetch(`${WORKER_API_URL}/api/logs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({
        ...input,
        consent_version: CONSENT_VERSION,
      }),
    });

    const data = (await res.json()) as { log?: HourLog; error?: string };
    if (!res.ok || !data.log) {
      throw new Error(data.error ?? `Worker submission failed (${res.status}).`);
    }
    return data.log;
  }

  // Fallback: direct Supabase insert under strict RLS (when Worker URL is not wired yet)
  const now = new Date();
  const { data, error } = await supabase
    .from('hour_logs')
    .insert({
      user_id: session.user.id,
      program_track: input.program_track,
      activity_date: input.activity_date,
      start_time: input.start_time,
      end_time: input.end_time,
      hours: Math.round(input.hours * 100) / 100,
      category: input.category,
      clinic_or_site: input.clinic_or_site.trim(),
      supervising_lawyer: input.supervising_lawyer.trim(),
      description: input.description.trim(),
      evidence_reference: input.evidence_reference?.trim() || null,
      status: 'pending',
      consent_recorded: true,
      consent_version: CONSENT_VERSION,
      submitted_at_utc: now.toISOString(),
      submitted_at_manila: formatManilaIso(now),
      submitted_user_agent: navigator.userAgent,
      submitted_device_summary: detectClientDeviceSummary(navigator.userAgent),
      verification_source: 'direct_rls',
    })
    .select('*')
    .single<HourLog>();

  if (error || !data) {
    throw new Error(error?.message ?? 'Failed to save hour log.');
  }
  return data;
}

export async function updateLivePendingLog(
  logId: string,
  input: NewLogInput,
): Promise<HourLog> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }

  const { data, error } = await supabase
    .from('hour_logs')
    .update({
      program_track: input.program_track,
      activity_date: input.activity_date,
      start_time: input.start_time,
      end_time: input.end_time,
      hours: Math.round(input.hours * 100) / 100,
      category: input.category,
      clinic_or_site: input.clinic_or_site.trim(),
      supervising_lawyer: input.supervising_lawyer.trim(),
      description: input.description.trim(),
      evidence_reference: input.evidence_reference?.trim() || null,
    })
    .eq('id', logId)
    .eq('status', 'pending')
    .select('*')
    .single<HourLog>();

  if (error || !data) {
    throw new Error(error?.message ?? 'Unable to update pending log.');
  }
  return data;
}

export async function deleteLivePendingLog(logId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }

  const { error } = await supabase
    .from('hour_logs')
    .delete()
    .eq('id', logId)
    .eq('status', 'pending');

  if (error) {
    throw new Error(error.message);
  }
}

export async function reviewLiveLog(input: ReviewDecisionInput): Promise<HourLog> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token || !session.user) {
    throw new Error('Administrator session expired. Please sign in again.');
  }

  if (WORKER_API_URL) {
    const res = await fetch(`${WORKER_API_URL}/api/logs/${encodeURIComponent(input.logId)}/review`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({
        status: input.status,
        review_notes: input.review_notes,
      }),
    });

    const data = (await res.json()) as { log?: HourLog; error?: string };
    if (!res.ok || !data.log) {
      throw new Error(data.error ?? `Review request failed (${res.status}).`);
    }
    return data.log;
  }

  const { data, error } = await supabase
    .from('hour_logs')
    .update({
      status: input.status,
      reviewed_by: session.user.id,
      reviewed_at: new Date().toISOString(),
      review_notes: input.review_notes.trim() || null,
    })
    .eq('id', input.logId)
    .select('*')
    .single<HourLog>();

  if (error || !data) {
    throw new Error(error?.message ?? 'Unable to submit review decision.');
  }
  return data;
}

export { DEMO_PROFILES };
