export type ProgramTrack = 'clep_1' | 'clep_2' | 'ibp_volunteer';

export type LogStatus = 'pending' | 'approved' | 'rejected';

export type ActivityCategory =
  | 'client_intake'
  | 'legal_research'
  | 'pleading_drafting'
  | 'court_observation'
  | 'community_legal_ed'
  | 'mediation_adr'
  | 'pro_bono_counsel'
  | 'other';

export interface WorkerEnv {
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  SUPABASE_JWT_SECRET?: string;
  ALLOWED_ORIGINS?: string;
  GOOGLE_SHEETS_SPREADSHEET_ID?: string;
  GOOGLE_SHEETS_TAB_NAME?: string;
  GOOGLE_SERVICE_ACCOUNT_EMAIL?: string;
  GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?: string;
}

export interface ProfileRecord {
  id: string;
  email: string;
  full_name: string;
  role: 'student' | 'lawyer' | 'admin';
  program_track: ProgramTrack;
  school_or_chapter: string;
  student_or_roll_number: string | null;
  cohort_label: string;
  required_hours: number;
}

export interface HourLogRecord {
  id: string;
  user_id: string;
  program_track: ProgramTrack;
  activity_date: string;
  start_time: string | null;
  end_time: string | null;
  hours: number;
  category: ActivityCategory;
  clinic_or_site: string;
  supervising_lawyer: string;
  description: string;
  evidence_reference: string | null;
  status: LogStatus;
  consent_recorded: boolean;
  consent_version: string;
  submitted_at_utc: string;
  submitted_at_manila: string;
  submitted_ip: string | null;
  submitted_user_agent: string | null;
  submitted_device_summary: string | null;
  verification_source: 'worker' | 'direct_rls';
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  sheets_synced_at: string | null;
  sheets_row_ref: string | null;
}

export interface SheetsSyncPayload {
  eventType: 'submitted' | 'approved' | 'rejected';
  log: HourLogRecord;
  participant: Pick<
    ProfileRecord,
    'full_name' | 'email' | 'program_track' | 'school_or_chapter' | 'student_or_roll_number'
  >;
  reviewerEmail?: string | null;
}

export interface SheetsSyncResult {
  synced: boolean;
  skipped: boolean;
  reason?: string;
  rowRef?: string;
}
