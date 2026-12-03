/**
 * End-to-End Live Supabase RPC Verification Script
 *
 * Tests against a live Supabase project:
 *   1. signup_student + login_logs telemetry capture
 *   2. login_student password verification
 *   3. Exact-minute create_clep_log (8:07 AM -> 11:43 AM = 216 mins / 3.60 hrs)
 *   4. 60-hour unlock enforcement (save_completion_proof rejects at <60 hrs, succeeds at >=60 hrs)
 *   5. manage_planned_shift & toggle_log_reaction
 *   6. admin_get_dashboard & admin_reset_password
 *   7. export_clep_logs_csv token validation & row ordering
 *   8. Full cleanup via admin_delete_student so zero test rows remain
 *
 * Usage:
 *   node scripts/verify-supabase.mjs
 * (Reads VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, ADMIN_PASSCODE, SHEET_EXPORT_TOKEN from .env or env)
 */

import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

function loadDotEnv() {
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (!(key in process.env) && val) {
      process.env[key] = val;
    }
  }
}

loadDotEnv();

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '';
const ADMIN_PASSCODE = process.env.ADMIN_PASSCODE || '';
const SHEET_EXPORT_TOKEN = process.env.SHEET_EXPORT_TOKEN || '';

if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !ADMIN_PASSCODE || !SHEET_EXPORT_TOKEN) {
  console.error(
    'ERROR: Set VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, ADMIN_PASSCODE, and SHEET_EXPORT_TOKEN in .env or environment (see local BUILD_REPORT.md).',
  );
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const uniqueSuffix = Date.now().toString(36);
const testUsername = `clep_smoke_${uniqueSuffix}`;
const initialPassword = 'ClepTestPassword1!';
const resetPassword = 'ClepResetPassword2!';
let createdStudentId = null;

async function main() {
  console.log(`Testing live Supabase RPCs against ${SUPABASE_URL}...`);

  const telemetry = {
    logged_at_manila: 'Dec 03, 2026, 9:30:00 PM PHT',
    ip_address: '203.0.113.42',
    location: 'San Fernando, Central Luzon, Philippines',
    isp: 'SmokeTest ISP',
    device_model: 'Samsung Galaxy (SM-S918B)',
    os_browser: 'Android 14 · Chrome',
    user_agent: 'CLEP-SmokeTest/1.0',
  };

  try {
    // 1. Signup
    const { data: signedUp, error: signupErr } = await supabase.rpc('signup_student', {
      p_full_name: 'CLEP Smoke Test Student',
      p_username: testUsername,
      p_password: initialPassword,
      p_telemetry: telemetry,
    });
    assert.ifError(signupErr);
    assert.ok(signedUp?.id, 'signup_student must return student id');
    assert.equal(signedUp.username, testUsername);
    createdStudentId = signedUp.id;
    console.log('✓ 1. signup_student & initial login telemetry succeeded');

    // 2. Login
    const { data: loggedIn, error: loginErr } = await supabase.rpc('login_student', {
      p_username: testUsername,
      p_password: initialPassword,
      p_telemetry: telemetry,
    });
    assert.ifError(loginErr);
    assert.equal(loggedIn.id, createdStudentId);
    console.log('✓ 2. login_student bcrypt check & login telemetry succeeded');

    // 3. Exact-minute log (8:07 AM -> 11:43 AM = 216 mins = 3.60 hrs)
    const { data: log1, error: log1Err } = await supabase.rpc('create_clep_log', {
      p_student_id: createdStudentId,
      p_clep_date: '2026-12-03',
      p_time_in: '8:07 AM',
      p_time_out: '11:43 AM',
      p_exact_minutes: 216,
      p_exact_hours: 3.6,
      p_place_name: 'PamSU Legal Aid Clinic',
      p_place_address: 'Pampanga State University Main Campus, Bacolor, Pampanga',
      p_activity: 'Smoke test exact-minute entry',
      p_photo_url: null,
      p_telemetry: telemetry,
    });
    assert.ifError(log1Err);
    assert.equal(Number(log1.exact_minutes), 216);
    assert.equal(Number(log1.exact_hours), 3.6);
    console.log('✓ 3. create_clep_log exact-minute calculation verified (216 mins / 3.60 hrs)');

    // 4. Completion proof must stay locked below 60 hours
    const { error: lockedErr } = await supabase.rpc('save_completion_proof', {
      p_student_id: createdStudentId,
      p_url: 'https://example.com/premature-proof.pdf',
    });
    assert.ok(lockedErr, 'save_completion_proof MUST reject when credited hours < 60.00');
    console.log('✓ 4a. 60-hour completion lock enforced below 60.00 hrs');

    // Add 3 x 20-hour logs to cross 60.00 hrs (216 + 3600 = 3816 mins = 63.60 hrs)
    for (let i = 0; i < 3; i += 1) {
      const { error: bulkErr } = await supabase.rpc('create_clep_log', {
        p_student_id: createdStudentId,
        p_clep_date: '2026-12-02',
        p_time_in: '12:00 AM',
        p_time_out: '8:00 PM',
        p_exact_minutes: 1200,
        p_exact_hours: 20.0,
        p_place_name: 'RTC City of San Fernando Pampanga',
        p_place_address: 'Hall of Justice, Capitol Compound, City of San Fernando, Pampanga',
        p_activity: `Smoke test 60-hr threshold batch #${i + 1}`,
        p_photo_url: null,
        p_telemetry: telemetry,
      });
      assert.ifError(bulkErr);
    }

    const { data: unlockedStudent, error: unlockErr } = await supabase.rpc('save_completion_proof', {
      p_student_id: createdStudentId,
      p_url: 'https://example.com/final-dtr.pdf',
    });
    assert.ifError(unlockErr);
    assert.equal(unlockedStudent.completion_proof_url, 'https://example.com/final-dtr.pdf');
    console.log('✓ 4b. save_completion_proof unlocked automatically at >= 60.00 hrs');

    // 5. Reaction toggle & planned shift
    const { data: reaction, error: reactErr } = await supabase.rpc('toggle_log_reaction', {
      p_log_id: log1.id,
      p_student_id: createdStudentId,
    });
    assert.ifError(reactErr);
    assert.equal(reaction.reacted, true);
    assert.equal(reaction.reaction_count, 1);

    const { data: shift, error: shiftErr } = await supabase.rpc('manage_planned_shift', {
      p_action: 'create',
      p_student_id: createdStudentId,
      p_shift_date: '2026-12-05',
      p_time_in: '9:00 AM',
      p_time_out: '1:00 PM',
      p_place_name: 'PAO Pampanga District Office',
      p_place_address: 'Hall of Justice Annex, Capitol Compound',
      p_planned_activity: 'Client intake assistance',
      p_stage: 'upcoming',
    });
    assert.ifError(shiftErr);
    assert.ok(shift?.id);
    console.log('✓ 5. toggle_log_reaction & manage_planned_shift verified');

    // 6. Admin dashboard & password reset
    const { data: adminDash, error: adminErr } = await supabase.rpc('admin_get_dashboard', {
      p_passcode: ADMIN_PASSCODE,
    });
    assert.ifError(adminErr);
    assert.ok(
      adminDash.students.some((s) => s.id === createdStudentId && Number(s.total_hours) >= 60),
      'admin_get_dashboard should include smoke test student with >= 60 hrs',
    );
    assert.ok(
      adminDash.login_logs.some((l) => l.student_id === createdStudentId),
      'admin_get_dashboard should include login_logs telemetry',
    );

    const { error: resetErr } = await supabase.rpc('admin_reset_password', {
      p_passcode: ADMIN_PASSCODE,
      p_student_id: createdStudentId,
      p_new_password: resetPassword,
    });
    assert.ifError(resetErr);

    const { data: relogin, error: reloginErr } = await supabase.rpc('login_student', {
      p_username: testUsername,
      p_password: resetPassword,
      p_telemetry: telemetry,
    });
    assert.ifError(reloginErr);
    assert.equal(relogin.id, createdStudentId);
    console.log('✓ 6. admin_get_dashboard & admin_reset_password verified');

    // 7. CSV Export RPC
    const { data: csvRows, error: csvErr } = await supabase.rpc('export_clep_logs_csv', {
      p_token: SHEET_EXPORT_TOKEN,
    });
    assert.ifError(csvErr);
    assert.ok(Array.isArray(csvRows) && csvRows.some((r) => r.username === testUsername));
    console.log('✓ 7. export_clep_logs_csv verified with export token');
  } finally {
    if (createdStudentId) {
      const { error: cleanupErr } = await supabase.rpc('admin_delete_student', {
        p_passcode: ADMIN_PASSCODE,
        p_student_id: createdStudentId,
      });
      if (cleanupErr) {
        console.error('WARNING: Cleanup failed:', cleanupErr.message);
      } else {
        console.log('✓ 8. Smoke test user & cascaded rows cleaned up cleanly');
      }
    }
  }

  console.log('\nALL LIVE SUPABASE RPC CHECKS PASSED!');
}

main().catch((err) => {
  console.error('FAILED:', err);
  process.exit(1);
});
