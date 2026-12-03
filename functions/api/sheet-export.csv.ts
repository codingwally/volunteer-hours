import { buildClepLogsCsv, type ClepCsvExportRow } from '../../src/lib/csv';
import {
  type D1Env,
  constantTimeEqual,
  ensureSchema,
  requireDb,
} from './_lib/db';

interface ExportQueryRow {
  logged_at_manila: string;
  student_name: string;
  username: string;
  clep_date: string;
  time_in: string;
  time_out: string;
  exact_hours: number;
  place_name: string;
  place_address: string;
  activity: string;
  photo_url: string | null;
  ip_address: string | null;
  location: string | null;
  isp: string | null;
  device_model: string | null;
  os_browser: string | null;
}

export const onRequestOptions: PagesFunction<D1Env> = async () => {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
};

export const onRequestGet: PagesFunction<D1Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const token = (url.searchParams.get('token') ?? '').trim();

  if (!token) {
    return new Response('Missing required query parameter: token', {
      status: 400,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  }

  const db = requireDb(env);
  if (!db) {
    return new Response(
      'Cloudflare D1 database binding "DB" is not connected yet. Bind your free D1 database in Cloudflare Pages -> Settings -> Bindings.',
      {
        status: 503,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      },
    );
  }

  await ensureSchema(db, env);

  const tokenRow = await db
    .prepare(`SELECT value FROM app_settings WHERE key = 'sheet_export_token'`)
    .first<{ value: string }>();

  const expectedToken = env.SHEET_EXPORT_TOKEN?.trim() || tokenRow?.value || '';
  if (!expectedToken || !constantTimeEqual(token, expectedToken)) {
    return new Response('Unauthorized: invalid export token.', {
      status: 401,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  }

  const origin = url.origin;
  const queryRes = await db
    .prepare(
      `SELECT
         l.logged_at_manila,
         s.full_name AS student_name,
         s.username,
         l.clep_date,
         l.time_in,
         l.time_out,
         l.exact_hours,
         l.place_name,
         l.place_address,
         l.activity,
         l.photo_url,
         l.ip_address,
         l.location,
         l.isp,
         l.device_model,
         l.os_browser
       FROM clep_logs l
       JOIN students s ON s.id = l.student_id
       ORDER BY l.created_at DESC`,
    )
    .all<ExportQueryRow>();

  const rows: ClepCsvExportRow[] = (queryRes.results ?? []).map((r) => {
    const absolutePhotoUrl = r.photo_url
      ? r.photo_url.startsWith('/')
        ? `${origin}${r.photo_url}`
        : r.photo_url
      : '';
    const loc =
      r.location && r.isp ? `${r.location} (${r.isp})` : r.location || r.isp || '';
    const gadget = [r.device_model, r.os_browser].filter(Boolean).join(' · ');

    return {
      logged_at_manila: r.logged_at_manila,
      student_name: r.student_name,
      username: r.username,
      clep_date: r.clep_date,
      time_in: r.time_in,
      time_out: r.time_out,
      exact_hours: Number(r.exact_hours),
      place_and_address: r.place_address
        ? `${r.place_name} — ${r.place_address}`
        : r.place_name,
      activity: r.activity,
      photo_proof_url: absolutePhotoUrl,
      ip_address: r.ip_address || '',
      location: loc,
      cellphone_gadget: gadget,
    };
  });

  const csvBody = buildClepLogsCsv(rows);

  return new Response(csvBody, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'inline; filename="clep-volunteer-logs.csv"',
      'Cache-Control': 'no-store, max-age=0',
      'Access-Control-Allow-Origin': '*',
    },
  });
};
