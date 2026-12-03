import { type FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileCheck2,
  FileSpreadsheet,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  adminDeleteLog,
  adminGetDashboard,
  adminResetPassword,
  adminRotateExportToken,
  adminSetupPasscode,
  checkAdminStatus,
} from '../lib/api';
import { buildClepLogsCsv } from '../lib/csv';
import {
  formatDisplayDate,
  formatHoursNumber,
  formatMinutesAsHoursMins,
  getAvatarColor,
  getInitials,
} from '../lib/time';
import {
  CLEP_TARGET_HOURS,
  type AdminDashboardData,
  type AdminStudentSummary,
} from '../types';
import { PhotoLightbox, type LightboxImage } from './PhotoLightbox';

type AdminTab = 'students' | 'ledger' | 'logins';

export function AdminMonitorPortal() {
  const [statusLoading, setStatusLoading] = useState(true);
  const [dbConnected, setDbConnected] = useState(true);
  const [adminInitialized, setAdminInitialized] = useState(true);

  const [passcodeInput, setPasscodeInput] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [activePasscode, setActivePasscode] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>('students');
  const [searchQuery, setSearchQuery] = useState('');
  const [lightboxImage, setLightboxImage] = useState<LightboxImage | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [copiedFormula, setCopiedFormula] = useState(false);
  const [rotatingToken, setRotatingToken] = useState(false);

  // Reset Password Modal
  const [resetTarget, setResetTarget] = useState<AdminStudentSummary | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  // Delete Log Confirmation
  const [confirmDeleteLogId, setConfirmDeleteLogId] = useState<string | null>(null);
  const [deletingLogId, setDeletingLogId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void checkAdminStatus().then((status) => {
      if (!active) return;
      setDbConnected(status.db_connected);
      setAdminInitialized(status.initialized);
      setStatusLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 4200);
  };

  const loadDashboard = async (passcode: string) => {
    setLoading(true);
    setAuthError(null);
    try {
      const data = await adminGetDashboard(passcode);
      setDashboard(data);
      setActivePasscode(passcode);
      setAdminInitialized(true);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid admin passcode.');
      if (!dashboard) {
        setActivePasscode(null);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = passcodeInput.trim();
    if (!trimmed) return;

    if (!adminInitialized) {
      if (trimmed.length < 6) {
        setAuthError('Please choose an admin passcode of at least 6 characters.');
        return;
      }
      setLoading(true);
      setAuthError(null);
      try {
        const data = await adminSetupPasscode(trimmed);
        setDashboard(data);
        setActivePasscode(trimmed);
        setAdminInitialized(true);
        notify('Admin passcode saved in D1 & Google Sheets token generated!');
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Unable to initialize admin passcode.');
      } finally {
        setLoading(false);
      }
      return;
    }

    await loadDashboard(trimmed);
  };

  const generateMemorablePasscode = () => {
    const num = Math.floor(1000 + Math.random() * 9000);
    setPasscodeInput(`CLEP-PAMSU-${num}`);
    setShowPasscode(true);
  };

  const handleResetPasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activePasscode || !resetTarget) return;
    setResetError(null);
    if (newPassword.length < 6) {
      setResetError('New password must be at least 6 characters.');
      return;
    }
    setResetting(true);
    try {
      await adminResetPassword(activePasscode, resetTarget.id, newPassword);
      notify(`Password reset for ${resetTarget.full_name} (@${resetTarget.username}).`);
      setResetTarget(null);
      setNewPassword('');
    } catch (err) {
      setResetError(err instanceof Error ? err.message : 'Failed to reset password.');
    } finally {
      setResetting(false);
    }
  };

  const handleRemoveLog = async (logId: string) => {
    if (!activePasscode) return;
    setDeletingLogId(logId);
    try {
      await adminDeleteLog(activePasscode, logId);
      setConfirmDeleteLogId(null);
      notify('Invalid log entry removed and student hours recalculated.');
      await loadDashboard(activePasscode);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to remove log entry.');
    } finally {
      setDeletingLogId(null);
    }
  };

  const handleRotateExportToken = async () => {
    if (!activePasscode || rotatingToken) return;
    setRotatingToken(true);
    try {
      const { sheet_export_token } = await adminRotateExportToken(activePasscode);
      setDashboard((prev) => (prev ? { ...prev, sheet_export_token } : prev));
      notify('Generated a fresh Google Sheets export token.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not rotate export token.');
    } finally {
      setRotatingToken(false);
    }
  };

  const sheetFormula = useMemo(() => {
    const token = dashboard?.sheet_export_token;
    if (!token) return '';
    const origin =
      typeof window !== 'undefined' && window.location.origin.startsWith('http')
        ? window.location.origin
        : 'https://volunteer-hours-8ca.pages.dev';
    return `=IMPORTDATA("${origin}/api/sheet-export.csv?token=${token}")`;
  }, [dashboard?.sheet_export_token]);

  const handleCopyFormula = async () => {
    if (!sheetFormula) return;
    try {
      await navigator.clipboard.writeText(sheetFormula);
      setCopiedFormula(true);
      notify('Copied Google Sheets =IMPORTDATA formula! Paste it into cell A1.');
      window.setTimeout(() => setCopiedFormula(false), 2500);
    } catch {
      notify('Select and copy the formula manually.');
    }
  };

  const handleExportCsv = () => {
    if (!dashboard) return;
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const csv = buildClepLogsCsv(
      dashboard.clep_logs.map((log) => ({
        logged_at_manila: log.logged_at_manila,
        student_name: log.full_name,
        username: log.username,
        clep_date: log.clep_date,
        time_in: log.time_in,
        time_out: log.time_out,
        exact_hours: log.exact_hours,
        place_and_address: log.place_address
          ? `${log.place_name} — ${log.place_address}`
          : log.place_name,
        activity: log.activity,
        photo_proof_url: log.photo_url
          ? log.photo_url.startsWith('/')
            ? `${origin}${log.photo_url}`
            : log.photo_url
          : '',
        ip_address: log.ip_address || '',
        location:
          log.location && log.isp
            ? `${log.location} (${log.isp})`
            : log.location || log.isp || '',
        cellphone_gadget: [log.device_model, log.os_browser].filter(Boolean).join(' · '),
      })),
    );

    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clep-volunteer-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Exported complete CLEP activity & telemetry CSV.');
  };

  const q = searchQuery.trim().toLowerCase();

  const filteredStudents = useMemo(() => {
    if (!dashboard) return [];
    if (!q) return dashboard.students;
    return dashboard.students.filter(
      (s) =>
        s.full_name.toLowerCase().includes(q) ||
        s.username.toLowerCase().includes(q) ||
        (s.last_login?.ip_address || '').toLowerCase().includes(q) ||
        (s.last_login?.device_model || '').toLowerCase().includes(q) ||
        (s.last_login?.location || '').toLowerCase().includes(q),
    );
  }, [dashboard, q]);

  const filteredLogs = useMemo(() => {
    if (!dashboard) return [];
    if (!q) return dashboard.clep_logs;
    return dashboard.clep_logs.filter(
      (l) =>
        l.full_name.toLowerCase().includes(q) ||
        l.username.toLowerCase().includes(q) ||
        l.place_name.toLowerCase().includes(q) ||
        l.place_address.toLowerCase().includes(q) ||
        l.activity.toLowerCase().includes(q) ||
        (l.ip_address || '').toLowerCase().includes(q) ||
        (l.location || '').toLowerCase().includes(q) ||
        (l.device_model || '').toLowerCase().includes(q),
    );
  }, [dashboard, q]);

  const filteredLogins = useMemo(() => {
    if (!dashboard) return [];
    if (!q) return dashboard.login_logs;
    return dashboard.login_logs.filter(
      (l) =>
        l.full_name.toLowerCase().includes(q) ||
        l.username.toLowerCase().includes(q) ||
        (l.ip_address || '').toLowerCase().includes(q) ||
        (l.location || '').toLowerCase().includes(q) ||
        (l.isp || '').toLowerCase().includes(q) ||
        (l.device_model || '').toLowerCase().includes(q) ||
        (l.os_browser || '').toLowerCase().includes(q),
    );
  }, [dashboard, q]);

  // Locked Gate / First-Time Setup Screen
  if (!dashboard || !activePasscode) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#181B34] px-4 py-10">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white p-6 shadow-2xl sm:p-8">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#181B34] text-[#00C875]">
              <ShieldCheck className="h-6 w-6" />
            </span>
            <div>
              <p className="text-[11px] font-bold tracking-wider text-[#0073EA] uppercase">
                Restricted CLEP Monitor
              </p>
              <h1 className="font-display text-xl font-extrabold text-[#323338]">
                {adminInitialized ? 'Admin Monitoring Portal' : 'First-Time Admin Setup'}
              </h1>
            </div>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-[#676879]">
            {adminInitialized
              ? 'Enter your clinic monitoring passcode to inspect student 60-hour progress, Cloudflare Edge IP/geolocation telemetry, gadget audit logs, and password resets.'
              : 'Your free Cloudflare D1 database is live! Choose a memorable Admin Passcode below to lock this monitoring portal and auto-generate your Google Sheets backup formula.'}
          </p>

          {!statusLoading && !dbConnected && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-[#FDAB3D]/40 bg-[#FFF8EB] p-3 text-xs text-[#8A5300]">
              <Database className="mt-0.5 h-4 w-4 shrink-0 text-[#D9820B]" />
              <span>
                Bind your free Cloudflare D1 database in{' '}
                <strong>Cloudflare Pages → Settings → Bindings → Add D1 database</strong> (variable
                name: <code className="mono-num font-bold">DB</code>) to activate live monitoring.
              </span>
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="mt-5 space-y-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="admin-passcode"
                  className="text-xs font-bold tracking-wide text-[#323338] uppercase"
                >
                  {adminInitialized ? 'Admin Passcode' : 'Create Admin Passcode'}
                </label>
                {!adminInitialized && (
                  <button
                    type="button"
                    onClick={generateMemorablePasscode}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0073EA] hover:underline"
                  >
                    <Sparkles className="h-3 w-3" />
                    Suggest Passcode
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#676879]" />
                <input
                  id="admin-passcode"
                  type={showPasscode ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder={
                    adminInitialized
                      ? 'Enter admin monitoring passcode'
                      : 'e.g., CLEP-PAMSU-2026'
                  }
                  autoComplete="off"
                  className="monday-input min-h-[46px] py-2.5 pr-11 pl-10 text-sm font-semibold"
                />
                <button
                  type="button"
                  onClick={() => setShowPasscode((prev) => !prev)}
                  aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
                  className="absolute top-1/2 right-2.5 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#676879] hover:bg-[#F0F2F7]"
                >
                  {showPasscode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {authError && (
              <div className="flex items-start gap-2 rounded-xl border border-[#E2445C]/30 bg-[#FDECEF] px-3.5 py-2.5 text-xs font-semibold text-[#B81D38]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || statusLoading}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#181B34] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#252A4E] disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {adminInitialized ? 'Verifying Passcode…' : 'Initializing Portal…'}
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4 text-[#00C875]" />
                  {adminInitialized ? 'Unlock Monitoring Portal' : 'Save Passcode & Open Monitor'}
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F7FB] pb-16">
      {/* Admin Top Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#181B34] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#00C875]/15 text-[#00C875]">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-display text-base font-extrabold tracking-tight">
                CLEP Admin Monitoring Portal
              </h1>
              <p className="text-[11px] text-slate-300">
                Cloudflare D1 Live Ledger · Edge IP/Geo Telemetry · Asia/Manila
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#00C875] px-3.5 py-2 text-xs font-extrabold text-[#10251C] transition hover:bg-[#00DF82]"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>

            <button
              type="button"
              onClick={() => void loadDashboard(activePasscode)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-bold text-white transition hover:bg-white/20"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>

            <button
              type="button"
              onClick={() => {
                setDashboard(null);
                setActivePasscode(null);
                setPasscodeInput('');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E2445C]/20 px-3 py-2 text-xs font-bold text-[#FF99A8] transition hover:bg-[#E2445C]/30"
            >
              <Lock className="h-3.5 w-3.5" />
              Lock
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 pt-6 sm:px-6">
        {/* Live Google Sheets =IMPORTDATA Backup Card */}
        {sheetFormula && (
          <section className="monday-card flex flex-col gap-3 border-[#00C875]/35 bg-gradient-to-r from-white to-[#F2FCF7] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E3FAF0] text-[#008A50]">
                <FileSpreadsheet className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#323338]">
                  Zero-Setup Google Sheets Live Backup (Paste into Cell A1)
                </p>
                <code className="mono-num mt-1 block truncate rounded-lg bg-[#F0F2F7] px-2.5 py-1 text-[11px] font-semibold text-[#181B34]">
                  {sheetFormula}
                </code>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyFormula()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0073EA] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#0060B9]"
              >
                {copiedFormula ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedFormula ? 'Copied!' : 'Copy Formula'}
              </button>
              <button
                type="button"
                onClick={() => void handleRotateExportToken()}
                disabled={rotatingToken}
                title="Generate a new export token"
                className="inline-flex items-center gap-1 rounded-xl border border-[#D0D4E4] bg-white px-3 py-2 text-xs font-bold text-[#676879] hover:text-[#323338]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${rotatingToken ? 'animate-spin' : ''}`} />
                Rotate
              </button>
            </div>
          </section>
        )}

        {/* Cohort KPIs */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="monday-card flex items-center gap-3.5 p-5">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#E5F2FF] text-[#0073EA]">
              <Users className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-semibold text-[#676879]">Total Students</p>
              <p className="mono-num text-2xl font-extrabold text-[#323338]">
                {dashboard.summary.total_students}
              </p>
            </div>
          </div>

          <div className="monday-card flex items-center gap-3.5 p-5">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#E3FAF0] text-[#00A35F]">
              <Award className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-semibold text-[#676879]">Students at 60+ hrs</p>
              <p className="mono-num text-2xl font-extrabold text-[#008A50]">
                {dashboard.summary.completed_students}
              </p>
            </div>
          </div>

          <div className="monday-card flex items-center gap-3.5 p-5">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F5ECFC] text-[#8A3FC9]">
              <Clock className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-semibold text-[#676879]">Total Cohort Hours</p>
              <p className="mono-num text-2xl font-extrabold text-[#323338]">
                {formatHoursNumber(dashboard.summary.total_cohort_hours)}
              </p>
            </div>
          </div>

          <div className="monday-card flex items-center gap-3.5 p-5">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFF4E2] text-[#D9820B]">
              <LogIn className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-semibold text-[#676879]">Logins Today (Manila)</p>
              <p className="mono-num text-2xl font-extrabold text-[#323338]">
                {dashboard.summary.logins_today}
              </p>
            </div>
          </div>
        </section>

        {/* Tabs + Search Filter */}
        <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex flex-wrap gap-1 rounded-2xl border border-[#E6E9EF] bg-white p-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('students')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                activeTab === 'students'
                  ? 'bg-[#181B34] text-white'
                  : 'text-[#676879] hover:bg-[#F6F7FB]'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Students &amp; Password Reset ({dashboard.students.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ledger')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                activeTab === 'ledger'
                  ? 'bg-[#181B34] text-white'
                  : 'text-[#676879] hover:bg-[#F6F7FB]'
              }`}
            >
              <Activity className="h-3.5 w-3.5" />
              Activity &amp; Telemetry Ledger ({dashboard.clep_logs.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('logins')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                activeTab === 'logins'
                  ? 'bg-[#181B34] text-white'
                  : 'text-[#676879] hover:bg-[#F6F7FB]'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              Login Audit Log ({dashboard.login_logs.length})
            </button>
          </div>

          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#676879]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by student, IP, gadget, venue…"
              className="monday-input min-h-[42px] py-2 pr-3.5 pl-10 text-xs font-medium"
            />
          </div>
        </section>

        {/* SUB-TAB 1: Student Progress & Password Reset Table */}
        {activeTab === 'students' && (
          <section className="monday-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E6E9EF] bg-[#FAFBFD] text-[11px] font-bold tracking-wide text-[#676879] uppercase">
                    <th className="py-3.5 pr-3 pl-5">Student</th>
                    <th className="px-3 py-3.5">60-Hr Progress</th>
                    <th className="px-3 py-3.5">Completion Proof</th>
                    <th className="px-3 py-3.5">Last Login Device / IP / Location</th>
                    <th className="py-3.5 pr-5 pl-3 text-right">Security</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF0F5]">
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-10 text-center text-sm text-[#676879]">
                        No matching student records.
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((st) => {
                      const pct = Math.min(100, (st.total_hours / CLEP_TARGET_HOURS) * 100);
                      const complete = st.total_hours >= CLEP_TARGET_HOURS;
                      return (
                        <tr key={st.id} className="hover:bg-[#FAFBFD]">
                          <td className="py-3.5 pr-3 pl-5 align-middle whitespace-nowrap">
                            <div className="flex items-center gap-2.5">
                              <span
                                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white"
                                style={{ backgroundColor: getAvatarColor(st.username) }}
                              >
                                {getInitials(st.full_name)}
                              </span>
                              <div>
                                <p className="text-sm font-bold text-[#323338]">{st.full_name}</p>
                                <p className="text-[11px] text-[#676879]">
                                  @{st.username} · {st.log_count} logs
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="min-w-[190px] px-3 py-3.5 align-middle">
                            <div className="flex items-center justify-between gap-2">
                              <span className="mono-num font-extrabold text-[#323338]">
                                {formatHoursNumber(st.total_hours)} / 60.00 hrs
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  complete
                                    ? 'bg-[#E3FAF0] text-[#008A50]'
                                    : st.total_hours > 0
                                      ? 'bg-[#E5F2FF] text-[#0073EA]'
                                      : 'bg-[#F0F2F7] text-[#676879]'
                                }`}
                              >
                                {complete ? '60+ Done' : `${pct.toFixed(0)}%`}
                              </span>
                            </div>
                            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#ECEEF4]">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${pct}%`,
                                  backgroundColor: complete ? '#00C875' : '#0073EA',
                                }}
                              />
                            </div>
                          </td>

                          <td className="px-3 py-3.5 align-middle whitespace-nowrap">
                            {st.completion_proof_url ? (
                              <a
                                href={st.completion_proof_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg bg-[#E3FAF0] px-2.5 py-1.5 font-bold text-[#008A50] hover:bg-[#CFF5E4]"
                              >
                                <FileCheck2 className="h-3.5 w-3.5" />
                                View Proof
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            ) : (
                              <span className="text-[#9AA0B4]">
                                {complete ? 'Unlocked (Not uploaded)' : 'Locked (<60 hrs)'}
                              </span>
                            )}
                          </td>

                          <td className="max-w-[280px] px-3 py-3.5 align-middle">
                            {st.last_login ? (
                              <div className="space-y-0.5">
                                <p className="font-semibold text-[#323338]">
                                  {st.last_login.device_model || 'Unknown Device'}{' '}
                                  <span className="font-normal text-[#676879]">
                                    ({st.last_login.os_browser || 'Unknown OS'})
                                  </span>
                                </p>
                                <p className="mono-num text-[11px] text-[#676879]">
                                  {st.last_login.ip_address || 'IP unavailable'} ·{' '}
                                  {st.last_login.location || 'Location unavailable'}
                                </p>
                                <p className="mono-num text-[10px] text-[#8D90A1]">
                                  {st.last_login.logged_in_at_manila}
                                </p>
                              </div>
                            ) : (
                              <span className="text-[#9AA0B4]">No login record</span>
                            )}
                          </td>

                          <td className="py-3.5 pr-5 pl-3 text-right align-middle whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setResetTarget(st);
                                setNewPassword('');
                                setResetError(null);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D0D4E4] bg-white px-3 py-1.5 text-xs font-bold text-[#323338] transition hover:border-[#0073EA] hover:bg-[#E5F2FF] hover:text-[#0073EA]"
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                              Reset Password
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* SUB-TAB 2: Complete Activity & Telemetry Ledger */}
        {activeTab === 'ledger' && (
          <section className="monday-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E6E9EF] bg-[#FAFBFD] text-[11px] font-bold tracking-wide text-[#676879] uppercase">
                    <th className="py-3.5 pr-3 pl-5">Student</th>
                    <th className="px-3 py-3.5">CLEP Shift</th>
                    <th className="px-3 py-3.5">Place &amp; Activity</th>
                    <th className="px-3 py-3.5">Photo</th>
                    <th className="px-3 py-3.5">Submitted (Manila)</th>
                    <th className="px-3 py-3.5">IP &amp; Geolocation / ISP</th>
                    <th className="px-3 py-3.5">Cellphone / Gadget</th>
                    <th className="py-3.5 pr-5 pl-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF0F5]">
                  {filteredLogs.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-6 py-10 text-center text-sm text-[#676879]">
                        No CLEP volunteer logs recorded yet.
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-[#FAFBFD]">
                        <td className="py-3.5 pr-3 pl-5 align-top whitespace-nowrap">
                          <p className="font-bold text-[#323338]">{log.full_name}</p>
                          <p className="text-[11px] text-[#676879]">@{log.username}</p>
                        </td>

                        <td className="px-3 py-3.5 align-top whitespace-nowrap">
                          <p className="font-bold text-[#323338]">
                            {formatDisplayDate(log.clep_date)}
                          </p>
                          <p className="mono-num text-[11px] text-[#676879]">
                            {log.time_in} – {log.time_out}
                          </p>
                          <span className="mono-num mt-1 inline-flex rounded-full bg-[#E3FAF0] px-2 py-0.5 text-[11px] font-extrabold text-[#008A50]">
                            +{formatHoursNumber(log.exact_hours)} hrs (
                            {formatMinutesAsHoursMins(log.exact_minutes)})
                          </span>
                        </td>

                        <td className="max-w-[260px] px-3 py-3.5 align-top">
                          <p className="font-bold text-[#323338]">{log.place_name}</p>
                          <p className="text-[11px] text-[#676879]">{log.place_address}</p>
                          <p className="mt-1 line-clamp-3 rounded-lg bg-[#F6F7FB] px-2 py-1 text-[11px] text-[#323338]">
                            {log.activity}
                          </p>
                        </td>

                        <td className="px-3 py-3.5 align-top">
                          {log.photo_url ? (
                            <button
                              type="button"
                              onClick={() =>
                                setLightboxImage({
                                  url: log.photo_url!,
                                  title: `${log.full_name} (@${log.username}) — ${log.place_name}`,
                                  subtitle: `${log.logged_at_manila} · IP: ${log.ip_address || 'N/A'}`,
                                })
                              }
                              className="block h-11 w-11 overflow-hidden rounded-lg border border-[#D0D4E4]"
                            >
                              <img
                                src={log.photo_url}
                                alt={log.place_name}
                                className="h-full w-full object-cover"
                              />
                            </button>
                          ) : (
                            <span className="text-[#9AA0B4]">—</span>
                          )}
                        </td>

                        <td className="mono-num px-3 py-3.5 align-top whitespace-nowrap text-[11px] text-[#323338]">
                          {log.logged_at_manila}
                        </td>

                        <td className="max-w-[220px] px-3 py-3.5 align-top">
                          <p className="mono-num flex items-center gap-1 font-bold text-[#323338]">
                            <Globe className="h-3 w-3 shrink-0 text-[#0073EA]" />
                            {log.ip_address || 'Unavailable'}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#676879]">
                            {log.location || 'Location unavailable'}
                          </p>
                          {log.isp && (
                            <p className="text-[10px] font-medium text-[#8D90A1]">ISP: {log.isp}</p>
                          )}
                        </td>

                        <td className="max-w-[200px] px-3 py-3.5 align-top">
                          <p className="flex items-center gap-1 font-bold text-[#323338]">
                            <Smartphone className="h-3 w-3 shrink-0 text-[#8A3FC9]" />
                            {log.device_model || 'Unknown'}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#676879]">
                            {log.os_browser || 'Unknown OS/Browser'}
                          </p>
                        </td>

                        <td className="py-3.5 pr-5 pl-3 text-right align-top whitespace-nowrap">
                          {confirmDeleteLogId === log.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={deletingLogId === log.id}
                                onClick={() => void handleRemoveLog(log.id)}
                                className="rounded-lg bg-[#E2445C] px-2.5 py-1 text-[11px] font-bold text-white"
                              >
                                {deletingLogId === log.id ? 'Removing…' : 'Confirm'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteLogId(null)}
                                className="rounded-lg bg-[#F0F2F7] px-2 py-1 text-[11px] font-semibold text-[#676879]"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteLogId(log.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#FDECEF] px-2.5 py-1.5 text-[11px] font-bold text-[#B81D38] hover:bg-[#FAD6DC]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Remove
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* SUB-TAB 3: Login Audit Log Tab */}
        {activeTab === 'logins' && (
          <section className="monday-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E6E9EF] bg-[#FAFBFD] text-[11px] font-bold tracking-wide text-[#676879] uppercase">
                    <th className="py-3.5 pr-3 pl-5">Manila Login Time</th>
                    <th className="px-3 py-3.5">Student</th>
                    <th className="px-3 py-3.5">Cellphone / Gadget</th>
                    <th className="px-3 py-3.5">OS &amp; Browser</th>
                    <th className="px-3 py-3.5">IP Address</th>
                    <th className="py-3.5 pr-5 pl-3">Location &amp; ISP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF0F5]">
                  {filteredLogins.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-10 text-center text-sm text-[#676879]">
                        No login events recorded yet.
                      </td>
                    </tr>
                  ) : (
                    filteredLogins.map((ev) => (
                      <tr key={ev.id} className="hover:bg-[#FAFBFD]" title={ev.user_agent || ''}>
                        <td className="mono-num py-3.5 pr-3 pl-5 whitespace-nowrap font-semibold text-[#323338]">
                          {ev.logged_in_at_manila}
                        </td>
                        <td className="px-3 py-3.5 whitespace-nowrap">
                          <span className="font-bold text-[#323338]">{ev.full_name}</span>{' '}
                          <span className="text-[#676879]">@{ev.username}</span>
                        </td>
                        <td className="px-3 py-3.5 font-bold text-[#323338]">
                          {ev.device_model || 'Unknown Device'}
                        </td>
                        <td className="px-3 py-3.5 text-[#676879]">
                          {ev.os_browser || 'Unknown'}
                        </td>
                        <td className="mono-num px-3 py-3.5 font-semibold text-[#0073EA]">
                          {ev.ip_address || 'Unavailable'}
                        </td>
                        <td className="py-3.5 pr-5 pl-3 text-[#676879]">
                          <span>{ev.location || 'Location unavailable'}</span>
                          {ev.isp && <span className="block text-[10px] text-[#8D90A1]">{ev.isp}</span>}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>

      {/* 1-Click Reset Password Modal */}
      {resetTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Reset student password"
          onClick={() => setResetTarget(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#10131C]/70 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-fade-up w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E6E9EF] pb-3">
              <div>
                <h2 className="font-display text-base font-extrabold text-[#323338]">
                  Reset Student Password
                </h2>
                <p className="text-xs text-[#676879]">
                  {resetTarget.full_name} (@{resetTarget.username})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#F0F2F7] text-[#676879]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleResetPasswordSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="reset-new-password"
                  className="mb-1.5 block text-xs font-bold tracking-wide text-[#323338] uppercase"
                >
                  New Temporary Password
                </label>
                <input
                  id="reset-new-password"
                  type="text"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter at least 6 characters"
                  className="monday-input min-h-[44px] px-3.5 py-2 text-sm font-semibold"
                />
              </div>

              {resetError && (
                <p className="rounded-xl bg-[#FDECEF] px-3 py-2 text-xs font-semibold text-[#B81D38]">
                  {resetError}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="rounded-xl border border-[#D0D4E4] px-4 py-2 text-xs font-bold text-[#676879]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resetting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0073EA] px-4 py-2 text-xs font-bold text-white hover:bg-[#0060B9] disabled:opacity-60"
                >
                  {resetting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <KeyRound className="h-3.5 w-3.5" />
                  )}
                  Save New Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <PhotoLightbox image={lightboxImage} onClose={() => setLightboxImage(null)} />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="animate-fade-up fixed right-5 bottom-5 z-50 flex items-center gap-2 rounded-xl bg-[#181B34] px-4 py-3 text-xs font-bold text-white shadow-xl"
        >
          <CheckCircle2 className="h-4 w-4 text-[#00C875]" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
