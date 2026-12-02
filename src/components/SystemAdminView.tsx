import React, { useState } from 'react';
import { Download, RefreshCcw, ShieldAlert, Upload } from 'lucide-react';
import { AppDatabase, SystemSettings } from '../types';
import { ConfirmDialog } from './ConfirmDialog';
import { triggerBlobDownload } from '../services/excelService';
import { formatWitaDateTime } from '../utils/wita';

interface SystemAdminViewProps {
  db: AppDatabase;
  isSuperAdmin: boolean;
  googleConnected: boolean;
  onSaveSecuritySettings: (patch: Partial<SystemSettings>) => void;
  onBackupToDrive: () => Promise<void>;
  onRestoreDatabase: (nextDb: AppDatabase) => void;
  onSwitchMode: (targetMode: 'SIMULASI' | 'PRODUKSI') => void;
}

export const SystemAdminView: React.FC<SystemAdminViewProps> = ({
  db,
  isSuperAdmin,
  googleConnected,
  onSaveSecuritySettings,
  onBackupToDrive,
  onRestoreDatabase,
  onSwitchMode,
}) => {
  const [sessionTimeout, setSessionTimeout] = useState(db.settings.sessionTimeoutMinutes);
  const [maxAttempts, setMaxAttempts] = useState(db.settings.maxLoginAttempts);
  const [lockoutMins, setLockoutMins] = useState(db.settings.lockoutMinutes);
  const [auditSearch, setAuditSearch] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmModeModal, setConfirmModeModal] = useState<'SIMULASI' | 'PRODUKSI' | null>(null);
  const [pendingRestoreDb, setPendingRestoreDb] = useState<AppDatabase | null>(null);
  const [busy, setBusy] = useState(false);

  const handleDownloadBackupJson = () => {
    const json = JSON.stringify(db, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const stamp = new Date().toISOString().slice(0, 10);
    triggerBlobDownload(blob, `Backup_ERapor_SKB_Gianyar_${stamp}.json`);
    setNotice('Cadangan JSON lengkap berhasil diunduh.');
  };

  const handleSelectRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as AppDatabase;
      if (!parsed.users || !parsed.institution || !parsed.subjects) {
        setNotice('Format berkas JSON tidak valid untuk E-Rapor Paket A.');
        return;
      }
      setPendingRestoreDb(parsed);
    } catch {
      setNotice('Gagal membaca berkas cadangan JSON.');
    }
  };

  const filteredAudit = db.auditLogs.filter((log) => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      log.actorUsername.toLowerCase().includes(q) ||
      log.action.toLowerCase().includes(q) ||
      log.module.toLowerCase().includes(q) ||
      log.detail.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-xl font-bold text-slate-900">
          Backup, Pemulihan Data, Keamanan & Audit Log
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Pembuatan cadangan JSON lengkap, pemulihan (restore), pengalihan mode simulasi ke produksi
          bersih, kebijakan keamanan sesi, dan catatan Audit Log aktivitas pengguna (WITA).
        </p>
      </div>

      {notice && (
        <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-xs font-medium text-teal-900">
          {notice}
        </div>
      )}

      {isSuperAdmin && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Backup & Restore */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 lg:col-span-6">
            <h2 className="text-base font-semibold text-slate-900">
              Cadangan & Pemulihan Database (JSON)
            </h2>
            <p className="text-xs text-slate-600">
              Ekspor seluruh data 27 sheet ke berkas JSON atau simpan langsung ke folder Google Drive
              <span className="font-mono"> 07_Backup_Database</span>.
            </p>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleDownloadBackupJson}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f5257] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c4145]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Unduh Backup JSON</span>
              </button>

              <button
                type="button"
                disabled={!googleConnected || busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onBackupToDrive();
                    setNotice('Cadangan JSON berhasil disimpan ke Google Drive 07_Backup_Database.');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Simpan Backup ke Drive</span>
              </button>

              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50">
                <RefreshCcw className="h-3.5 w-3.5" />
                <span>Pulihkan (Restore JSON)</span>
                <input
                  type="file"
                  accept=".json"
                  onChange={(e) => void handleSelectRestoreFile(e)}
                  className="hidden"
                />
              </label>
            </div>

            <div className="border-t border-slate-200 pt-4 space-y-2">
              <p className="text-xs font-semibold text-slate-800">
                Mode Basis Data Saat Ini:{' '}
                <span className="text-[#0f5257]">
                  {db.settings.mode === 'SIMULASI' ? 'Mode Simulasi' : 'Mode Produksi Bersih'}
                </span>
              </p>
              <div className="flex flex-wrap gap-2">
                {db.settings.mode === 'SIMULASI' ? (
                  <button
                    type="button"
                    onClick={() => setConfirmModeModal('PRODUKSI')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    <span>Beralih ke Mode Produksi Bersih</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmModeModal('SIMULASI')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <span>Muat Ulang Data Simulasi</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Security Settings */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSaveSecuritySettings({
                sessionTimeoutMinutes: sessionTimeout,
                maxLoginAttempts: maxAttempts,
                lockoutMinutes: lockoutMins,
              });
              setNotice('Pengaturan keamanan autentikasi diperbarui.');
            }}
            className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 lg:col-span-6"
          >
            <h2 className="text-base font-semibold text-slate-900">
              Kebijakan Keamanan Autentikasi & Sesi
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Batas Sesi (Menit)
                </label>
                <input
                  type="number"
                  min={5}
                  max={240}
                  value={sessionTimeout}
                  onChange={(e) => setSessionTimeout(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Maks Gagal Login
                </label>
                <input
                  type="number"
                  min={3}
                  max={10}
                  value={maxAttempts}
                  onChange={(e) => setMaxAttempts(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Durasi Kunci (Menit)
                </label>
                <input
                  type="number"
                  min={5}
                  max={120}
                  value={lockoutMins}
                  onChange={(e) => setLockoutMins(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="rounded-lg bg-[#0f5257] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c4145]"
              >
                Simpan Kebijakan Keamanan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Audit Log */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Audit Log Aktivitas Pengguna (WITA)
            </h2>
            <p className="text-xs text-slate-500">
              Rekam jejak seluruh aktivitas penting sistem ({filteredAudit.length} catatan)
            </p>
          </div>
          <input
            type="text"
            value={auditSearch}
            onChange={(e) => setAuditSearch(e.target.value)}
            placeholder="Filter aktor, aksi, atau modul..."
            className="w-64 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
        </div>

        <div className="max-h-96 overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
              <tr>
                <th className="px-5 py-3">Waktu (WITA)</th>
                <th className="px-4 py-3">Aktor</th>
                <th className="px-4 py-3">Modul / Aksi</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-5 py-3">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredAudit.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="px-5 py-2.5 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                    {formatWitaDateTime(log.timestamp)}
                  </td>
                  <td className="px-4 py-2.5 font-medium text-slate-900">
                    {log.actorUsername}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-slate-700">
                    {log.module} · {log.action}
                  </td>
                  <td className="px-4 py-2.5 text-slate-700">{log.target}</td>
                  <td className="px-5 py-2.5 text-slate-600">{log.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mode Switch Confirmation */}
      <ConfirmDialog
        open={Boolean(confirmModeModal)}
        tone={confirmModeModal === 'PRODUKSI' ? 'danger' : 'primary'}
        title={
          confirmModeModal === 'PRODUKSI'
            ? 'Beralih ke Mode Produksi Bersih?'
            : 'Muat Data Simulasi Uji Coba?'
        }
        description={
          confirmModeModal === 'PRODUKSI'
            ? 'Seluruh data simulasi (siswa contoh, tutor contoh, nilai contoh) akan dibersihkan sambil mempertahankan akun pengguna, identitas lembaga, mata pelajaran, dan matriks RBAC.'
            : 'Data saat ini akan diganti dengan data simulasi lengkap UPTD SPNF SKB Kabupaten Gianyar.'
        }
        confirmLabel={
          confirmModeModal === 'PRODUKSI'
            ? 'Ya, Bersihkan untuk Produksi'
            : 'Muat Data Simulasi'
        }
        onConfirm={() => {
          if (confirmModeModal) {
            onSwitchMode(confirmModeModal);
            setNotice(
              confirmModeModal === 'PRODUKSI'
                ? 'Sistem berhasil beralih ke Mode Produksi Bersih.'
                : 'Data simulasi berhasil dimuat.'
            );
          }
          setConfirmModeModal(null);
        }}
        onCancel={() => setConfirmModeModal(null)}
      />

      {/* Restore JSON Confirmation */}
      <ConfirmDialog
        open={Boolean(pendingRestoreDb)}
        tone="danger"
        title="Pulihkan Basis Data dari Berkas JSON?"
        description="Seluruh data aplikasi saat ini akan ditimpa dengan isi berkas cadangan JSON yang dipilih."
        details={
          pendingRestoreDb
            ? [
                `Jumlah akun pengguna: ${pendingRestoreDb.users.length}`,
                `Jumlah peserta didik: ${pendingRestoreDb.students.length}`,
                `Jumlah rombel: ${pendingRestoreDb.classrooms.length}`,
              ]
            : undefined
        }
        confirmLabel="Pulihkan Sekarang"
        onConfirm={() => {
          if (pendingRestoreDb) {
            onRestoreDatabase(pendingRestoreDb);
            setNotice('Basis data berhasil dipulihkan dari cadangan JSON.');
          }
          setPendingRestoreDb(null);
        }}
        onCancel={() => setPendingRestoreDb(null)}
      />
    </div>
  );
};
