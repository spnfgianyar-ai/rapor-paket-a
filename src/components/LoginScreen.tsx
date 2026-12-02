import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { InstitutionProfile, SystemSettings, UserAccount } from '../types';
import { SIMULATION_DEMO_CREDENTIALS } from '../data/seedData';
import { formatWitaDateTime } from '../utils/wita';

interface LoginScreenProps {
  institution: InstitutionProfile;
  settings: SystemSettings;
  users: UserAccount[];
  googleUserEmail: string | null;
  googleConnected: boolean;
  onLogin: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  onClaimFirstAdmin: (params: {
    username: string;
    fullName: string;
    email: string;
    password: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onConnectGoogle: () => Promise<void>;
  onLinkSpreadsheetAndPull: (spreadsheetId: string) => Promise<void>;
}

export const GoogleSignInButton: React.FC<{
  onClick: () => void;
  disabled?: boolean;
  label?: string;
}> = ({ onClick, disabled, label = 'Sign in with Google' }) => (
  <button type="button" className="gsi-material-button" onClick={onClick} disabled={disabled}>
    <div className="gsi-material-button-content-wrapper">
      <div className="gsi-material-button-icon">
        <svg
          version="1.1"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 48 48"
          style={{ display: 'block' }}
        >
          <path
            fill="#EA4335"
            d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
          />
          <path
            fill="#4285F4"
            d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
          />
          <path
            fill="#FBBC05"
            d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
          />
          <path
            fill="#34A853"
            d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
          />
          <path fill="none" d="M0 0h48v48H0z" />
        </svg>
      </div>
      <span className="gsi-material-button-contents">{label}</span>
    </div>
  </button>
);

export const LoginScreen: React.FC<LoginScreenProps> = ({
  institution,
  settings,
  users,
  googleUserEmail,
  googleConnected,
  onLogin,
  onClaimFirstAdmin,
  onConnectGoogle,
  onLinkSpreadsheetAndPull,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // First-run Super Admin claim when no users exist (e.g. clean production sheet)
  const needsFirstAdminSetup = users.length === 0;
  const [setupFullName, setSetupFullName] = useState('');
  const [setupUsername, setSetupUsername] = useState('superadmin');
  const [setupEmail, setSetupEmail] = useState(institution.email || 'spnfgianyar@gmail.com');
  const [setupPassword, setSetupPassword] = useState('');

  // Optional direct Google Sheet ID pull before login
  const [sheetIdInput, setSheetIdInput] = useState(settings.spreadsheetId || '');
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await onLogin(username.trim(), password);
      if (!res.ok) {
        setErrorMsg(res.error || 'Nama pengguna atau kata sandi tidak valid.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetupAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (setupPassword.length < 8) {
      setErrorMsg('Kata sandi Super Admin minimal 8 karakter.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await onClaimFirstAdmin({
        username: setupUsername.trim(),
        fullName: setupFullName.trim() || 'Super Admin SKB Gianyar',
        email: setupEmail.trim(),
        password: setupPassword,
      });
      if (!res.ok) {
        setErrorMsg(res.error || 'Gagal membuat akun Super Admin.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoFill = (demoUser: string, demoPass: string) => {
    setUsername(demoUser);
    setPassword(demoPass);
    setErrorMsg(null);
  };

  const handlePullFromSheet = async () => {
    if (!sheetIdInput.trim()) return;
    setSyncMsg(null);
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await onLinkSpreadsheetAndPull(sheetIdInput.trim());
      setSyncMsg('Basis data berhasil ditarik dari Google Sheets.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menarik data Google Sheets.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
      <div className="border-b border-slate-200 bg-white px-6 py-3.5">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src={institution.logoUrl || '/assets/aistudio/image_404bbd66.png'}
              alt="Logo UPTD SPNF SKB Kabupaten Gianyar"
              referrerPolicy="no-referrer"
              className="h-9 w-9 object-contain"
            />
            <span className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap">
              E-Rapor Paket A — UPTD SPNF SKB Gianyar
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
            <span>Kurikulum Merdeka 2026/2027</span>
            <span aria-hidden="true">·</span>
            <span>Zona Waktu WITA</span>
            <span aria-hidden="true">·</span>
            <span>{settings.mode === 'SIMULASI' ? 'Mode Simulasi' : 'Mode Produksi'}</span>
          </div>
        </div>
      </div>

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-6 py-10">
        <div className="grid w-full grid-cols-1 gap-10 lg:grid-cols-12 lg:items-stretch">
          {/* Left Institutional Summary */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-8 lg:col-span-6">
            <div className="space-y-6">
              <div className="flex items-center gap-4">
                <img
                  src={institution.logoUrl || '/assets/aistudio/image_404bbd66.png'}
                  alt="Lambang Kabupaten Gianyar"
                  referrerPolicy="no-referrer"
                  className="h-16 w-16 shrink-0 object-contain"
                />
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Pemerintah Kabupaten Gianyar · Dinas Pendidikan
                  </p>
                  <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 text-balance">
                    {institution.name}
                  </h1>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-slate-600">
                Sistem administrasi akademik, asesmen Kurikulum Merdeka, dan pengesahan rapor
                digital Pendidikan Kesetaraan Program Paket A (setara SD) dengan penyimpanan
                real-time pada Google Sheets (27 sheet) dan arsip Google Drive (7 folder).
              </p>

              <div className="grid grid-cols-2 gap-4 border-y border-slate-200 py-5 text-xs">
                <div>
                  <p className="text-slate-500">NPSN Satuan Pendidikan</p>
                  <p className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {institution.npsn}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Waktu Sistem (Asia/Makassar)</p>
                  <p className="mt-1 font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {formatWitaDateTime()}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Keamanan Autentikasi</p>
                  <p className="mt-1 font-medium text-slate-800">
                    PBKDF2 Salted Hash & Kunci Otomatis
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Kewenangan Pengguna</p>
                  <p className="mt-1 font-medium text-slate-800">6 Peran RBAC Terstruktur</p>
                </div>
              </div>

              {/* Google Workspace Pre-Login Sync */}
              <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-900">
                      Koneksi Basis Data Google Sheets & Drive
                    </p>
                    <p className="text-xs text-slate-500">
                      {googleConnected
                        ? `Terhubung sebagai ${googleUserEmail || 'Akun Google'}`
                        : 'Hubungkan akun Google untuk memuat data langsung dari Spreadsheet lembaga.'}
                    </p>
                  </div>
                  {!googleConnected && (
                    <GoogleSignInButton
                      onClick={() => void onConnectGoogle()}
                      label="Hubungkan Google"
                    />
                  )}
                </div>

                {googleConnected && (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={sheetIdInput}
                      onChange={(e) => setSheetIdInput(e.target.value)}
                      placeholder="Masukkan ID Google Spreadsheet (opsional)"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0f5257] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handlePullFromSheet()}
                      disabled={submitting || !sheetIdInput.trim()}
                      className="rounded-lg bg-[#0f5257] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0c4145] disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      Tarik Users
                    </button>
                  </div>
                )}
                {syncMsg && <p className="text-xs font-medium text-teal-800">{syncMsg}</p>}
              </div>
            </div>

            {settings.mode === 'SIMULASI' && !needsFirstAdminSetup && (
              <div className="mt-6 border-t border-slate-200 pt-5">
                <p className="text-xs font-semibold text-slate-800">
                  Akses Cepat Uji Coba 6 Peran (Mode Simulasi)
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Klik salah satu peran untuk mengisi kredensial otomatis pada formulir masuk.
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {SIMULATION_DEMO_CREDENTIALS.map((cred) => (
                    <button
                      key={cred.username}
                      type="button"
                      onClick={() => handleDemoFill(cred.username, cred.passHint)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left transition-colors hover:border-[#0f5257] hover:bg-teal-50/40"
                    >
                      <p className="truncate text-xs font-semibold text-slate-900">
                        {cred.roleLabel}
                      </p>
                      <p className="truncate font-mono text-[11px] text-slate-500">
                        {cred.username}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Login / First-Run Setup Form */}
          <div className="flex flex-col justify-center rounded-xl border border-slate-200 bg-white p-8 lg:col-span-6">
            {needsFirstAdminSetup ? (
              <form onSubmit={handleSetupAdmin} className="space-y-5">
                <div>
                  <div className="mb-2 inline-flex items-center gap-2 text-xs font-semibold text-[#0f5257]">
                    <ShieldCheck className="h-4 w-4" />
                    <span>Aktivasi Pertama Mode Produksi</span>
                  </div>
                  <h2 className="text-xl font-bold text-slate-900">
                    Buat Akun Super Admin Lembaga
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Sheet USERS masih kosong. Daftarkan akun Super Admin pertama untuk mengelola
                    sistem dan menyinkronkan ke Google Sheets.
                  </p>
                </div>

                {errorMsg && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
                    {errorMsg}
                  </div>
                )}

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Nama Lengkap Super Admin
                    </label>
                    <input
                      type="text"
                      required
                      value={setupFullName}
                      onChange={(e) => setSetupFullName(e.target.value)}
                      placeholder="Contoh: Ni Luh Putu Eka Damayanti"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0f5257] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Nama Pengguna (Username)
                      </label>
                      <input
                        type="text"
                        required
                        value={setupUsername}
                        onChange={(e) => setSetupUsername(e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0f5257] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">
                        Email Resmi
                      </label>
                      <input
                        type="email"
                        required
                        value={setupEmail}
                        onChange={(e) => setSetupEmail(e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0f5257] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Kata Sandi Baru (Minimal 8 Karakter)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={setupPassword}
                      onChange={(e) => setSetupPassword(e.target.value)}
                      placeholder="Masukkan kata sandi aman"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0f5257] focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0f5257] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0c4145] disabled:opacity-60"
                >
                  <UserCheck className="h-4 w-4" />
                  <span>{submitting ? 'Menyimpan...' : 'Aktifkan Super Admin & Masuk'}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <div className="mb-2 inline-flex items-center gap-2 text-xs font-semibold text-[#0f5257]">
                    <Lock className="h-4 w-4" />
                    <span>Gerbang Autentikasi RBAC</span>
                  </div>
                  <h2 className="text-xl font-bold text-slate-900">Masuk ke Sistem E-Rapor</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Gunakan akun resmi yang terdaftar pada sheet USERS untuk mengakses modul sesuai
                    kewenangan Anda.
                  </p>
                </div>

                {errorMsg && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
                    {errorMsg}
                  </div>
                )}

                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="login-username"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Nama Pengguna (Username) atau Email
                    </label>
                    <input
                      id="login-username"
                      type="text"
                      required
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Masukkan username atau email"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0f5257] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Kata Sandi
                    </label>
                    <div className="relative mt-1.5">
                      <input
                        id="login-password"
                        type={showPass ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Masukkan kata sandi"
                        className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:border-[#0f5257] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((p) => !p)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                        aria-label={showPass ? 'Sembunyikan sandi' : 'Lihat sandi'}
                      >
                        {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0f5257] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0c4145] disabled:opacity-60"
                >
                  <KeyRound className="h-4 w-4" />
                  <span>{submitting ? 'Memverifikasi...' : 'Masuk ke E-Rapor'}</span>
                </button>

                <p className="text-center text-xs text-slate-500">
                  Batas percobaan masuk: {settings.maxLoginAttempts} kali · Durasi penguncian:{' '}
                  {settings.lockoutMinutes} menit · Batas sesi: {settings.sessionTimeoutMinutes}{' '}
                  menit
                </p>
              </form>
            )}
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white px-6 py-3.5 text-center text-xs text-slate-500">
        {institution.name} · {institution.address}, Kec. {institution.district}, Kab.{' '}
        {institution.regency}
      </footer>
    </div>
  );
};
