import {
  type D1Env,
  ensureSchema,
  jsonResponse,
  requireDb,
} from './_lib/db';

export const onRequestGet: PagesFunction<D1Env> = async ({ env }) => {
  const db = requireDb(env);
  if (!db) {
    return jsonResponse({
      ok: true,
      db_connected: false,
      admin_initialized: false,
    });
  }

  try {
    await ensureSchema(db, env);
    const adminRow = await db
      .prepare(`SELECT value FROM app_settings WHERE key = 'admin_passcode_hash'`)
      .first<{ value: string }>();

    return jsonResponse({
      ok: true,
      db_connected: true,
      admin_initialized: Boolean(adminRow?.value || env.ADMIN_PASSCODE?.trim()),
    });
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        db_connected: false,
        admin_initialized: false,
        error: err instanceof Error ? err.message : 'Database health check failed',
      },
      500,
    );
  }
};
