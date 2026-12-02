import React, { useMemo, useState } from 'react';
import { Lock, Plus, Save, Trash2 } from 'lucide-react';
import {
  AcademicYear,
  AttendanceRecord,
  ClassMember,
  Classroom,
  ExtracurricularEntry,
  HomeroomNote,
  RaporStatusRecord,
  Student,
} from '../types';
import { createId, nowIso } from '../utils/wita';

interface HomeroomViewProps {
  activeAcademicYear: AcademicYear;
  classrooms: Classroom[];
  classMembers: ClassMember[];
  students: Student[];
  attendance: AttendanceRecord[];
  extracurriculars: ExtracurricularEntry[];
  homeroomNotes: HomeroomNote[];
  raporStatuses: RaporStatusRecord[];
  currentUsername: string;
  canEdit: boolean;
  onSaveAttendance: (rec: AttendanceRecord) => void;
  onAddExtracurricular: (entry: ExtracurricularEntry) => void;
  onDeleteExtracurricular: (id: string) => void;
  onSaveHomeroomNote: (note: HomeroomNote) => void;
}

export const HomeroomView: React.FC<HomeroomViewProps> = ({
  activeAcademicYear,
  classrooms,
  classMembers,
  students,
  attendance,
  extracurriculars,
  homeroomNotes,
  raporStatuses,
  currentUsername,
  canEdit,
  onSaveAttendance,
  onAddExtracurricular,
  onDeleteExtracurricular,
  onSaveHomeroomNote,
}) => {
  const [selectedClassId, setSelectedClassId] = useState(classrooms[0]?.id ?? '');
  const selectedClass = classrooms.find((c) => c.id === selectedClassId) ?? classrooms[0];

  const classStudents = useMemo(() => {
    if (!selectedClass) return [];
    const ids = classMembers
      .filter((m) => m.classId === selectedClass.id)
      .map((m) => m.studentId);
    return students.filter((s) => ids.includes(s.id));
  }, [selectedClass, classMembers, students]);

  const [selectedStudentId, setSelectedStudentId] = useState(classStudents[0]?.id ?? '');
  const activeStudent =
    classStudents.find((s) => s.id === selectedStudentId) ?? classStudents[0];

  const isLocked = Boolean(
    activeStudent &&
      selectedClass &&
      raporStatuses.find(
        (r) =>
          r.studentId === activeStudent.id &&
          r.classId === selectedClass.id &&
          r.academicYearId === activeAcademicYear.id &&
          r.semester === activeAcademicYear.activeSemester
      )?.isLocked
  );

  const currentAtt = activeStudent
    ? attendance.find(
        (a) =>
          a.studentId === activeStudent.id &&
          a.classId === selectedClass?.id &&
          a.academicYearId === activeAcademicYear.id &&
          a.semester === activeAcademicYear.activeSemester
      )
    : undefined;

  const [present, setPresent] = useState(currentAtt?.present ?? 85);
  const [sick, setSick] = useState(currentAtt?.sick ?? 0);
  const [permit, setPermit] = useState(currentAtt?.permit ?? 0);
  const [absent, setAbsent] = useState(currentAtt?.absent ?? 0);

  // Sync local attendance inputs when switching student
  React.useEffect(() => {
    setPresent(currentAtt?.present ?? 85);
    setSick(currentAtt?.sick ?? 0);
    setPermit(currentAtt?.permit ?? 0);
    setAbsent(currentAtt?.absent ?? 0);
  }, [activeStudent?.id, currentAtt?.id]);

  // Ekskul state
  const [actName, setActName] = useState('');
  const [actPred, setActPred] = useState<'A' | 'B' | 'C'>('A');
  const [actDesc, setActDesc] = useState('');

  // Catatan wali kelas state
  const currentNote = activeStudent
    ? homeroomNotes.find(
        (n) =>
          n.studentId === activeStudent.id &&
          n.classId === selectedClass?.id &&
          n.academicYearId === activeAcademicYear.id &&
          n.semester === activeAcademicYear.activeSemester
      )
    : undefined;

  const [devNote, setDevNote] = useState('');
  const [potNote, setPotNote] = useState('');
  const [charNote, setCharNote] = useState('');
  const [advice, setAdvice] = useState('');
  const [enrich, setEnrich] = useState('');
  const [mentor, setMentor] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  React.useEffect(() => {
    setDevNote(currentNote?.developmentNote ?? '');
    setPotNote(currentNote?.potentialNote ?? '');
    setCharNote(currentNote?.characterNote ?? '');
    setAdvice(currentNote?.parentAdvice ?? '');
    setEnrich(currentNote?.enrichmentProgram ?? '');
    setMentor(currentNote?.mentoringProgram ?? '');
  }, [activeStudent?.id, currentNote?.id]);

  const studentEkskul = activeStudent
    ? extracurriculars.filter(
        (e) =>
          e.studentId === activeStudent.id &&
          e.classId === selectedClass?.id &&
          e.academicYearId === activeAcademicYear.id &&
          e.semester === activeAcademicYear.activeSemester
      )
    : [];

  const totalDays = present + sick + permit + absent;
  const attendancePct = totalDays > 0 ? Math.round((present / totalDays) * 100) : 0;

  const handleSaveAtt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStudent || !selectedClass || isLocked) return;
    onSaveAttendance({
      id: currentAtt?.id ?? createId('att'),
      studentId: activeStudent.id,
      classId: selectedClass.id,
      academicYearId: activeAcademicYear.id,
      semester: activeAcademicYear.activeSemester,
      present,
      sick,
      permit,
      absent,
      updatedBy: currentUsername,
      updatedAt: nowIso(),
    });
    setNotice(`Presensi ${activeStudent.fullName} tersimpan (${attendancePct}% hadir).`);
  };

  const handleAddEkskul = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStudent || !selectedClass || isLocked || !actName.trim()) return;
    onAddExtracurricular({
      id: createId('ext'),
      studentId: activeStudent.id,
      classId: selectedClass.id,
      academicYearId: activeAcademicYear.id,
      semester: activeAcademicYear.activeSemester,
      activityName: actName.trim(),
      predicate: actPred,
      description: actDesc.trim(),
    });
    setActName('');
    setActDesc('');
    setNotice('Kegiatan ekstrakurikuler ditambahkan.');
  };

  const handleSaveNotes = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStudent || !selectedClass || isLocked) return;
    onSaveHomeroomNote({
      id: currentNote?.id ?? createId('hn'),
      studentId: activeStudent.id,
      classId: selectedClass.id,
      academicYearId: activeAcademicYear.id,
      semester: activeAcademicYear.activeSemester,
      developmentNote: devNote,
      potentialNote: potNote,
      characterNote: charNote,
      parentAdvice: advice,
      enrichmentProgram: enrich,
      mentoringProgram: mentor,
      updatedBy: currentUsername,
      updatedAt: nowIso(),
    });
    setNotice(`Catatan Wali Kelas untuk ${activeStudent.fullName} tersimpan.`);
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-xl font-bold text-slate-900">
          Presensi, Ekstrakurikuler & Catatan Wali Kelas
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Pencatatan kehadiran semester, kegiatan ekstrakurikuler, serta catatan perkembangan,
          potensi, karakter, saran orang tua, pengayaan, dan pendampingan siswa.
        </p>
      </div>

      {notice && (
        <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-medium text-teal-900">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Student Sidebar Picker */}
        <div className="space-y-4 lg:col-span-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <label className="block text-xs font-semibold text-slate-700">
              Pilih Rombongan Belajar
            </label>
            <select
              value={selectedClass?.id ?? ''}
              onChange={(e) => {
                setSelectedClassId(e.target.value);
                setSelectedStudentId('');
              }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium"
            >
              {classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-3">
              <p className="text-xs font-semibold text-slate-800">
                Anggota Rombel ({classStudents.length})
              </p>
            </div>
            <div className="divide-y divide-slate-200">
              {classStudents.length === 0 ? (
                <p className="px-4 py-6 text-center text-xs text-slate-500">
                  Belum ada anggota pada rombel ini.
                </p>
              ) : (
                classStudents.map((st) => {
                  const isSel = activeStudent?.id === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setSelectedStudentId(st.id)}
                      className={`flex w-full items-center justify-between px-4 py-3 text-left text-xs transition-colors ${
                        isSel ? 'bg-teal-50 font-semibold text-[#0f5257]' : 'hover:bg-slate-50'
                      }`}
                    >
                      <span>{st.fullName}</span>
                      <span className="font-mono text-slate-400 tabular-nums">{st.nis}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right Detail Panel */}
        <div className="space-y-6 lg:col-span-8">
          {!activeStudent ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Pilih peserta didik di sebelah kiri untuk mengisi presensi, ekstrakurikuler, dan
              catatan wali kelas.
            </div>
          ) : (
            <>
              {isLocked && (
                <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
                  <Lock className="h-4 w-4 shrink-0" />
                  <span>
                    Rapor {activeStudent.fullName} telah disahkan & dikunci. Perubahan dinonaktifkan.
                  </span>
                </div>
              )}

              {/* Presensi */}
              <form
                onSubmit={handleSaveAtt}
                className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Presensi Kehadiran — {activeStudent.fullName}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Rekap otomatis semester {activeAcademicYear.activeSemester} · Persentase
                      kehadiran:{' '}
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {attendancePct}%
                      </span>
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Hadir</label>
                    <input
                      type="number"
                      min={0}
                      disabled={!canEdit || isLocked}
                      value={present}
                      onChange={(e) => setPresent(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Sakit</label>
                    <input
                      type="number"
                      min={0}
                      disabled={!canEdit || isLocked}
                      value={sick}
                      onChange={(e) => setSick(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Izin</label>
                    <input
                      type="number"
                      min={0}
                      disabled={!canEdit || isLocked}
                      value={permit}
                      onChange={(e) => setPermit(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Tanpa Keterangan
                    </label>
                    <input
                      type="number"
                      min={0}
                      disabled={!canEdit || isLocked}
                      value={absent}
                      onChange={(e) => setAbsent(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                    />
                  </div>
                </div>

                {canEdit && !isLocked && (
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f5257] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c4145]"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>Simpan Presensi</span>
                    </button>
                  </div>
                )}
              </form>

              {/* Ekstrakurikuler */}
              <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                <h2 className="text-base font-semibold text-slate-900">
                  Kegiatan Ekstrakurikuler
                </h2>

                <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
                  {studentEkskul.length === 0 ? (
                    <p className="px-4 py-5 text-center text-xs text-slate-500">
                      Belum ada kegiatan ekstrakurikuler tercatat.
                    </p>
                  ) : (
                    studentEkskul.map((ex) => (
                      <div key={ex.id} className="flex items-start justify-between gap-4 p-3.5">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {ex.activityName} · Predikat {ex.predicate}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-600">{ex.description}</p>
                        </div>
                        {canEdit && !isLocked && (
                          <button
                            type="button"
                            onClick={() => onDeleteExtracurricular(ex.id)}
                            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>

                {canEdit && !isLocked && (
                  <form onSubmit={handleAddEkskul} className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                    <input
                      type="text"
                      value={actName}
                      onChange={(e) => setActName(e.target.value)}
                      placeholder="Nama kegiatan (mis. Pramuka)"
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-4"
                    />
                    <select
                      value={actPred}
                      onChange={(e) => setActPred(e.target.value as 'A' | 'B' | 'C')}
                      className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs sm:col-span-2"
                    >
                      <option value="A">Predikat A (Sangat Baik)</option>
                      <option value="B">Predikat B (Baik)</option>
                      <option value="C">Predikat C (Cukup)</option>
                    </select>
                    <input
                      type="text"
                      value={actDesc}
                      onChange={(e) => setActDesc(e.target.value)}
                      placeholder="Keterangan capaian kegiatan..."
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-4"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#0f5257] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0c4145] sm:col-span-2"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Tambah</span>
                    </button>
                  </form>
                )}
              </div>

              {/* Catatan Wali Kelas */}
              <form
                onSubmit={handleSaveNotes}
                className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
              >
                <h2 className="text-base font-semibold text-slate-900">
                  Catatan Perkembangan & Pendampingan Wali Kelas
                </h2>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Catatan Perkembangan Belajar
                    </label>
                    <textarea
                      rows={2}
                      disabled={!canEdit || isLocked}
                      value={devNote}
                      onChange={(e) => setDevNote(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Potensi Unggulan Peserta Didik
                    </label>
                    <textarea
                      rows={2}
                      disabled={!canEdit || isLocked}
                      value={potNote}
                      onChange={(e) => setPotNote(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Karakter & Sikap Sosial
                    </label>
                    <textarea
                      rows={2}
                      disabled={!canEdit || isLocked}
                      value={charNote}
                      onChange={(e) => setCharNote(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Saran Pembimbingan Orang Tua
                    </label>
                    <textarea
                      rows={2}
                      disabled={!canEdit || isLocked}
                      value={advice}
                      onChange={(e) => setAdvice(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Program Pengayaan
                    </label>
                    <textarea
                      rows={2}
                      disabled={!canEdit || isLocked}
                      value={enrich}
                      onChange={(e) => setEnrich(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Program Pendampingan
                    </label>
                    <textarea
                      rows={2}
                      disabled={!canEdit || isLocked}
                      value={mentor}
                      onChange={(e) => setMentor(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs"
                    />
                  </div>
                </div>

                {canEdit && !isLocked && (
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f5257] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c4145]"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>Simpan Catatan Wali Kelas</span>
                    </button>
                  </div>
                )}
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
