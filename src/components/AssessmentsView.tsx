import React, { useMemo, useState } from 'react';
import { History, Lock, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import {
  AcademicYear,
  Assessment,
  AssessmentType,
  ClassMember,
  Classroom,
  CurriculumTP,
  FinalGradeOverride,
  RaporStatusRecord,
  ScoreEntry,
  ScoreHistory,
  Student,
  Subject,
  Tutor,
  WeightPolicy,
} from '../types';
import { computeStudentSubjectGrade } from '../services/gradingEngine';
import { createId, formatWitaDateTime, nowIso, todayWitaDateInput } from '../utils/wita';

const ASSESSMENT_TYPES: AssessmentType[] = [
  'Diagnostik',
  'Formatif',
  'Sumatif',
  'Praktik',
  'Proyek',
  'Portofolio',
  'Tertulis',
  'Lisan',
];

interface AssessmentsViewProps {
  activeAcademicYear: AcademicYear;
  classrooms: Classroom[];
  classMembers: ClassMember[];
  students: Student[];
  subjects: Subject[];
  tutors: Tutor[];
  curriculumTP: CurriculumTP[];
  assessments: Assessment[];
  scores: ScoreEntry[];
  scoreHistory: ScoreHistory[];
  finalGrades: FinalGradeOverride[];
  weightPolicy: WeightPolicy;
  raporStatuses: RaporStatusRecord[];
  currentUsername: string;
  canEdit: boolean;
  onAddAssessment: (a: Assessment) => void;
  onDeleteAssessment: (id: string) => void;
  onUpsertScoresBulk: (entries: { assessmentId: string; studentId: string; score: number }[]) => void;
  onSaveWeightPolicy: (policy: WeightPolicy) => void;
  onSaveFinalGradeOverride: (override: FinalGradeOverride) => void;
  onDeleteFinalGradeOverride: (id: string) => void;
}

export const AssessmentsView: React.FC<AssessmentsViewProps> = ({
  activeAcademicYear,
  classrooms,
  classMembers,
  students,
  subjects,
  tutors,
  curriculumTP,
  assessments,
  scores,
  scoreHistory,
  finalGrades,
  weightPolicy,
  raporStatuses,
  currentUsername,
  canEdit,
  onAddAssessment,
  onDeleteAssessment,
  onUpsertScoresBulk,
  onSaveWeightPolicy,
  onSaveFinalGradeOverride,
  onDeleteFinalGradeOverride,
}) => {
  const [tab, setTab] = useState<'instruments' | 'matrix' | 'final'>('matrix');
  const [selectedClassId, setSelectedClassId] = useState(classrooms[0]?.id ?? '');
  const [selectedSubjectId, setSelectedSubjectId] = useState(subjects[2]?.id ?? subjects[0]?.id ?? '');

  // New assessment form
  const [asmTitle, setAsmTitle] = useState('');
  const [asmType, setAsmType] = useState<AssessmentType>('Formatif');
  const [asmTpId, setAsmTpId] = useState('');
  const [asmDate, setAsmDate] = useState(todayWitaDateInput());
  const [asmMaxScore, setAsmMaxScore] = useState(100);

  // Matrix draft scores: key = `${assessmentId}__${studentId}`
  const [draftScores, setDraftScores] = useState<Record<string, string>>({});
  const [showHistory, setShowHistory] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Weight policy draft
  const [wFormative, setWFormative] = useState(weightPolicy.formativeWeight);
  const [wSummative, setWSummative] = useState(weightPolicy.summativeWeight);
  const [wProject, setWProject] = useState(weightPolicy.projectPracticeWeight);
  const [wThreshold, setWThreshold] = useState(weightPolicy.kktpThreshold);

  // Manual description editing state per student
  const [editingDescStudentId, setEditingDescStudentId] = useState<string | null>(null);
  const [descDraft, setDescDraft] = useState('');
  const [scoreOverrideDraft, setScoreOverrideDraft] = useState('');

  const selectedClass = classrooms.find((c) => c.id === selectedClassId) ?? classrooms[0];
  const selectedSubject = subjects.find((s) => s.id === selectedSubjectId) ?? subjects[0];

  const classStudents = useMemo(() => {
    if (!selectedClass) return [];
    const memberIds = classMembers
      .filter((m) => m.classId === selectedClass.id)
      .map((m) => m.studentId);
    return students.filter((s) => memberIds.includes(s.id));
  }, [selectedClass, classMembers, students]);

  const classAssessments = useMemo(() => {
    if (!selectedClass || !selectedSubject) return [];
    return assessments.filter(
      (a) =>
        a.classId === selectedClass.id &&
        a.subjectId === selectedSubject.id &&
        a.academicYearId === activeAcademicYear.id &&
        a.semester === activeAcademicYear.activeSemester
    );
  }, [assessments, selectedClass, selectedSubject, activeAcademicYear]);

  const relevantTPs = useMemo(() => {
    if (!selectedClass || !selectedSubject) return [];
    return curriculumTP.filter(
      (tp) => tp.fase === selectedClass.fase && tp.subjectId === selectedSubject.id
    );
  }, [curriculumTP, selectedClass, selectedSubject]);

  const isStudentLocked = (studentId: string) => {
    if (!selectedClass) return false;
    const rec = raporStatuses.find(
      (r) =>
        r.studentId === studentId &&
        r.classId === selectedClass.id &&
        r.academicYearId === activeAcademicYear.id &&
        r.semester === activeAcademicYear.activeSemester
    );
    return Boolean(rec?.isLocked);
  };

  const handleCreateAssessment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !selectedClass || !selectedSubject || !asmTitle.trim()) return;
    onAddAssessment({
      id: createId('asm'),
      classId: selectedClass.id,
      subjectId: selectedSubject.id,
      tpId: asmTpId || relevantTPs[0]?.id || '',
      academicYearId: activeAcademicYear.id,
      semester: activeAcademicYear.activeSemester,
      title: asmTitle.trim(),
      type: asmType,
      date: asmDate,
      weight: 1,
      maxScore: asmMaxScore,
      tutorId: tutors[0]?.id ?? '',
    });
    setAsmTitle('');
    setNotice('Instrumen asesmen baru ditambahkan.');
  };

  const getCellValue = (assessmentId: string, studentId: string): string => {
    const key = `${assessmentId}__${studentId}`;
    if (draftScores[key] !== undefined) return draftScores[key];
    const existing = scores.find(
      (s) => s.assessmentId === assessmentId && s.studentId === studentId
    );
    return existing ? String(existing.score) : '';
  };

  const handleSaveMatrix = () => {
    if (!canEdit) return;
    const updates: { assessmentId: string; studentId: string; score: number }[] = [];
    Object.entries(draftScores).forEach(([key, raw]) => {
      const [assessmentId, studentId] = key.split('__');
      if (isStudentLocked(studentId)) return;
      const num = Number(raw);
      if (raw.trim() !== '' && !Number.isNaN(num) && num >= 0 && num <= 100) {
        updates.push({ assessmentId, studentId, score: Math.round(num) });
      }
    });
    if (updates.length > 0) {
      onUpsertScoresBulk(updates);
      setDraftScores({});
      setNotice(`${updates.length} nilai berhasil disimpan dan dicatat ke riwayat perubahan.`);
    }
  };

  const handleSavePolicy = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    onSaveWeightPolicy({
      ...weightPolicy,
      formativeWeight: wFormative,
      summativeWeight: wSummative,
      projectPracticeWeight: wProject,
      kktpThreshold: wThreshold,
      updatedAt: nowIso(),
    });
    setNotice('Bobot kebijakan nilai akhir dan ambang KKTP diperbarui.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Asesmen, Nilai Massal & Deskripsi Capaian
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Input nilai satu kelas dalam satu layar, lacak riwayat perubahan, dan hasilkan nilai
            akhir beserta narasi ketercapaian TP secara otomatis.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setTab('instruments')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'instruments' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Instrumen Asesmen
          </button>
          <button
            type="button"
            onClick={() => setTab('matrix')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'matrix' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Input Nilai Massal
          </button>
          <button
            type="button"
            onClick={() => setTab('final')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'final' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Nilai Akhir & Deskripsi
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-medium text-teal-900">
          {notice}
        </div>
      )}

      {/* Class & Subject Selectors */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="mr-2 text-xs font-semibold text-slate-600">Rombel:</label>
            <select
              value={selectedClass?.id ?? ''}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
            >
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} (Fase {c.fase})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mr-2 text-xs font-semibold text-slate-600">Mata Pelajaran:</label>
            <select
              value={selectedSubject?.id ?? ''}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} · {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <span className="text-xs text-slate-500">
          TA {activeAcademicYear.yearLabel} · Semester {activeAcademicYear.activeSemester}
        </span>
      </div>

      {/* TAB 1: INSTRUMEN ASESMEN */}
      {tab === 'instruments' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden lg:col-span-7">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">
                Daftar Asesmen ({classAssessments.length})
              </h2>
            </div>
            <div className="divide-y divide-slate-200">
              {classAssessments.length === 0 ? (
                <p className="px-5 py-8 text-center text-xs text-slate-500">
                  Belum ada instrumen asesmen untuk kelas dan mata pelajaran ini.
                </p>
              ) : (
                classAssessments.map((asm) => {
                  const tp = curriculumTP.find((t) => t.id === asm.tpId);
                  return (
                    <div key={asm.id} className="flex items-start justify-between gap-4 px-5 py-3.5">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{asm.title}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {asm.type} · {asm.date} · Skor Maks {asm.maxScore}
                          {tp ? ` · TP ${tp.code}` : ''}
                        </p>
                      </div>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => onDeleteAssessment(asm.id)}
                          className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {canEdit && (
            <form
              onSubmit={handleCreateAssessment}
              className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5"
            >
              <h3 className="text-sm font-semibold text-slate-900">Buat Instrumen Asesmen</h3>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Judul Asesmen</label>
                <input
                  type="text"
                  required
                  value={asmTitle}
                  onChange={(e) => setAsmTitle(e.target.value)}
                  placeholder="Contoh: Sumatif Lingkup Materi Pecahan"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Jenis Asesmen
                  </label>
                  <select
                    value={asmType}
                    onChange={(e) => setAsmType(e.target.value as AssessmentType)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                  >
                    {ASSESSMENT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Tanggal</label>
                  <input
                    type="date"
                    value={asmDate}
                    onChange={(e) => setAsmDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Tujuan Pembelajaran (TP)
                </label>
                <select
                  value={asmTpId}
                  onChange={(e) => setAsmTpId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                >
                  <option value="">-- Pilih TP Terkait --</option>
                  {relevantTPs.map((tp) => (
                    <option key={tp.id} value={tp.id}>
                      {tp.code} — {tp.description.slice(0, 60)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Skor Maksimal</label>
                <input
                  type="number"
                  min={10}
                  max={100}
                  value={asmMaxScore}
                  onChange={(e) => setAsmMaxScore(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                />
              </div>
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0f5257] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c4145]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Simpan Instrumen</span>
              </button>
            </form>
          )}
        </div>
      )}

      {/* TAB 2: INPUT NILAI MASSAL SATU KELAS */}
      {tab === 'matrix' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setShowHistory((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <History className="h-3.5 w-3.5" />
              <span>{showHistory ? 'Tutup Riwayat Perubahan' : `Riwayat Perubahan (${scoreHistory.length})`}</span>
            </button>

            {canEdit && (
              <button
                type="button"
                disabled={Object.keys(draftScores).length === 0}
                onClick={handleSaveMatrix}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f5257] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c4145] disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Simpan Nilai Massal ({Object.keys(draftScores).length} perubahan)</span>
              </button>
            )}
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3 min-w-[210px]">Peserta Didik</th>
                    {classAssessments.map((asm) => (
                      <th key={asm.id} className="px-3 py-3 text-center min-w-[140px]">
                        <p className="truncate font-semibold text-slate-900">{asm.title}</p>
                        <p className="font-normal text-[11px] text-slate-500">
                          {asm.type} · Maks {asm.maxScore}
                        </p>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {classStudents.length === 0 || classAssessments.length === 0 ? (
                    <tr>
                      <td
                        colSpan={Math.max(2, classAssessments.length + 1)}
                        className="px-6 py-10 text-center text-xs text-slate-500"
                      >
                        {classStudents.length === 0
                          ? 'Belum ada peserta didik di rombel ini.'
                          : 'Belum ada instrumen asesmen pada mata pelajaran ini. Buat di tab Instrumen Asesmen.'}
                      </td>
                    </tr>
                  ) : (
                    classStudents.map((st) => {
                      const locked = isStudentLocked(st.id);
                      return (
                        <tr key={st.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              {locked && <Lock className="h-3.5 w-3.5 text-amber-600 shrink-0" />}
                              <div>
                                <p className="font-medium text-slate-900">{st.fullName}</p>
                                <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                                  NIS {st.nis}
                                </p>
                              </div>
                            </div>
                          </td>
                          {classAssessments.map((asm) => {
                            const key = `${asm.id}__${st.id}`;
                            return (
                              <td key={asm.id} className="px-3 py-2 text-center">
                                <input
                                  type="number"
                                  min={0}
                                  max={asm.maxScore}
                                  disabled={!canEdit || locked}
                                  value={getCellValue(asm.id, st.id)}
                                  onChange={(e) =>
                                    setDraftScores((prev) => ({
                                      ...prev,
                                      [key]: e.target.value,
                                    }))
                                  }
                                  placeholder="-"
                                  className="w-20 rounded-lg border border-slate-300 px-2 py-1.5 text-center font-mono text-xs tabular-nums focus:border-[#0f5257] focus:outline-none disabled:bg-slate-100"
                                />
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {showHistory && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Riwayat Perubahan Nilai
              </h3>
              <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
                {scoreHistory.length === 0 ? (
                  <p className="py-4 text-xs text-slate-500">Belum ada riwayat perubahan nilai.</p>
                ) : (
                  scoreHistory.map((h) => {
                    const st = students.find((s) => s.id === h.studentId);
                    const asm = assessments.find((a) => a.id === h.assessmentId);
                    return (
                      <div key={h.id} className="flex items-center justify-between gap-4 py-2 text-xs">
                        <div>
                          <span className="font-semibold text-slate-900">
                            {st?.fullName || h.studentId}
                          </span>{' '}
                          · <span className="text-slate-600">{asm?.title || h.assessmentId}</span>
                          {h.reason && <span className="text-slate-500"> ({h.reason})</span>}
                        </div>
                        <div className="font-mono text-slate-700 tabular-nums shrink-0">
                          {h.oldScore ?? '-'} → <span className="font-bold">{h.newScore}</span> ·{' '}
                          {h.changedBy} · {formatWitaDateTime(h.changedAt)}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PENGOLAHAN NILAI AKHIR & DESKRIPSI OTOMATIS */}
      {tab === 'final' && (
        <div className="space-y-6">
          {/* Bobot Kebijakan Lembaga */}
          <form
            onSubmit={handleSavePolicy}
            className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-5 sm:items-end"
          >
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Bobot Formatif (%)
              </label>
              <input
                type="number"
                disabled={!canEdit}
                value={wFormative}
                onChange={(e) => setWFormative(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Bobot Sumatif (%)
              </label>
              <input
                type="number"
                disabled={!canEdit}
                value={wSummative}
                onChange={(e) => setWSummative(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Proyek / Praktik (%)
              </label>
              <input
                type="number"
                disabled={!canEdit}
                value={wProject}
                onChange={(e) => setWProject(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Ambang KKTP</label>
              <input
                type="number"
                disabled={!canEdit}
                value={wThreshold}
                onChange={(e) => setWThreshold(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
              />
            </div>
            {canEdit && (
              <button
                type="submit"
                className="rounded-lg bg-[#0f5257] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c4145]"
              >
                Terapkan Bobot
              </button>
            )}
          </form>

          {/* Computed Grades & Descriptions Table */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-5 py-3">Peserta Didik</th>
                    <th className="px-3 py-3 text-right">Form.</th>
                    <th className="px-3 py-3 text-right">Sum.</th>
                    <th className="px-3 py-3 text-right">Proyek</th>
                    <th className="px-3 py-3 text-right">Nilai Akhir</th>
                    <th className="px-5 py-3">Deskripsi Capaian Pembelajaran</th>
                    {canEdit && <th className="px-4 py-3 text-right">Sunting</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {classStudents.map((st) => {
                    if (!selectedClass || !selectedSubject) return null;
                    const res = computeStudentSubjectGrade({
                      studentId: st.id,
                      classId: selectedClass.id,
                      subject: selectedSubject,
                      academicYearId: activeAcademicYear.id,
                      semester: activeAcademicYear.activeSemester,
                      assessments,
                      scores,
                      curriculumTP,
                      weightPolicy,
                      overrides: finalGrades,
                    });
                    const locked = isStudentLocked(st.id);
                    const isEditing = editingDescStudentId === st.id;

                    return (
                      <tr key={st.id} className="align-top hover:bg-slate-50">
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-slate-900">{st.fullName}</p>
                          <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                            {res.tpEvidenceCount} bukti TP
                          </p>
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono text-xs text-slate-600 tabular-nums">
                          {res.formativeAvg ?? '-'}
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono text-xs text-slate-600 tabular-nums">
                          {res.summativeAvg ?? '-'}
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono text-xs text-slate-600 tabular-nums">
                          {res.projectAvg ?? '-'}
                        </td>
                        <td className="px-3 py-3.5 text-right font-mono text-sm font-bold text-slate-900 tabular-nums">
                          {isEditing ? (
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={scoreOverrideDraft}
                              onChange={(e) => setScoreOverrideDraft(e.target.value)}
                              className="w-16 rounded border border-slate-300 px-2 py-1 text-right text-xs"
                            />
                          ) : (
                            res.finalScore ?? '-'
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-xs leading-relaxed text-slate-700 max-w-md">
                          {isEditing ? (
                            <textarea
                              rows={3}
                              value={descDraft}
                              onChange={(e) => setDescDraft(e.target.value)}
                              className="w-full rounded-lg border border-slate-300 p-2 text-xs"
                            />
                          ) : (
                            <div>
                              <p>{res.activeDescription}</p>
                              <p className="mt-1 text-[11px] text-slate-400">
                                {res.isManualDescription
                                  ? 'Disunting manual oleh Tutor'
                                  : 'Otomatis berbasis bukti nilai TP'}
                              </p>
                            </div>
                          )}
                        </td>
                        {canEdit && (
                          <td className="px-4 py-3.5 text-right whitespace-nowrap">
                            {locked ? (
                              <span className="inline-flex items-center gap-1 text-xs text-amber-700">
                                <Lock className="h-3.5 w-3.5" />
                                Terkunci
                              </span>
                            ) : isEditing ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSaveFinalGradeOverride({
                                      id: res.override?.id ?? createId('fg'),
                                      studentId: st.id,
                                      subjectId: selectedSubject.id,
                                      classId: selectedClass.id,
                                      academicYearId: activeAcademicYear.id,
                                      semester: activeAcademicYear.activeSemester,
                                      computedScore: res.computedScore ?? 0,
                                      finalScore: Number(scoreOverrideDraft) || res.computedScore || 0,
                                      autoDescription: res.autoDescription,
                                      manualDescription: descDraft.trim(),
                                      isManualDescription: true,
                                      updatedBy: currentUsername,
                                      updatedAt: nowIso(),
                                    });
                                    setEditingDescStudentId(null);
                                  }}
                                  className="rounded bg-[#0f5257] px-2.5 py-1 text-xs font-semibold text-white"
                                >
                                  Simpan
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingDescStudentId(null)}
                                  className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-600"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingDescStudentId(st.id);
                                    setDescDraft(res.activeDescription);
                                    setScoreOverrideDraft(String(res.finalScore ?? 0));
                                  }}
                                  className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                >
                                  Sunting
                                </button>
                                {res.override && (
                                  <button
                                    type="button"
                                    onClick={() => onDeleteFinalGradeOverride(res.override!.id)}
                                    title="Kembalikan ke otomatis"
                                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                  >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
