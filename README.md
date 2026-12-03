# Volunteer Hours Tracker (Phase 1)

A legal-grade volunteer and clinical practice hours ledger built for the **Philippine CLEP 1 law student pilot** (Rule 138-A, Revised Law Student Practice Rule), architected from day one to extend seamlessly to **CLEP 2** and **IBP lawyers' pro bono volunteer hours**.

> Previous Rule 40 classroom presentation files are archived in [`legacy-rule-40/`](./legacy-rule-40/).

## Architecture

- **Frontend (Cloudflare Pages):** React 19 + TypeScript + Vite + Tailwind CSS v4 (`npm run build` → `dist/`), styled in a clean Notion + subtle frosted-glass legal UI.
  - **Student Dashboard:** Approved / Pending / Remaining bento cards with dual-layer completion progress, **"Log CLEP Hours"** modal with mandatory verification & RA 10173 consent checkbox, personal ledger with pending-only edits/withdrawals, verification receipt inspection, and CSV export.
  - **Admin Dashboard:** Cohort metrics, search / status / track / date range filters, server-captured `Asia/Manila` timestamp, IP, and device verification metadata, and a one-click **Approve / Reject** review modal.
  - **Automatic Dev Preview / Demo Mode:** Activates automatically whenever `VITE_SUPABASE_URL` is unset so the live Cloudflare Pages deployment works immediately out of the box with sample Philippine CLEP 1 & IBP cohort data.
- **Database (`supabase/migrations/001_init.sql`):**
  - `public.profiles` and `public.hour_logs` tables designed for CLEP 1, CLEP 2, and IBP Volunteer tracks (`program_track`, `school_or_chapter`, `student_or_roll_number`).
  - Strict Row Level Security (`ENABLE` + `FORCE ROW LEVEL SECURITY`) plus `BEFORE UPDATE` immutability triggers: students can only view/edit their own profile (excluding `role` and `required_hours`) and their own `pending` logs (excluding status, review, and verification audit fields); clinic administrators see all records and perform reviews.
- **Verification Backend (`worker/src/index.ts`):**
  - Cloudflare Worker that validates Supabase JWTs, strictly enforces `consent_recorded === true`, captures authoritative server-side `CF-Connecting-IP`, `User-Agent` (with parsed device summary), and deterministic `Asia/Manila` (`+08:00`) timestamps, writes to Supabase, and invokes modular `syncLogToGoogleSheets()` (`worker/src/sheets.ts`).
  - `syncLogToGoogleSheets()` is a safe no-op whenever Google Sheets secrets are unset.

## Local Development

```bash
npm install
npm run dev
```

Leave `VITE_SUPABASE_URL` empty to run immediately in **Dev Preview / Demo Mode**.

### Verification Commands

```bash
npm run typecheck   # Frontend + Cloudflare Worker TypeScript checks
npm run lint        # ESLint across src/ and worker/src/
npm run build       # Typecheck + production Vite bundle to dist/
```

## Production Deployment

### 1. Supabase Setup
1. Run `supabase/migrations/001_init.sql` in the Supabase SQL Editor (or via `supabase db push`).
2. Promote your clinic administrator profile once registered:
   ```sql
   update public.profiles set role = 'admin' where email = 'director@example.edu.ph';
   ```

### 2. Cloudflare Worker (`worker/`)
Configure secrets via Wrangler (never commit keys to Git):

```bash
cd worker
wrangler secret put SUPABASE_URL
wrangler secret put SUPABASE_ANON_KEY
wrangler secret put SUPABASE_SERVICE_ROLE_KEY
# Optional HS256 JWT check:
wrangler secret put SUPABASE_JWT_SECRET
# Optional Google Sheets audit mirror (safe no-op if omitted):
wrangler secret put GOOGLE_SHEETS_SPREADSHEET_ID
wrangler secret put GOOGLE_SERVICE_ACCOUNT_EMAIL
wrangler secret put GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY
wrangler deploy
```

### 3. Cloudflare Pages (Frontend)
- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Environment variables:** Copy variable names from [`.env.example`](./.env.example) (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_WORKER_API_URL`).
