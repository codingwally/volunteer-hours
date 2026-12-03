/**
 * Public Supabase client fallback identifiers.
 *
 * Supabase project URL + publishable/anon key are public client identifiers
 * protected on the database side by Row Level Security and SECURITY DEFINER RPCs.
 * NEVER place a service_role or secret key here.
 *
 * Once your Supabase project is provisioned (see BUILD_REPORT.md), populate these
 * constants OR set VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY in `.env` and
 * Cloudflare Pages environment variables.
 */
export const PUBLIC_SUPABASE_URL = '';
export const PUBLIC_SUPABASE_ANON_KEY = '';
