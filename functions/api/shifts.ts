import {
  type D1Env,
  dbMissingResponse,
  ensureSchema,
  errorResponse,
  jsonResponse,
  requireDb,
} from './_lib/db';

interface ShiftBody {
  action?: 'create' | 'update' | 'move_stage' | 'delete';
  student_id?: string;
  shift_id?: string;
  shift_date?: string;
  time_in?: string;
  time_out?: string;
  place_name?: string;
  place_address?: string;
  planned_activity?: string;
  stage?: 'upcoming' | 'in_progress' | 'completed';
}

const VALID_STAGES = new Set(['upcoming', 'in_progress', 'completed']);

export const onRequestPost: PagesFunction<D1Env> = async ({ request, env }) => {
  const db = requireDb(env);
  if (!db) return dbMissingResponse();

  await ensureSchema(db, env);

  let body: ShiftBody;
  try {
    body = (await request.json()) as ShiftBody;
  } catch {
    return errorResponse('Invalid JSON payload.', 400);
  }

  const studentId = (body.student_id ?? '').trim();
  if (!studentId) return errorResponse('Student ID is required.', 400);

  const action = body.action;

  if (action === 'create') {
    const shiftDate = (body.shift_date ?? '').trim();
    const timeIn = (body.time_in ?? '').trim();
    const timeOut = (body.time_out ?? '').trim();
    const placeName = (body.place_name ?? '').trim();
    const placeAddress = (body.place_address ?? '').trim();
    const plannedActivity = (body.planned_activity ?? '').trim();
    const stage = body.stage && VALID_STAGES.has(body.stage) ? body.stage : 'upcoming';

    if (!shiftDate || !timeIn || !timeOut || placeName.length < 2 || plannedActivity.length < 2) {
      return errorResponse('Please complete all planned shift fields.', 400);
    }

    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();

    await db
      .prepare(
        `INSERT INTO planned_shifts (
           id, student_id, shift_date, time_in, time_out, place_name, place_address,
           planned_activity, stage, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        id,
        studentId,
        shiftDate,
        timeIn,
        timeOut,
        placeName,
        placeAddress,
        plannedActivity,
        stage,
        createdAt,
      )
      .run();

    return jsonResponse(
      {
        id,
        student_id: studentId,
        shift_date: shiftDate,
        time_in: timeIn,
        time_out: timeOut,
        place_name: placeName,
        place_address: placeAddress,
        planned_activity: plannedActivity,
        stage,
        created_at: createdAt,
      },
      201,
    );
  }

  if (action === 'move_stage') {
    const shiftId = (body.shift_id ?? '').trim();
    const stage = body.stage ?? '';
    if (!shiftId || !VALID_STAGES.has(stage)) {
      return errorResponse('Valid shift_id and stage are required.', 400);
    }

    await db
      .prepare(`UPDATE planned_shifts SET stage = ? WHERE id = ? AND student_id = ?`)
      .bind(stage, shiftId, studentId)
      .run();

    const updated = await db
      .prepare(`SELECT * FROM planned_shifts WHERE id = ? AND student_id = ? LIMIT 1`)
      .bind(shiftId, studentId)
      .first();

    if (!updated) return errorResponse('Planned shift not found.', 404);
    return jsonResponse(updated);
  }

  if (action === 'delete') {
    const shiftId = (body.shift_id ?? '').trim();
    if (!shiftId) return errorResponse('shift_id is required.', 400);

    await db
      .prepare(`DELETE FROM planned_shifts WHERE id = ? AND student_id = ?`)
      .bind(shiftId, studentId)
      .run();

    return jsonResponse({ deleted: true, id: shiftId });
  }

  return errorResponse('Unsupported shift action.', 400);
};
