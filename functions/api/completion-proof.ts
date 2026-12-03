import {
  type D1Env,
  dbMissingResponse,
  ensureSchema,
  errorResponse,
  jsonResponse,
  requireDb,
} from './_lib/db';

interface CompletionProofBody {
  student_id?: string;
  url?: string;
}

export const onRequestPost: PagesFunction<D1Env> = async ({ request, env }) => {
  const db = requireDb(env);
  if (!db) return dbMissingResponse();

  await ensureSchema(db, env);

  let body: CompletionProofBody;
  try {
    body = (await request.json()) as CompletionProofBody;
  } catch {
    return errorResponse('Invalid JSON payload.', 400);
  }

  const studentId = (body.student_id ?? '').trim();
  const proofUrl = (body.url ?? '').trim();

  if (!studentId || !proofUrl) {
    return errorResponse('Student ID and completion proof URL are required.', 400);
  }

  const totals = await db
    .prepare(`SELECT COALESCE(SUM(exact_minutes), 0) AS total_minutes FROM clep_logs WHERE student_id = ?`)
    .bind(studentId)
    .first<{ total_minutes: number }>();

  const totalMinutes = Number(totals?.total_minutes ?? 0);
  if (totalMinutes < 3600) {
    const currentHours = (totalMinutes / 60).toFixed(2);
    return errorResponse(
      `Proof of Completion unlocks automatically once you reach 60.00 credited hours (currently ${currentHours} hrs).`,
      403,
    );
  }

  await db
    .prepare(`UPDATE students SET completion_proof_url = ? WHERE id = ?`)
    .bind(proofUrl, studentId)
    .run();

  const updated = await db
    .prepare(
      `SELECT id, full_name, username, completion_proof_url, created_at
       FROM students WHERE id = ? LIMIT 1`,
    )
    .bind(studentId)
    .first();

  if (!updated) {
    return errorResponse('Student account not found.', 404);
  }

  return jsonResponse(updated);
};
