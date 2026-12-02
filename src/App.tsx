import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Building2,
  ClipboardCheck,
  Cloud,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  School,
  Search,
  Shield,
  Sliders,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  AcademicYear,
  AppDatabase,
  Assessment,
  AttendanceRecord,
  AuditLogEntry,
  Classroom,
  CurriculumCP,
  CurriculumKKTP,
  CurriculumTP,
  ExtracurricularEntry,
  FinalGradeOverride,
  HomeroomNote,
  InstitutionProfile,
  ModuleKey,
  PromotionDecision,
  RaporWorkflowStatus,
  RolePermissionMatrix,
  SemesterType,
  SheetName,
  Student,
  SystemSettings,
  Tutor,
  UserAccount,
  WeightPolicy,
} from './types';
import {
  createCleanProductionDatabase,
  createSimulationDatabase,
} from './data/seedData';
import { hashPasswordSalted, verifyPasswordSalted } from './services/cryptoAuth';
import {
  getGoogleAccessToken,
  initGoogleWorkspaceAuth,
  signInWithGoogleWorkspace,
  signOutGoogleWorkspace,
} from './services/googleAuth';
import {
  createStructuredSpreadsheet,
  ensure7DriveFolders,
  ensureNestedRaporFolder,
  pullSheetsFromGoogle,
  pushSheetsToGoogle,
  uploadFileToDriveFolder,
} from './services/googleSheetsDrive';
import {
  generateStudentRaporPdfBlob,
  StudentRaporBundle,
} from './services/raporPdfService';
import { createId, mapGradeToFase, nowIso, todayWitaDateInput } from './utils/wita';
import { LoginScreen } from './components/LoginScreen';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { DashboardView } from './components/DashboardView';
import { InstitutionView } from './components/InstitutionView';
import { TutorsView } from './components/TutorsView';
import { StudentsView } from './components/StudentsView';
import { ClassesView } from './components/ClassesView';
import { CurriculumView } from './components/CurriculumView';
import { AssessmentsView } from './components/AssessmentsView';
import { HomeroomView } from './components/HomeroomView';
import { RaporView } from './components/RaporView';
import { PromotionsView } from './components/PromotionsView';
import { UsersRbacView } from './components/UsersRbacView';
import { WorkspaceView } from './components/WorkspaceView';
import { SystemAdminView } from './components/SystemAdminView';
import { ConfirmDialog } from './components/ConfirmDialog';

const NAV_ITEMS: { key: ModuleKey; label: string; icon: React.FC<{ className?: string }> }[] = [
  { key: 'dashboard', label: 'Dashboard Analitik', icon: LayoutDashboard },
  { key: 'institution', label: 'Identitas & Kalender', icon: Building2 },
  { key: 'tutors', label: 'Data Tutor', icon: UserCheck },
  { key: 'students', label: 'Peserta Didik', icon: GraduationCap },
  { key: 'classes', label: 'Rombongan Belajar', icon: School },
  { key: 'curriculum', label: 'Kurikulum Merdeka', icon: BookOpen },
  { key: 'assessments', label: 'Asesmen & Nilai', icon: ClipboardCheck },
  { key: 'homeroom', label: 'Presensi & Catatan', icon: Users },
  { key: 'rapor', label: 'Rapor Digital A4', icon: FileText },
  { key: 'promotions', label: 'Kenaikan & Rekap', icon: Award },
  { key: 'users', label: 'Akun & RBAC', icon: Shield },
  { key: 'workspace', label: 'Sheets & Drive', icon: Cloud },
  { key: 'system', label: 'Backup & Audit Log', icon: Sliders },
];

export default function App() {
  const [db, setDb] = useState<AppDatabase | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [activeModule, setActiveModule] = useState<ModuleKey>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  // Google Workspace OAuth state (token held strictly in memory)
  const [googleUserEmail, setGoogleUserEmail] = useState<string | null>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  // Pending Drive archive confirmation
  const [pendingArchiveBundle, setPendingArchiveBundle] = useState<StudentRaporBundle | null>(null);
  const [archivingBusy, setArchivingBusy] = useState(false);

  const dbRef = useRef<AppDatabase | null>(null);
  dbRef.current = db;

  // Boot simulation DB
  useEffect(() => {
    void createSimulationDatabase().then((initial) => {
      setDb(initial);
    });
  }, []);

  // Init Firebase Google Auth listener
  useEffect(() => {
    const unsub = initGoogleWorkspaceAuth(
      (user, token) => {
        setGoogleUserEmail(user.email);
        setGoogleToken(token);
      },
      () => {
        setGoogleUserEmail(null);
        setGoogleToken(null);
      }
    );
    return () => unsub();
  }, []);

  // Global keyboard shortcut Ctrl+K for search
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (currentUserId) setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [currentUserId]);

  const currentUser = useMemo(
    () => (db && currentUserId ? db.users.find((u) => u.id === currentUserId) ?? null : null),
    [db, currentUserId]
  );

  // Session Idle Timeout enforcement
  useEffect(() => {
    if (!currentUser || !db) return;
    const timeoutMs = (db.settings.sessionTimeoutMinutes || 30) * 60 * 1000;
    let timer = setTimeout(() => {
      setCurrentUserId(null);
    }, timeoutMs);

    const resetTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        setCurrentUserId(null);
      }, timeoutMs);
    };

    window.addEventListener('mousemove', resetTimer);
    window.addEventListener('keydown', resetTimer);
    window.addEventListener('click', resetTimer);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('mousemove', resetTimer);
      window.removeEventListener('keydown', resetTimer);
      window.removeEventListener('click', resetTimer);
    };
  }, [currentUser?.id, db?.settings.sessionTimeoutMinutes]);

  const activeRoleMatrix: RolePermissionMatrix | undefined = useMemo(() => {
    if (!db || !currentUser) return undefined;
    return db.rolePermissions.find((rp) => rp.role === currentUser.role);
  }, [db, currentUser]);

  const allowedModules: ModuleKey[] = activeRoleMatrix?.modules ?? ['dashboard'];

  useEffect(() => {
    if (currentUser && !allowedModules.includes(activeModule)) {
      setActiveModule(allowedModules[0] ?? 'dashboard');
    }
  }, [currentUser, allowedModules, activeModule]);

  // Helper: update DB and optionally push touched sheets to Google Sheets in real time
  const commitDbUpdate = useCallback(
    (
      updater: (prev: AppDatabase) => AppDatabase,
      touchedSheets?: SheetName[],
      audit?: Omit<AuditLogEntry, 'id' | 'timestamp'>
    ) => {
      setDb((prev) => {
        if (!prev) return prev;
        let next = updater(prev);
        if (audit) {
          const entry: AuditLogEntry = {
            id: createId('aud'),
            timestamp: nowIso(),
            ...audit,
          };
          next = {
            ...next,
            auditLogs: [entry, ...next.auditLogs].slice(0, 500),
          };
        }

        const token = getGoogleAccessToken();
        if (
          token &&
          next.settings.spreadsheetId &&
          next.settings.autoSyncEnabled &&
          touchedSheets &&
          touchedSheets.length > 0
        ) {
          const sheetsToPush: SheetName[] = audit
            ? [...new Set([...touchedSheets, 'AUDIT_LOGS' as SheetName])]
            : touchedSheets;

          void pushSheetsToGoogle(token, next.settings.spreadsheetId, next, sheetsToPush)
            .then(() => {
              setSyncMessage('Tersinkron ke Google Sheets');
              setTimeout(() => setSyncMessage(null), 2500);
            })
            .catch((err) => {
              setSyncMessage(
                err instanceof Error ? `Gagal sinkron: ${err.message}` : 'Gagal sinkron Sheets'
              );
            });
        }
        return next;
      });
    },
    []
  );

  // Google Workspace Actions
  const handleConnectGoogle = async () => {
    const res = await signInWithGoogleWorkspace();
    setGoogleUserEmail(res.user.email);
    setGoogleToken(res.accessToken);
  };

  const handleDisconnectGoogle = async () => {
    await signOutGoogleWorkspace();
    setGoogleUserEmail(null);
    setGoogleToken(null);
  };

  const handleCreateNewSpreadsheet = async () => {
    const token = getGoogleAccessToken();
    const current = dbRef.current;
    if (!token || !current) throw new Error('Akun Google belum terhubung.');
    const created = await createStructuredSpreadsheet(token);
    const updatedDb: AppDatabase = {
      ...current,
      settings: {
        ...current.settings,
        spreadsheetId: created.spreadsheetId,
        spreadsheetUrl: created.spreadsheetUrl,
        lastSyncAt: nowIso(),
      },
    };
    await pushSheetsToGoogle(token, created.spreadsheetId, updatedDb);
    setDb(updatedDb);
  };

  const handleLinkExistingSpreadsheet = async (spreadsheetId: string) => {
    const token = getGoogleAccessToken();
    const current = dbRef.current;
    if (!token || !current) throw new Error('Akun Google belum terhubung.');
    const pulled = await pullSheetsFromGoogle(token, spreadsheetId, current);
    setDb(pulled);
  };

  const handleEnsureDriveFolders = async () => {
    const token = getGoogleAccessToken();
    const current = dbRef.current;
    if (!token || !current) throw new Error('Akun Google belum terhubung.');
    const { rootFolderId, folderIds } = await ensure7DriveFolders(
      token,
      current.settings.driveRootFolderId || undefined
    );
    commitDbUpdate(
      (prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          driveRootFolderId: rootFolderId,
          driveFolderIds: folderIds,
          lastSyncAt: nowIso(),
        },
      }),
      ['SETTINGS', 'SYNC_META']
    );
  };

  const handlePushAllToSheets = async () => {
    const token = getGoogleAccessToken();
    const current = dbRef.current;
    if (!token || !current || !current.settings.spreadsheetId) {
      throw new Error('Spreadsheet belum ditautkan.');
    }
    const nextDb: AppDatabase = {
      ...current,
      settings: { ...current.settings, lastSyncAt: nowIso() },
    };
    await pushSheetsToGoogle(token, current.settings.spreadsheetId, nextDb);
    setDb(nextDb);
  };

  const handlePullAllFromSheets = async () => {
    const token = getGoogleAccessToken();
    const current = dbRef.current;
    if (!token || !current || !current.settings.spreadsheetId) {
      throw new Error('Spreadsheet belum ditautkan.');
    }
    const pulled = await pullSheetsFromGoogle(token, current.settings.spreadsheetId, current);
    setDb(pulled);
  };

  // Authentication Handlers
  const handleLogin = async (
    usernameOrEmail: string,
    password: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!db) return { ok: false, error: 'Sistem sedang memuat.' };
    const target = db.users.find(
      (u) =>
        u.username.toLowerCase() === usernameOrEmail.toLowerCase() ||
        u.email.toLowerCase() === usernameOrEmail.toLowerCase()
    );
    if (!target) {
      return { ok: false, error: 'Nama pengguna atau kata sandi tidak cocok.' };
    }
    if (!target.isActive) {
      return { ok: false, error: 'Akun dinonaktifkan oleh Super Admin.' };
    }
    if (target.lockedUntil && new Date(target.lockedUntil).getTime() > Date.now()) {
      const minsLeft = Math.ceil((new Date(target.lockedUntil).getTime() - Date.now()) / 60000);
      return {
        ok: false,
        error: `Akun terkunci sementara karena percobaan login gagal berulang. Coba lagi dalam ${minsLeft} menit atau hubungi Super Admin.`,
      };
    }

    const valid = await verifyPasswordSalted(password, target.passwordHash);
    if (!valid) {
      const nextAttempts = target.failedAttempts + 1;
      const shouldLock = nextAttempts >= db.settings.maxLoginAttempts;
      const lockedUntil = shouldLock
        ? new Date(Date.now() + db.settings.lockoutMinutes * 60 * 1000).toISOString()
        : undefined;

      commitDbUpdate(
        (prev) => ({
          ...prev,
          users: prev.users.map((u) =>
            u.id === target.id
              ? { ...u, failedAttempts: nextAttempts, lockedUntil, updatedAt: nowIso() }
              : u
          ),
        }),
        ['USERS'],
        {
          actorUsername: target.username,
          actorRole: target.role,
          action: shouldLock ? 'ACCOUNT_LOCKED' : 'LOGIN_FAILED',
          module: 'Autentikasi',
          target: target.username,
          detail: shouldLock
            ? `Akun dikunci ${db.settings.lockoutMinutes} menit setelah ${nextAttempts}x gagal.`
            : `Percobaan login gagal (${nextAttempts}/${db.settings.maxLoginAttempts}).`,
        }
      );

      return {
        ok: false,
        error: shouldLock
          ? `Akun dikunci otomatis selama ${db.settings.lockoutMinutes} menit karena ${nextAttempts}x gagal masuk.`
          : `Kata sandi salah. Sisa percobaan: ${db.settings.maxLoginAttempts - nextAttempts}.`,
      };
    }

    commitDbUpdate(
      (prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === target.id
            ? {
                ...u,
                failedAttempts: 0,
                lockedUntil: undefined,
                lastLoginAt: nowIso(),
                updatedAt: nowIso(),
              }
            : u
        ),
      }),
      ['USERS'],
      {
        actorUsername: target.username,
        actorRole: target.role,
        action: 'LOGIN_SUCCESS',
        module: 'Autentikasi',
        target: target.username,
        detail: `Berhasil masuk sebagai ${target.role}.`,
      }
    );
    setCurrentUserId(target.id);
    setActiveModule('dashboard');
    return { ok: true };
  };

  const handleClaimFirstAdmin = async (params: {
    username: string;
    fullName: string;
    email: string;
    password: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    if (!db) return { ok: false, error: 'Sistem belum siap.' };
    if (db.users.length > 0) return { ok: false, error: 'Super Admin sudah terdaftar.' };
    const passwordHash = await hashPasswordSalted(params.password);
    const now = nowIso();
    const adminUser: UserAccount = {
      id: createId('usr'),
      username: params.username,
      fullName: params.fullName,
      email: params.email,
      role: 'SUPER_ADMIN',
      passwordHash,
      isActive: true,
      failedAttempts: 0,
      lastLoginAt: now,
      createdAt: now,
      updatedAt: now,
    };

    commitDbUpdate(
      (prev) => ({
        ...prev,
        users: [adminUser],
      }),
      ['USERS'],
      {
        actorUsername: adminUser.username,
        actorRole: 'SUPER_ADMIN',
        action: 'CLAIM_FIRST_ADMIN',
        module: 'Autentikasi',
        target: adminUser.username,
        detail: 'Aktivasi akun Super Admin pertama pada mode produksi.',
      }
    );
    setCurrentUserId(adminUser.id);
    return { ok: true };
  };

  if (!db) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
        Memuat sistem E-Rapor Paket A — UPTD SPNF SKB Kabupaten Gianyar...
      </div>
    );
  }

  if (!currentUser) {
    return (
      <LoginScreen
        institution={db.institution}
        settings={db.settings}
        users={db.users}
        googleUserEmail={googleUserEmail}
        googleConnected={Boolean(googleToken)}
        onLogin={handleLogin}
        onClaimFirstAdmin={handleClaimFirstAdmin}
        onConnectGoogle={handleConnectGoogle}
        onLinkSpreadsheetAndPull={handleLinkExistingSpreadsheet}
      />
    );
  }

  const activeAy = db.academicYears.find((a) => a.isActive) ?? db.academicYears[0];
  const activeWeightPolicy =
    db.weightPolicies.find((w) => activeAy && w.academicYearId === activeAy.id) ??
    db.weightPolicies[0];

  const actorMeta = {
    actorUsername: currentUser.username,
    actorRole: currentUser.role,
  };

  const executeArchiveRaporToDrive = async (bundle: StudentRaporBundle) => {
    const token = getGoogleAccessToken();
    if (!token) throw new Error('Hubungkan Google Drive terlebih dahulu.');
    let baseFolderId = db.settings.driveFolderIds['06_Arsip_Rapor_PDF'];
    let rootFolderId = db.settings.driveRootFolderId;
    let folderIds = db.settings.driveFolderIds;

    if (!baseFolderId) {
      const ensured = await ensure7DriveFolders(token, rootFolderId || undefined);
      rootFolderId = ensured.rootFolderId;
      folderIds = ensured.folderIds;
      baseFolderId = ensured.folderIds['06_Arsip_Rapor_PDF'];
    }

    const semFolderId = await ensureNestedRaporFolder(
      token,
      baseFolderId,
      bundle.academicYear.yearLabel,
      bundle.academicYear.activeSemester
    );

    const pdfBlob = await generateStudentRaporPdfBlob(bundle);
    const safeName = bundle.student.fullName.replace(/[^a-zA-Z0-9_-]+/g, '_');
    const fileName = `Rapor_${bundle.student.nisn}_${safeName}_${bundle.academicYear.yearLabel.replace('/', '-')}_${bundle.academicYear.activeSemester}.pdf`;
    const uploaded = await uploadFileToDriveFolder(token, semFolderId, fileName, pdfBlob);

    commitDbUpdate(
      (prev) => {
        const existingIdx = prev.raporStatuses.findIndex(
          (r) =>
            r.studentId === bundle.student.id &&
            r.classId === bundle.classroom.id &&
            r.academicYearId === bundle.academicYear.id &&
            r.semester === bundle.academicYear.activeSemester
        );
        const updatedStatuses = [...prev.raporStatuses];
        const nextStatusRec = {
          id: existingIdx >= 0 ? updatedStatuses[existingIdx].id : createId('rs'),
          studentId: bundle.student.id,
          classId: bundle.classroom.id,
          academicYearId: bundle.academicYear.id,
          semester: bundle.academicYear.activeSemester,
          status: 'Terarsip' as RaporWorkflowStatus,
          isLocked: true,
          driveFileId: uploaded.id,
          driveFileUrl: uploaded.webViewLink,
          archivedAt: nowIso(),
        };
        if (existingIdx >= 0) {
          updatedStatuses[existingIdx] = {
            ...updatedStatuses[existingIdx],
            ...nextStatusRec,
          };
        } else {
          updatedStatuses.push(nextStatusRec);
        }

        return {
          ...prev,
          settings: {
            ...prev.settings,
            driveRootFolderId: rootFolderId,
            driveFolderIds: folderIds,
          },
          raporStatuses: updatedStatuses,
          archiveLogs: [
            {
              id: createId('arc'),
              studentId: bundle.student.id,
              classId: bundle.classroom.id,
              academicYearLabel: bundle.academicYear.yearLabel,
              semester: bundle.academicYear.activeSemester,
              fileName: uploaded.name,
              driveFileId: uploaded.id,
              driveUrl: uploaded.webViewLink,
              archivedBy: currentUser.username,
              archivedAt: nowIso(),
            },
            ...prev.archiveLogs,
          ],
        };
      },
      ['RAPOR_STATUS', 'ARCHIVE_LOG', 'SETTINGS'],
      {
        ...actorMeta,
        action: 'ARCHIVE_RAPOR_DRIVE',
        module: 'Rapor Digital',
        target: bundle.student.fullName,
        detail: `Arsipkan rapor PDF ke Google Drive (${uploaded.name}).`,
      }
    );
  };

  const currentNavItem = NAV_ITEMS.find((n) => n.key === activeModule);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Sidebar Navigation */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 w-64 border-r border-slate-200 bg-white flex flex-col transition-transform lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={db.institution.logoUrl || '/assets/aistudio/image_404bbd66.png'}
              alt="Logo"
              referrerPolicy="no-referrer"
              className="h-9 w-9 shrink-0 object-contain"
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-slate-900">E-Rapor Paket A</p>
              <p className="truncate text-[11px] text-slate-500">SKB Kab. Gianyar</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded p-1 text-slate-400 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.filter((item) => allowedModules.includes(item.key)).map((item) => {
            const Icon = item.icon;
            const active = activeModule === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setActiveModule(item.key);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0f5257] text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 space-y-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-slate-900">{currentUser.fullName}</p>
            <p className="truncate text-[11px] text-slate-500">
              {activeRoleMatrix?.label ?? currentUser.role} · @{currentUser.username}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCurrentUserId(null)}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Keluar Sesi</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top Bar Contract */}
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-6 border-b border-slate-200 bg-white px-6 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 lg:hidden"
              aria-label="Buka menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-500 min-w-0">
              <span className="hidden sm:inline font-medium text-slate-700 whitespace-nowrap">
                E-Rapor Paket A
              </span>
              <span className="hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="truncate font-semibold text-slate-900">
                {currentNavItem?.label ?? 'Dashboard'}
              </span>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 whitespace-nowrap">
            <span>TA {activeAy?.yearLabel ?? '2026/2027'}</span>
            <span aria-hidden="true">·</span>
            <span>Semester {activeAy?.activeSemester ?? 'Ganjil'}</span>
            <span aria-hidden="true">·</span>
            <span>{db.settings.mode === 'SIMULASI' ? 'Simulasi' : 'Produksi'}</span>
            {syncMessage && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-[#0f5257]">{syncMessage}</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Cari Cepat</span>
              <kbd className="hidden sm:inline font-mono text-[10px] text-slate-400">Ctrl+K</kbd>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-6">
          {activeModule === 'dashboard' && (
            <DashboardView
              db={db}
              currentUser={currentUser}
              allowedModules={allowedModules}
              onNavigate={setActiveModule}
            />
          )}

          {activeModule === 'institution' && (
            <InstitutionView
              institution={db.institution}
              academicYears={db.academicYears}
              canEdit={Boolean(activeRoleMatrix?.canEditMaster)}
              googleConnected={Boolean(googleToken)}
              onSaveInstitution={(next: InstitutionProfile) =>
                commitDbUpdate(
                  (prev) => ({ ...prev, institution: next }),
                  ['INSTITUTION'],
                  {
                    ...actorMeta,
                    action: 'UPDATE_INSTITUTION',
                    module: 'Identitas Lembaga',
                    target: next.name,
                    detail: 'Memperbarui profil lembaga dan pengesahan rapor.',
                  }
                )
              }
              onUploadLogoToDrive={async (file) => {
                const token = getGoogleAccessToken();
                if (!token) return null;
                let logoFolderId = db.settings.driveFolderIds['02_Logo_dan_Foto_Siswa'];
                if (!logoFolderId) {
                  const ensured = await ensure7DriveFolders(
                    token,
                    db.settings.driveRootFolderId || undefined
                  );
                  logoFolderId = ensured.folderIds['02_Logo_dan_Foto_Siswa'];
                }
                const uploaded = await uploadFileToDriveFolder(
                  token,
                  logoFolderId,
                  `Logo_SKB_Gianyar_${file.name}`,
                  file
                );
                return uploaded.webViewLink;
              }}
              onAddAcademicYear={(ay: AcademicYear) =>
                commitDbUpdate(
                  (prev) => ({ ...prev, academicYears: [...prev.academicYears, ay] }),
                  ['ACADEMIC_YEARS'],
                  {
                    ...actorMeta,
                    action: 'ADD_ACADEMIC_YEAR',
                    module: 'Kalender Akademik',
                    target: ay.yearLabel,
                    detail: `Menambahkan tahun ajaran ${ay.yearLabel}.`,
                  }
                )
              }
              onSetActiveAcademicYear={(id: string, semester: SemesterType) =>
                commitDbUpdate(
                  (prev) => ({
                    ...prev,
                    academicYears: prev.academicYears.map((a) => ({
                      ...a,
                      isActive: a.id === id,
                      activeSemester: a.id === id ? semester : a.activeSemester,
                    })),
                  }),
                  ['ACADEMIC_YEARS'],
                  {
                    ...actorMeta,
                    action: 'SWITCH_SEMESTER',
                    module: 'Kalender Akademik',
                    target: `${id} (${semester})`,
                    detail: `Mengaktifkan semester ${semester}.`,
                  }
                )
              }
            />
          )}

          {activeModule === 'tutors' && (
            <TutorsView
              tutors={db.tutors}
              subjects={db.subjects}
              canEdit={Boolean(activeRoleMatrix?.canEditMaster)}
              onAddTutor={(t: Tutor) =>
                commitDbUpdate(
                  (prev) => ({ ...prev, tutors: [...prev.tutors, t] }),
                  ['TUTORS'],
                  {
                    ...actorMeta,
                    action: 'CREATE_TUTOR',
                    module: 'Data Tutor',
                    target: t.fullName,
                    detail: `Menambahkan tutor ${t.fullName}.`,
                  }
                )
              }
              onUpdateTutor={(t: Tutor) =>
                commitDbUpdate(
                  (prev) => ({
                    ...prev,
                    tutors: prev.tutors.map((item) => (item.id === t.id ? t : item)),
                  }),
                  ['TUTORS'],
                  {
                    ...actorMeta,
                    action: 'UPDATE_TUTOR',
                    module: 'Data Tutor',
                    target: t.fullName,
                    detail: `Memperbarui profil tutor ${t.fullName}.`,
                  }
                )
              }
              onDeleteTutor={(id: string) =>
                commitDbUpdate(
                  (prev) => ({ ...prev, tutors: prev.tutors.filter((t) => t.id !== id) }),
                  ['TUTORS'],
                  {
                    ...actorMeta,
                    action: 'DELETE_TUTOR',
                    module: 'Data Tutor',
                    target: id,
                    detail: `Menghapus data tutor ID ${id}.`,
                  }
                )
              }
              onBulkImportTutors={(list: Tutor[]) =>
                commitDbUpdate(
                  (prev) => ({ ...prev, tutors: [...prev.tutors, ...list] }),
                  ['TUTORS'],
                  {
                    ...actorMeta,
                    action: 'IMPORT_TUTORS_XLSX',
                    module: 'Data Tutor',
                    target: `${list.length} tutor`,
                    detail: `Mengimpor ${list.length} data tutor dari berkas Excel.`,
                  }
                )
              }
            />
          )}

          {activeModule === 'students' && (
            <StudentsView
              students={db.students}
              canEdit={Boolean(activeRoleMatrix?.canEditMaster)}
              onAddStudent={(s: Student) =>
                commitDbUpdate(
                  (prev) => ({ ...prev, students: [...prev.students, s] }),
                  ['STUDENTS'],
                  {
                    ...actorMeta,
                    action: 'CREATE_STUDENT',
                    module: 'Peserta Didik',
                    target: s.fullName,
                    detail: `Menambahkan peserta didik ${s.fullName} (NIS ${s.nis}).`,
                  }
                )
              }
              onUpdateStudent={(s: Student) =>
                commitDbUpdate(
                  (prev) => ({
                    ...prev,
                    students: prev.students.map((item) => (item.id === s.id ? s : item)),
                  }),
                  ['STUDENTS'],
                  {
                    ...actorMeta,
                    action: 'UPDATE_STUDENT',
                    module: 'Peserta Didik',
                    target: s.fullName,
                    detail: `Memperbarui biodata peserta didik ${s.fullName}.`,
                  }
                )
              }
              onDeleteStudent={(id: string) =>
                commitDbUpdate(
                  (prev) => ({
                    ...prev,
                    students: prev.students.filter((s) => s.id !== id),
                    classMembers: prev.classMembers.filter((m) => m.studentId !== id),
                  }),
                  ['STUDENTS', 'CLASS_MEMBERS'],
                  {
                    ...actorMeta,
                    action: 'DELETE_STUDENT',
                    module: 'Peserta Didik',
                    target: id,
                    detail: `Menghapus data peserta didik ID ${id}.`,
                  }
                )
              }
              onBulkImportStudents={(list: Student[]) =>
                commitDbUpdate(
                  (prev) => ({ ...prev, students: [...prev.students, ...list] }),
                  ['STUDENTS'],
                  {
                    ...actorMeta,
                    action: 'IMPORT_STUDENTS_XLSX',
                    module: 'Peserta Didik',
                    target: `${list.length} siswa`,
                    detail: `Mengimpor ${list.length} peserta didik dari Excel.`,
                  }
                )
              }
            />
          )}

          {activeModule === 'classes' && activeAy && (
            <ClassesView
              classrooms={db.classrooms}
              classMembers={db.classMembers}
              students={db.students}
              tutors={db.tutors}
              activeAcademicYear={activeAy}
              canEdit={Boolean(activeRoleMatrix?.canEditMaster)}
              onAddClassroom={(cls: Classroom) =>
                commitDbUpdate(
                  (prev) => ({ ...prev, classrooms: [...prev.classrooms, cls] }),
                  ['CLASSROOMS'],
                  {
                    ...actorMeta,
                    action: 'CREATE_CLASS',
                    module: 'Rombel',
                    target: cls.name,
                    detail: `Membuat rombel ${cls.name} (Fase ${cls.fase}).`,
                  }
                )
              }
              onUpdateClassroom={(cls: Classroom) =>
                commitDbUpdate(
                  (prev) => ({
                    ...prev,
                    classrooms: prev.classrooms.map((c) => (c.id === cls.id ? cls : c)),
                  }),
                  ['CLASSROOMS'],
                  {
                    ...actorMeta,
                    action: 'UPDATE_CLASS',
                    module: 'Rombel',
                    target: cls.name,
                    detail: `Memperbarui wali kelas / pengaturan ${cls.name}.`,
                  }
                )
              }
              onDeleteClassroom={(id: string) =>
                commitDbUpdate(
                  (prev) => ({
                    ...prev,
                    classrooms: prev.classrooms.filter((c) => c.id !== id),
                    classMembers: prev.classMembers.filter((m) => m.classId !== id),
                  }),
                  ['CLASSROOMS', 'CLASS_MEMBERS'],
                  {
                    ...actorMeta,
                    action: 'DELETE_CLASS',
                    module: 'Rombel',
                    target: id,
                    detail: `Menghapus rombel ID ${id}.`,
                  }
                )
              }
              onAssignMember={(classId: string, studentId: string) =>
                commitDbUpdate(
                  (prev) => ({
                    ...prev,
                    classMembers: [
                      ...prev.classMembers,
                      {
                        id: createId('cm'),
                        classId,
                        studentId,
                        academicYearId: activeAy.id,
                        joinedAt: todayWitaDateInput(),
                      },
                    ],
                  }),
                  ['CLASS_MEMBERS'],
                  {
                    ...actorMeta,
                    action: 'ASSIGN_MEMBER',
                    module: 'Rombel',
                    target: studentId,
                    detail: `Menempatkan siswa ${studentId} ke rombel ${classId}.`,
                  }
                )
              }
              onRemoveMember={(memberId: string) =>
                commitDbUpdate(
                  (prev) => ({
                    ...prev,
                    classMembers: prev.classMembers.filter((m) => m.id !== memberId),
                  }),
                  ['CLASS_MEMBERS'],
                  {
                    ...actorMeta,
                    action: 'REMOVE_MEMBER',
                    module: 'Rombel',
                    target: memberId,
                    detail: `Mengeluarkan anggota rombel ${memberId}.`,
                  }
                )
              }
              onTransferMember={(memberId: string, targetClassId: string) =>
                commitDbUpdate(
                  (prev) => ({
                    ...prev,
                    classMembers: prev.classMembers.map((m) =>
                      m.id === memberId ? { ...m, classId: targetClassId } : m
                    ),
                  }),
                  ['CLASS_MEMBERS'],
                  {
                    ...actorMeta,
                    action: 'TRANSFER_MEMBER',
                    module: 'Rombel',
                    target: memberId,
                    detail: `Mutasi anggota ${memberId} ke rombel ${targetClassId}.`,
                  }
                )
              }
            />
          )}

          {activeModule === 'curriculum' && (
            <CurriculumView
              subjects={db.subjects}
              curriculumCP={db.curriculumCP}
              curriculumTP={db.curriculumTP}
              curriculumKKTP={db.curriculumKKTP}
              canEdit={
                Boolean(activeRoleMatrix?.canEditMaster) || currentUser.role === 'TUTOR'
              }
              onAddCP={(cp: CurriculumCP) =>
                commitDbUpdate(
                  (prev) => ({ ...prev, curriculumCP: [...prev.curriculumCP, cp] }),
                  ['CURRICULUM_CP']
                )
              }
              onToggleVerifyCP={(id: string) =>
                commitDbUpdate(
                  (prev) => ({
                    ...prev,
                    curriculumCP: prev.curriculumCP.map((c) =>
                      c.id === id
                        ? {
                            ...c,
                            verificationStatus:
                              c.verificationStatus === 'Terverifikasi' ? 'Draf' : 'Terverifikasi',
                          }
                        : c
                    ),
                  }),
                  ['CURRICULUM_CP']
                )
              }
              onDeleteCP={(id: string) =>
                commitDbUpdate(
                  (prev) => ({
                    ...prev,
                    curriculumCP: prev.curriculumCP.filter((c) => c.id !== id),
                  }),
                  ['CURRICULUM_CP']
                )
              }
              onAddTP={(tp: CurriculumTP) =>
                commitDbUpdate(
                  (prev) => ({ ...prev, curriculumTP: [...prev.curriculumTP, tp] }),
                  ['CURRICULUM_TP']
                )
              }
              onToggleVerifyTP={(id: string) =>
                commitDbUpdate(
                  (prev) => ({
                    ...prev,
                    curriculumTP: prev.curriculumTP.map((t) =>
                      t.id === id
                        ? {
                            ...t,
                            verificationStatus:
                              t.verificationStatus === 'Terverifikasi' ? 'Draf' : 'Terverifikasi',
                          }
                        : t
                    ),
                  }),
                  ['CURRICULUM_TP']
                )
              }
              onDeleteTP={(id: string) =>
                commitDbUpdate(
                  (prev) => ({
                    ...prev,
                    curriculumTP: prev.curriculumTP.filter((t) => t.id !== id),
                  }),
                  ['CURRICULUM_TP']
                )
              }
              onAddKKTP={(kktp: CurriculumKKTP) =>
                commitDbUpdate(
                  (prev) => ({ ...prev, curriculumKKTP: [...prev.curriculumKKTP, kktp] }),
                  ['CURRICULUM_KKTP']
                )
              }
              onDeleteKKTP={(id: string) =>
                commitDbUpdate(
                  (prev) => ({
                    ...prev,
                    curriculumKKTP: prev.curriculumKKTP.filter((k) => k.id !== id),
                  }),
                  ['CURRICULUM_KKTP']
                )
              }
            />
          )}

          {activeModule === 'assessments' && activeAy && activeWeightPolicy && (
            <AssessmentsView
              activeAcademicYear={activeAy}
              classrooms={db.classrooms}
              classMembers={db.classMembers}
              students={db.students}
              subjects={db.subjects}
              tutors={db.tutors}
              curriculumTP={db.curriculumTP}
              assessments={db.assessments}
              scores={db.scores}
              scoreHistory={db.scoreHistory}
              finalGrades={db.finalGrades}
              weightPolicy={activeWeightPolicy}
              raporStatuses={db.raporStatuses}
              currentUsername={currentUser.username}
              canEdit={Boolean(activeRoleMatrix?.canInputScores)}
              onAddAssessment={(asm: Assessment) =>
                commitDbUpdate(
                  (prev) => ({ ...prev, assessments: [...prev.assessments, asm] }),
                  ['ASSESSMENTS'],
                  {
                    ...actorMeta,
                    action: 'CREATE_ASSESSMENT',
                    module: 'Asesmen',
                    target: asm.title,
                    detail: `Membuat asesmen ${asm.type}: ${asm.title}.`,
                  }
                )
              }
              onDeleteAssessment={(id: string) =>
                commitDbUpdate(
                  (prev) => ({
                    ...prev,
                    assessments: prev.assessments.filter((a) => a.id !== id),
                    scores: prev.scores.filter((s) => s.assessmentId !== id),
                  }),
                  ['ASSESSMENTS', 'SCORES']
                )
              }
              onUpsertScoresBulk={(entries) =>
                commitDbUpdate(
                  (prev) => {
                    const nextScores = [...prev.scores];
                    const nextHistory = [...prev.scoreHistory];
                    const now = nowIso();
                    entries.forEach(({ assessmentId, studentId, score }) => {
                      const idx = nextScores.findIndex(
                        (s) => s.assessmentId === assessmentId && s.studentId === studentId
                      );
                      if (idx >= 0) {
                        const prevScore = nextScores[idx].score;
                        if (prevScore !== score) {
                          nextHistory.unshift({
                            id: createId('sh'),
                            scoreId: nextScores[idx].id,
                            assessmentId,
                            studentId,
                            oldScore: prevScore,
                            newScore: score,
                            changedBy: currentUser.username,
                            changedAt: now,
                          });
                          nextScores[idx] = {
                            ...nextScores[idx],
                            score,
                            updatedBy: currentUser.username,
                            updatedAt: now,
                          };
                        }
                      } else {
                        const newId = createId('scr');
                        nextScores.push({
                          id: newId,
                          assessmentId,
                          studentId,
                          score,
                          updatedBy: currentUser.username,
                          updatedAt: now,
                        });
                        nextHistory.unshift({
                          id: createId('sh'),
                          scoreId: newId,
                          assessmentId,
                          studentId,
                          oldScore: null,
                          newScore: score,
                          changedBy: currentUser.username,
                          changedAt: now,
                        });
                      }
                    });
                    return { ...prev, scores: nextScores, scoreHistory: nextHistory };
                  },
                  ['SCORES', 'SCORE_HISTORY'],
                  {
                    ...actorMeta,
                    action: 'BULK_SAVE_SCORES',
                    module: 'Asesmen & Nilai',
                    target: `${entries.length} nilai`,
                    detail: `Menyimpan ${entries.length} entri nilai peserta didik.`,
                  }
                )
              }
              onSaveWeightPolicy={(policy: WeightPolicy) =>
                commitDbUpdate(
                  (prev) => ({
                    ...prev,
                    weightPolicies: prev.weightPolicies.map((w) =>
                      w.id === policy.id ? policy : w
                    ),
                  }),
                  ['WEIGHT_POLICIES'],
                  {
                    ...actorMeta,
                    action: 'UPDATE_WEIGHT_POLICY',
                    module: 'Penilaian',
                    target: activeAy.yearLabel,
                    detail: `Bobot: F=${policy.formativeWeight}% S=${policy.summativeWeight}% P=${policy.projectPracticeWeight}% KKTP=${policy.kktpThreshold}.`,
                  }
                )
              }
              onSaveFinalGradeOverride={(override: FinalGradeOverride) =>
                commitDbUpdate(
                  (prev) => {
                    const idx = prev.finalGrades.findIndex((f) => f.id === override.id);
                    const next = [...prev.finalGrades];
                    if (idx >= 0) next[idx] = override;
                    else next.push(override);
                    return { ...prev, finalGrades: next };
                  },
                  ['FINAL_GRADES']
                )
              }
              onDeleteFinalGradeOverride={(id: string) =>
                commitDbUpdate(
                  (prev) => ({
                    ...prev,
                    finalGrades: prev.finalGrades.filter((f) => f.id !== id),
                  }),
                  ['FINAL_GRADES']
                )
              }
            />
          )}

          {activeModule === 'homeroom' && activeAy && (
            <HomeroomView
              activeAcademicYear={activeAy}
              classrooms={db.classrooms}
              classMembers={db.classMembers}
              students={db.students}
              attendance={db.attendance}
              extracurriculars={db.extracurriculars}
              homeroomNotes={db.homeroomNotes}
              raporStatuses={db.raporStatuses}
              currentUsername={currentUser.username}
              canEdit={
                currentUser.role === 'WALI_KELAS' || currentUser.role === 'SUPER_ADMIN'
              }
              onSaveAttendance={(rec: AttendanceRecord) =>
                commitDbUpdate(
                  (prev) => {
                    const idx = prev.attendance.findIndex((a) => a.id === rec.id);
                    const next = [...prev.attendance];
                    if (idx >= 0) next[idx] = rec;
                    else next.push(rec);
                    return { ...prev, attendance: next };
                  },
                  ['ATTENDANCE']
                )
              }
              onAddExtracurricular={(entry: ExtracurricularEntry) =>
                commitDbUpdate(
                  (prev) => ({
                    ...prev,
                    extracurriculars: [...prev.extracurriculars, entry],
                  }),
                  ['EXTRACURRICULARS']
                )
              }
              onDeleteExtracurricular={(id: string) =>
                commitDbUpdate(
                  (prev) => ({
                    ...prev,
                    extracurriculars: prev.extracurriculars.filter((e) => e.id !== id),
                  }),
                  ['EXTRACURRICULARS']
                )
              }
              onSaveHomeroomNote={(note: HomeroomNote) =>
                commitDbUpdate(
                  (prev) => {
                    const idx = prev.homeroomNotes.findIndex((n) => n.id === note.id);
                    const next = [...prev.homeroomNotes];
                    if (idx >= 0) next[idx] = note;
                    else next.push(note);
                    return { ...prev, homeroomNotes: next };
                  },
                  ['HOMEROOM_NOTES']
                )
              }
            />
          )}

          {activeModule === 'rapor' && activeAy && (
            <RaporView
              db={db}
              currentUser={currentUser}
              canApprove={Boolean(activeRoleMatrix?.canApproveRapor)}
              canUnlock={Boolean(activeRoleMatrix?.canUnlockRapor)}
              canSubmit={
                currentUser.role === 'WALI_KELAS' || currentUser.role === 'SUPER_ADMIN'
              }
              googleConnected={Boolean(googleToken)}
              onUpdateRaporStatus={(studentId, classId, nextStatus, extra) =>
                commitDbUpdate(
                  (prev) => {
                    const idx = prev.raporStatuses.findIndex(
                      (r) =>
                        r.studentId === studentId &&
                        r.classId === classId &&
                        r.academicYearId === activeAy.id &&
                        r.semester === activeAy.activeSemester
                    );
                    const next = [...prev.raporStatuses];
                    const now = nowIso();
                    const isLocked = nextStatus === 'Disahkan' || nextStatus === 'Terarsip';
                    const rec = {
                      id: idx >= 0 ? next[idx].id : createId('rs'),
                      studentId,
                      classId,
                      academicYearId: activeAy.id,
                      semester: activeAy.activeSemester,
                      status: nextStatus,
                      isLocked,
                      submittedBy:
                        nextStatus === 'Menunggu Pengesahan'
                          ? currentUser.username
                          : next[idx]?.submittedBy,
                      submittedAt:
                        nextStatus === 'Menunggu Pengesahan' ? now : next[idx]?.submittedAt,
                      approvedBy:
                        nextStatus === 'Disahkan' ? currentUser.username : next[idx]?.approvedBy,
                      approvedAt: nextStatus === 'Disahkan' ? now : next[idx]?.approvedAt,
                      unlockReason: extra?.unlockReason,
                    };
                    if (idx >= 0) next[idx] = { ...next[idx], ...rec };
                    else next.push(rec);
                    return { ...prev, raporStatuses: next };
                  },
                  ['RAPOR_STATUS'],
                  {
                    ...actorMeta,
                    action:
                      nextStatus === 'Disahkan'
                        ? 'APPROVE_LOCK_RAPOR'
                        : extra?.unlockReason
                          ? 'UNLOCK_RAPOR'
                          : 'UPDATE_RAPOR_STATUS',
                    module: 'Rapor Digital',
                    target: studentId,
                    detail: extra?.unlockReason
                      ? `Membuka kunci nilai dengan alasan: ${extra.unlockReason}`
                      : `Status rapor diubah menjadi: ${nextStatus}`,
                  }
                )
              }
              onArchiveToDrive={async (bundle) => {
                setPendingArchiveBundle(bundle);
              }}
            />
          )}

          {activeModule === 'promotions' && (
            <PromotionsView
              db={db}
              currentUser={currentUser}
              canDecide={
                currentUser.role === 'KEPALA_UPTD' ||
                currentUser.role === 'WALI_KELAS' ||
                currentUser.role === 'SUPER_ADMIN' ||
                currentUser.role === 'ADMIN_LEMBAGA'
              }
              onSavePromotion={(decision: PromotionDecision) =>
                commitDbUpdate(
                  (prev) => {
                    const idx = prev.promotions.findIndex(
                      (p) =>
                        p.studentId === decision.studentId &&
                        p.classId === decision.classId &&
                        p.academicYearId === decision.academicYearId
                    );
                    const next = [...prev.promotions];
                    if (idx >= 0) next[idx] = decision;
                    else next.push(decision);
                    return { ...prev, promotions: next };
                  },
                  ['PROMOTIONS']
                )
              }
              onApplyPromotionsToStudents={(classId: string) =>
                commitDbUpdate(
                  (prev) => {
                    const classProms = prev.promotions.filter(
                      (p) => p.classId === classId && p.decision !== 'Belum Ditetapkan'
                    );
                    const nextStudents = prev.students.map((st) => {
                      const prm = classProms.find((p) => p.studentId === st.id);
                      if (!prm) return st;
                      if (prm.decision === 'Lulus Paket A') {
                        return { ...st, status: 'Lulus' as const };
                      }
                      if (prm.decision === 'Naik Kelas') {
                        return {
                          ...st,
                          gradeLevel: Math.min(6, prm.targetGradeLevel),
                        };
                      }
                      return st;
                    });
                    const nextClassrooms = prev.classrooms.map((c) =>
                      c.id === classId ? { ...c, fase: mapGradeToFase(c.gradeLevel) } : c
                    );
                    const nextProms = prev.promotions.map((p) =>
                      p.classId === classId && p.decision !== 'Belum Ditetapkan'
                        ? { ...p, applied: true }
                        : p
                    );
                    return {
                      ...prev,
                      students: nextStudents,
                      classrooms: nextClassrooms,
                      promotions: nextProms,
                    };
                  },
                  ['STUDENTS', 'PROMOTIONS'],
                  {
                    ...actorMeta,
                    action: 'APPLY_PROMOTIONS',
                    module: 'Kenaikan & Kelulusan',
                    target: classId,
                    detail: `Menerapkan keputusan kenaikan kelas / kelulusan Paket A pada rombel ${classId}.`,
                  }
                )
              }
            />
          )}

          {activeModule === 'users' && (
            <UsersRbacView
              users={db.users}
              rolePermissions={db.rolePermissions}
              tutors={db.tutors}
              classrooms={db.classrooms}
              currentUserId={currentUser.id}
              onAddUser={(u: UserAccount) =>
                commitDbUpdate(
                  (prev) => ({ ...prev, users: [...prev.users, u] }),
                  ['USERS'],
                  {
                    ...actorMeta,
                    action: 'CREATE_USER',
                    module: 'Manajemen Akun',
                    target: u.username,
                    detail: `Menambahkan akun ${u.username} (${u.role}).`,
                  }
                )
              }
              onUpdateUser={(u: UserAccount) =>
                commitDbUpdate(
                  (prev) => ({
                    ...prev,
                    users: prev.users.map((item) => (item.id === u.id ? u : item)),
                  }),
                  ['USERS'],
                  {
                    ...actorMeta,
                    action: 'UPDATE_USER',
                    module: 'Manajemen Akun',
                    target: u.username,
                    detail: `Memperbarui akun / sandi ${u.username}.`,
                  }
                )
              }
              onDeleteUser={(id: string) =>
                commitDbUpdate(
                  (prev) => ({ ...prev, users: prev.users.filter((u) => u.id !== id) }),
                  ['USERS'],
                  {
                    ...actorMeta,
                    action: 'DELETE_USER',
                    module: 'Manajemen Akun',
                    target: id,
                    detail: `Menghapus akun pengguna ID ${id}.`,
                  }
                )
              }
              onUnlockUser={(id: string) =>
                commitDbUpdate(
                  (prev) => ({
                    ...prev,
                    users: prev.users.map((u) =>
                      u.id === id
                        ? { ...u, failedAttempts: 0, lockedUntil: undefined, updatedAt: nowIso() }
                        : u
                    ),
                  }),
                  ['USERS'],
                  {
                    ...actorMeta,
                    action: 'UNLOCK_USER',
                    module: 'Manajemen Akun',
                    target: id,
                    detail: `Membuka kunci akun pengguna ID ${id}.`,
                  }
                )
              }
              onUpdateRolePermission={(rp: RolePermissionMatrix) =>
                commitDbUpdate(
                  (prev) => ({
                    ...prev,
                    rolePermissions: prev.rolePermissions.map((r) =>
                      r.role === rp.role ? rp : r
                    ),
                  }),
                  ['ROLE_PERMISSIONS'],
                  {
                    ...actorMeta,
                    action: 'UPDATE_RBAC_MATRIX',
                    module: 'Manajemen Akun',
                    target: rp.role,
                    detail: `Memperbarui matriks hak akses untuk ${rp.label}.`,
                  }
                )
              }
            />
          )}

          {activeModule === 'workspace' && (
            <WorkspaceView
              db={db}
              googleConnected={Boolean(googleToken)}
              googleUserEmail={googleUserEmail}
              accessToken={googleToken}
              onConnectGoogle={handleConnectGoogle}
              onDisconnectGoogle={handleDisconnectGoogle}
              onCreateNewSpreadsheet={handleCreateNewSpreadsheet}
              onLinkExistingSpreadsheet={handleLinkExistingSpreadsheet}
              onEnsureDriveFolders={handleEnsureDriveFolders}
              onPushAllToSheets={handlePushAllToSheets}
              onPullAllFromSheets={handlePullAllFromSheets}
              onSaveAppsScriptUrl={(url) =>
                commitDbUpdate(
                  (prev) => ({
                    ...prev,
                    settings: { ...prev.settings, appsScriptWebAppUrl: url },
                  }),
                  ['SETTINGS']
                )
              }
            />
          )}

          {activeModule === 'system' && (
            <SystemAdminView
              db={db}
              isSuperAdmin={currentUser.role === 'SUPER_ADMIN'}
              googleConnected={Boolean(googleToken)}
              onSaveSecuritySettings={(patch: Partial<SystemSettings>) =>
                commitDbUpdate(
                  (prev) => ({
                    ...prev,
                    settings: { ...prev.settings, ...patch },
                  }),
                  ['SETTINGS'],
                  {
                    ...actorMeta,
                    action: 'UPDATE_SECURITY_POLICY',
                    module: 'Sistem',
                    target: 'Keamanan Autentikasi',
                    detail: `Mengatur batas sesi & penguncian akun.`,
                  }
                )
              }
              onBackupToDrive={async () => {
                const token = getGoogleAccessToken();
                if (!token) throw new Error('Google Drive belum terhubung.');
                let folderId = db.settings.driveFolderIds['07_Backup_Database'];
                if (!folderId) {
                  const ensured = await ensure7DriveFolders(
                    token,
                    db.settings.driveRootFolderId || undefined
                  );
                  folderId = ensured.folderIds['07_Backup_Database'];
                }
                const blob = new Blob([JSON.stringify(db, null, 2)], {
                  type: 'application/json',
                });
                const stamp = new Date().toISOString().slice(0, 10);
                await uploadFileToDriveFolder(
                  token,
                  folderId,
                  `Backup_ERapor_SKB_Gianyar_${stamp}.json`,
                  blob
                );
              }}
              onRestoreDatabase={(nextDb: AppDatabase) => {
                setDb(nextDb);
                const token = getGoogleAccessToken();
                if (token && nextDb.settings.spreadsheetId) {
                  void pushSheetsToGoogle(token, nextDb.settings.spreadsheetId, nextDb);
                }
              }}
              onSwitchMode={(targetMode) => {
                if (targetMode === 'PRODUKSI') {
                  setDb((prev) =>
                    prev ? createCleanProductionDatabase(prev.users, prev.settings) : prev
                  );
                } else {
                  void createSimulationDatabase().then((sim) => {
                    setDb((prev) =>
                      prev
                        ? {
                            ...sim,
                            settings: {
                              ...sim.settings,
                              spreadsheetId: prev.settings.spreadsheetId,
                              spreadsheetUrl: prev.settings.spreadsheetUrl,
                              driveRootFolderId: prev.settings.driveRootFolderId,
                              driveFolderIds: prev.settings.driveFolderIds,
                            },
                          }
                        : sim
                    );
                  });
                }
              }}
            />
          )}
        </main>
      </div>

      <GlobalSearchModal
        open={searchOpen}
        db={db}
        allowedModules={allowedModules}
        onClose={() => setSearchOpen(false)}
        onNavigate={setActiveModule}
      />

      <ConfirmDialog
        open={Boolean(pendingArchiveBundle)}
        title="Arsipkan Rapor PDF ke Google Drive?"
        description={
          pendingArchiveBundle
            ? `Rapor PDF 4 halaman untuk "${pendingArchiveBundle.student.fullName}" akan diunggah ke folder Google Drive 06_Arsip_Rapor_PDF/TA_${pendingArchiveBundle.academicYear.yearLabel.replace('/', '-')}/Semester_${pendingArchiveBundle.academicYear.activeSemester} dan statusnya ditandai Terarsip.`
            : ''
        }
        confirmLabel="Arsipkan ke Drive"
        busy={archivingBusy}
        onConfirm={async () => {
          if (!pendingArchiveBundle) return;
          setArchivingBusy(true);
          try {
            await executeArchiveRaporToDrive(pendingArchiveBundle);
          } finally {
            setArchivingBusy(false);
            setPendingArchiveBundle(null);
          }
        }}
        onCancel={() => setPendingArchiveBundle(null)}
      />
    </div>
  );
}
