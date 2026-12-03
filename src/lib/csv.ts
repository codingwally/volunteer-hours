export const CLEP_CSV_HEADERS = [
  'Logged At (Manila)',
  'Student Name',
  'Username',
  'CLEP Date',
  'Time In',
  'Time Out',
  'Exact Hours',
  'Place & Address',
  'Activity',
  'Photo Proof URL',
  'IP Address',
  'Location',
  'Cellphone / Gadget',
] as const;

export interface ClepCsvExportRow {
  logged_at_manila: string;
  student_name: string;
  username: string;
  clep_date: string;
  time_in: string;
  time_out: string;
  exact_hours: number | string;
  place_and_address: string;
  activity: string;
  photo_proof_url: string;
  ip_address: string;
  location: string;
  cellphone_gadget: string;
}

export function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildClepLogsCsv(rows: readonly ClepCsvExportRow[]): string {
  const lines: string[] = [CLEP_CSV_HEADERS.map(escapeCsvCell).join(',')];

  for (const row of rows) {
    const formattedHours =
      typeof row.exact_hours === 'number'
        ? row.exact_hours.toFixed(2)
        : Number(row.exact_hours || 0).toFixed(2);

    lines.push(
      [
        row.logged_at_manila,
        row.student_name,
        row.username,
        row.clep_date,
        row.time_in,
        row.time_out,
        formattedHours,
        row.place_and_address,
        row.activity,
        row.photo_proof_url,
        row.ip_address,
        row.location,
        row.cellphone_gadget,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return lines.join('\r\n');
}
