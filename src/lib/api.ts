import type {
  AdminDashboardData,
  ClientTelemetry,
  CohortFeedItem,
  PlannedShift,
  PlannedShiftStage,
  StudentPortalData,
  StudentProfile,
} from '../types';
import { getSupabaseClient } from './supabase';

function toFriendlyError(error: { message?: string } | null, fallback: string): Error {
  const message = error?.message?.trim();
  return new Error(message || fallback);
}

export async function signupStudent(
  fullName: string,
  username: string,
  password: string,
  telemetry: ClientTelemetry,
): Promise<StudentProfile> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('signup_student', {
    p_full_name: fullName.trim(),
    p_username: username.trim().toLowerCase(),
    p_password: password,
    p_telemetry: telemetry,
  });
  if (error || !data) {
    throw toFriendlyError(error, 'Could not create your CLEP account.');
  }
  return data as StudentProfile;
}

export async function loginStudent(
  username: string,
  password: string,
  telemetry: ClientTelemetry,
): Promise<StudentProfile> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('login_student', {
    p_username: username.trim().toLowerCase(),
    p_password: password,
    p_telemetry: telemetry,
  });
  if (error || !data) {
    throw toFriendlyError(error, 'Invalid username or password.');
  }
  return data as StudentProfile;
}

export async function fetchStudentPortalData(studentId: string): Promise<StudentPortalData> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('get_student_portal_data', {
    p_student_id: studentId,
  });
  if (error || !data) {
    throw toFriendlyError(error, 'Could not load your CLEP workspace.');
  }
  return data as StudentPortalData;
}

export async function uploadClepPhoto(
  studentId: string,
  blob: Blob,
  filename: string,
): Promise<string> {
  const supabase = getSupabaseClient();
  const path = `${studentId}/${Date.now()}-${filename}`;
  const { error } = await supabase.storage.from('clep-photos').upload(path, blob, {
    contentType: 'image/jpeg',
    upsert: true,
    cacheControl: '31536000',
  });
  if (error) {
    throw toFriendlyError(error, 'Failed to upload volunteer proof photo.');
  }
  const { data } = supabase.storage.from('clep-photos').getPublicUrl(path);
  return data.publicUrl;
}

export async function uploadCompletionProof(
  studentId: string,
  file: Blob,
  filename: string,
  contentType: string,
): Promise<string> {
  const supabase = getSupabaseClient();
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60) || 'completion-proof';
  const path = `${studentId}/${Date.now()}-${safeName}`;
  const { error } = await supabase.storage.from('clep-completion-proofs').upload(path, file, {
    contentType,
    upsert: true,
    cacheControl: '31536000',
  });
  if (error) {
    throw toFriendlyError(error, 'Failed to upload Proof of Completion.');
  }
  const { data } = supabase.storage.from('clep-completion-proofs').getPublicUrl(path);
  return data.publicUrl;
}

export interface CreateClepLogInput {
  studentId: string;
  clepDate: string;
  timeIn: string;
  timeOut: string;
  exactMinutes: number;
  exactHours: number;
  placeName: string;
  placeAddress: string;
  activity: string;
  photoUrl: string | null;
  telemetry: ClientTelemetry;
}

export async function createClepLog(input: CreateClepLogInput): Promise<CohortFeedItem> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('create_clep_log', {
    p_student_id: input.studentId,
    p_clep_date: input.clepDate,
    p_time_in: input.timeIn,
    p_time_out: input.timeOut,
    p_exact_minutes: input.exactMinutes,
    p_exact_hours: input.exactHours,
    p_place_name: input.placeName.trim(),
    p_place_address: input.placeAddress.trim(),
    p_activity: input.activity.trim(),
    p_photo_url: input.photoUrl,
    p_telemetry: input.telemetry,
  });
  if (error || !data) {
    throw toFriendlyError(error, 'Failed to log volunteer hours.');
  }
  return data as CohortFeedItem;
}

export async function deleteOwnClepLog(logId: string, studentId: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.rpc('delete_own_clep_log', {
    p_log_id: logId,
    p_student_id: studentId,
  });
  if (error) {
    throw toFriendlyError(error, 'Failed to delete log entry.');
  }
}

export async function saveCompletionProof(studentId: string, url: string): Promise<StudentProfile> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('save_completion_proof', {
    p_student_id: studentId,
    p_url: url,
  });
  if (error || !data) {
    throw toFriendlyError(error, 'Failed to save Proof of Completion.');
  }
  return data as StudentProfile;
}

export async function createPlannedShift(input: {
  studentId: string;
  shiftDate: string;
  timeIn: string;
  timeOut: string;
  placeName: string;
  placeAddress: string;
  plannedActivity: string;
  stage?: PlannedShiftStage;
}): Promise<PlannedShift> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('manage_planned_shift', {
    p_action: 'create',
    p_student_id: input.studentId,
    p_shift_date: input.shiftDate,
    p_time_in: input.timeIn,
    p_time_out: input.timeOut,
    p_place_name: input.placeName.trim(),
    p_place_address: input.placeAddress.trim(),
    p_planned_activity: input.plannedActivity.trim(),
    p_stage: input.stage ?? 'upcoming',
  });
  if (error || !data) {
    throw toFriendlyError(error, 'Could not create planned shift.');
  }
  return data as PlannedShift;
}

export async function movePlannedShiftStage(
  studentId: string,
  shiftId: string,
  stage: PlannedShiftStage,
): Promise<PlannedShift> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('manage_planned_shift', {
    p_action: 'move_stage',
    p_student_id: studentId,
    p_shift_id: shiftId,
    p_stage: stage,
  });
  if (error || !data) {
    throw toFriendlyError(error, 'Could not update shift stage.');
  }
  return data as PlannedShift;
}

export async function deletePlannedShift(studentId: string, shiftId: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.rpc('manage_planned_shift', {
    p_action: 'delete',
    p_student_id: studentId,
    p_shift_id: shiftId,
  });
  if (error) {
    throw toFriendlyError(error, 'Could not delete planned shift.');
  }
}

export async function toggleLogReaction(
  logId: string,
  studentId: string,
): Promise<{ log_id: string; reacted: boolean; reaction_count: number }> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('toggle_log_reaction', {
    p_log_id: logId,
    p_student_id: studentId,
  });
  if (error || !data) {
    throw toFriendlyError(error, 'Could not toggle reaction.');
  }
  return data as { log_id: string; reacted: boolean; reaction_count: number };
}

export async function adminGetDashboard(passcode: string): Promise<AdminDashboardData> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.rpc('admin_get_dashboard', {
    p_passcode: passcode,
  });
  if (error || !data) {
    throw toFriendlyError(error, 'Invalid admin passcode or unable to load monitor.');
  }
  return data as AdminDashboardData;
}

export async function adminResetPassword(
  passcode: string,
  studentId: string,
  newPassword: string,
): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.rpc('admin_reset_password', {
    p_passcode: passcode,
    p_student_id: studentId,
    p_new_password: newPassword,
  });
  if (error) {
    throw toFriendlyError(error, 'Failed to reset student password.');
  }
}

export async function adminDeleteLog(passcode: string, logId: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.rpc('admin_delete_log', {
    p_passcode: passcode,
    p_log_id: logId,
  });
  if (error) {
    throw toFriendlyError(error, 'Failed to remove log entry.');
  }
}
