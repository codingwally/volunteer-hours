import { parseDeviceAndBrowser } from '../../../src/lib/telemetry';

export interface D1Env {
  DB?: D1Database;
  ADMIN_PASSCODE?: string;
  SHEET_EXPORT_TOKEN?: string;
}

export interface TelemetryInput {
  logged_at_manila?: string | null;
  ip_address?: string | null;
  location?: string | null;
  isp?: string | null;
  device_model?: string | null;
  os_browser?: string | null;
  user_agent?: string | null;
}

export interface ResolvedTelemetry {
  logged_at_manila: string;
  ip_address: string | null;
  location: string | null;
  isp: string | null;
  device_model: string;
  os_browser: string;
  user_agent: string;
}

const SCHEMA_STATEMENTS: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS students (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    completion_proof_url TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  )`,
  `CREATE TABLE IF NOT EXISTS clep_logs (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    clep_date TEXT NOT NULL,
    time_in TEXT NOT NULL,
    time_out TEXT NOT NULL,
    exact_minutes INTEGER NOT NULL CHECK (exact_minutes > 0 AND exact_minutes <= 1440),
    exact_hours REAL NOT NULL CHECK (exact_hours > 0 AND exact_hours <= 24),
    place_name TEXT NOT NULL,
    place_address TEXT NOT NULL,
    activity TEXT NOT NULL,
    photo_url TEXT,
    logged_at_manila TEXT NOT NULL,
    ip_address TEXT,
    location TEXT,
    isp TEXT,
    device_model TEXT,
    os_browser TEXT,
    user_agent TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  )`,
  `CREATE TABLE IF NOT EXISTS planned_shifts (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    shift_date TEXT NOT NULL,
    time_in TEXT NOT NULL,
    time_out TEXT NOT NULL,
    place_name TEXT NOT NULL,
    place_address TEXT NOT NULL,
    planned_activity TEXT NOT NULL,
    stage TEXT NOT NULL DEFAULT 'upcoming' CHECK (stage IN ('upcoming', 'in_progress', 'completed')),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  )`,
  `CREATE TABLE IF NOT EXISTS login_logs (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    username TEXT NOT NULL,
    full_name TEXT NOT NULL,
    logged_in_at_manila TEXT NOT NULL,
    ip_address TEXT,
    location TEXT,
    isp TEXT,
    device_model TEXT,
    os_browser TEXT,
    user_agent TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  )`,
  `CREATE TABLE IF NOT EXISTS log_reactions (
    id TEXT PRIMARY KEY,
    log_id TEXT NOT NULL REFERENCES clep_logs(id) ON DELETE CASCADE,
    student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    UNIQUE (log_id, student_id)
  )`,
  `CREATE TABLE IF NOT EXISTS log_comments (
    id TEXT PRIMARY KEY,
    log_id TEXT NOT NULL REFERENCES clep_logs(id) ON DELETE CASCADE,
    student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  )`,
  `CREATE TABLE IF NOT EXISTS media_files (
    id TEXT PRIMARY KEY,
    bucket TEXT NOT NULL CHECK (bucket IN ('clep-photos', 'clep-completion-proofs')),
    student_id TEXT NOT NULL,
    filename TEXT NOT NULL,
    content_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    data BLOB NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  )`,
  `CREATE INDEX IF NOT EXISTS idx_clep_logs_student_date ON clep_logs (student_id, clep_date DESC, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_clep_logs_created_desc ON clep_logs (created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_planned_shifts_student_date ON planned_shifts (student_id, shift_date ASC, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_login_logs_student_created ON login_logs (student_id, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_login_logs_created_desc ON login_logs (created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_log_reactions_log_id ON log_reactions (log_id)`,
  `CREATE INDEX IF NOT EXISTS idx_log_reactions_student_id ON log_reactions (student_id)`,
  `CREATE INDEX IF NOT EXISTS idx_log_comments_log_created ON log_comments (log_id, created_at ASC)`,
  `CREATE INDEX IF NOT EXISTS idx_media_files_student ON media_files (student_id)`,
];

let initializedDbRef: D1Database | null = null;

export async function ensureSchema(db: D1Database, env?: D1Env): Promise<void> {
  if (initializedDbRef === db) {
    return;
  }

  const statements = SCHEMA_STATEMENTS.map((sql) => db.prepare(sql));
  await db.batch(statements);

  // Optionally sync environment-provided admin passcode or export token on cold start
  const envPasscode = env?.ADMIN_PASSCODE?.trim();
  if (envPasscode) {
    const existing = await db
      .prepare(`SELECT value FROM app_settings WHERE key = 'admin_passcode_hash'`)
      .first<{ value: string }>();
    if (!existing) {
      const hashed = await hashSecret(envPasscode);
      await db
        .prepare(`INSERT OR IGNORE INTO app_settings (key, value) VALUES ('admin_passcode_hash', ?)`)
        .bind(hashed)
        .run();
    }
  }

  const envExportToken = env?.SHEET_EXPORT_TOKEN?.trim();
  if (envExportToken) {
    await db
      .prepare(`INSERT OR IGNORE INTO app_settings (key, value) VALUES ('sheet_export_token', ?)`)
      .bind(envExportToken)
      .run();
  } else {
    const existingToken = await db
      .prepare(`SELECT value FROM app_settings WHERE key = 'sheet_export_token'`)
      .first<{ value: string }>();
    if (!existingToken) {
      await db
        .prepare(`INSERT OR IGNORE INTO app_settings (key, value) VALUES ('sheet_export_token', ?)`)
        .bind(generateAlphanumericToken(24))
        .run();
    }
  }

  initializedDbRef = db;
}

export function resetSchemaCacheForTests(): void {
  initializedDbRef = null;
}

export function requireDb(env: D1Env): D1Database | null {
  return env.DB ?? null;
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export function errorResponse(message: string, status = 400): Response {
  return jsonResponse({ error: message }, status);
}

export function dbMissingResponse(): Response {
  return jsonResponse(
    {
      error:
        'Cloudflare D1 database binding "DB" is not connected yet. Bind your free D1 database in Cloudflare Pages → Settings → Bindings.',
      code: 'DB_NOT_BOUND',
    },
    503,
  );
}

export function generateAlphanumericToken(length = 24): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(length * 2);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < bytes.length && out.length < length; i += 1) {
    if (bytes[i] < 248) {
      out += alphabet[bytes[i] % alphabet.length];
    }
  }
  while (out.length < length) {
    const extra = new Uint8Array(1);
    crypto.getRandomValues(extra);
    if (extra[0] < 248) {
      out += alphabet[extra[0] % alphabet.length];
    }
  }
  return out;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function constantTimeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i += 1) {
    diff |= ab[i] ^ bb[i];
  }
  return diff === 0;
}

const PBKDF2_ITERATIONS = 100_000;

export async function hashSecret(plain: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(plain),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  return `pbkdf2$${PBKDF2_ITERATIONS}$${bytesToHex(salt)}$${bytesToHex(new Uint8Array(derived))}`;
}

export async function verifySecret(plain: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
  const iterations = Number(parts[1]);
  if (!Number.isFinite(iterations) || iterations < 10_000) return false;
  const salt = hexToBytes(parts[2]);
  const expectedHex = parts[3];

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(plain),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );
  const actualHex = bytesToHex(new Uint8Array(derived));
  return constantTimeEqual(actualHex, expectedHex);
}

export function formatManilaTimestampNow(date = new Date()): string {
  const formatted = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(date);
  return `${formatted} PHT`;
}

export function getManilaDateIso(date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

interface CfRequestMeta {
  city?: string;
  region?: string;
  country?: string;
  asOrganization?: string;
}

export function extractServerTelemetry(
  request: Request,
  client?: TelemetryInput | null,
): ResolvedTelemetry {
  const cf = (request as Request & { cf?: CfRequestMeta }).cf;
  const headerIp =
    request.headers.get('CF-Connecting-IP')?.trim() ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    null;

  const cfLocation = cf
    ? [cf.city, cf.region, cf.country].map((v) => v?.trim()).filter(Boolean).join(', ') || null
    : null;

  const cfIsp = cf?.asOrganization?.trim() || null;

  const userAgent =
    request.headers.get('User-Agent')?.trim() || client?.user_agent?.trim() || '';
  const parsedUa = parseDeviceAndBrowser(userAgent);

  return {
    logged_at_manila: formatManilaTimestampNow(),
    ip_address: headerIp || client?.ip_address?.trim() || null,
    location: cfLocation || client?.location?.trim() || null,
    isp: cfIsp || client?.isp?.trim() || null,
    device_model: client?.device_model?.trim() || parsedUa.deviceModel,
    os_browser: client?.os_browser?.trim() || parsedUa.osBrowser,
    user_agent: userAgent,
  };
}

export async function verifyAdminPasscode(
  db: D1Database,
  env: D1Env,
  passcode: string,
): Promise<boolean> {
  const trimmed = (passcode || '').trim();
  if (!trimmed) return false;

  const envPasscode = env.ADMIN_PASSCODE?.trim();
  if (envPasscode && constantTimeEqual(trimmed, envPasscode)) {
    return true;
  }

  const row = await db
    .prepare(`SELECT value FROM app_settings WHERE key = 'admin_passcode_hash'`)
    .first<{ value: string }>();

  if (!row?.value) return false;
  return verifySecret(trimmed, row.value);
}
