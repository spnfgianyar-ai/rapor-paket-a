import React, { useEffect, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Code2,
  Database,
  ExternalLink,
  FolderOpen,
  FolderPlus,
  Link2,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  AppDatabase,
  DRIVE_FOLDERS,
  DriveFolderKey,
  SHEET_NAMES,
} from '../types';
import { GoogleSignInButton } from './LoginScreen';
import { ConfirmDialog } from './ConfirmDialog';
import {
  downloadAppsScriptZip,
  generateAppsScriptPackage,
} from '../services/appsScriptGenerator';
import {
  deleteDriveFile,
  listDriveFolderFiles,
  listUserSpreadsheets,
  uploadFileToDriveFolder,
} from '../services/googleSheetsDrive';
import { SHEET_SERIALIZERS } from '../services/googleSheetsDrive';
import { triggerBlobDownload } from '../services/excelService';
import { formatWitaDateTime } from '../utils/wita';

interface WorkspaceViewProps {
  db: AppDatabase;
  googleConnected: boolean;
  googleUserEmail: string | null;
  accessToken: string | null;
  onConnectGoogle: () => Promise<void>;
  onDisconnectGoogle: () => Promise<void>;
  onCreateNewSpreadsheet: () => Promise<void>;
  onLinkExistingSpreadsheet: (spreadsheetId: string) => Promise<void>;
  onEnsureDriveFolders: () => Promise<void>;
  onPushAllToSheets: () => Promise<void>;
  onPullAllFromSheets: () => Promise<void>;
  onSaveAppsScriptUrl: (url: string) => void;
}

export const WorkspaceView: React.FC<WorkspaceViewProps> = ({
  db,
  googleConnected,
  googleUserEmail,
  accessToken,
  onConnectGoogle,
  onDisconnectGoogle,
  onCreateNewSpreadsheet,
  onLinkExistingSpreadsheet,
  onEnsureDriveFolders,
  onPushAllToSheets,
  onPullAllFromSheets,
  onSaveAppsScriptUrl,
}) => {
  const [tab, setTab] = useState<'sheets' | 'drive' | 'appsscript'>('sheets');
  const [sheetIdInput, setSheetIdInput] = useState(db.settings.spreadsheetId);
  const [webAppUrlInput, setWebAppUrlInput] = useState(db.settings.appsScriptWebAppUrl);
  const [userSpreadsheets, setUserSpreadsheets] = useState<
    { id: string; name: string; modifiedTime: string }[]
  >([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Drive folder browser state
  const [activeFolderKey, setActiveFolderKey] =
    useState<DriveFolderKey>('06_Arsip_Rapor_PDF');
  const [folderFiles, setFolderFiles] = useState<
    {
      id: string;
      name: string;
      mimeType: string;
      size?: string;
      modifiedTime: string;
      webViewLink: string;
    }[]
  >([]);

  // Apps Script preview state
  const [activeScriptFile, setActiveScriptFile] = useState<
    'codeGs' | 'driveArchiveGs' | 'indexHtml' | 'appsScriptJson'
  >('codeGs');
  const scriptPkg = generateAppsScriptPackage(db);

  // Explicit user confirmation modal state (required by workspace-integration skill)
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    details?: string[];
    tone?: 'danger' | 'primary';
    confirmLabel?: string;
    action: () => Promise<void>;
  } | null>(null);

  useEffect(() => {
    setSheetIdInput(db.settings.spreadsheetId);
  }, [db.settings.spreadsheetId]);

  const loadFolderFiles = async (folderKey: DriveFolderKey) => {
    if (!accessToken) return;
    const folderId = db.settings.driveFolderIds[folderKey];
    if (!folderId) {
      setFolderFiles([]);
      return;
    }
    setBusy(true);
    try {
      const files = await listDriveFolderFiles(accessToken, folderId);
      setFolderFiles(files);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat isi folder Drive.');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (tab === 'drive' && googleConnected && accessToken) {
      void loadFolderFiles(activeFolderKey);
    }
  }, [tab, activeFolderKey, googleConnected, db.settings.driveFolderIds]);

  const handleLoadSpreadsheets = async () => {
    if (!accessToken) return;
    setBusy(true);
    setError(null);
    try {
      const list = await listUserSpreadsheets(accessToken);
      setUserSpreadsheets(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar spreadsheet.');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadDriveFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !accessToken) return;
    const folderId = db.settings.driveFolderIds[activeFolderKey];
    if (!folderId) {
      setError('Buat struktur 7 folder Drive terlebih dahulu.');
      return;
    }
    e.target.value = '';
    setConfirmState({
      open: true,
      title: 'Unggah Berkas ke Google Drive?',
      description: `Berkas "${file.name}" akan diunggah ke folder "${activeFolderKey}" di Google Drive.`,
      details: [
        `Ukuran berkas: ${(file.size / 1024).toFixed(1)} KB`,
        `Folder tujuan: E-RAPOR SKB GIANYAR / ${activeFolderKey}`,
      ],
      action: async () => {
        await uploadFileToDriveFolder(accessToken, folderId, file.name, file);
        await loadFolderFiles(activeFolderKey);
        setNotice(`Berkas "${file.name}" berhasil diunggah ke ${activeFolderKey}.`);
      },
    });
  };

  const runConfirmed = async () => {
    if (!confirmState) return;
    setBusy(true);
    setError(null);
    try {
      await confirmState.action();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Operasi gagal dijalankan.');
    } finally {
      setBusy(false);
      setConfirmState(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Integrasi Google Sheets (27 Sheet), Google Drive (7 Folder) & Apps Script
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Koneksi real-time ke basis data Google Sheets, manajemen 7 folder arsip Google Drive,
            sinkronisasi dua arah, serta unduh paket lengkap Google Apps Script.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setTab('sheets')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
              tab === 'sheets' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Google Sheets (27 Sheet)
          </button>
          <button
            type="button"
            onClick={() => setTab('drive')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
              tab === 'drive' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Google Drive (7 Folder)
          </button>
          <button
            type="button"
            onClick={() => setTab('appsscript')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
              tab === 'appsscript' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Paket Apps Script
          </button>
        </div>
      </div>

      {/* Google Account Connection Card */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
        <div>
          <p className="text-sm font-semibold text-slate-900">
            {googleConnected
              ? `Terhubung dengan Akun Google: ${googleUserEmail}`
              : 'Belum Terhubung ke Akun Google'}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {db.settings.spreadsheetId
              ? `Spreadsheet tertaut: ${db.settings.spreadsheetId} · Sinkron terakhir: ${
                  db.settings.lastSyncAt ? formatWitaDateTime(db.settings.lastSyncAt) : 'Belum pernah'
                }`
              : 'Hubungkan akun Google Anda untuk membuat Spreadsheet 27 sheet dan 7 Folder Drive secara otomatis.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!googleConnected ? (
            <GoogleSignInButton onClick={() => void onConnectGoogle()} />
          ) : (
            <button
              type="button"
              onClick={() => void onDisconnectGoogle()}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Putuskan Koneksi Google
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-xs font-medium text-teal-900">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
          {error}
        </div>
      )}

      {/* TAB 1: GOOGLE SHEETS */}
      {tab === 'sheets' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 lg:col-span-6">
              <div className="flex items-center gap-2">
                <Database className="h-4 w-4 text-[#0f5257]" />
                <h2 className="text-base font-semibold text-slate-900">
                  Buat atau Tautkan Spreadsheet 27 Sheet
                </h2>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!googleConnected || busy}
                  onClick={() =>
                    setConfirmState({
                      open: true,
                      title: 'Buat Google Spreadsheet Baru (27 Sheet)?',
                      description:
                        'Aplikasi akan membuat file Google Spreadsheet baru dengan 27 tab terstruktur dan mengisi data awal dari aplikasi.',
                      details: [
                        'Nama file: DB_ERAPOR_PAKET_A_SKB_GIANYAR_2026_2027',
                        'Mencakup seluruh 27 sheet mulai dari USERS hingga SETTINGS.',
                      ],
                      action: async () => {
                        await onCreateNewSpreadsheet();
                        setNotice('Spreadsheet 27 sheet berhasil dibuat dan disinkronkan.');
                      },
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f5257] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c4145] disabled:opacity-50"
                >
                  <PlusButtonIcon />
                  <span>Buat Spreadsheet Baru (27 Sheet)</span>
                </button>

                <button
                  type="button"
                  disabled={!googleConnected || busy}
                  onClick={() => void handleLoadSpreadsheets()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Pilih dari Drive Saya</span>
                </button>
              </div>

              {userSpreadsheets.length > 0 && (
                <div className="max-h-40 overflow-y-auto divide-y divide-slate-200 rounded-lg border border-slate-200">
                  {userSpreadsheets.map((sp) => (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => setSheetIdInput(sp.id)}
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-slate-50"
                    >
                      <span className="truncate font-medium text-slate-900">{sp.name}</span>
                      <span className="font-mono text-[11px] text-slate-500">{sp.id.slice(0, 14)}...</span>
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="text"
                  value={sheetIdInput}
                  onChange={(e) => setSheetIdInput(e.target.value)}
                  placeholder="Tempel Google Spreadsheet ID..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                />
                <button
                  type="button"
                  disabled={!googleConnected || !sheetIdInput.trim() || busy}
                  onClick={() =>
                    setConfirmState({
                      open: true,
                      title: 'Tautkan Spreadsheet yang Sudah Ada?',
                      description: `Aplikasi akan menautkan Spreadsheet ID "${sheetIdInput.trim()}", memastikan seluruh 27 sheet tersedia, dan memuat data dari spreadsheet tersebut.`,
                      action: async () => {
                        await onLinkExistingSpreadsheet(sheetIdInput.trim());
                        setNotice('Spreadsheet berhasil ditautkan dan data ditarik.');
                      },
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  <span>Tautkan ID</span>
                </button>
              </div>

              {db.settings.spreadsheetUrl && (
                <a
                  href={db.settings.spreadsheetUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0f5257] hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Buka Google Spreadsheet di Tab Baru</span>
                </a>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 lg:col-span-6">
              <h2 className="text-base font-semibold text-slate-900">
                Sinkronisasi Dua Arah & Otomatis
              </h2>
              <p className="text-xs leading-relaxed text-slate-600">
                Setiap penambahan, pembaruan, atau penghapusan data akademik maupun akun pengguna
                akan otomatis tersimpan ke Google Sheets tertaut. Anda juga dapat memicu sinkronisasi
                manual dua arah kapan saja.
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={!googleConnected || !db.settings.spreadsheetId || busy}
                  onClick={() =>
                    setConfirmState({
                      open: true,
                      title: 'Kirim Seluruh Data ke Google Sheets?',
                      description:
                        'Operasi ini akan menulis ulang seluruh 27 sheet pada Google Spreadsheet tertaut sesuai data aplikasi saat ini.',
                      details: [
                        `Target Spreadsheet ID: ${db.settings.spreadsheetId}`,
                        'Seluruh 27 sheet akan diperbarui.',
                      ],
                      action: async () => {
                        await onPushAllToSheets();
                        setNotice('Seluruh 27 sheet berhasil dikirim ke Google Sheets.');
                      },
                    })
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0f5257] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0c4145] disabled:opacity-50"
                >
                  <ArrowUpFromLine className="h-4 w-4" />
                  <span>Kirim Data ke Sheets (Push)</span>
                </button>

                <button
                  type="button"
                  disabled={!googleConnected || !db.settings.spreadsheetId || busy}
                  onClick={() =>
                    setConfirmState({
                      open: true,
                      title: 'Tarik Data dari Google Sheets?',
                      description:
                        'Data lokal di memori sesi akan digantikan dengan data terbaru yang tersimpan pada 27 sheet di Google Spreadsheet.',
                      action: async () => {
                        await onPullAllFromSheets();
                        setNotice('Data berhasil ditarik dari Google Sheets.');
                      },
                    })
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                >
                  <ArrowDownToLine className="h-4 w-4" />
                  <span>Tarik Data dari Sheets (Pull)</span>
                </button>
              </div>
            </div>
          </div>

          {/* 27 Sheets Inspector */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Struktur 27 Sheet Basis Data Terstruktur
              </h3>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {SHEET_NAMES.length} sheet aktif
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {SHEET_NAMES.map((name, idx) => {
                const count = SHEET_SERIALIZERS[name].toRows(db).length;
                return (
                  <div
                    key={name}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5"
                  >
                    <p className="font-mono text-[11px] font-semibold text-slate-900 truncate">
                      {String(idx + 1).padStart(2, '0')}. {name}
                    </p>
                    <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
                      {count} baris
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: GOOGLE DRIVE 7 FOLDERS */}
      {tab === 'drive' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Struktur 7 Folder Google Drive (E-RAPOR SKB GIANYAR)
              </h2>
              <p className="text-xs text-slate-500">
                Root Folder ID:{' '}
                <span className="font-mono">
                  {db.settings.driveRootFolderId || 'Belum dibuat'}
                </span>
              </p>
            </div>
            <button
              type="button"
              disabled={!googleConnected || busy}
              onClick={() =>
                setConfirmState({
                  open: true,
                  title: 'Buat / Verifikasi 7 Folder Google Drive?',
                  description:
                    'Aplikasi akan membuat folder induk "E-RAPOR SKB GIANYAR" beserta 7 subfolder arsip resmi di Google Drive Anda.',
                  details: DRIVE_FOLDERS.map((f) => f.key),
                  action: async () => {
                    await onEnsureDriveFolders();
                    setNotice('Struktur 7 folder Google Drive siap digunakan.');
                  },
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f5257] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c4145] disabled:opacity-50"
            >
              <FolderPlus className="h-4 w-4" />
              <span>Siapkan 7 Folder Drive</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden lg:col-span-4">
              <div className="divide-y divide-slate-200">
                {DRIVE_FOLDERS.map((f) => {
                  const active = activeFolderKey === f.key;
                  const fId = db.settings.driveFolderIds[f.key];
                  return (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => setActiveFolderKey(f.key)}
                      className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors ${
                        active ? 'bg-teal-50/80' : 'hover:bg-slate-50'
                      }`}
                    >
                      <FolderOpen className="mt-0.5 h-4 w-4 shrink-0 text-[#0f5257]" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900">{f.title}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-2">
                          {f.description}
                        </p>
                        <p className="mt-1 font-mono text-[10px] text-slate-400">
                          {fId ? `ID: ${fId.slice(0, 14)}...` : 'Belum diinisialisasi'}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{activeFolderKey}</h3>
                  <p className="text-xs text-slate-500">
                    {DRIVE_FOLDERS.find((f) => f.key === activeFolderKey)?.description}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!googleConnected || busy}
                    onClick={() => void loadFolderFiles(activeFolderKey)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Muat Ulang</span>
                  </button>

                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0f5257] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0c4145]">
                    <Upload className="h-3.5 w-3.5" />
                    <span>Unggah Berkas</span>
                    <input
                      type="file"
                      disabled={!googleConnected || !db.settings.driveFolderIds[activeFolderKey]}
                      onChange={(e) => void handleUploadDriveFile(e)}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {!googleConnected ? (
                <p className="py-10 text-center text-xs text-slate-500">
                  Hubungkan akun Google terlebih dahulu untuk menelusuri berkas pada Google Drive.
                </p>
              ) : folderFiles.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-500">
                  Belum ada berkas di folder ini. Unggah berkas atau arsipkan rapor PDF untuk
                  mengisinya.
                </p>
              ) : (
                <div className="divide-y divide-slate-200">
                  {folderFiles.map((file) => (
                    <div key={file.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">{file.name}</p>
                        <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                          {file.size ? `${(Number(file.size) / 1024).toFixed(1)} KB · ` : ''}
                          {formatWitaDateTime(file.modifiedTime)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <a
                          href={file.webViewLink}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Buka
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            if (!accessToken) return;
                            setConfirmState({
                              open: true,
                              tone: 'danger',
                              title: 'Hapus Berkas dari Google Drive?',
                              description: `Berkas "${file.name}" akan dihapus permanen dari Google Drive.`,
                              confirmLabel: 'Ya, Hapus Berkas',
                              action: async () => {
                                await deleteDriveFile(accessToken, file.id);
                                await loadFolderFiles(activeFolderKey);
                                setNotice(`Berkas "${file.name}" dihapus dari Drive.`);
                              },
                            });
                          }}
                          className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PAKET APPS SCRIPT */}
      {tab === 'appsscript' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6">
            <div>
              <div className="flex items-center gap-2">
                <Code2 className="h-4 w-4 text-[#0f5257]" />
                <h2 className="text-base font-semibold text-slate-900">
                  Paket Lengkap Google Apps Script (.gs, .html, appsscript.json)
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Kode backend Google Apps Script siap pasang dengan SPREADSHEET_ID (
                <span className="font-mono">
                  {db.settings.spreadsheetId || 'belum ditautkan'}
                </span>
                ) dan ROOT_FOLDER_ID otomatis tertanam di dalam konfigurasi.
              </p>
            </div>

            <button
              type="button"
              onClick={async () => {
                const blob = await downloadAppsScriptZip(db);
                triggerBlobDownload(blob, 'Paket_Apps_Script_ERapor_SKB_Gianyar.zip');
                setNotice('Paket lengkap Google Apps Script (.zip) berhasil diunduh.');
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0f5257] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0c4145] whitespace-nowrap shrink-0"
            >
              <span>Unduh Paket Apps Script (.ZIP)</span>
            </button>
          </div>

          {/* Optional Web App URL endpoint */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <label className="block text-xs font-semibold text-slate-700">
              URL Web App Google Apps Script (Opsional — jika sudah dideploy)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="url"
                value={webAppUrlInput}
                onChange={(e) => setWebAppUrlInput(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  onSaveAppsScriptUrl(webAppUrlInput.trim());
                  setNotice('URL Web App Google Apps Script disimpan.');
                }}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                Simpan URL
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center gap-1 border-b border-slate-200 bg-slate-50 px-4 py-2">
              {(
                [
                  ['codeGs', 'Code.gs'],
                  ['driveArchiveGs', 'DriveArchive.gs'],
                  ['indexHtml', 'Index.html'],
                  ['appsScriptJson', 'appsscript.json'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveScriptFile(key)}
                  className={`rounded-md px-3 py-1.5 font-mono text-xs font-semibold ${
                    activeScriptFile === key
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <pre className="max-h-96 overflow-auto bg-slate-950 p-5 font-mono text-xs leading-relaxed text-slate-100">
              {scriptPkg[activeScriptFile]}
            </pre>
          </div>
        </div>
      )}

      {confirmState && (
        <ConfirmDialog
          open={confirmState.open}
          title={confirmState.title}
          description={confirmState.description}
          details={confirmState.details}
          tone={confirmState.tone}
          confirmLabel={confirmState.confirmLabel}
          busy={busy}
          onConfirm={() => void runConfirmed()}
          onCancel={() => setConfirmState(null)}
        />
      )}
    </div>
  );
};

const PlusButtonIcon = () => (
  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M12 5v14M5 12h14" />
  </svg>
);
