import {
  type D1Env,
  dbMissingResponse,
  ensureSchema,
  errorResponse,
  jsonResponse,
  requireDb,
} from './_lib/db';

interface StudentProfileRow {
  id: string;
  full_name: string;
  username: string;
  completion_proof_url: string | null;
  created_at: string;
}

interface FeedRow {
  id: string;
  student_id: string;
  full_name: string;
  username: string;
  clep_date: string;
  time_in: string;
  time_out: string;
  exact_minutes: number;
  exact_hours: number;
  place_name: string;
  place_address: string;
  activity: string;
  photo_url: string | null;
  logged_at_manila: string;
  created_at: string;
  reaction_count: number;
  reacted_by_me: number;
}

interface CommentRow {
  id: string;
  log_id: string;
  student_id: string;
  full_name: string;
  username: string;
  body: string;
  created_at: string;
}

export const onRequestGet: PagesFunction<D1Env> = async ({ request, env }) => {
  const db = requireDb(env);
  if (!db) return dbMissingResponse();

  await ensureSchema(db, env);

  const studentId = (new URL(request.url).searchParams.get('student_id') ?? '').trim();
  if (!studentId) {
    return errorResponse('Missing student_id.', 400);
  }

  const student = await db
    .prepare(
      `SELECT id, full_name, username, completion_proof_url, created_at
       FROM students WHERE id = ? LIMIT 1`,
    )
    .bind(studentId)
    .first<StudentProfileRow>();

  if (!student) {
    return errorResponse('Student session not found. Please sign in again.', 404);
  }

  const [totalsRow, ownLogsRes, shiftsRes, feedRes, commentsRes] = await Promise.all([
    db
      .prepare(`SELECT COALESCE(SUM(exact_minutes), 0) AS total_minutes FROM clep_logs WHERE student_id = ?`)
      .bind(studentId)
      .first<{ total_minutes: number }>(),
    db
      .prepare(
        `SELECT id, student_id, clep_date, time_in, time_out, exact_minutes, exact_hours,
                place_name, place_address, activity, photo_url, logged_at_manila, created_at
         FROM clep_logs
         WHERE student_id = ?
         ORDER BY clep_date DESC, created_at DESC`,
      )
      .bind(studentId)
      .all(),
    db
      .prepare(
        `SELECT id, student_id, shift_date, time_in, time_out, place_name, place_address,
                planned_activity, stage, created_at
         FROM planned_shifts
         WHERE student_id = ?
         ORDER BY shift_date ASC, created_at DESC`,
      )
      .bind(studentId)
      .all(),
    db
      .prepare(
        `SELECT
           l.id, l.student_id, s.full_name, s.username,
           l.clep_date, l.time_in, l.time_out, l.exact_minutes, l.exact_hours,
           l.place_name, l.place_address, l.activity, l.photo_url,
           l.logged_at_manila, l.created_at,
           (SELECT COUNT(*) FROM log_reactions r WHERE r.log_id = l.id) AS reaction_count,
           (SELECT COUNT(*) FROM log_reactions mr WHERE mr.log_id = l.id AND mr.student_id = ?) AS reacted_by_me
         FROM clep_logs l
         JOIN students s ON s.id = l.student_id
         ORDER BY l.created_at DESC
         LIMIT 200`,
      )
      .bind(studentId)
      .all<FeedRow>(),
    db
      .prepare(
        `SELECT
           c.id, c.log_id, c.student_id, s.full_name, s.username, c.body, c.created_at
         FROM log_comments c
         JOIN students s ON s.id = c.student_id
         ORDER BY c.created_at ASC
         LIMIT 1000`,
      )
      .all<CommentRow>(),
  ]);

  const commentsByLog = new Map<string, CommentRow[]>();
  for (const comment of commentsRes.results ?? []) {
    const list = commentsByLog.get(comment.log_id) ?? [];
    list.push(comment);
    commentsByLog.set(comment.log_id, list);
  }

  const totalMinutes = Number(totalsRow?.total_minutes ?? 0);
  const totalHours = Math.round((totalMinutes / 60) * 100) / 100;

  const feedPosts = (feedRes.results ?? []).map((row) => ({
    ...row,
    exact_minutes: Number(row.exact_minutes),
    exact_hours: Number(row.exact_hours),
    reaction_count: Number(row.reaction_count ?? 0),
    reacted_by_me: Number(row.reacted_by_me ?? 0) > 0,
    comments: commentsByLog.get(row.id) ?? [],
  }));

  return jsonResponse({
    student,
    total_minutes: totalMinutes,
    total_hours: totalHours,
    own_logs: ownLogsRes.results ?? [],
    planned_shifts: shiftsRes.results ?? [],
    feed_posts: feedPosts,
  });
};
