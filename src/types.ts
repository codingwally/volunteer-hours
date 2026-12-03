export type UserRole = 'student' | 'lawyer' | 'admin';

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

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  program_track: ProgramTrack;
  school_or_chapter: string;
  student_or_roll_number: string | null;
  cohort_label: string;
  required_hours: number;
  created_at?: string;
  updated_at?: string;
}

export interface HourLog {
  id: string;
  user_id: string;
  program_track: ProgramTrack;
  activity_date: string; // YYYY-MM-DD
  start_time: string | null;
  end_time: string | null;
  hours: number;
  category: ActivityCategory;
  clinic_or_site: string;
  supervising_lawyer: string;
  description: string;
  evidence_reference: string | null;
  status: LogStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  consent_recorded: boolean;
  consent_version: string;
  submitted_at_utc: string;
  submitted_at_manila: string;
  submitted_ip: string | null;
  submitted_user_agent: string | null;
  submitted_device_summary: string | null;
  verification_source: 'worker' | 'direct_rls';
  sheets_synced_at: string | null;
  sheets_row_ref: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface HourLogWithParticipant extends HourLog {
  participant: Pick<
    Profile,
    'id' | 'full_name' | 'email' | 'program_track' | 'school_or_chapter' | 'student_or_roll_number' | 'cohort_label' | 'required_hours'
  >;
}

export interface NewLogInput {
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
  consent_recorded: boolean;
}

export interface ReviewDecisionInput {
  logId: string;
  status: Extract<LogStatus, 'approved' | 'rejected'>;
  review_notes: string;
}

export const CONSENT_VERSION = 'v1.0-clep-ph';

export const CONSENT_STATEMENT =
  'I certify under my law student / legal aid honor commitment (Rule 138-A, Revised Law Student Practice Rule) that the volunteer hours and tasks reported above are true and personally rendered. Pursuant to the Data Privacy Act of 2012 (RA 10173), I consent to server-side capture of my Asia/Manila submission timestamp, IP address, and browser/device user-agent strictly for clinic verification and audit review.';

export const CATEGORY_LABELS: Record<ActivityCategory, string> = {
  client_intake: 'Client Intake & Interview',
  legal_research: 'Legal Research & Memo',
  pleading_drafting: 'Pleading / Affidavit Drafting',
  court_observation: 'Court Observation',
  community_legal_ed: 'Community Legal Education',
  mediation_adr: 'Mediation / ADR Assistance',
  pro_bono_counsel: 'Pro Bono Legal Counsel',
  other: 'Other Clinic Service',
};

export const TRACK_LABELS: Record<ProgramTrack, { short: string; full: string }> = {
  clep_1: {
    short: 'CLEP 1',
    full: 'CLEP Level 1 — Law Student Pilot',
  },
  clep_2: {
    short: 'CLEP 2',
    full: 'CLEP Level 2 — Supervised Practice',
  },
  ibp_volunteer: {
    short: 'IBP Pro Bono',
    full: 'IBP Volunteer Lawyer Legal Aid',
  },
};
