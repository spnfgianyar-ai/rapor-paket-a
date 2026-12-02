import React, { useMemo, useState } from 'react';
import { CheckCircle2, Download, GraduationCap } from 'lucide-react';
import {
  AppDatabase,
  PromotionDecision,
  UserAccount,
} from '../types';
import { computeStudentSubjectGrade } from '../services/gradingEngine';
import { exportGradeRecapXlsx, triggerBlobDownload } from '../services/excelService';
import { createId, nowIso } from '../utils/wita';

interface PromotionsViewProps {
  db: AppDatabase;
  currentUser: UserAccount;
  canDecide: boolean;
  onSavePromotion: (decision: PromotionDecision) => void;
  onApplyPromotionsToStudents: (classId: string) => void;
}

export const PromotionsView: React.FC<PromotionsViewProps> = ({
  db,
  currentUser,
  canDecide,
  onSavePromotion,
  onApplyPromotionsToStudents,
}) => {
  const [tab, setTab] = useState<'promotions' | 'recap' | 'incomplete'>('promotions');
  const activeAy = db.academicYears.find((a) => a.isActive) ?? db.academicYears[0];
  const weightPolicy =
    db.weightPolicies.find((w) => activeAy && w.academicYearId === activeAy.id) ??
    db.weightPolicies[0];

  const [selectedClassId, setSelectedClassId] = useState(db.classrooms[0]?.id ?? '');
  const selectedClass = db.classrooms.find((c) => c.id === selectedClassId) ?? db.classrooms[0];
  const [notice, setNotice] = useState<string | null>(null);

  const classStudents = useMemo(() => {
    if (!selectedClass) return [];
    const ids = db.classMembers
      .filter((m) => m.classId === selectedClass.id)
      .map((m) => m.studentId);
    return db.students.filter((s) => ids.includes(s.id));
  }, [selectedClass, db.classMembers, db.students]);

  const activeSubjects = useMemo(
    () => db.subjects.filter((s) => s.isActive).sort((a, b) => a.orderIndex - b.orderIndex),
    [db.subjects]
  );

  const getScore = (studentId: string, subjectId: string): number | null => {
    if (!selectedClass || !activeAy || !weightPolicy) return null;
    const subj = activeSubjects.find((s) => s.id === subjectId);
    if (!subj) return null;
    return computeStudentSubjectGrade({
      studentId,
      classId: selectedClass.id,
      subject: subj,
      academicYearId: activeAy.id,
      semester: activeAy.activeSemester,
      assessments: db.assessments,
      scores: db.scores,
      curriculumTP: db.curriculumTP,
      weightPolicy,
      overrides: db.finalGrades,
    }).finalScore;
  };

  const incompleteMonitor = useMemo(() => {
    return classStudents.map((st) => {
      const missing = activeSubjects.filter((subj) => getScore(st.id, subj.id) === null);
      return {
        student: st,
        missingSubjects: missing,
      };
    });
  }, [classStudents, activeSubjects, db.scores, db.assessments]);

  const handleExportRecap = () => {
    if (!selectedClass) return;
    const blob = exportGradeRecapXlsx({
      classroom: selectedClass,
      students: classStudents,
      subjects: activeSubjects,
      getScore,
      attendance: db.attendance,
    });
    const safeClass = selectedClass.name.replace(/[^a-zA-Z0-9_-]+/g, '_');
    triggerBlobDownload(blob, `Rekap_Nilai_${safeClass}.xlsx`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Kenaikan Kelas, Kelulusan & Rekapitulasi Laporan
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Penetapan keputusan naik kelas atau lulus Paket A, pemantauan nilai yang belum
            lengkap, dan ekspor laporan rekapitulasi kelas ke Excel.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setTab('promotions')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
              tab === 'promotions' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Kenaikan & Kelulusan
          </button>
          <button
            type="button"
            onClick={() => setTab('recap')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
              tab === 'recap' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Rekap Nilai & Kehadiran
          </button>
          <button
            type="button"
            onClick={() => setTab('incomplete')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
              tab === 'incomplete' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Pantauan Nilai Kosong
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-medium text-teal-900">
          {notice}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-3">
          <label className="text-xs font-semibold text-slate-600">Rombongan Belajar:</label>
          <select
            value={selectedClass?.id ?? ''}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium"
          >
            {db.classrooms.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} (Kelas {c.gradeLevel})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!selectedClass}
            onClick={handleExportRecap}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Ekspor Rekap Excel</span>
          </button>

          {tab === 'promotions' && canDecide && selectedClass && (
            <button
              type="button"
              onClick={() => {
                onApplyPromotionsToStudents(selectedClass.id);
                setNotice(
                  'Keputusan kenaikan kelas / kelulusan berhasil diterapkan ke profil tingkat & status siswa.'
                );
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f5257] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c4145]"
            >
              <GraduationCap className="h-3.5 w-3.5" />
              <span>Terapkan ke Status Siswa</span>
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: KENAIKAN & KELULUSAN */}
      {tab === 'promotions' && selectedClass && activeAy && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-5 py-3">Peserta Didik</th>
                  <th className="px-4 py-3">Tingkat Saat Ini</th>
                  <th className="px-4 py-3">Keputusan Akademik</th>
                  <th className="px-4 py-3">Target Tingkat</th>
                  <th className="px-4 py-3">Status Penerapan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {classStudents.map((st) => {
                  const existing = db.promotions.find(
                    (p) =>
                      p.studentId === st.id &&
                      p.classId === selectedClass.id &&
                      p.academicYearId === activeAy.id
                  );
                  const currentDecision = existing?.decision ?? 'Belum Ditetapkan';
                  const defaultTarget = st.gradeLevel >= 6 ? 6 : st.gradeLevel + 1;

                  return (
                    <tr key={st.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900">{st.fullName}</p>
                        <p className="font-mono text-xs text-slate-500 tabular-nums">
                          NIS {st.nis} · Status: {st.status}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700">
                        Kelas {st.gradeLevel} (Fase {selectedClass.fase})
                      </td>
                      <td className="px-4 py-3.5">
                        <select
                          disabled={!canDecide}
                          value={currentDecision}
                          onChange={(e) => {
                            const val = e.target.value as PromotionDecision['decision'];
                            onSavePromotion({
                              id: existing?.id ?? createId('prm'),
                              studentId: st.id,
                              classId: selectedClass.id,
                              academicYearId: activeAy.id,
                              decision: val,
                              targetGradeLevel:
                                val === 'Tinggal Kelas'
                                  ? st.gradeLevel
                                  : val === 'Lulus Paket A'
                                    ? 6
                                    : defaultTarget,
                              decidedBy: currentUser.username,
                              decidedAt: nowIso(),
                              applied: false,
                            });
                          }}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium"
                        >
                          <option value="Belum Ditetapkan">Belum Ditetapkan</option>
                          {st.gradeLevel < 6 && (
                            <option value="Naik Kelas">Naik Kelas ({defaultTarget})</option>
                          )}
                          <option value="Tinggal Kelas">Tinggal Kelas ({st.gradeLevel})</option>
                          {st.gradeLevel === 6 && (
                            <option value="Lulus Paket A">Lulus Paket A</option>
                          )}
                        </select>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-700 tabular-nums">
                        {currentDecision === 'Lulus Paket A'
                          ? 'Lulus (Tamat Paket A)'
                          : `Kelas ${existing?.targetGradeLevel ?? defaultTarget}`}
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        {existing?.applied ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Diterapkan
                          </span>
                        ) : (
                          <span className="text-slate-500">Menunggu penerapan</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: REKAP NILAI & KEHADIRAN */}
      {tab === 'recap' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3 min-w-[180px]">Peserta Didik</th>
                  {activeSubjects.map((s) => (
                    <th key={s.id} className="px-2.5 py-3 text-center">
                      {s.code}
                    </th>
                  ))}
                  <th className="px-3 py-3 text-right">Rata2</th>
                  <th className="px-3 py-3 text-right">H/S/I/A</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {classStudents.map((st) => {
                  const scoresArr = activeSubjects
                    .map((s) => getScore(st.id, s.id))
                    .filter((v): v is number => v !== null);
                  const avg =
                    scoresArr.length > 0
                      ? (scoresArr.reduce((a, b) => a + b, 0) / scoresArr.length).toFixed(1)
                      : '-';
                  const att = db.attendance.find(
                    (a) => a.studentId === st.id && a.classId === selectedClass?.id
                  );
                  return (
                    <tr key={st.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-900">{st.fullName}</td>
                      {activeSubjects.map((s) => {
                        const val = getScore(st.id, s.id);
                        return (
                          <td
                            key={s.id}
                            className="px-2.5 py-3 text-center font-mono text-slate-700 tabular-nums"
                          >
                            {val ?? '-'}
                          </td>
                        );
                      })}
                      <td className="px-3 py-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                        {avg}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                        {att ? `${att.present}/${att.sick}/${att.permit}/${att.absent}` : '0/0/0/0'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: PANTAUAN NILAI KOSONG */}
      {tab === 'incomplete' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="divide-y divide-slate-200">
            {incompleteMonitor.map(({ student, missingSubjects }) => (
              <div key={student.id} className="flex flex-col justify-between gap-2 px-5 py-4 sm:flex-row sm:items-center">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{student.fullName}</p>
                  <p className="font-mono text-xs text-slate-500 tabular-nums">
                    NIS {student.nis}
                  </p>
                </div>
                <div className="text-xs">
                  {missingSubjects.length === 0 ? (
                    <span className="font-semibold text-emerald-700">
                      Semua mata pelajaran sudah memiliki nilai
                    </span>
                  ) : (
                    <span className="text-amber-800">
                      Belum ada nilai ({missingSubjects.length} mapel):{' '}
                      <span className="font-medium">
                        {missingSubjects.map((m) => m.code).join(', ')}
                      </span>
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
