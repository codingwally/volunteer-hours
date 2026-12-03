# Philippine Law School (PLS) × IBP National Center for Legal Aid — CLEP Feed & 60-Hour Ledger

Official 60-hour Clinical Legal Education Program (CLEP) tracker and social legal aid feed for **Philippine Law School (PLS)** students, crafted in a 3-color OneText-inspired design system (**Obsidian Ink `#09090B`**, **Crisp Alabaster & White `#FAF9F6`/`#FFFFFF`**, **Legal Gold `#C69214`**) with Framer Motion spring physics, local looping background video (`/bg-motion.mp4`), and official IBP National Center for Legal Aid photography (`public/ibp-ncla/`).

> Previous Rule 40 classroom presentation files remain archived in [`legacy-rule-40/`](./legacy-rule-40/).

## 3 Focused Student Tabs (Mobile-First)

- **Feed (Home):** PLS × IBP National Center for Legal Aid showcase, animated 60-hour progress meter (automatic instant credit), locked `Proof of Completion` card unlocking automatically at `>= 60.00 hrs`, inline Facebook-style **"Post CLEP Activity"** composer (narrative, auto-compressed photo upload, `Asia/Manila` date picker, exact-minute `1–12` / `00–59` / `AM-PM` dropdowns, PLS & IBP NCLA site auto-suggest), and live student posts with **Like**, **Comment**, and **Share**.
- **My Hours:** Detailed personal ledger of all credited CLEP sessions with photo lightbox and delete option.
- **Schedule:** Clean monthly calendar and upcoming shifts list with one-tap **"Log This Shift"** pre-fill into the Feed composer.
- **Hidden Admin Monitor (`/clep-admin-monitor`):** Unlisted monitoring portal with student 60-hour progress, 1-click password reset, activity/telemetry ledger, login audit log, CSV export, and Google Sheets `=IMPORTDATA(...)` backup formula.

## Commands

```bash
npm ci
npm run typecheck   # Frontend + Cloudflare Pages Functions TypeScript checks
npm run lint        # ESLint across src/ and functions/
npm run build       # Typecheck + production Vite bundle to dist/
```
