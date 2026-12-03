import {
  type D1Env,
  type TelemetryInput,
  dbMissingResponse,
  ensureSchema,
  errorResponse,
  extractServerTelemetry,
  hashSecret,
  jsonResponse,
  requireDb,
  verifySecret,
} from './_lib/db';

interface AuthBody {
  action?: 'signup' | 'login';
  full_name?: string;
  username?: string;
  password?: string;
  telemetry?: TelemetryInput;
}

interface StudentRow {
  id: string;
  full_name: string;
  username: string;
  password_hash: string;
  completion_proof_url: string | null;
  created_at: string;
}

export const onRequestPost: PagesFunction<D1Env> = async ({ request, env }) => {
  const db = requireDb(env);
  if (!db) return dbMissingResponse();

  await ensureSchema(db, env);

  let body: AuthBody;
  try {
    body = (await request.json()) as AuthBody;
  } catch {
    return errorResponse('Invalid JSON payload.', 400);
  }

  const action = body.action;
  const username = (body.username ?? '').trim().toLowerCase();
  const password = body.password ?? '';
  const telemetry = extractServerTelemetry(request, body.telemetry);

  if (action === 'signup') {
    const fullName = (body.full_name ?? '').trim();
    if (fullName.length < 2) {
      return errorResponse('Please enter your full name (at least 2 characters).', 400);
    }
    if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
      return errorResponse(
        'Username must be 3-32 characters (letters, numbers, ., _, or - only).',
        400,
      );
    }
    if (password.length < 6) {
      return errorResponse('Password must be at least 6 characters long.', 400);
    }

    const existing = await db
      .prepare(`SELECT id FROM students WHERE username = ?`)
      .bind(username)
      .first<{ id: string }>();

    if (existing) {
      return errorResponse(
        `Username "@${username}" is already taken. Please pick another username.`,
        409,
      );
    }

    const id = crypto.randomUUID();
    const passwordHash = await hashSecret(password);
    const createdAt = new Date().toISOString();

    await db.batch([
      db
        .prepare(
          `INSERT INTO students (id, full_name, username, password_hash, completion_proof_url, created_at)
           VALUES (?, ?, ?, ?, NULL, ?)`,
        )
        .bind(id, fullName, username, passwordHash, createdAt),
      db
        .prepare(
          `INSERT INTO login_logs (
             id, student_id, username, full_name, logged_in_at_manila,
             ip_address, location, isp, device_model, os_browser, user_agent, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          crypto.randomUUID(),
          id,
          username,
          fullName,
          telemetry.logged_at_manila,
          telemetry.ip_address,
          telemetry.location,
          telemetry.isp,
          telemetry.device_model,
          telemetry.os_browser,
          telemetry.user_agent,
          createdAt,
        ),
    ]);

    return jsonResponse(
      {
        id,
        full_name: fullName,
        username,
        completion_proof_url: null,
        created_at: createdAt,
      },
      201,
    );
  }

  if (action === 'login') {
    const student = await db
      .prepare(
        `SELECT id, full_name, username, password_hash, completion_proof_url, created_at
         FROM students WHERE username = ? LIMIT 1`,
      )
      .bind(username)
      .first<StudentRow>();

    if (!student) {
      return errorResponse('Invalid username or password. Please try again.', 401);
    }

    const valid = await verifySecret(password, student.password_hash);
    if (!valid) {
      return errorResponse('Invalid username or password. Please try again.', 401);
    }

    await db
      .prepare(
        `INSERT INTO login_logs (
           id, student_id, username, full_name, logged_in_at_manila,
           ip_address, location, isp, device_model, os_browser, user_agent, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        crypto.randomUUID(),
        student.id,
        student.username,
        student.full_name,
        telemetry.logged_at_manila,
        telemetry.ip_address,
        telemetry.location,
        telemetry.isp,
        telemetry.device_model,
        telemetry.os_browser,
        telemetry.user_agent,
        new Date().toISOString(),
      )
      .run();

    return jsonResponse({
      id: student.id,
      full_name: student.full_name,
      username: student.username,
      completion_proof_url: student.completion_proof_url,
      created_at: student.created_at,
    });
  }

  return errorResponse('Unsupported auth action.', 400);
};
