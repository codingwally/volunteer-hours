import {
  type D1Env,
  dbMissingResponse,
  ensureSchema,
  errorResponse,
  jsonResponse,
  requireDb,
} from './_lib/db';

const ALLOWED_BUCKETS = new Set(['clep-photos', 'clep-completion-proofs']);
const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'application/pdf',
]);
// Keep cleanly within Cloudflare D1 2 MB row budget
const MAX_MEDIA_BYTES = 1_500_000;

export const onRequestPost: PagesFunction<D1Env> = async ({ request, env }) => {
  const db = requireDb(env);
  if (!db) return dbMissingResponse();

  await ensureSchema(db, env);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return errorResponse('Expected multipart/form-data upload.', 400);
  }

  const rawFile = form.get('file') as unknown;
  const bucket = String(form.get('bucket') ?? 'clep-photos').trim();
  const studentId = String(form.get('student_id') ?? '').trim();

  if (!rawFile || typeof rawFile === 'string' || typeof (rawFile as File).arrayBuffer !== 'function') {
    return errorResponse('Missing uploaded file.', 400);
  }
  const file = rawFile as File;
  if (!ALLOWED_BUCKETS.has(bucket)) {
    return errorResponse('Invalid media bucket.', 400);
  }
  if (!studentId) {
    return errorResponse('Missing student_id.', 400);
  }

  const contentType = (file.type || 'image/jpeg').toLowerCase();
  if (!ALLOWED_TYPES.has(contentType)) {
    return errorResponse('Unsupported file format. Please upload JPG, PNG, WebP, or PDF.', 400);
  }

  const buffer = await file.arrayBuffer();
  if (buffer.byteLength === 0) {
    return errorResponse('Uploaded file is empty.', 400);
  }
  if (buffer.byteLength > MAX_MEDIA_BYTES) {
    return errorResponse(
      'File exceeds the 1.5 MB free-tier storage limit. Please upload a smaller PDF or a photo (photos auto-compress automatically).',
      413,
    );
  }

  const id = crypto.randomUUID();
  const safeName =
    (file.name || 'upload.jpg').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80) || 'upload.jpg';
  const ext = contentType === 'application/pdf' ? '.pdf' : '.jpg';
  const finalName = safeName.includes('.') ? safeName : `${safeName}${ext}`;

  await db
    .prepare(
      `INSERT INTO media_files (id, bucket, student_id, filename, content_type, size_bytes, data, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      bucket,
      studentId,
      finalName,
      contentType,
      buffer.byteLength,
      new Uint8Array(buffer),
      new Date().toISOString(),
    )
    .run();

  const url = `/api/media/${id}${contentType === 'application/pdf' ? '?ext=pdf' : ''}`;
  return jsonResponse({ id, url, size_bytes: buffer.byteLength, content_type: contentType }, 201);
};
