import { buildClepLogsCsv, type ClepCsvExportRow } from '../../src/lib/csv';
import { PUBLIC_SUPABASE_ANON_KEY, PUBLIC_SUPABASE_URL } from '../../src/lib/supabaseConfig';

interface PagesEnv {
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_ANON_KEY?: string;
}

export const onRequestOptions: PagesFunction<PagesEnv> = async () => {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
};

export const onRequestGet: PagesFunction<PagesEnv> = async (context) => {
  const url = new URL(context.request.url);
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

  const supabaseUrl = (
    context.env.SUPABASE_URL ||
    context.env.VITE_SUPABASE_URL ||
    PUBLIC_SUPABASE_URL
  )
    .trim()
    .replace(/\/+$/, '');

  const supabaseAnonKey = (
    context.env.SUPABASE_ANON_KEY ||
    context.env.VITE_SUPABASE_ANON_KEY ||
    PUBLIC_SUPABASE_ANON_KEY
  ).trim();

  if (!supabaseUrl || !supabaseAnonKey) {
    return new Response(
      'Supabase connection is not configured yet. Set SUPABASE_URL and SUPABASE_ANON_KEY in Cloudflare Pages or src/lib/supabaseConfig.ts.',
      {
        status: 503,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'no-store',
        },
      },
    );
  }

  const rpcUrl = `${supabaseUrl}/rest/v1/rpc/export_clep_logs_csv`;

  try {
    const response = await fetch(rpcUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${supabaseAnonKey}`,
      },
      body: JSON.stringify({ p_token: token }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      const status = response.status === 400 || response.status === 401 || response.status === 403 ? 401 : 502;
      return new Response(
        status === 401
          ? 'Unauthorized: invalid export token.'
          : `Unable to fetch CLEP export from Supabase (${response.status}): ${errorText.slice(0, 200)}`,
        {
          status,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'no-store',
          },
        },
      );
    }

    const rows = (await response.json()) as ClepCsvExportRow[];
    const csvBody = buildClepLogsCsv(Array.isArray(rows) ? rows : []);

    return new Response(csvBody, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'inline; filename="clep-volunteer-logs.csv"',
        'Cache-Control': 'no-store, max-age=0',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected export error';
    return new Response(`Export failed: ${message}`, {
      status: 502,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  }
};
