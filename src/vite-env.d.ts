/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_WORKER_API_URL?: string;
  readonly VITE_DEFAULT_REQUIRED_HOURS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
