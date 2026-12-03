# CLEP Volunteer Hours Tracker (60-Hour Workspace — 100% Free Cloudflare Stack)

Live **Clinical Legal Education Program (CLEP)** volunteer hours tracker powered 100% for **\$0/month forever** on **Cloudflare Pages + Cloudflare Pages Functions + Cloudflare D1 (SQLite)** — no credit card, no 7-day inactivity pausing, and no external paid backend required.

> Previous Rule 40 classroom presentation files remain archived in [`legacy-rule-40/`](./legacy-rule-40/).

## Key Features

- **monday.com-Inspired, Mobile-First Student Portal (`/`)**
  - Pure **Username + Password** authentication (`PBKDF2-SHA256`, 100,000 iterations via Web Crypto API) with authoritative **Cloudflare Edge telemetry** (`CF-Connecting-IP`, `request.cf` City/Region/Country/ISP, `Asia/Manila` timestamp, and parsed cellphone/gadget + OS/browser).
  - **Tab 1 — Dashboard:** 60-hour Battery Progress Tracker with **Automatic Credit** on submission, prominent **Locked Grey `Proof of Completion` Box** unlocking automatically at `>= 60.00 hrs`, and a detailed session breakdown with lightbox & own-entry delete.
  - **Tab 2 — Log Volunteer Hours:** Exact-minute dropdowns (**Hour 1–12**, **Exact Minute 00–59**, **AM/PM**) for Time In and Time Out, real-time duration calculation down to the minute, built-in 7-site CLEP auto-suggest (+ optional Google Maps Places via `VITE_GOOGLE_MAPS_API_KEY`), activity chips, and client-side 1280px JPEG compression stored directly in D1 (`/api/media/:id`) with immutable CDN caching.
  - **Tab 3 — Draggable Shift Planner & Monthly Calendar:** 3-stage draggable shift board (`Upcoming`, `In Progress`, `Completed`) + interactive monthly calendar; dropping into **Completed** or tapping **Log Shift** pre-fills Tab 2 in one action.
  - **Tab 4 — Cohort Social Feed:** Facebook-style cohort stream with avatar initials, exact hours badge, tap-to-zoom lightbox, and applause reaction toggles.
- **Hidden Admin Monitoring Portal (`/clep-admin-monitor`)**
  - Zero links or hints in the student UI; first-visit passcode setup stored securely as a PBKDF2 hash in D1, Cohort KPIs, Student Progress & 1-click Password Reset, Complete Activity & Telemetry Ledger, Login Audit Log, and a 1-click copyable `=IMPORTDATA(...)` Google Sheets backup formula.
- **Zero-Setup Google Sheets Backup (`/api/sheet-export.csv?token=...`)**
  - Cloudflare Pages Function serving live CSV directly from D1 for Google Sheets `=IMPORTDATA`.

## 20-Second \$0 Cloudflare D1 Setup (Zero SQL to Copy-Paste)

1. In **Cloudflare Dashboard → Storage & Databases → D1 SQL Database**, click **Create** and name it `clep-volunteer-hours`.
2. In **Workers & Pages → `volunteer-hours` → Settings → Bindings**, click **Add → D1 database**:
   - **Variable name:** `DB`
   - **D1 database:** `clep-volunteer-hours`
   - Click **Save** (and trigger a retry/redeploy of the latest deployment if needed).
3. All tables and indexes auto-initialize on the very first request (`migrations/d1_init.sql` is included as reference).
4. Visit `/clep-admin-monitor` once to set your Admin Passcode and copy your live `=IMPORTDATA(...)` Google Sheets backup formula!

## Commands

```bash
npm ci
npm run typecheck   # Frontend + Cloudflare Pages Functions TypeScript checks
npm run lint        # ESLint across src/ and functions/
npm run build       # Typecheck + production Vite bundle to dist/
```
