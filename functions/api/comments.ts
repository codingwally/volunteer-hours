import {
  type D1Env,
  dbMissingResponse,
  ensureSchema,
  errorResponse,
  jsonResponse,
  requireDb,
} from './_lib/db';

interface AddCommentBody {
  log_id?: string;
  student_id?: string;
  body?: string;
}

export const onRequestPost: PagesFunction<D1Env> = async ({ request, env }) => {
  const db = requireDb(env);
  if (!db) return dbMissingResponse();

  await ensureSchema(db, env);

  let payload: AddCommentBody;
  try {
    payload = (await request.json()) as AddCommentBody;
  } catch {
    return errorResponse('Invalid JSON payload.', 400);
  }

  const logId = (payload.log_id ?? '').trim();
  const studentId = (payload.student_id ?? '').trim();
  const body = (payload.body ?? '').trim();

  if (!logId || !studentId) {
    return errorResponse('log_id and student_id are required.', 400);
  }
  if (body.length < 1 || body.length > 1000) {
    return errorResponse('Comment must be between 1 and 1,000 characters.', 400);
  }

  const [student, log] = await Promise.all([
    db
      .prepare(`SELECT id, full_name, username FROM students WHERE id = ? LIMIT 1`)
      .bind(studentId)
      .first<{ id: string; full_name: string; username: string }>(),
    db
      .prepare(`SELECT id FROM clep_logs WHERE id = ? LIMIT 1`)
      .bind(logId)
      .first<{ id: string }>(),
  ]);

  if (!student) return errorResponse('Student account not found.', 404);
  if (!log) return errorResponse('Activity post not found.', 404);

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO log_comments (id, log_id, student_id, body, created_at)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .bind(id, logId, studentId, body, createdAt)
    .run();

  return jsonResponse(
    {
      id,
      log_id: logId,
      student_id: student.id,
      full_name: student.full_name,
      username: student.username,
      body,
      created_at: createdAt,
    },
    201,
  );
};

export const onRequestDelete: PagesFunction<D1Env> = async ({ request, env }) => {
  const db = requireDb(env);
  if (!db) return dbMissingResponse();

  await ensureSchema(db, env);

  const url = new URL(request.url);
  const commentId = (url.searchParams.get('id') ?? '').trim();
  const studentId = (url.searchParams.get('student_id') ?? '').trim();

  if (!commentId || !studentId) {
    return errorResponse('Missing comment id or student_id.', 400);
  }

  const result = await db
    .prepare(`DELETE FROM log_comments WHERE id = ? AND student_id = ?`)
    .bind(commentId, studentId)
    .run();

  if (Number(result.meta?.changes ?? 0) === 0) {
    return errorResponse('Comment not found or does not belong to your account.', 404);
  }

  return jsonResponse({ deleted: true, id: commentId });
};
