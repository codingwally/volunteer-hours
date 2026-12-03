import {
  type D1Env,
  type TelemetryInput,
  dbMissingResponse,
  ensureSchema,
  errorResponse,
  extractServerTelemetry,
  jsonResponse,
  requireDb,
} from './_lib/db';

interface CreateLogBody {
  student_id?: string;
  clep_date?: string;
  time_in?: string;
  time_out?: string;
  exact_minutes?: number;
  exact_hours?: number;
  place_name?: string;
  place_address?: string;
  activity?: string;
  photo_url?: string | null;
  telemetry?: TelemetryInput;
}

export const onRequestPost: PagesFunction<D1Env> = async ({ request, env }) => {
  const db = requireDb(env);
  if (!db) return dbMissingResponse();

  await ensureSchema(db, env);

  let body: CreateLogBody;
  try {
    body = (await request.json()) as CreateLogBody;
  } catch {
    return errorResponse('Invalid JSON payload.', 400);
  }

  const studentId = (body.student_id ?? '').trim();
  const clepDate = (body.clep_date ?? '').trim();
  const timeIn = (body.time_in ?? '').trim();
  const timeOut = (body.time_out ?? '').trim();
  const exactMinutes = Math.round(Number(body.exact_minutes ?? 0));
  const placeName = (body.place_name ?? '').trim();
  const placeAddress = (body.place_address ?? '').trim();
  const activity = (body.activity ?? '').trim();
  const photoUrl = body.photo_url?.trim() || null;

  if (!studentId) return errorResponse('Student ID is required.', 400);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clepDate)) return errorResponse('Invalid CLEP date.', 400);
  if (!timeIn || !timeOut) return errorResponse('Time In and Time Out are required.', 400);
  if (!Number.isFinite(exactMinutes) || exactMinutes <= 0 || exactMinutes > 1440) {
    return errorResponse('Exact duration must be between 1 minute and 24 hours.', 400);
  }
  if (placeName.length < 2 || placeAddress.length < 2) {
    return errorResponse('Please enter both CLEP site name and address.', 400);
  }
  if (activity.length < 3) {
    return errorResponse('Please describe the CLEP activity rendered.', 400);
  }

  const student = await db
    .prepare(`SELECT id, full_name, username FROM students WHERE id = ? LIMIT 1`)
    .bind(studentId)
    .first<{ id: string; full_name: string; username: string }>();

  if (!student) {
    return errorResponse('Student account not found.', 404);
  }

  const exactHours = Math.round((exactMinutes / 60) * 100) / 100;
  const telemetry = extractServerTelemetry(request, body.telemetry);
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO clep_logs (
         id, student_id, clep_date, time_in, time_out, exact_minutes, exact_hours,
         place_name, place_address, activity, photo_url, logged_at_manila,
         ip_address, location, isp, device_model, os_browser, user_agent, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      studentId,
      clepDate,
      timeIn,
      timeOut,
      exactMinutes,
      exactHours,
      placeName,
      placeAddress,
      activity,
      photoUrl,
      telemetry.logged_at_manila,
      telemetry.ip_address,
      telemetry.location,
      telemetry.isp,
      telemetry.device_model,
      telemetry.os_browser,
      telemetry.user_agent,
      createdAt,
    )
    .run();

  return jsonResponse(
    {
      id,
      student_id: studentId,
      full_name: student.full_name,
      username: student.username,
      clep_date: clepDate,
      time_in: timeIn,
      time_out: timeOut,
      exact_minutes: exactMinutes,
      exact_hours: exactHours,
      place_name: placeName,
      place_address: placeAddress,
      activity,
      photo_url: photoUrl,
      logged_at_manila: telemetry.logged_at_manila,
      created_at: createdAt,
      reaction_count: 0,
      reacted_by_me: false,
      comments: [],
    },
    201,
  );
};

export const onRequestDelete: PagesFunction<D1Env> = async ({ request, env }) => {
  const db = requireDb(env);
  if (!db) return dbMissingResponse();

  await ensureSchema(db, env);

  const url = new URL(request.url);
  const logId = (url.searchParams.get('id') ?? '').trim();
  const studentId = (url.searchParams.get('student_id') ?? '').trim();

  if (!logId || !studentId) {
    return errorResponse('Missing log id or student_id.', 400);
  }

  const result = await db
    .prepare(`DELETE FROM clep_logs WHERE id = ? AND student_id = ?`)
    .bind(logId, studentId)
    .run();

  const changes = Number(result.meta?.changes ?? 0);
  if (changes === 0) {
    return errorResponse('Log entry not found or does not belong to your account.', 404);
  }

  return jsonResponse({ deleted: true, id: logId });
};
