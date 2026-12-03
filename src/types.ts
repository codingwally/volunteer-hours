export const CLEP_TARGET_HOURS = 60;
export const CLEP_TARGET_MINUTES = 60 * 60; // 3600 exact minutes

export type StudentTab = 'feed' | 'hours' | 'schedule';

export type PlannedShiftStage = 'upcoming' | 'in_progress' | 'completed';

export type TimePeriod = 'AM' | 'PM';

export interface TimeParts {
  hour: number; // 1..12
  minute: number; // 0..59
  period: TimePeriod;
}

export interface DurationCalculation {
  valid: boolean;
  exactMinutes: number;
  exactHours: number;
  humanLabel: string;
  error?: string;
}

export interface ClientTelemetry {
  logged_at_manila: string;
  ip_address: string | null;
  location: string | null;
  isp: string | null;
  device_model: string;
  os_browser: string;
  user_agent: string;
}

export interface StudentProfile {
  id: string;
  full_name: string;
  username: string;
  completion_proof_url: string | null;
  created_at: string;
}

export interface ClepLog {
  id: string;
  student_id: string;
  clep_date: string; // YYYY-MM-DD
  time_in: string; // e.g. "8:07 AM"
  time_out: string; // e.g. "11:43 AM"
  exact_minutes: number;
  exact_hours: number;
  place_name: string;
  place_address: string;
  activity: string;
  photo_url: string | null;
  logged_at_manila: string;
  created_at: string;
}

export interface FeedComment {
  id: string;
  log_id: string;
  student_id: string;
  full_name: string;
  username: string;
  body: string;
  created_at: string;
}

export interface FeedPostItem extends ClepLog {
  full_name: string;
  username: string;
  reaction_count: number;
  reacted_by_me: boolean;
  comments: FeedComment[];
}

export interface PlannedShift {
  id: string;
  student_id: string;
  shift_date: string; // YYYY-MM-DD
  time_in: string;
  time_out: string;
  place_name: string;
  place_address: string;
  planned_activity: string;
  stage: PlannedShiftStage;
  created_at: string;
}

export interface TopStudentRank {
  id: string;
  full_name: string;
  username: string;
  total_hours: number;
  log_count: number;
}

export interface ProgramImpactSummary {
  total_hours: number;
  total_sessions: number;
  total_students: number;
  top_students: TopStudentRank[];
}

export interface StudentPortalData {
  student: StudentProfile;
  total_minutes: number;
  total_hours: number;
  own_logs: ClepLog[];
  planned_shifts: PlannedShift[];
  feed_posts: FeedPostItem[];
  program_impact?: ProgramImpactSummary;
}

export interface PrefillShiftPayload {
  shiftId?: string;
  date: string;
  timeIn: string;
  timeOut: string;
  placeName: string;
  placeAddress: string;
  activity: string;
}

export interface ClepSitePreset {
  name: string;
  address: string;
  category: string;
}

export interface LastLoginInfo {
  logged_in_at_manila: string;
  ip_address: string | null;
  location: string | null;
  isp: string | null;
  device_model: string | null;
  os_browser: string | null;
}

export interface AdminStudentSummary extends StudentProfile {
  total_minutes: number;
  total_hours: number;
  log_count: number;
  last_login: LastLoginInfo | null;
}

export interface AdminClepLog extends ClepLog {
  full_name: string;
  username: string;
  ip_address: string | null;
  location: string | null;
  isp: string | null;
  device_model: string | null;
  os_browser: string | null;
  user_agent: string | null;
}

export interface LoginLog {
  id: string;
  student_id: string;
  username: string;
  full_name: string;
  logged_in_at_manila: string;
  ip_address: string | null;
  location: string | null;
  isp: string | null;
  device_model: string | null;
  os_browser: string | null;
  user_agent: string | null;
  created_at: string;
}

export interface AdminDashboardData {
  summary: {
    total_students: number;
    completed_students: number;
    total_cohort_hours: number;
    logins_today: number;
  };
  sheet_export_token?: string;
  students: AdminStudentSummary[];
  clep_logs: AdminClepLog[];
  login_logs: LoginLog[];
}

export interface ApiHealthStatus {
  ok: boolean;
  db_connected: boolean;
  admin_initialized: boolean;
}
