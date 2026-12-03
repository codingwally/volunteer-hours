import type {
  AdminDashboardData,
  ApiHealthStatus,
  ClientTelemetry,
  FeedComment,
  FeedPostItem,
  PlannedShift,
  PlannedShiftStage,
  StudentPortalData,
  StudentProfile,
} from '../types';

async function apiRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const contentType = response.headers.get('Content-Type') || '';
  const isJson = contentType.includes('application/json');

  if (!response.ok) {
    if (isJson) {
      const payload = (await response.json()) as { error?: string };
      throw new Error(payload.error || `Request failed (${response.status})`);
    }
    const text = await response.text();
    throw new Error(text.trim() || `Request failed (${response.status})`);
  }

  if (!isJson) {
    throw new Error('Unexpected response format from server.');
  }
  return (await response.json()) as T;
}

export async function checkApiHealth(): Promise<ApiHealthStatus> {
  try {
    return await apiRequest<ApiHealthStatus>('/api/health', { method: 'GET' });
  } catch {
    return { ok: false, db_connected: false, admin_initialized: false };
  }
}

export async function signupStudent(
  fullName: string,
  username: string,
  password: string,
  telemetry: ClientTelemetry,
): Promise<StudentProfile> {
  return apiRequest<StudentProfile>('/api/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'signup',
      full_name: fullName.trim(),
      username: username.trim().toLowerCase(),
      password,
      telemetry,
    }),
  });
}

export async function loginStudent(
  username: string,
  password: string,
  telemetry: ClientTelemetry,
): Promise<StudentProfile> {
  return apiRequest<StudentProfile>('/api/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'login',
      username: username.trim().toLowerCase(),
      password,
      telemetry,
    }),
  });
}

export async function fetchStudentPortalData(studentId: string): Promise<StudentPortalData> {
  return apiRequest<StudentPortalData>(
    `/api/portal?student_id=${encodeURIComponent(studentId)}`,
    { method: 'GET' },
  );
}

async function uploadMediaFile(
  bucket: 'clep-photos' | 'clep-completion-proofs',
  studentId: string,
  blob: Blob,
  filename: string,
): Promise<string> {
  const form = new FormData();
  form.append('bucket', bucket);
  form.append('student_id', studentId);
  form.append('file', blob, filename);

  const result = await apiRequest<{ url: string }>('/api/media', {
    method: 'POST',
    body: form,
  });
  return result.url;
}

export async function uploadClepPhoto(
  studentId: string,
  blob: Blob,
  filename: string,
): Promise<string> {
  return uploadMediaFile('clep-photos', studentId, blob, filename);
}

export async function uploadCompletionProof(
  studentId: string,
  file: Blob,
  filename: string,
): Promise<string> {
  return uploadMediaFile('clep-completion-proofs', studentId, file, filename);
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

export async function createClepLog(input: CreateClepLogInput): Promise<FeedPostItem> {
  return apiRequest<FeedPostItem>('/api/logs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      student_id: input.studentId,
      clep_date: input.clepDate,
      time_in: input.timeIn,
      time_out: input.timeOut,
      exact_minutes: input.exactMinutes,
      exact_hours: input.exactHours,
      place_name: input.placeName.trim(),
      place_address: input.placeAddress.trim(),
      activity: input.activity.trim(),
      photo_url: input.photoUrl,
      telemetry: input.telemetry,
    }),
  });
}

export async function deleteOwnClepLog(logId: string, studentId: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(
    `/api/logs?id=${encodeURIComponent(logId)}&student_id=${encodeURIComponent(studentId)}`,
    { method: 'DELETE' },
  );
}

export async function saveCompletionProof(studentId: string, url: string): Promise<StudentProfile> {
  return apiRequest<StudentProfile>('/api/completion-proof', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ student_id: studentId, url }),
  });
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
  return apiRequest<PlannedShift>('/api/shifts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'create',
      student_id: input.studentId,
      shift_date: input.shiftDate,
      time_in: input.timeIn,
      time_out: input.timeOut,
      place_name: input.placeName.trim(),
      place_address: input.placeAddress.trim(),
      planned_activity: input.plannedActivity.trim(),
      stage: input.stage ?? 'upcoming',
    }),
  });
}

export async function movePlannedShiftStage(
  studentId: string,
  shiftId: string,
  stage: PlannedShiftStage,
): Promise<PlannedShift> {
  return apiRequest<PlannedShift>('/api/shifts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'move_stage',
      student_id: studentId,
      shift_id: shiftId,
      stage,
    }),
  });
}

export async function deletePlannedShift(studentId: string, shiftId: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>('/api/shifts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'delete',
      student_id: studentId,
      shift_id: shiftId,
    }),
  });
}

export async function toggleLogReaction(
  logId: string,
  studentId: string,
): Promise<{ log_id: string; reacted: boolean; reaction_count: number }> {
  return apiRequest<{ log_id: string; reacted: boolean; reaction_count: number }>(
    '/api/reactions',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ log_id: logId, student_id: studentId }),
    },
  );
}

export async function addLogComment(
  logId: string,
  studentId: string,
  body: string,
): Promise<FeedComment> {
  return apiRequest<FeedComment>('/api/comments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ log_id: logId, student_id: studentId, body: body.trim() }),
  });
}

export async function deleteLogComment(commentId: string, studentId: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(
    `/api/comments?id=${encodeURIComponent(commentId)}&student_id=${encodeURIComponent(studentId)}`,
    { method: 'DELETE' },
  );
}

export async function checkAdminStatus(): Promise<{ db_connected: boolean; initialized: boolean }> {
  try {
    return await apiRequest<{ db_connected: boolean; initialized: boolean }>('/api/admin', {
      method: 'GET',
    });
  } catch {
    return { db_connected: false, initialized: false };
  }
}

export async function adminSetupPasscode(passcode: string): Promise<AdminDashboardData> {
  return apiRequest<AdminDashboardData>('/api/admin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'setup', passcode }),
  });
}

export async function adminGetDashboard(passcode: string): Promise<AdminDashboardData> {
  return apiRequest<AdminDashboardData>('/api/admin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'dashboard', passcode }),
  });
}

export async function adminResetPassword(
  passcode: string,
  studentId: string,
  newPassword: string,
): Promise<void> {
  await apiRequest<{ updated: boolean }>('/api/admin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'reset_password',
      passcode,
      student_id: studentId,
      new_password: newPassword,
    }),
  });
}

export async function adminDeleteLog(passcode: string, logId: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>('/api/admin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'delete_log', passcode, log_id: logId }),
  });
}

export async function adminRotateExportToken(
  passcode: string,
): Promise<{ sheet_export_token: string }> {
  return apiRequest<{ sheet_export_token: string }>('/api/admin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'rotate_export_token', passcode }),
  });
}
