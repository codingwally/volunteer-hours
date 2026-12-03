# Philippine Law School (PLS) — CLEP Volunteer Hours Tracker

Official 60-hour volunteer hours ledger for **Philippine Law School (PLS) — Clinical Legal Education Program (CLEP)** students, styled in a disciplined 3-color editorial palette (**Midnight Ink `#0B1120`**, **Warm Alabaster `#FAF9F6`**, **Legal Gold `#C69214`**) over an ambient looping video backdrop, powered 100% free on **Cloudflare Pages + Cloudflare Pages Functions + Cloudflare D1**.

> Previous Rule 40 classroom presentation files remain archived in [`legacy-rule-40/`](./legacy-rule-40/).

## Features

- **Student Portal (`/`) — 4 Streamlined Mobile-First Tabs:**
  - **Dashboard:** Editorial PLS header, Legal Gold 60-hour progress bar (automatic instant credit upon logging), prominent locked `Proof of Completion` card that unlocks automatically at `>= 60.00 hrs`, and minimalist session log ledger.
  - **Log Hours:** `Asia/Manila` date picker, exact-minute dropdowns (`Hour 1–12`, `Minute 00–59`, `AM/PM`), built-in Philippine Law School & Manila/Pasay court/PAO/IBP auto-suggest (+ optional Google Places via `VITE_GOOGLE_MAPS_API_KEY`), activity chips, and client-side auto-compressed JPEG proof photo upload.
  - **CLEP Calendar:** Clean monthly calendar grid + upcoming shifts list with one-tap **"Log These Hours"** pre-fill (no drag-and-drop clutter).
  - **Cohort Feed:** Social stream of PLS classmates' CLEP logs with Legal Gold hour badges, tap-to-zoom photo lightbox, and applause reaction toggles.
- **Hidden Admin Monitoring Portal (`/clep-admin-monitor`):**
  - Unlisted route excluded from student navigation; displays student 60-hour progress, 1-click password reset, proof photos, Cloudflare Edge IP/geolocation/ISP, cellphone/gadget model, Manila login/submission timestamps, CSV export, and 1-click Google Sheets `=IMPORTDATA(...)` backup formula.
- **Google Sheets Backup Endpoint (`/api/sheet-export.csv?token=...`):**
  - Direct live CSV feed backed by Cloudflare D1.

## Commands

```bash
npm ci
npm run typecheck   # Frontend + Cloudflare Pages Functions TypeScript checks
npm run lint        # ESLint across src/ and functions/
npm run build       # Typecheck + production Vite bundle to dist/
```
