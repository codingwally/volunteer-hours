import type { SheetsSyncPayload, SheetsSyncResult, WorkerEnv } from './types';

const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const GOOGLE_SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';

function base64UrlEncodeBytes(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlEncodeJson(obj: Record<string, unknown>): string {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  return base64UrlEncodeBytes(bytes);
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const normalized = pem
    .replace(/\\n/g, '\n')
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');

  const binary = atob(normalized);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

async function mintGoogleAccessToken(
  serviceAccountEmail: string,
  privateKeyPem: string,
): Promise<string> {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncodeJson({ alg: 'RS256', typ: 'JWT' });
  const claimSet = base64UrlEncodeJson({
    iss: serviceAccountEmail,
    scope: GOOGLE_SHEETS_SCOPE,
    aud: GOOGLE_TOKEN_ENDPOINT,
    iat: nowSec,
    exp: nowSec + 3600,
  });

  const signingInput = `${header}.${claimSet}`;
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(privateKeyPem),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );

  const signatureBuffer = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(signingInput),
  );

  const assertion = `${signingInput}.${base64UrlEncodeBytes(new Uint8Array(signatureBuffer))}`;

  const tokenResponse = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  if (!tokenResponse.ok) {
    const body = await tokenResponse.text();
    throw new Error(`Google OAuth token exchange failed (${tokenResponse.status}): ${body}`);
  }

  const tokenData = (await tokenResponse.json()) as { access_token?: string };
  if (!tokenData.access_token) {
    throw new Error('Google OAuth response did not contain access_token.');
  }
  return tokenData.access_token;
}

/**
 * Modular Google Sheets audit mirror helper.
 * Safely no-ops whenever Google credentials or spreadsheet ID are unset.
 */
export async function syncLogToGoogleSheets(
  env: WorkerEnv,
  payload: SheetsSyncPayload,
): Promise<SheetsSyncResult> {
  const spreadsheetId = env.GOOGLE_SHEETS_SPREADSHEET_ID?.trim();
  const serviceAccountEmail = env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim();
  const privateKey = env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.trim();

  if (!spreadsheetId || !serviceAccountEmail || !privateKey) {
    return {
      synced: false,
      skipped: true,
      reason: 'Google Sheets secrets are not configured; skipped safely.',
    };
  }

  try {
    const accessToken = await mintGoogleAccessToken(serviceAccountEmail, privateKey);
    const tabName = env.GOOGLE_SHEETS_TAB_NAME?.trim() || 'VolunteerHours';
    const range = encodeURIComponent(`${tabName}!A:Q`);
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`;

    const { log, participant, eventType, reviewerEmail } = payload;
    const rowValues = [
      log.id,
      eventType.toUpperCase(),
      log.status,
      log.submitted_at_manila,
      participant.full_name,
      participant.email,
      participant.student_or_roll_number ?? '',
      participant.program_track,
      participant.school_or_chapter,
      log.activity_date,
      String(log.hours),
      log.category,
      log.clinic_or_site,
      log.supervising_lawyer,
      log.consent_recorded ? `YES (${log.consent_version})` : 'NO',
      log.submitted_ip ?? 'unknown',
      `${log.submitted_device_summary ?? 'Unknown device'} | ${reviewerEmail ? `Reviewed by ${reviewerEmail}` : 'Unreviewed'}`,
    ];

    const appendResponse = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        majorDimension: 'ROWS',
        values: [rowValues],
      }),
    });

    if (!appendResponse.ok) {
      const errorText = await appendResponse.text();
      return {
        synced: false,
        skipped: false,
        reason: `Google Sheets append failed (${appendResponse.status}): ${errorText.slice(0, 200)}`,
      };
    }

    const result = (await appendResponse.json()) as {
      updates?: { updatedRange?: string };
    };

    return {
      synced: true,
      skipped: false,
      rowRef: result.updates?.updatedRange,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown Google Sheets error';
    return {
      synced: false,
      skipped: false,
      reason: message,
    };
  }
}
