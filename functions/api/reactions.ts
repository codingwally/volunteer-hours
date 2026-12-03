import {
  type D1Env,
  dbMissingResponse,
  ensureSchema,
  errorResponse,
  jsonResponse,
  requireDb,
} from './_lib/db';

interface ReactionBody {
  log_id?: string;
  student_id?: string;
}

export const onRequestPost: PagesFunction<D1Env> = async ({ request, env }) => {
  const db = requireDb(env);
  if (!db) return dbMissingResponse();

  await ensureSchema(db, env);

  let body: ReactionBody;
  try {
    body = (await request.json()) as ReactionBody;
  } catch {
    return errorResponse('Invalid JSON payload.', 400);
  }

  const logId = (body.log_id ?? '').trim();
  const studentId = (body.student_id ?? '').trim();

  if (!logId || !studentId) {
    return errorResponse('log_id and student_id are required.', 400);
  }

  const existing = await db
    .prepare(`SELECT id FROM log_reactions WHERE log_id = ? AND student_id = ? LIMIT 1`)
    .bind(logId, studentId)
    .first<{ id: string }>();

  let reacted = false;
  if (existing) {
    await db.prepare(`DELETE FROM log_reactions WHERE id = ?`).bind(existing.id).run();
    reacted = false;
  } else {
    await db
      .prepare(
        `INSERT OR IGNORE INTO log_reactions (id, log_id, student_id, created_at)
         VALUES (?, ?, ?, ?)`,
      )
      .bind(crypto.randomUUID(), logId, studentId, new Date().toISOString())
      .run();
    reacted = true;
  }

  const countRow = await db
    .prepare(`SELECT COUNT(*) AS cnt FROM log_reactions WHERE log_id = ?`)
    .bind(logId)
    .first<{ cnt: number }>();

  return jsonResponse({
    log_id: logId,
    reacted,
    reaction_count: Number(countRow?.cnt ?? 0),
  });
};
