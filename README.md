# CLEP Volunteer Hours Tracker (60-Hour Workspace)

Live **Clinical Legal Education Program (CLEP)** volunteer hours tracker built with React 19, TypeScript, Vite, Tailwind CSS v4, Supabase Postgres (`pgcrypto` + `SECURITY DEFINER` RPCs + Storage), and Cloudflare Pages Functions.

> Previous Rule 40 classroom presentation files remain archived in [`legacy-rule-40/`](./legacy-rule-40/).

## Key Features

- **monday.com-Inspired, Mobile-First Student Portal (`/`)**
  - Pure **Username + Password** authentication (`bcrypt` via `pgcrypto`, no email required) with graceful client telemetry capture (`Asia/Manila` timestamp, gadget/device + OS/browser parser, and 3-second timeout IP/geolocation/ISP lookup).
  - **Tab 1 — Dashboard:** 60-hour Battery Progress Tracker with **Automatic Credit** on submission, prominent **Locked Grey `Proof of Completion` Box** that unlocks automatically at `>= 60.00 hrs` for uploading a signed Certificate of Completion / Final DTR, and a detailed session breakdown with photo preview & delete.
  - **Tab 2 — Log Volunteer Hours:** Exact-minute dropdowns (**Hour 1–12**, **Exact Minute 00–59**, **AM/PM**) for Time In and Time Out, real-time duration calculation down to the minute, built-in instant CLEP site auto-suggest (+ optional Google Maps Places Autocomplete via `VITE_GOOGLE_MAPS_API_KEY`), activity chips, and client-side 1280px JPEG photo compression.
  - **Tab 3 — Draggable Shift Planner & Monthly Calendar:** 3-stage draggable shift board (`Upcoming`, `In Progress`, `Completed`) + interactive monthly calendar. Dragging any shift into **Completed** (or tapping **Log Shift**) pre-fills Tab 2 in one action.
  - **Tab 4 — Cohort Social Feed:** Facebook-style real-time stream of cohort volunteer sessions with avatar initials, exact hours badge, tap-to-zoom photo lightbox, and applause reaction toggles.
- **Hidden Admin Monitoring Portal (`/clep-admin-monitor`)**
  - Zero links or hints in the student UI; passcode-gated monitoring console with Cohort KPIs, Student Progress & 1-click Password Reset Table, Complete Activity & Telemetry Ledger (Manila time, IP, geolocation/ISP, cellphone/gadget model + OS/browser, 1-click Remove Invalid Log, CSV export), and Login Audit Log tab.
- **Zero-Setup Google Sheets Backup (`/api/sheet-export.csv`)**
  - Cloudflare Pages Function (`functions/api/sheet-export.csv.ts`) calling `export_clep_logs_csv(p_token)` for direct `=IMPORTDATA("...")` live backup inside Google Sheets.

## Database Setup (Supabase)

1. Run [`supabase/migrations/002_clep_live_schema.sql`](./supabase/migrations/002_clep_live_schema.sql) in the Supabase SQL Editor.
2. Configure your public Supabase project URL and publishable/anon key in `.env` (for local dev) and Cloudflare Pages environment variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, plus optional `VITE_GOOGLE_MAPS_API_KEY`) — or set the public client fallback in `src/lib/supabaseConfig.ts`.
3. Never commit `service_role` keys or private secrets to Git.

## Commands

```bash
npm ci
npm run typecheck       # Frontend + Cloudflare Pages Function TypeScript checks
npm run lint            # ESLint across src/ and functions/
npm run build           # Typecheck + production Vite bundle to dist/
npm run verify:supabase # End-to-end live Supabase RPC verification + cleanup
```
