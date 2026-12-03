import { type D1Env, dbMissingResponse, ensureSchema, requireDb } from '../_lib/db';

interface MediaRow {
  filename: string;
  content_type: string;
  data: ArrayBuffer | Uint8Array | number[];
}

export const onRequestGet: PagesFunction<D1Env> = async ({ params, env }) => {
  const db = requireDb(env);
  if (!db) return dbMissingResponse();

  await ensureSchema(db, env);

  const id = String(params.id ?? '').trim();
  if (!id) {
    return new Response('Not found', { status: 404 });
  }

  const row = await db
    .prepare(`SELECT filename, content_type, data FROM media_files WHERE id = ? LIMIT 1`)
    .bind(id)
    .first<MediaRow>();

  if (!row || !row.data) {
    return new Response('Media file not found', { status: 404 });
  }

  const bytes =
    row.data instanceof Uint8Array
      ? row.data
      : row.data instanceof ArrayBuffer
        ? new Uint8Array(row.data)
        : new Uint8Array(row.data);

  return new Response(bytes, {
    status: 200,
    headers: {
      'Content-Type': row.content_type || 'application/octet-stream',
      'Content-Disposition': `inline; filename="${row.filename || 'file'}"`,
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
};
