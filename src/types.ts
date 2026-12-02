export type UserRole =
  | 'SUPER_ADMIN'
  | 'ADMIN_LEMBAGA'
  | 'OPERATOR'
  | 'TUTOR'
  | 'WALI_KELAS'
  | 'KEPALA_UPTD';

export type ModuleKey =
  | 'dashboard'
  | 'institution'
  | 'tutors'
  | 'students'
  | 'classes'
  | 'curriculum'
  | 'assessments'
  | 'homeroom'
  | 'rapor'
  | 'promotions'
  | 'users'
  | 'workspace'
  | 'system';

export type FaseCode = 'A' | 'B' | 'C';
export type SemesterType = 'Ganjil' | 'Genap';
export type StudentStatus = 'Aktif' | 'Lulus' | 'Mutasi' | 'Keluar';
export type AssessmentType =
  | 'Diagnostik'
  | 'Formatif'
  | 'Sumatif'
  | 'Praktik'
  | 'Proyek'
  | 'Portofolio'
  | 'Tertulis'
  | 'Lisan';

export type RaporWorkflowStatus =
  | 'Dalam Proses'
  | 'Menunggu Pemeriksaan'
  | 'Menunggu Pengesahan'
  | 'Disahkan'
  | 'Terarsip';

export interface UserAccount {
  id: string;
  username: string;
  fullName: string;
  email: string;
  role: UserRole;
  passwordHash: string; // format: pbkdf2$iterations$saltHex$hashHex
  linkedTutorId?: string;
  linkedClassId?: string;
  isActive: boolean;
  failedAttempts: number;
  lockedUntil?: string; // ISO string
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InstitutionProfile {
  id: string;
  name: string;
  npsn: string;
  address: string;
  district: string;
  regency: string;
  province: string;
  postalCode: string;
  phone: string;
  email: string;
  website: string;
  headName: string;
  headNip: string;
  signerTitle: string;
  reportPlace: string;
  reportDate: string;
  logoUrl: string;
  updatedAt: string;
}

export interface AcademicYear {
  id: string;
  yearLabel: string; // e.g. "2026/2027"
  activeSemester: SemesterType;
  isActive: boolean;
  startDate: string;
  endDate: string;
}

export interface Tutor {
  id: string;
  nipNuptk: string;
  fullName: string;
  degree: string;
  gender: 'L' | 'P';
  education: string;
  subjects: string[]; // subject IDs or names
  phone: string;
  email: string;
  address: string;
  status: 'Aktif' | 'Nonaktif';
  photoUrl?: string;
  driveDocUrl?: string;
  createdAt: string;
}

export interface Student {
  id: string;
  nis: string;
  nisn: string;
  nik: string;
  fullName: string;
  gender: 'L' | 'P';
  birthPlace: string;
  birthDate: string;
  religion: string;
  address: string;
  fatherName: string;
  motherName: string;
  guardianName: string;
  parentJob: string;
  parentPhone: string;
  previousSchool: string;
  acceptedDate: string;
  acceptedClass: number;
  gradeLevel: number; // 1..6
  status: StudentStatus;
  photoUrl?: string;
  createdAt: string;
}

export interface Classroom {
  id: string;
  name: string; // e.g. "Kelas 4 Paket A - Melati"
  gradeLevel: number; // 1..6
  fase: FaseCode; // 1-2: A, 3-4: B, 5-6: C
  academicYearId: string;
  homeroomTutorId: string;
  capacity: number;
  notes?: string;
}

export interface ClassMember {
  id: string;
  classId: string;
  studentId: string;
  academicYearId: string;
  joinedAt: string;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  group: 'Kelompok Umum' | 'Pemberdayaan & Keterampilan' | 'Muatan Lokal';
  orderIndex: number;
  isActive: boolean;
}

export interface CurriculumCP {
  id: string;
  fase: FaseCode;
  subjectId: string;
  elementName: string;
  cpDescription: string;
  verificationStatus: 'Terverifikasi' | 'Draf';
  docReference: string;
}

export interface CurriculumTP {
  id: string;
  cpId: string;
  fase: FaseCode;
  subjectId: string;
  code: string;
  description: string;
  gradeLevelTarget: number;
  verificationStatus: 'Terverifikasi' | 'Draf';
}

export interface CurriculumKKTP {
  id: string;
  tpId: string;
  criteria: string;
  minThreshold: number; // e.g. 70
  scaleLabel: string; // e.g. "0-40 Perlu Bimbingan | 41-69 Cukup | 70-85 Baik | 86-100 Sangat Baik"
}

export interface Assessment {
  id: string;
  classId: string;
  subjectId: string;
  tpId: string;
  academicYearId: string;
  semester: SemesterType;
  title: string;
  type: AssessmentType;
  date: string;
  weight: number;
  maxScore: number;
  tutorId: string;
  notes?: string;
}

export interface ScoreEntry {
  id: string;
  assessmentId: string;
  studentId: string;
  score: number;
  updatedBy: string;
  updatedAt: string;
}

export interface ScoreHistory {
  id: string;
  scoreId: string;
  assessmentId: string;
  studentId: string;
  oldScore: number | null;
  newScore: number;
  changedBy: string;
  changedAt: string;
  reason?: string;
}

export interface FinalGradeOverride {
  id: string;
  studentId: string;
  subjectId: string;
  classId: string;
  academicYearId: string;
  semester: SemesterType;
  computedScore: number;
  finalScore: number;
  autoDescription: string;
  manualDescription?: string;
  isManualDescription: boolean;
  updatedBy: string;
  updatedAt: string;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  classId: string;
  academicYearId: string;
  semester: SemesterType;
  present: number;
  sick: number;
  permit: number;
  absent: number;
  updatedBy: string;
  updatedAt: string;
}

export interface ExtracurricularEntry {
  id: string;
  studentId: string;
  classId: string;
  academicYearId: string;
  semester: SemesterType;
  activityName: string;
  predicate: 'A' | 'B' | 'C';
  description: string;
}

export interface HomeroomNote {
  id: string;
  studentId: string;
  classId: string;
  academicYearId: string;
  semester: SemesterType;
  developmentNote: string;
  potentialNote: string;
  characterNote: string;
  parentAdvice: string;
  enrichmentProgram: string;
  mentoringProgram: string;
  updatedBy: string;
  updatedAt: string;
}

export interface RaporStatusRecord {
  id: string;
  studentId: string;
  classId: string;
  academicYearId: string;
  semester: SemesterType;
  status: RaporWorkflowStatus;
  isLocked: boolean;
  submittedBy?: string;
  submittedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  unlockReason?: string;
  driveFileId?: string;
  driveFileUrl?: string;
  archivedAt?: string;
}

export interface PromotionDecision {
  id: string;
  studentId: string;
  classId: string;
  academicYearId: string;
  decision: 'Naik Kelas' | 'Tinggal Kelas' | 'Lulus Paket A' | 'Belum Ditetapkan';
  targetGradeLevel: number;
  decidedBy: string;
  decidedAt: string;
  applied: boolean;
  note?: string;
}

export interface WeightPolicy {
  id: string;
  academicYearId: string;
  formativeWeight: number; // %
  summativeWeight: number; // %
  projectPracticeWeight: number; // %
  kktpThreshold: number; // e.g. 70
  updatedAt: string;
}

export interface RolePermissionMatrix {
  role: UserRole;
  label: string;
  description: string;
  modules: ModuleKey[];
  canEditMaster: boolean;
  canInputScores: boolean;
  canApproveRapor: boolean;
  canUnlockRapor: boolean;
  canManageUsers: boolean;
}

export interface DriveFileIndex {
  id: string;
  folderKey: DriveFolderKey;
  fileName: string;
  mimeType: string;
  driveFileId: string;
  webViewLink: string;
  sizeBytes: number;
  uploadedBy: string;
  uploadedAt: string;
}

export interface ArchiveLogEntry {
  id: string;
  studentId: string;
  classId: string;
  academicYearLabel: string;
  semester: SemesterType;
  fileName: string;
  driveFileId: string;
  driveUrl: string;
  archivedBy: string;
  archivedAt: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string; // WITA formatted or ISO
  actorUsername: string;
  actorRole: UserRole | 'SYSTEM';
  action: string;
  module: string;
  target: string;
  detail: string;
}

export interface SystemSettings {
  mode: 'SIMULASI' | 'PRODUKSI';
  sessionTimeoutMinutes: number;
  maxLoginAttempts: number;
  lockoutMinutes: number;
  spreadsheetId: string;
  spreadsheetUrl: string;
  appsScriptWebAppUrl: string;
  driveRootFolderId: string;
  driveFolderIds: Partial<Record<DriveFolderKey, string>>;
  lastSyncAt: string;
  autoSyncEnabled: boolean;
}

export type DriveFolderKey =
  | '01_Identitas_Lembaga'
  | '02_Logo_dan_Foto_Siswa'
  | '03_Dokumen_Peserta_Didik'
  | '04_Data_Tutor'
  | '05_Berkas_Impor_Ekspor'
  | '06_Arsip_Rapor_PDF'
  | '07_Backup_Database';

export const DRIVE_FOLDERS: { key: DriveFolderKey; title: string; description: string }[] = [
  {
    key: '01_Identitas_Lembaga',
    title: '01 Identitas Lembaga',
    description: 'SK Pendirian, NPSN, dan dokumen legalitas UPTD SPNF SKB Kabupaten Gianyar',
  },
  {
    key: '02_Logo_dan_Foto_Siswa',
    title: '02 Logo & Foto Siswa',
    description: 'Logo resmi lembaga dan pas foto peserta didik Paket A',
  },
  {
    key: '03_Dokumen_Peserta_Didik',
    title: '03 Dokumen Peserta Didik',
    description: 'Akta kelahiran, Kartu Keluarga, ijazah asal, dan surat mutasi siswa',
  },
  {
    key: '04_Data_Tutor',
    title: '04 Data Tutor',
    description: 'SK Penugasan tutor, ijazah pendidik, dan portofolio kompetensi',
  },
  {
    key: '05_Berkas_Impor_Ekspor',
    title: '05 Berkas Impor & Ekspor',
    description: 'Berkas Excel (.xlsx) hasil impor massal dan rekapitulasi laporan',
  },
  {
    key: '06_Arsip_Rapor_PDF',
    title: '06 Arsip Rapor PDF',
    description: 'Arsip rapor digital A4 4 halaman tersusun per Tahun Ajaran dan Semester',
  },
  {
    key: '07_Backup_Database',
    title: '07 Backup Database',
    description: 'Cadangan JSON lengkap seluruh 27 tabel basis data E-Rapor',
  },
];

export const SHEET_NAMES = [
  'USERS',
  'INSTITUTION',
  'ACADEMIC_YEARS',
  'TUTORS',
  'STUDENTS',
  'CLASSROOMS',
  'CLASS_MEMBERS',
  'SUBJECTS',
  'CURRICULUM_CP',
  'CURRICULUM_TP',
  'CURRICULUM_KKTP',
  'ASSESSMENTS',
  'SCORES',
  'SCORE_HISTORY',
  'FINAL_GRADES',
  'ATTENDANCE',
  'EXTRACURRICULARS',
  'HOMEROOM_NOTES',
  'RAPOR_STATUS',
  'PROMOTIONS',
  'WEIGHT_POLICIES',
  'ROLE_PERMISSIONS',
  'DRIVE_INDEX',
  'ARCHIVE_LOG',
  'AUDIT_LOGS',
  'SYNC_META',
  'SETTINGS',
] as const;

export type SheetName = (typeof SHEET_NAMES)[number];

export interface AppDatabase {
  users: UserAccount[];
  institution: InstitutionProfile;
  academicYears: AcademicYear[];
  tutors: Tutor[];
  students: Student[];
  classrooms: Classroom[];
  classMembers: ClassMember[];
  subjects: Subject[];
  curriculumCP: CurriculumCP[];
  curriculumTP: CurriculumTP[];
  curriculumKKTP: CurriculumKKTP[];
  assessments: Assessment[];
  scores: ScoreEntry[];
  scoreHistory: ScoreHistory[];
  finalGrades: FinalGradeOverride[];
  attendance: AttendanceRecord[];
  extracurriculars: ExtracurricularEntry[];
  homeroomNotes: HomeroomNote[];
  raporStatuses: RaporStatusRecord[];
  promotions: PromotionDecision[];
  weightPolicies: WeightPolicy[];
  rolePermissions: RolePermissionMatrix[];
  driveIndex: DriveFileIndex[];
  archiveLogs: ArchiveLogEntry[];
  auditLogs: AuditLogEntry[];
  settings: SystemSettings;
}
