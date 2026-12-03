import { syncLogToGoogleSheets } from './sheets';
import type {
  ActivityCategory,
  HourLogRecord,
  LogStatus,
  ProfileRecord,
  ProgramTrack,
  WorkerEnv,
} from './types';

export { syncLogToGoogleSheets };

const ALLOWED_CATEGORIES: ReadonlySet<ActivityCategory> = new Set([
  'client_intake',
  'legal_research',
  'pleading_drafting',
  'court_observation',
  'community_legal_ed',
  'mediation_adr',
  'pro_bono_counsel',
  'other',
]);

const ALLOWED_TRACKS: ReadonlySet<ProgramTrack> = new Set([
  'clep_1',
  'clep_2',
  'ibp_volunteer',
]);

const CONSENT_VERSION = 'v1.0-clep-ph';

interface AuthenticatedUser {
  id: string;
  email: string;
}

interface CreateLogRequestBody {
  program_track?: ProgramTrack;
  activity_date?: string;
  start_time?: string | null;
  end_time?: string | null;
  hours?: number;
  category?: ActivityCategory;
  clinic_or_site?: string;
  supervising_lawyer?: string;
  description?: string;
  evidence_reference?: string | null;
  consent_recorded?: boolean;
  consent_version?: string;
}

interface ReviewLogRequestBody {
  status?: Extract<LogStatus, 'approved' | 'rejected'>;
  review_notes?: string;
}

function getCorsHeaders(request: Request, env: WorkerEnv): Record<string, string> {
  const origin = request.headers.get('Origin') ?? '';
  const allowedList = (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  const allowOrigin =
    allowedList.length === 0
      ? origin || '*'
      : allowedList.includes(origin) || allowedList.includes('*')
        ? origin || '*'
        : allowedList[0];

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  corsHeaders: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...corsHeaders,
    },
  });
}

function base64UrlToUint8Array(segment: string): Uint8Array {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLength = (4 - (padded.length % 4)) % 4;
  const binary = atob(`${padded}${'='.repeat(padLength)}`);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function verifyHs256Jwt(
  token: string,
  secret: string,
): Promise<{ sub: string; email?: string; exp?: number } | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [encodedHeader, encodedPayload, encodedSignature] = parts;
  const headerJson = new TextDecoder().decode(base64UrlToUint8Array(encodedHeader));
  const header = JSON.parse(headerJson) as { alg?: string };
  if (header.alg !== 'HS256') {
    // Allow asymmetric JWKS tokens to fall through to Supabase Auth /auth/v1/user verification
    return null;
  }

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  );

  const valid = await crypto.subtle.verify(
    'HMAC',
    key,
    base64UrlToUint8Array(encodedSignature),
    new TextEncoder().encode(`${encodedHeader}.${encodedPayload}`),
  );

  if (!valid) {
    throw new Error('Invalid JWT signature.');
  }

  const payloadJson = new TextDecoder().decode(base64UrlToUint8Array(encodedPayload));
  const payload = JSON.parse(payloadJson) as { sub?: string; email?: string; exp?: number };
  if (!payload.sub) {
    throw new Error('JWT missing subject claim.');
  }
  if (typeof payload.exp === 'number' && payload.exp <= Math.floor(Date.now() / 1000)) {
    throw new Error('JWT has expired.');
  }

  return { sub: payload.sub, email: payload.email, exp: payload.exp };
}

/**
 * Validates the caller's Supabase JWT cryptographically (when SUPABASE_JWT_SECRET is present
 * and alg === HS256) AND verifies active user status against Supabase Auth `/auth/v1/user`.
 */
async function authenticateSupabaseJwt(
  request: Request,
  env: WorkerEnv,
): Promise<AuthenticatedUser> {
  const authHeader = request.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    throw new Error('Missing Authorization Bearer token.');
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    throw new Error('Empty Authorization Bearer token.');
  }

  if (env.SUPABASE_JWT_SECRET?.trim()) {
    await verifyHs256Jwt(token, env.SUPABASE_JWT_SECRET.trim());
  }

  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
    throw new Error('Worker Supabase environment variables are not configured.');
  }

  const userRes = await fetch(`${env.SUPABASE_URL.replace(/\/$/, '')}/auth/v1/user`, {
    method: 'GET',
    headers: {
      apikey: env.SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
    },
  });

  if (!userRes.ok) {
    throw new Error('Supabase JWT validation failed or session expired.');
  }

  const user = (await userRes.json()) as { id?: string; email?: string };
  if (!user.id) {
    throw new Error('Authenticated user payload missing id.');
  }

  return {
    id: user.id,
    email: user.email ?? '',
  };
}

/**
 * Deterministic ISO-8601 Asia/Manila timestamp (+08:00) regardless of edge region.
 */
export function formatManilaTimestamp(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const lookup = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? '00';

  return `${lookup('year')}-${lookup('month')}-${lookup('day')}T${lookup('hour')}:${lookup('minute')}:${lookup('second')}+08:00`;
}

export function parseUserAgentSummary(userAgent: string): string {
  if (!userAgent || userAgent === 'unknown') return 'Unknown device';

  let browser = 'Browser';
  if (/Edg\//i.test(userAgent)) browser = 'Edge';
  else if (/Chrome\//i.test(userAgent) && !/Chromium/i.test(userAgent)) browser = 'Chrome';
  else if (/Firefox\//i.test(userAgent)) browser = 'Firefox';
  else if (/Safari\//i.test(userAgent) && !/Chrome\//i.test(userAgent)) browser = 'Safari';

  let os = 'Unknown OS';
  if (/iPhone|iPad|iPod/i.test(userAgent)) os = 'iOS';
  else if (/Android/i.test(userAgent)) os = 'Android';
  else if (/Mac OS X|Macintosh/i.test(userAgent)) os = 'macOS';
  else if (/Windows/i.test(userAgent)) os = 'Windows';
  else if (/Linux/i.test(userAgent)) os = 'Linux';

  return `${browser} on ${os}`;
}

function captureClientIp(request: Request): string {
  const cfIp = request.headers.get('CF-Connecting-IP')?.trim();
  if (cfIp) return cfIp;

  const forwarded = request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim();
  if (forwarded) return forwarded;

  return 'unknown';
}

async function fetchProfileById(env: WorkerEnv, userId: string): Promise<ProfileRecord | null> {
  const baseUrl = env.SUPABASE_URL.replace(/\/$/, '');
  const res = await fetch(
    `${baseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}&select=*&limit=1`,
    {
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      },
    },
  );

  if (!res.ok) {
    throw new Error(`Failed to fetch participant profile (${res.status}).`);
  }

  const rows = (await res.json()) as ProfileRecord[];
  return rows[0] ?? null;
}

async function updateSheetsSyncMetadata(
  env: WorkerEnv,
  logId: string,
  rowRef: string | undefined,
): Promise<void> {
  const baseUrl = env.SUPABASE_URL.replace(/\/$/, '');
  await fetch(`${baseUrl}/rest/v1/hour_logs?id=eq.${encodeURIComponent(logId)}`, {
    method: 'PATCH',
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify({
      sheets_synced_at: new Date().toISOString(),
      sheets_row_ref: rowRef ?? null,
    }),
  });
}

async function handleCreateLog(
  request: Request,
  env: WorkerEnv,
  corsHeaders: Record<string, string>,
): Promise<Response> {
  let user: AuthenticatedUser;
  try {
    user = await authenticateSupabaseJwt(request, env);
  } catch (error) {
    return jsonResponse(
      {
        error: error instanceof Error ? error.message : 'Unauthorized',
        code: 'UNAUTHORIZED',
      },
      401,
      corsHeaders,
    );
  }

  let body: CreateLogRequestBody;
  try {
    body = (await request.json()) as CreateLogRequestBody;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.', code: 'INVALID_JSON' }, 400, corsHeaders);
  }

  // Strict mandatory consent gate
  if (body.consent_recorded !== true) {
    return jsonResponse(
      {
        error: 'Explicit verification consent (consent_recorded === true) is required before logging hours.',
        code: 'CONSENT_REQUIRED',
      },
      400,
      corsHeaders,
    );
  }

  const activityDate = body.activity_date?.trim() ?? '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(activityDate)) {
    return jsonResponse(
      { error: 'activity_date must be formatted as YYYY-MM-DD.', code: 'INVALID_DATE' },
      400,
      corsHeaders,
    );
  }

  const hours = Number(body.hours);
  if (!Number.isFinite(hours) || hours <= 0 || hours > 24) {
    return jsonResponse(
      { error: 'hours must be a number greater than 0 and at most 24.', code: 'INVALID_HOURS' },
      400,
      corsHeaders,
    );
  }

  const category = body.category;
  if (!category || !ALLOWED_CATEGORIES.has(category)) {
    return jsonResponse({ error: 'Invalid activity category.', code: 'INVALID_CATEGORY' }, 400, corsHeaders);
  }

  const clinicOrSite = body.clinic_or_site?.trim() ?? '';
  const supervisingLawyer = body.supervising_lawyer?.trim() ?? '';
  const description = body.description?.trim() ?? '';

  if (clinicOrSite.length < 2 || supervisingLawyer.length < 2 || description.length < 10) {
    return jsonResponse(
      {
        error: 'clinic_or_site, supervising_lawyer, and description (min 10 chars) are required.',
        code: 'VALIDATION_ERROR',
      },
      400,
      corsHeaders,
    );
  }

  const profile = await fetchProfileById(env, user.id);
  if (!profile) {
    return jsonResponse(
      { error: 'Participant profile not found. Complete registration first.', code: 'PROFILE_NOT_FOUND' },
      404,
      corsHeaders,
    );
  }

  const programTrack: ProgramTrack =
    body.program_track && ALLOWED_TRACKS.has(body.program_track)
      ? body.program_track
      : profile.program_track;

  // Authoritative server-side verification capture
  const now = new Date();
  const submittedAtUtc = now.toISOString();
  const submittedAtManila = formatManilaTimestamp(now);
  const submittedIp = captureClientIp(request);
  const submittedUserAgent = request.headers.get('User-Agent')?.trim() || 'unknown';
  const submittedDeviceSummary = parseUserAgentSummary(submittedUserAgent);

  const insertPayload = {
    user_id: user.id,
    program_track: programTrack,
    activity_date: activityDate,
    start_time: body.start_time || null,
    end_time: body.end_time || null,
    hours: Math.round(hours * 100) / 100,
    category,
    clinic_or_site: clinicOrSite,
    supervising_lawyer: supervisingLawyer,
    description,
    evidence_reference: body.evidence_reference?.trim() || null,
    status: 'pending' as const,
    consent_recorded: true,
    consent_version: body.consent_version?.trim() || CONSENT_VERSION,
    submitted_at_utc: submittedAtUtc,
    submitted_at_manila: submittedAtManila,
    submitted_ip: submittedIp,
    submitted_user_agent: submittedUserAgent,
    submitted_device_summary: submittedDeviceSummary,
    verification_source: 'worker' as const,
  };

  const baseUrl = env.SUPABASE_URL.replace(/\/$/, '');
  const insertRes = await fetch(`${baseUrl}/rest/v1/hour_logs`, {
    method: 'POST',
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
    body: JSON.stringify(insertPayload),
  });

  if (!insertRes.ok) {
    const errBody = await insertRes.text();
    return jsonResponse(
      { error: `Failed to store hour log (${insertRes.status}): ${errBody}`, code: 'DB_INSERT_FAILED' },
      500,
      corsHeaders,
    );
  }

  const insertedRows = (await insertRes.json()) as HourLogRecord[];
  const createdLog = insertedRows[0];

  const sheetsSync = await syncLogToGoogleSheets(env, {
    eventType: 'submitted',
    log: createdLog,
    participant: profile,
  });

  if (sheetsSync.synced && createdLog?.id) {
    await updateSheetsSyncMetadata(env, createdLog.id, sheetsSync.rowRef);
    createdLog.sheets_synced_at = new Date().toISOString();
    createdLog.sheets_row_ref = sheetsSync.rowRef ?? null;
  }

  return jsonResponse(
    {
      log: createdLog,
      verification: {
        submitted_at_manila: submittedAtManila,
        submitted_ip: submittedIp,
        submitted_device_summary: submittedDeviceSummary,
      },
      sheetsSync,
    },
    201,
    corsHeaders,
  );
}

async function handleReviewLog(
  request: Request,
  env: WorkerEnv,
  logId: string,
  corsHeaders: Record<string, string>,
): Promise<Response> {
  let reviewer: AuthenticatedUser;
  try {
    reviewer = await authenticateSupabaseJwt(request, env);
  } catch (error) {
    return jsonResponse(
      {
        error: error instanceof Error ? error.message : 'Unauthorized',
        code: 'UNAUTHORIZED',
      },
      401,
      corsHeaders,
    );
  }

  const reviewerProfile = await fetchProfileById(env, reviewer.id);
  if (!reviewerProfile || reviewerProfile.role !== 'admin') {
    return jsonResponse(
      { error: 'Only clinic administrators can review hour logs.', code: 'FORBIDDEN' },
      403,
      corsHeaders,
    );
  }

  let body: ReviewLogRequestBody;
  try {
    body = (await request.json()) as ReviewLogRequestBody;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.', code: 'INVALID_JSON' }, 400, corsHeaders);
  }

  if (body.status !== 'approved' && body.status !== 'rejected') {
    return jsonResponse(
      { error: 'status must be either "approved" or "rejected".', code: 'INVALID_STATUS' },
      400,
      corsHeaders,
    );
  }

  const reviewNotes = body.review_notes?.trim() ?? '';
  if (body.status === 'rejected' && reviewNotes.length < 3) {
    return jsonResponse(
      { error: 'A concise review_notes reason is required when rejecting an entry.', code: 'NOTES_REQUIRED' },
      400,
      corsHeaders,
    );
  }

  const baseUrl = env.SUPABASE_URL.replace(/\/$/, '');
  const patchRes = await fetch(
    `${baseUrl}/rest/v1/hour_logs?id=eq.${encodeURIComponent(logId)}`,
    {
      method: 'PATCH',
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify({
        status: body.status,
        reviewed_by: reviewer.id,
        reviewed_at: new Date().toISOString(),
        review_notes: reviewNotes || null,
      }),
    },
  );

  if (!patchRes.ok) {
    const errBody = await patchRes.text();
    return jsonResponse(
      { error: `Failed to review log (${patchRes.status}): ${errBody}`, code: 'DB_UPDATE_FAILED' },
      500,
      corsHeaders,
    );
  }

  const rows = (await patchRes.json()) as HourLogRecord[];
  const updatedLog = rows[0];
  if (!updatedLog) {
    return jsonResponse({ error: 'Hour log not found.', code: 'NOT_FOUND' }, 404, corsHeaders);
  }

  const participant = await fetchProfileById(env, updatedLog.user_id);
  const sheetsSync = participant
    ? await syncLogToGoogleSheets(env, {
        eventType: body.status,
        log: updatedLog,
        participant,
        reviewerEmail: reviewerProfile.email,
      })
    : { synced: false, skipped: true, reason: 'Participant profile missing.' };

  if (sheetsSync.synced) {
    await updateSheetsSyncMetadata(env, updatedLog.id, sheetsSync.rowRef);
  }

  return jsonResponse({ log: updatedLog, sheetsSync }, 200, corsHeaders);
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const corsHeaders = getCorsHeaders(request, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    if (request.method === 'GET' && path === '/api/health') {
      const sheetsConfigured = Boolean(
        env.GOOGLE_SHEETS_SPREADSHEET_ID?.trim() &&
          env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim() &&
          env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.trim(),
      );

      return jsonResponse(
        {
          ok: true,
          service: 'volunteer-hours-worker',
          timezone: 'Asia/Manila',
          timestampManila: formatManilaTimestamp(new Date()),
          sheetsConfigured,
        },
        200,
        corsHeaders,
      );
    }

    if (request.method === 'POST' && path === '/api/logs') {
      return handleCreateLog(request, env, corsHeaders);
    }

    const reviewMatch = path.match(/^\/api\/logs\/([0-9a-fA-F-]{36})\/review$/);
    if (request.method === 'PATCH' && reviewMatch) {
      return handleReviewLog(request, env, reviewMatch[1], corsHeaders);
    }

    return jsonResponse({ error: 'Route not found.', code: 'NOT_FOUND' }, 404, corsHeaders);
  },
};
