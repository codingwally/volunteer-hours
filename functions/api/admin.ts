import {
  type D1Env,
  dbMissingResponse,
  ensureSchema,
  errorResponse,
  generateAlphanumericToken,
  getManilaDateIso,
  hashSecret,
  jsonResponse,
  requireDb,
  verifyAdminPasscode,
} from './_lib/db';

interface AdminPostBody {
  action?:
    | 'setup'
    | 'dashboard'
    | 'reset_password'
    | 'delete_log'
    | 'delete_student'
    | 'rotate_export_token'
    | 'change_passcode';
  passcode?: string;
  new_passcode?: string;
  student_id?: string;
  new_password?: string;
  log_id?: string;
}

interface StudentAggRow {
  id: string;
  full_name: string;
  username: string;
  completion_proof_url: string | null;
  created_at: string;
  total_minutes: number;
  log_count: number;
}

interface LoginLogRow {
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

async function buildAdminDashboardPayload(db: D1Database, env: D1Env) {
  const [studentsRes, logsRes, loginsRes, tokenRow] = await Promise.all([
    db
      .prepare(
        `SELECT
           s.id, s.full_name, s.username, s.completion_proof_url, s.created_at,
           COALESCE(SUM(l.exact_minutes), 0) AS total_minutes,
           COUNT(l.id) AS log_count
         FROM students s
         LEFT JOIN clep_logs l ON l.student_id = s.id
         GROUP BY s.id
         ORDER BY total_minutes DESC, s.created_at ASC`,
      )
      .all<StudentAggRow>(),
    db
      .prepare(
        `SELECT
           l.id, l.student_id, s.full_name, s.username,
           l.clep_date, l.time_in, l.time_out, l.exact_minutes, l.exact_hours,
           l.place_name, l.place_address, l.activity, l.photo_url,
           l.logged_at_manila, l.ip_address, l.location, l.isp,
           l.device_model, l.os_browser, l.user_agent, l.created_at
         FROM clep_logs l
         JOIN students s ON s.id = l.student_id
         ORDER BY l.created_at DESC`,
      )
      .all(),
    db
      .prepare(
        `SELECT
           id, student_id, username, full_name, logged_in_at_manila,
           ip_address, location, isp, device_model, os_browser, user_agent, created_at
         FROM login_logs
         ORDER BY created_at DESC`,
      )
      .all<LoginLogRow>(),
    db
      .prepare(`SELECT value FROM app_settings WHERE key = 'sheet_export_token'`)
      .first<{ value: string }>(),
  ]);

  const loginLogs = loginsRes.results ?? [];
  const lastLoginByStudent = new Map<string, LoginLogRow>();
  const todayManilaIso = getManilaDateIso(new Date());
  let loginsToday = 0;

  for (const log of loginLogs) {
    if (!lastLoginByStudent.has(log.student_id)) {
      lastLoginByStudent.set(log.student_id, log);
    }
    if (getManilaDateIso(new Date(log.created_at)) === todayManilaIso) {
      loginsToday += 1;
    }
  }

  let totalCohortMinutes = 0;
  let completedStudents = 0;

  const students = (studentsRes.results ?? []).map((st) => {
    const mins = Number(st.total_minutes ?? 0);
    const hrs = Math.round((mins / 60) * 100) / 100;
    totalCohortMinutes += mins;
    if (mins >= 3600) completedStudents += 1;
    const latest = lastLoginByStudent.get(st.id) ?? null;

    return {
      id: st.id,
      full_name: st.full_name,
      username: st.username,
      completion_proof_url: st.completion_proof_url,
      created_at: st.created_at,
      total_minutes: mins,
      total_hours: hrs,
      log_count: Number(st.log_count ?? 0),
      last_login: latest
        ? {
            logged_in_at_manila: latest.logged_in_at_manila,
            ip_address: latest.ip_address,
            location: latest.location,
            isp: latest.isp,
            device_model: latest.device_model,
            os_browser: latest.os_browser,
          }
        : null,
    };
  });

  const exportToken = env.SHEET_EXPORT_TOKEN?.trim() || tokenRow?.value || '';

  return {
    summary: {
      total_students: students.length,
      completed_students: completedStudents,
      total_cohort_hours: Math.round((totalCohortMinutes / 60) * 100) / 100,
      logins_today: loginsToday,
    },
    sheet_export_token: exportToken,
    students,
    clep_logs: logsRes.results ?? [],
    login_logs: loginLogs,
  };
}

export const onRequestGet: PagesFunction<D1Env> = async ({ env }) => {
  const db = requireDb(env);
  if (!db) {
    return jsonResponse({ db_connected: false, initialized: false });
  }

  await ensureSchema(db, env);
  const existing = await db
    .prepare(`SELECT value FROM app_settings WHERE key = 'admin_passcode_hash'`)
    .first<{ value: string }>();

  return jsonResponse({
    db_connected: true,
    initialized: Boolean(existing?.value || env.ADMIN_PASSCODE?.trim()),
  });
};

export const onRequestPost: PagesFunction<D1Env> = async ({ request, env }) => {
  const db = requireDb(env);
  if (!db) return dbMissingResponse();

  await ensureSchema(db, env);

  let body: AdminPostBody;
  try {
    body = (await request.json()) as AdminPostBody;
  } catch {
    return errorResponse('Invalid JSON payload.', 400);
  }

  const action = body.action;
  const passcode = (body.passcode ?? '').trim();

  // One-time secure first-run passcode setup (only succeeds if no admin passcode exists yet)
  if (action === 'setup') {
    const existing = await db
      .prepare(`SELECT value FROM app_settings WHERE key = 'admin_passcode_hash'`)
      .first<{ value: string }>();

    if (existing?.value || env.ADMIN_PASSCODE?.trim()) {
      return errorResponse('Admin passcode is already initialized. Please sign in instead.', 409);
    }

    if (passcode.length < 6) {
      return errorResponse('Admin passcode must be at least 6 characters long.', 400);
    }

    const hashed = await hashSecret(passcode);
    await db
      .prepare(`INSERT INTO app_settings (key, value) VALUES ('admin_passcode_hash', ?)`)
      .bind(hashed)
      .run();

    const payload = await buildAdminDashboardPayload(db, env);
    return jsonResponse(payload, 201);
  }

  // Every other admin action requires a valid admin passcode
  const authorized = await verifyAdminPasscode(db, env, passcode);
  if (!authorized) {
    return errorResponse('Invalid admin passcode.', 401);
  }

  if (action === 'dashboard') {
    const payload = await buildAdminDashboardPayload(db, env);
    return jsonResponse(payload);
  }

  if (action === 'reset_password') {
    const studentId = (body.student_id ?? '').trim();
    const newPassword = body.new_password ?? '';
    if (!studentId || newPassword.length < 6) {
      return errorResponse('Student ID and a password of at least 6 characters are required.', 400);
    }
    const newHash = await hashSecret(newPassword);
    const result = await db
      .prepare(`UPDATE students SET password_hash = ? WHERE id = ?`)
      .bind(newHash, studentId)
      .run();

    if (Number(result.meta?.changes ?? 0) === 0) {
      return errorResponse('Student not found.', 404);
    }
    return jsonResponse({ updated: true, student_id: studentId });
  }

  if (action === 'delete_log') {
    const logId = (body.log_id ?? '').trim();
    if (!logId) return errorResponse('log_id is required.', 400);
    const result = await db.prepare(`DELETE FROM clep_logs WHERE id = ?`).bind(logId).run();
    if (Number(result.meta?.changes ?? 0) === 0) {
      return errorResponse('Log entry not found.', 404);
    }
    return jsonResponse({ deleted: true, log_id: logId });
  }

  if (action === 'delete_student') {
    const studentId = (body.student_id ?? '').trim();
    if (!studentId) return errorResponse('student_id is required.', 400);
    await db.batch([
      db.prepare(`DELETE FROM log_comments WHERE student_id = ?`).bind(studentId),
      db.prepare(`DELETE FROM log_reactions WHERE student_id = ?`).bind(studentId),
      db.prepare(`DELETE FROM clep_logs WHERE student_id = ?`).bind(studentId),
      db.prepare(`DELETE FROM planned_shifts WHERE student_id = ?`).bind(studentId),
      db.prepare(`DELETE FROM login_logs WHERE student_id = ?`).bind(studentId),
      db.prepare(`DELETE FROM media_files WHERE student_id = ?`).bind(studentId),
      db.prepare(`DELETE FROM students WHERE id = ?`).bind(studentId),
    ]);
    return jsonResponse({ deleted: true, student_id: studentId });
  }

  if (action === 'rotate_export_token') {
    const newToken = generateAlphanumericToken(24);
    await db
      .prepare(
        `INSERT INTO app_settings (key, value) VALUES ('sheet_export_token', ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      )
      .bind(newToken)
      .run();
    return jsonResponse({ sheet_export_token: newToken });
  }

  if (action === 'change_passcode') {
    const newPasscode = (body.new_passcode ?? '').trim();
    if (newPasscode.length < 6) {
      return errorResponse('New admin passcode must be at least 6 characters long.', 400);
    }
    const newHash = await hashSecret(newPasscode);
    await db
      .prepare(
        `INSERT INTO app_settings (key, value) VALUES ('admin_passcode_hash', ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      )
      .bind(newHash)
      .run();
    return jsonResponse({ updated: true });
  }

  return errorResponse('Unsupported admin action.', 400);
};
