import {
  AppDatabase,
  DRIVE_FOLDERS,
  DriveFolderKey,
  SHEET_NAMES,
  SheetName,
} from '../types';
import { nowIso } from '../utils/wita';

const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';
const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';

interface SheetRowSerializer {
  headers: string[];
  toRows: (db: AppDatabase) => string[][];
  applyRows: (db: AppDatabase, rows: string[][]) => Partial<AppDatabase>;
}

function safeJsonParse<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function rowsToObjects(headers: string[], rows: string[][]): Record<string, string>[] {
  return rows
    .filter((r) => r.some((cell) => cell !== undefined && cell !== ''))
    .map((row) => {
      const obj: Record<string, string> = {};
      headers.forEach((h, i) => {
        obj[h] = row[i] ?? '';
      });
      return obj;
    });
}

export const SHEET_SERIALIZERS: Record<SheetName, SheetRowSerializer> = {
  USERS: {
    headers: [
      'id',
      'username',
      'fullName',
      'email',
      'role',
      'passwordHash',
      'linkedTutorId',
      'linkedClassId',
      'isActive',
      'failedAttempts',
      'lockedUntil',
      'lastLoginAt',
      'createdAt',
      'updatedAt',
    ],
    toRows: (db) =>
      db.users.map((u) => [
        u.id,
        u.username,
        u.fullName,
        u.email,
        u.role,
        u.passwordHash,
        u.linkedTutorId ?? '',
        u.linkedClassId ?? '',
        String(u.isActive),
        String(u.failedAttempts),
        u.lockedUntil ?? '',
        u.lastLoginAt ?? '',
        u.createdAt,
        u.updatedAt,
      ]),
    applyRows: (_db, rows) => {
      const objs = rowsToObjects(SHEET_SERIALIZERS.USERS.headers, rows);
      if (objs.length === 0) return {};
      return {
        users: objs.map((o) => ({
          id: o.id,
          username: o.username,
          fullName: o.fullName,
          email: o.email,
          role: o.role as AppDatabase['users'][number]['role'],
          passwordHash: o.passwordHash,
          linkedTutorId: o.linkedTutorId || undefined,
          linkedClassId: o.linkedClassId || undefined,
          isActive: o.isActive !== 'false',
          failedAttempts: Number(o.failedAttempts || 0),
          lockedUntil: o.lockedUntil || undefined,
          lastLoginAt: o.lastLoginAt || undefined,
          createdAt: o.createdAt || nowIso(),
          updatedAt: o.updatedAt || nowIso(),
        })),
      };
    },
  },
  INSTITUTION: {
    headers: [
      'id',
      'name',
      'npsn',
      'address',
      'district',
      'regency',
      'province',
      'postalCode',
      'phone',
      'email',
      'website',
      'headName',
      'headNip',
      'signerTitle',
      'reportPlace',
      'reportDate',
      'logoUrl',
      'updatedAt',
    ],
    toRows: (db) => {
      const i = db.institution;
      return [
        [
          i.id,
          i.name,
          i.npsn,
          i.address,
          i.district,
          i.regency,
          i.province,
          i.postalCode,
          i.phone,
          i.email,
          i.website,
          i.headName,
          i.headNip,
          i.signerTitle,
          i.reportPlace,
          i.reportDate,
          i.logoUrl,
          i.updatedAt,
        ],
      ];
    },
    applyRows: (_db, rows) => {
      const objs = rowsToObjects(SHEET_SERIALIZERS.INSTITUTION.headers, rows);
      if (objs.length === 0) return {};
      const o = objs[0];
      return {
        institution: {
          id: o.id,
          name: o.name,
          npsn: o.npsn,
          address: o.address,
          district: o.district,
          regency: o.regency,
          province: o.province,
          postalCode: o.postalCode,
          phone: o.phone,
          email: o.email,
          website: o.website,
          headName: o.headName,
          headNip: o.headNip,
          signerTitle: o.signerTitle,
          reportPlace: o.reportPlace,
          reportDate: o.reportDate,
          logoUrl: o.logoUrl || '/assets/aistudio/image_404bbd66.png',
          updatedAt: o.updatedAt || nowIso(),
        },
      };
    },
  },
  ACADEMIC_YEARS: {
    headers: ['id', 'yearLabel', 'activeSemester', 'isActive', 'startDate', 'endDate'],
    toRows: (db) =>
      db.academicYears.map((a) => [
        a.id,
        a.yearLabel,
        a.activeSemester,
        String(a.isActive),
        a.startDate,
        a.endDate,
      ]),
    applyRows: (_db, rows) => {
      const objs = rowsToObjects(SHEET_SERIALIZERS.ACADEMIC_YEARS.headers, rows);
      return {
        academicYears: objs.map((o) => ({
          id: o.id,
          yearLabel: o.yearLabel,
          activeSemester: (o.activeSemester as 'Ganjil' | 'Genap') || 'Ganjil',
          isActive: o.isActive === 'true',
          startDate: o.startDate,
          endDate: o.endDate,
        })),
      };
    },
  },
  TUTORS: {
    headers: [
      'id',
      'nipNuptk',
      'fullName',
      'degree',
      'gender',
      'education',
      'subjectsJson',
      'phone',
      'email',
      'address',
      'status',
      'photoUrl',
      'driveDocUrl',
      'createdAt',
    ],
    toRows: (db) =>
      db.tutors.map((t) => [
        t.id,
        t.nipNuptk,
        t.fullName,
        t.degree,
        t.gender,
        t.education,
        JSON.stringify(t.subjects),
        t.phone,
        t.email,
        t.address,
        t.status,
        t.photoUrl ?? '',
        t.driveDocUrl ?? '',
        t.createdAt,
      ]),
    applyRows: (_db, rows) => {
      const objs = rowsToObjects(SHEET_SERIALIZERS.TUTORS.headers, rows);
      return {
        tutors: objs.map((o) => ({
          id: o.id,
          nipNuptk: o.nipNuptk,
          fullName: o.fullName,
          degree: o.degree,
          gender: (o.gender as 'L' | 'P') || 'L',
          education: o.education,
          subjects: safeJsonParse<string[]>(o.subjectsJson, []),
          phone: o.phone,
          email: o.email,
          address: o.address,
          status: (o.status as 'Aktif' | 'Nonaktif') || 'Aktif',
          photoUrl: o.photoUrl || undefined,
          driveDocUrl: o.driveDocUrl || undefined,
          createdAt: o.createdAt || nowIso(),
        })),
      };
    },
  },
  STUDENTS: {
    headers: [
      'id',
      'nis',
      'nisn',
      'nik',
      'fullName',
      'gender',
      'birthPlace',
      'birthDate',
      'religion',
      'address',
      'fatherName',
      'motherName',
      'guardianName',
      'parentJob',
      'parentPhone',
      'previousSchool',
      'acceptedDate',
      'acceptedClass',
      'gradeLevel',
      'status',
      'photoUrl',
      'createdAt',
    ],
    toRows: (db) =>
      db.students.map((s) => [
        s.id,
        s.nis,
        s.nisn,
        s.nik,
        s.fullName,
        s.gender,
        s.birthPlace,
        s.birthDate,
        s.religion,
        s.address,
        s.fatherName,
        s.motherName,
        s.guardianName,
        s.parentJob,
        s.parentPhone,
        s.previousSchool,
        s.acceptedDate,
        String(s.acceptedClass),
        String(s.gradeLevel),
        s.status,
        s.photoUrl ?? '',
        s.createdAt,
      ]),
    applyRows: (_db, rows) => {
      const objs = rowsToObjects(SHEET_SERIALIZERS.STUDENTS.headers, rows);
      return {
        students: objs.map((o) => ({
          id: o.id,
          nis: o.nis,
          nisn: o.nisn,
          nik: o.nik,
          fullName: o.fullName,
          gender: (o.gender as 'L' | 'P') || 'L',
          birthPlace: o.birthPlace,
          birthDate: o.birthDate,
          religion: o.religion,
          address: o.address,
          fatherName: o.fatherName,
          motherName: o.motherName,
          guardianName: o.guardianName,
          parentJob: o.parentJob,
          parentPhone: o.parentPhone,
          previousSchool: o.previousSchool,
          acceptedDate: o.acceptedDate,
          acceptedClass: Number(o.acceptedClass || 1),
          gradeLevel: Number(o.gradeLevel || 1),
          status: (o.status as AppDatabase['students'][number]['status']) || 'Aktif',
          photoUrl: o.photoUrl || undefined,
          createdAt: o.createdAt || nowIso(),
        })),
      };
    },
  },
  CLASSROOMS: {
    headers: ['id', 'name', 'gradeLevel', 'fase', 'academicYearId', 'homeroomTutorId', 'capacity', 'notes'],
    toRows: (db) =>
      db.classrooms.map((c) => [
        c.id,
        c.name,
        String(c.gradeLevel),
        c.fase,
        c.academicYearId,
        c.homeroomTutorId,
        String(c.capacity),
        c.notes ?? '',
      ]),
    applyRows: (_db, rows) => {
      const objs = rowsToObjects(SHEET_SERIALIZERS.CLASSROOMS.headers, rows);
      return {
        classrooms: objs.map((o) => ({
          id: o.id,
          name: o.name,
          gradeLevel: Number(o.gradeLevel || 1),
          fase: (o.fase as 'A' | 'B' | 'C') || 'A',
          academicYearId: o.academicYearId,
          homeroomTutorId: o.homeroomTutorId,
          capacity: Number(o.capacity || 25),
          notes: o.notes || undefined,
        })),
      };
    },
  },
  CLASS_MEMBERS: {
    headers: ['id', 'classId', 'studentId', 'academicYearId', 'joinedAt'],
    toRows: (db) =>
      db.classMembers.map((m) => [m.id, m.classId, m.studentId, m.academicYearId, m.joinedAt]),
    applyRows: (_db, rows) => ({
      classMembers: rowsToObjects(SHEET_SERIALIZERS.CLASS_MEMBERS.headers, rows).map((o) => ({
        id: o.id,
        classId: o.classId,
        studentId: o.studentId,
        academicYearId: o.academicYearId,
        joinedAt: o.joinedAt,
      })),
    }),
  },
  SUBJECTS: {
    headers: ['id', 'code', 'name', 'group', 'orderIndex', 'isActive'],
    toRows: (db) =>
      db.subjects.map((s) => [s.id, s.code, s.name, s.group, String(s.orderIndex), String(s.isActive)]),
    applyRows: (_db, rows) => ({
      subjects: rowsToObjects(SHEET_SERIALIZERS.SUBJECTS.headers, rows).map((o) => ({
        id: o.id,
        code: o.code,
        name: o.name,
        group: (o.group as AppDatabase['subjects'][number]['group']) || 'Kelompok Umum',
        orderIndex: Number(o.orderIndex || 1),
        isActive: o.isActive !== 'false',
      })),
    }),
  },
  CURRICULUM_CP: {
    headers: ['id', 'fase', 'subjectId', 'elementName', 'cpDescription', 'verificationStatus', 'docReference'],
    toRows: (db) =>
      db.curriculumCP.map((c) => [
        c.id,
        c.fase,
        c.subjectId,
        c.elementName,
        c.cpDescription,
        c.verificationStatus,
        c.docReference,
      ]),
    applyRows: (_db, rows) => ({
      curriculumCP: rowsToObjects(SHEET_SERIALIZERS.CURRICULUM_CP.headers, rows).map((o) => ({
        id: o.id,
        fase: (o.fase as 'A' | 'B' | 'C') || 'A',
        subjectId: o.subjectId,
        elementName: o.elementName,
        cpDescription: o.cpDescription,
        verificationStatus: (o.verificationStatus as 'Terverifikasi' | 'Draf') || 'Terverifikasi',
        docReference: o.docReference,
      })),
    }),
  },
  CURRICULUM_TP: {
    headers: ['id', 'cpId', 'fase', 'subjectId', 'code', 'description', 'gradeLevelTarget', 'verificationStatus'],
    toRows: (db) =>
      db.curriculumTP.map((t) => [
        t.id,
        t.cpId,
        t.fase,
        t.subjectId,
        t.code,
        t.description,
        String(t.gradeLevelTarget),
        t.verificationStatus,
      ]),
    applyRows: (_db, rows) => ({
      curriculumTP: rowsToObjects(SHEET_SERIALIZERS.CURRICULUM_TP.headers, rows).map((o) => ({
        id: o.id,
        cpId: o.cpId,
        fase: (o.fase as 'A' | 'B' | 'C') || 'A',
        subjectId: o.subjectId,
        code: o.code,
        description: o.description,
        gradeLevelTarget: Number(o.gradeLevelTarget || 1),
        verificationStatus: (o.verificationStatus as 'Terverifikasi' | 'Draf') || 'Terverifikasi',
      })),
    }),
  },
  CURRICULUM_KKTP: {
    headers: ['id', 'tpId', 'criteria', 'minThreshold', 'scaleLabel'],
    toRows: (db) =>
      db.curriculumKKTP.map((k) => [k.id, k.tpId, k.criteria, String(k.minThreshold), k.scaleLabel]),
    applyRows: (_db, rows) => ({
      curriculumKKTP: rowsToObjects(SHEET_SERIALIZERS.CURRICULUM_KKTP.headers, rows).map((o) => ({
        id: o.id,
        tpId: o.tpId,
        criteria: o.criteria,
        minThreshold: Number(o.minThreshold || 70),
        scaleLabel: o.scaleLabel,
      })),
    }),
  },
  ASSESSMENTS: {
    headers: [
      'id',
      'classId',
      'subjectId',
      'tpId',
      'academicYearId',
      'semester',
      'title',
      'type',
      'date',
      'weight',
      'maxScore',
      'tutorId',
      'notes',
    ],
    toRows: (db) =>
      db.assessments.map((a) => [
        a.id,
        a.classId,
        a.subjectId,
        a.tpId,
        a.academicYearId,
        a.semester,
        a.title,
        a.type,
        a.date,
        String(a.weight),
        String(a.maxScore),
        a.tutorId,
        a.notes ?? '',
      ]),
    applyRows: (_db, rows) => ({
      assessments: rowsToObjects(SHEET_SERIALIZERS.ASSESSMENTS.headers, rows).map((o) => ({
        id: o.id,
        classId: o.classId,
        subjectId: o.subjectId,
        tpId: o.tpId,
        academicYearId: o.academicYearId,
        semester: (o.semester as 'Ganjil' | 'Genap') || 'Ganjil',
        title: o.title,
        type: (o.type as AppDatabase['assessments'][number]['type']) || 'Formatif',
        date: o.date,
        weight: Number(o.weight || 1),
        maxScore: Number(o.maxScore || 100),
        tutorId: o.tutorId,
        notes: o.notes || undefined,
      })),
    }),
  },
  SCORES: {
    headers: ['id', 'assessmentId', 'studentId', 'score', 'updatedBy', 'updatedAt'],
    toRows: (db) =>
      db.scores.map((s) => [s.id, s.assessmentId, s.studentId, String(s.score), s.updatedBy, s.updatedAt]),
    applyRows: (_db, rows) => ({
      scores: rowsToObjects(SHEET_SERIALIZERS.SCORES.headers, rows).map((o) => ({
        id: o.id,
        assessmentId: o.assessmentId,
        studentId: o.studentId,
        score: Number(o.score || 0),
        updatedBy: o.updatedBy,
        updatedAt: o.updatedAt,
      })),
    }),
  },
  SCORE_HISTORY: {
    headers: ['id', 'scoreId', 'assessmentId', 'studentId', 'oldScore', 'newScore', 'changedBy', 'changedAt', 'reason'],
    toRows: (db) =>
      db.scoreHistory.map((h) => [
        h.id,
        h.scoreId,
        h.assessmentId,
        h.studentId,
        h.oldScore === null ? '' : String(h.oldScore),
        String(h.newScore),
        h.changedBy,
        h.changedAt,
        h.reason ?? '',
      ]),
    applyRows: (_db, rows) => ({
      scoreHistory: rowsToObjects(SHEET_SERIALIZERS.SCORE_HISTORY.headers, rows).map((o) => ({
        id: o.id,
        scoreId: o.scoreId,
        assessmentId: o.assessmentId,
        studentId: o.studentId,
        oldScore: o.oldScore === '' ? null : Number(o.oldScore),
        newScore: Number(o.newScore || 0),
        changedBy: o.changedBy,
        changedAt: o.changedAt,
        reason: o.reason || undefined,
      })),
    }),
  },
  FINAL_GRADES: {
    headers: [
      'id',
      'studentId',
      'subjectId',
      'classId',
      'academicYearId',
      'semester',
      'computedScore',
      'finalScore',
      'autoDescription',
      'manualDescription',
      'isManualDescription',
      'updatedBy',
      'updatedAt',
    ],
    toRows: (db) =>
      db.finalGrades.map((g) => [
        g.id,
        g.studentId,
        g.subjectId,
        g.classId,
        g.academicYearId,
        g.semester,
        String(g.computedScore),
        String(g.finalScore),
        g.autoDescription,
        g.manualDescription ?? '',
        String(g.isManualDescription),
        g.updatedBy,
        g.updatedAt,
      ]),
    applyRows: (_db, rows) => ({
      finalGrades: rowsToObjects(SHEET_SERIALIZERS.FINAL_GRADES.headers, rows).map((o) => ({
        id: o.id,
        studentId: o.studentId,
        subjectId: o.subjectId,
        classId: o.classId,
        academicYearId: o.academicYearId,
        semester: (o.semester as 'Ganjil' | 'Genap') || 'Ganjil',
        computedScore: Number(o.computedScore || 0),
        finalScore: Number(o.finalScore || 0),
        autoDescription: o.autoDescription,
        manualDescription: o.manualDescription || undefined,
        isManualDescription: o.isManualDescription === 'true',
        updatedBy: o.updatedBy,
        updatedAt: o.updatedAt,
      })),
    }),
  },
  ATTENDANCE: {
    headers: ['id', 'studentId', 'classId', 'academicYearId', 'semester', 'present', 'sick', 'permit', 'absent', 'updatedBy', 'updatedAt'],
    toRows: (db) =>
      db.attendance.map((a) => [
        a.id,
        a.studentId,
        a.classId,
        a.academicYearId,
        a.semester,
        String(a.present),
        String(a.sick),
        String(a.permit),
        String(a.absent),
        a.updatedBy,
        a.updatedAt,
      ]),
    applyRows: (_db, rows) => ({
      attendance: rowsToObjects(SHEET_SERIALIZERS.ATTENDANCE.headers, rows).map((o) => ({
        id: o.id,
        studentId: o.studentId,
        classId: o.classId,
        academicYearId: o.academicYearId,
        semester: (o.semester as 'Ganjil' | 'Genap') || 'Ganjil',
        present: Number(o.present || 0),
        sick: Number(o.sick || 0),
        permit: Number(o.permit || 0),
        absent: Number(o.absent || 0),
        updatedBy: o.updatedBy,
        updatedAt: o.updatedAt,
      })),
    }),
  },
  EXTRACURRICULARS: {
    headers: ['id', 'studentId', 'classId', 'academicYearId', 'semester', 'activityName', 'predicate', 'description'],
    toRows: (db) =>
      db.extracurriculars.map((e) => [
        e.id,
        e.studentId,
        e.classId,
        e.academicYearId,
        e.semester,
        e.activityName,
        e.predicate,
        e.description,
      ]),
    applyRows: (_db, rows) => ({
      extracurriculars: rowsToObjects(SHEET_SERIALIZERS.EXTRACURRICULARS.headers, rows).map((o) => ({
        id: o.id,
        studentId: o.studentId,
        classId: o.classId,
        academicYearId: o.academicYearId,
        semester: (o.semester as 'Ganjil' | 'Genap') || 'Ganjil',
        activityName: o.activityName,
        predicate: (o.predicate as 'A' | 'B' | 'C') || 'B',
        description: o.description,
      })),
    }),
  },
  HOMEROOM_NOTES: {
    headers: [
      'id',
      'studentId',
      'classId',
      'academicYearId',
      'semester',
      'developmentNote',
      'potentialNote',
      'characterNote',
      'parentAdvice',
      'enrichmentProgram',
      'mentoringProgram',
      'updatedBy',
      'updatedAt',
    ],
    toRows: (db) =>
      db.homeroomNotes.map((n) => [
        n.id,
        n.studentId,
        n.classId,
        n.academicYearId,
        n.semester,
        n.developmentNote,
        n.potentialNote,
        n.characterNote,
        n.parentAdvice,
        n.enrichmentProgram,
        n.mentoringProgram,
        n.updatedBy,
        n.updatedAt,
      ]),
    applyRows: (_db, rows) => ({
      homeroomNotes: rowsToObjects(SHEET_SERIALIZERS.HOMEROOM_NOTES.headers, rows).map((o) => ({
        id: o.id,
        studentId: o.studentId,
        classId: o.classId,
        academicYearId: o.academicYearId,
        semester: (o.semester as 'Ganjil' | 'Genap') || 'Ganjil',
        developmentNote: o.developmentNote,
        potentialNote: o.potentialNote,
        characterNote: o.characterNote,
        parentAdvice: o.parentAdvice,
        enrichmentProgram: o.enrichmentProgram,
        mentoringProgram: o.mentoringProgram,
        updatedBy: o.updatedBy,
        updatedAt: o.updatedAt,
      })),
    }),
  },
  RAPOR_STATUS: {
    headers: [
      'id',
      'studentId',
      'classId',
      'academicYearId',
      'semester',
      'status',
      'isLocked',
      'submittedBy',
      'submittedAt',
      'approvedBy',
      'approvedAt',
      'unlockReason',
      'driveFileId',
      'driveFileUrl',
      'archivedAt',
    ],
    toRows: (db) =>
      db.raporStatuses.map((r) => [
        r.id,
        r.studentId,
        r.classId,
        r.academicYearId,
        r.semester,
        r.status,
        String(r.isLocked),
        r.submittedBy ?? '',
        r.submittedAt ?? '',
        r.approvedBy ?? '',
        r.approvedAt ?? '',
        r.unlockReason ?? '',
        r.driveFileId ?? '',
        r.driveFileUrl ?? '',
        r.archivedAt ?? '',
      ]),
    applyRows: (_db, rows) => ({
      raporStatuses: rowsToObjects(SHEET_SERIALIZERS.RAPOR_STATUS.headers, rows).map((o) => ({
        id: o.id,
        studentId: o.studentId,
        classId: o.classId,
        academicYearId: o.academicYearId,
        semester: (o.semester as 'Ganjil' | 'Genap') || 'Ganjil',
        status: (o.status as AppDatabase['raporStatuses'][number]['status']) || 'Dalam Proses',
        isLocked: o.isLocked === 'true',
        submittedBy: o.submittedBy || undefined,
        submittedAt: o.submittedAt || undefined,
        approvedBy: o.approvedBy || undefined,
        approvedAt: o.approvedAt || undefined,
        unlockReason: o.unlockReason || undefined,
        driveFileId: o.driveFileId || undefined,
        driveFileUrl: o.driveFileUrl || undefined,
        archivedAt: o.archivedAt || undefined,
      })),
    }),
  },
  PROMOTIONS: {
    headers: [
      'id',
      'studentId',
      'classId',
      'academicYearId',
      'decision',
      'targetGradeLevel',
      'decidedBy',
      'decidedAt',
      'applied',
      'note',
    ],
    toRows: (db) =>
      db.promotions.map((p) => [
        p.id,
        p.studentId,
        p.classId,
        p.academicYearId,
        p.decision,
        String(p.targetGradeLevel),
        p.decidedBy,
        p.decidedAt,
        String(p.applied),
        p.note ?? '',
      ]),
    applyRows: (_db, rows) => ({
      promotions: rowsToObjects(SHEET_SERIALIZERS.PROMOTIONS.headers, rows).map((o) => ({
        id: o.id,
        studentId: o.studentId,
        classId: o.classId,
        academicYearId: o.academicYearId,
        decision: (o.decision as AppDatabase['promotions'][number]['decision']) || 'Belum Ditetapkan',
        targetGradeLevel: Number(o.targetGradeLevel || 1),
        decidedBy: o.decidedBy,
        decidedAt: o.decidedAt,
        applied: o.applied === 'true',
        note: o.note || undefined,
      })),
    }),
  },
  WEIGHT_POLICIES: {
    headers: [
      'id',
      'academicYearId',
      'formativeWeight',
      'summativeWeight',
      'projectPracticeWeight',
      'kktpThreshold',
      'updatedAt',
    ],
    toRows: (db) =>
      db.weightPolicies.map((w) => [
        w.id,
        w.academicYearId,
        String(w.formativeWeight),
        String(w.summativeWeight),
        String(w.projectPracticeWeight),
        String(w.kktpThreshold),
        w.updatedAt,
      ]),
    applyRows: (_db, rows) => ({
      weightPolicies: rowsToObjects(SHEET_SERIALIZERS.WEIGHT_POLICIES.headers, rows).map((o) => ({
        id: o.id,
        academicYearId: o.academicYearId,
        formativeWeight: Number(o.formativeWeight || 40),
        summativeWeight: Number(o.summativeWeight || 40),
        projectPracticeWeight: Number(o.projectPracticeWeight || 20),
        kktpThreshold: Number(o.kktpThreshold || 70),
        updatedAt: o.updatedAt,
      })),
    }),
  },
  ROLE_PERMISSIONS: {
    headers: [
      'role',
      'label',
      'description',
      'modulesJson',
      'canEditMaster',
      'canInputScores',
      'canApproveRapor',
      'canUnlockRapor',
      'canManageUsers',
    ],
    toRows: (db) =>
      db.rolePermissions.map((rp) => [
        rp.role,
        rp.label,
        rp.description,
        JSON.stringify(rp.modules),
        String(rp.canEditMaster),
        String(rp.canInputScores),
        String(rp.canApproveRapor),
        String(rp.canUnlockRapor),
        String(rp.canManageUsers),
      ]),
    applyRows: (_db, rows) => {
      const objs = rowsToObjects(SHEET_SERIALIZERS.ROLE_PERMISSIONS.headers, rows);
      if (objs.length === 0) return {};
      return {
        rolePermissions: objs.map((o) => ({
          role: o.role as AppDatabase['rolePermissions'][number]['role'],
          label: o.label,
          description: o.description,
          modules: safeJsonParse(o.modulesJson, []),
          canEditMaster: o.canEditMaster === 'true',
          canInputScores: o.canInputScores === 'true',
          canApproveRapor: o.canApproveRapor === 'true',
          canUnlockRapor: o.canUnlockRapor === 'true',
          canManageUsers: o.canManageUsers === 'true',
        })),
      };
    },
  },
  DRIVE_INDEX: {
    headers: ['id', 'folderKey', 'fileName', 'mimeType', 'driveFileId', 'webViewLink', 'sizeBytes', 'uploadedBy', 'uploadedAt'],
    toRows: (db) =>
      db.driveIndex.map((d) => [
        d.id,
        d.folderKey,
        d.fileName,
        d.mimeType,
        d.driveFileId,
        d.webViewLink,
        String(d.sizeBytes),
        d.uploadedBy,
        d.uploadedAt,
      ]),
    applyRows: (_db, rows) => ({
      driveIndex: rowsToObjects(SHEET_SERIALIZERS.DRIVE_INDEX.headers, rows).map((o) => ({
        id: o.id,
        folderKey: o.folderKey as DriveFolderKey,
        fileName: o.fileName,
        mimeType: o.mimeType,
        driveFileId: o.driveFileId,
        webViewLink: o.webViewLink,
        sizeBytes: Number(o.sizeBytes || 0),
        uploadedBy: o.uploadedBy,
        uploadedAt: o.uploadedAt,
      })),
    }),
  },
  ARCHIVE_LOG: {
    headers: ['id', 'studentId', 'classId', 'academicYearLabel', 'semester', 'fileName', 'driveFileId', 'driveUrl', 'archivedBy', 'archivedAt'],
    toRows: (db) =>
      db.archiveLogs.map((a) => [
        a.id,
        a.studentId,
        a.classId,
        a.academicYearLabel,
        a.semester,
        a.fileName,
        a.driveFileId,
        a.driveUrl,
        a.archivedBy,
        a.archivedAt,
      ]),
    applyRows: (_db, rows) => ({
      archiveLogs: rowsToObjects(SHEET_SERIALIZERS.ARCHIVE_LOG.headers, rows).map((o) => ({
        id: o.id,
        studentId: o.studentId,
        classId: o.classId,
        academicYearLabel: o.academicYearLabel,
        semester: (o.semester as 'Ganjil' | 'Genap') || 'Ganjil',
        fileName: o.fileName,
        driveFileId: o.driveFileId,
        driveUrl: o.driveUrl,
        archivedBy: o.archivedBy,
        archivedAt: o.archivedAt,
      })),
    }),
  },
  AUDIT_LOGS: {
    headers: ['id', 'timestamp', 'actorUsername', 'actorRole', 'action', 'module', 'target', 'detail'],
    toRows: (db) =>
      db.auditLogs.map((l) => [l.id, l.timestamp, l.actorUsername, l.actorRole, l.action, l.module, l.target, l.detail]),
    applyRows: (_db, rows) => ({
      auditLogs: rowsToObjects(SHEET_SERIALIZERS.AUDIT_LOGS.headers, rows).map((o) => ({
        id: o.id,
        timestamp: o.timestamp,
        actorUsername: o.actorUsername,
        actorRole: (o.actorRole as AppDatabase['auditLogs'][number]['actorRole']) || 'SYSTEM',
        action: o.action,
        module: o.module,
        target: o.target,
        detail: o.detail,
      })),
    }),
  },
  SYNC_META: {
    headers: ['key', 'value', 'updatedAt'],
    toRows: (db) => [
      ['TOTAL_SHEETS', String(SHEET_NAMES.length), nowIso()],
      ['LAST_SYNC_AT', db.settings.lastSyncAt || nowIso(), nowIso()],
      ['SPREADSHEET_ID', db.settings.spreadsheetId || '', nowIso()],
      ['DRIVE_ROOT_FOLDER_ID', db.settings.driveRootFolderId || '', nowIso()],
      ['TIMEZONE', 'Asia/Makassar (WITA)', nowIso()],
    ],
    applyRows: () => ({}),
  },
  SETTINGS: {
    headers: ['key', 'valueJson'],
    toRows: (db) => [
      ['mode', db.settings.mode],
      ['sessionTimeoutMinutes', String(db.settings.sessionTimeoutMinutes)],
      ['maxLoginAttempts', String(db.settings.maxLoginAttempts)],
      ['lockoutMinutes', String(db.settings.lockoutMinutes)],
      ['spreadsheetId', db.settings.spreadsheetId],
      ['spreadsheetUrl', db.settings.spreadsheetUrl],
      ['appsScriptWebAppUrl', db.settings.appsScriptWebAppUrl],
      ['driveRootFolderId', db.settings.driveRootFolderId],
      ['driveFolderIds', JSON.stringify(db.settings.driveFolderIds)],
      ['lastSyncAt', db.settings.lastSyncAt],
      ['autoSyncEnabled', String(db.settings.autoSyncEnabled)],
    ],
    applyRows: (db, rows) => {
      const map: Record<string, string> = {};
      rows.forEach((r) => {
        if (r[0]) map[r[0]] = r[1] ?? '';
      });
      if (Object.keys(map).length === 0) return {};
      return {
        settings: {
          ...db.settings,
          mode: (map.mode as 'SIMULASI' | 'PRODUKSI') || db.settings.mode,
          sessionTimeoutMinutes: Number(map.sessionTimeoutMinutes || db.settings.sessionTimeoutMinutes),
          maxLoginAttempts: Number(map.maxLoginAttempts || db.settings.maxLoginAttempts),
          lockoutMinutes: Number(map.lockoutMinutes || db.settings.lockoutMinutes),
          spreadsheetId: map.spreadsheetId || db.settings.spreadsheetId,
          spreadsheetUrl: map.spreadsheetUrl || db.settings.spreadsheetUrl,
          appsScriptWebAppUrl: map.appsScriptWebAppUrl ?? db.settings.appsScriptWebAppUrl,
          driveRootFolderId: map.driveRootFolderId || db.settings.driveRootFolderId,
          driveFolderIds: safeJsonParse(map.driveFolderIds, db.settings.driveFolderIds),
          lastSyncAt: map.lastSyncAt || db.settings.lastSyncAt,
          autoSyncEnabled: map.autoSyncEnabled !== 'false',
        },
      };
    },
  },
};

async function googleFetch(url: string, accessToken: string, init?: RequestInit) {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google API Error (${res.status}): ${errText}`);
  }
  return res.json();
}

export async function createStructuredSpreadsheet(
  accessToken: string,
  title = 'DB_ERAPOR_PAKET_A_SKB_GIANYAR_2026_2027'
): Promise<{ spreadsheetId: string; spreadsheetUrl: string }> {
  const body = {
    properties: {
      title,
      locale: 'id_ID',
      timeZone: 'Asia/Makassar',
    },
    sheets: SHEET_NAMES.map((sheetName) => ({
      properties: {
        title: sheetName,
        gridProperties: {
          frozenRowCount: 1,
        },
      },
    })),
  };

  const created = await googleFetch(SHEETS_API, accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl: created.spreadsheetUrl,
  };
}

export async function ensure27SheetsExist(
  accessToken: string,
  spreadsheetId: string
): Promise<{ title: string; existingSheets: string[] }> {
  const meta = await googleFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}?fields=properties.title,sheets.properties.title`,
    accessToken
  );
  const existingTitles: string[] = (meta.sheets ?? []).map(
    (s: { properties: { title: string } }) => s.properties.title
  );

  const missing = SHEET_NAMES.filter((name) => !existingTitles.includes(name));
  if (missing.length > 0) {
    await googleFetch(`${SHEETS_API}/${encodeURIComponent(spreadsheetId)}:batchUpdate`, accessToken, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requests: missing.map((title) => ({
          addSheet: {
            properties: {
              title,
              gridProperties: { frozenRowCount: 1 },
            },
          },
        })),
      }),
    });
  }

  return {
    title: meta.properties?.title ?? spreadsheetId,
    existingSheets: [...existingTitles, ...missing],
  };
}

export async function pushSheetsToGoogle(
  accessToken: string,
  spreadsheetId: string,
  db: AppDatabase,
  targetSheets: readonly SheetName[] = SHEET_NAMES
): Promise<void> {
  await ensure27SheetsExist(accessToken, spreadsheetId);

  // Clear targeted sheet ranges first so deleted rows don't linger
  await googleFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values:batchClear`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ranges: targetSheets.map((s) => `${s}!A1:Z5000`),
      }),
    }
  );

  const data = targetSheets.map((sheetName) => {
    const serializer = SHEET_SERIALIZERS[sheetName];
    const rows = serializer.toRows(db);
    return {
      range: `${sheetName}!A1`,
      majorDimension: 'ROWS',
      values: [serializer.headers, ...rows],
    };
  });

  await googleFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        valueInputOption: 'RAW',
        data,
      }),
    }
  );
}

export async function pullSheetsFromGoogle(
  accessToken: string,
  spreadsheetId: string,
  currentDb: AppDatabase
): Promise<AppDatabase> {
  await ensure27SheetsExist(accessToken, spreadsheetId);
  const rangesParam = SHEET_NAMES.map((s) => `ranges=${encodeURIComponent(`${s}!A1:Z5000`)}`).join('&');
  const res = await googleFetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values:batchGet?${rangesParam}`,
    accessToken
  );

  let nextDb: AppDatabase = { ...currentDb };
  const valueRanges: { range: string; values?: string[][] }[] = res.valueRanges ?? [];

  SHEET_NAMES.forEach((sheetName, idx) => {
    const vr = valueRanges[idx];
    const values = vr?.values ?? [];
    if (values.length <= 1) return; // header only or empty
    const dataRows = values.slice(1);
    const patch = SHEET_SERIALIZERS[sheetName].applyRows(nextDb, dataRows);
    nextDb = { ...nextDb, ...patch };
  });

  nextDb.settings = {
    ...nextDb.settings,
    spreadsheetId,
    spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
    lastSyncAt: nowIso(),
  };

  return nextDb;
}

export async function listUserSpreadsheets(
  accessToken: string
): Promise<{ id: string; name: string; modifiedTime: string }[]> {
  const q = encodeURIComponent("mimeType='application/vnd.google-apps.spreadsheet' and trashed=false");
  const res = await googleFetch(
    `${DRIVE_API}/files?q=${q}&fields=files(id,name,modifiedTime)&orderBy=modifiedTime desc&pageSize=25`,
    accessToken
  );
  return res.files ?? [];
}

async function findOrCreateDriveFolder(
  accessToken: string,
  folderName: string,
  parentId?: string
): Promise<string> {
  const safeName = folderName.replace(/'/g, "\\'");
  const parentClause = parentId ? ` and '${parentId}' in parents` : ` and 'root' in parents`;
  const q = encodeURIComponent(
    `mimeType='application/vnd.google-apps.folder' and name='${safeName}'${parentClause} and trashed=false`
  );
  const existing = await googleFetch(
    `${DRIVE_API}/files?q=${q}&fields=files(id,name)`,
    accessToken
  );
  if (existing.files && existing.files.length > 0) {
    return existing.files[0].id;
  }

  const created = await googleFetch(`${DRIVE_API}/files`, accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: folderName,
      mimeType: 'application/vnd.google-apps.folder',
      ...(parentId ? { parents: [parentId] } : {}),
    }),
  });
  return created.id;
}

export async function ensure7DriveFolders(
  accessToken: string,
  existingRootId?: string
): Promise<{
  rootFolderId: string;
  folderIds: Record<DriveFolderKey, string>;
}> {
  const rootFolderId =
    existingRootId || (await findOrCreateDriveFolder(accessToken, 'E-RAPOR SKB GIANYAR'));

  const folderIds = {} as Record<DriveFolderKey, string>;
  for (const folder of DRIVE_FOLDERS) {
    folderIds[folder.key] = await findOrCreateDriveFolder(accessToken, folder.key, rootFolderId);
  }

  return { rootFolderId, folderIds };
}

export async function ensureNestedRaporFolder(
  accessToken: string,
  raporBaseFolderId: string,
  academicYearLabel: string,
  semester: string
): Promise<string> {
  const safeYear = academicYearLabel.replace(/\//g, '-');
  const yearFolderId = await findOrCreateDriveFolder(accessToken, `TA_${safeYear}`, raporBaseFolderId);
  const semFolderId = await findOrCreateDriveFolder(accessToken, `Semester_${semester}`, yearFolderId);
  return semFolderId;
}

export async function listDriveFolderFiles(
  accessToken: string,
  folderId: string
): Promise<
  {
    id: string;
    name: string;
    mimeType: string;
    size?: string;
    modifiedTime: string;
    webViewLink: string;
  }[]
> {
  const q = encodeURIComponent(`'${folderId}' in parents and trashed=false`);
  const res = await googleFetch(
    `${DRIVE_API}/files?q=${q}&fields=files(id,name,mimeType,size,modifiedTime,webViewLink)&orderBy=modifiedTime desc&pageSize=100`,
    accessToken
  );
  return res.files ?? [];
}

export async function uploadFileToDriveFolder(
  accessToken: string,
  folderId: string,
  fileName: string,
  blob: Blob
): Promise<{ id: string; name: string; webViewLink: string; size: number }> {
  const metadata = {
    name: fileName,
    parents: [folderId],
  };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', blob, fileName);

  const res = await fetch(
    `${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id,name,webViewLink,size`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: form,
    }
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Upload Drive gagal (${res.status}): ${errText}`);
  }
  const json = await res.json();
  return {
    id: json.id,
    name: json.name,
    webViewLink: json.webViewLink || `https://drive.google.com/file/d/${json.id}/view`,
    size: Number(json.size || blob.size),
  };
}

export async function deleteDriveFile(accessToken: string, fileId: string): Promise<void> {
  const res = await fetch(`${DRIVE_API}/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (!res.ok && res.status !== 204) {
    const errText = await res.text();
    throw new Error(`Gagal menghapus berkas Drive (${res.status}): ${errText}`);
  }
}

export async function downloadDriveFileText(accessToken: string, fileId: string): Promise<string> {
  const res = await fetch(`${DRIVE_API}/files/${encodeURIComponent(fileId)}?alt=media`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (!res.ok) {
    throw new Error(`Gagal mengunduh berkas Drive (${res.status})`);
  }
  return res.text();
}

export async function syncViaAppsScriptWebApp(
  webAppUrl: string,
  action: 'ping' | 'pushAll' | 'pullAll',
  payload?: unknown
): Promise<Record<string, unknown>> {
  const res = await fetch(webAppUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, payload }),
  });
  if (!res.ok) {
    throw new Error(`Apps Script Web App HTTP ${res.status}`);
  }
  return res.json();
}
