import React, { useState } from 'react';
import { ArrowRightLeft, Plus, Trash2, UserPlus } from 'lucide-react';
import {
  AcademicYear,
  ClassMember,
  Classroom,
  Student,
  Tutor,
} from '../types';
import { createId, getFaseLabel, mapGradeToFase, todayWitaDateInput } from '../utils/wita';

interface ClassesViewProps {
  classrooms: Classroom[];
  classMembers: ClassMember[];
  students: Student[];
  tutors: Tutor[];
  activeAcademicYear: AcademicYear;
  canEdit: boolean;
  onAddClassroom: (cls: Classroom) => void;
  onUpdateClassroom: (cls: Classroom) => void;
  onDeleteClassroom: (id: string) => void;
  onAssignMember: (classId: string, studentId: string) => void;
  onRemoveMember: (memberId: string) => void;
  onTransferMember: (memberId: string, targetClassId: string) => void;
}

export const ClassesView: React.FC<ClassesViewProps> = ({
  classrooms,
  classMembers,
  students,
  tutors,
  activeAcademicYear,
  canEdit,
  onAddClassroom,
  onUpdateClassroom,
  onDeleteClassroom,
  onAssignMember,
  onRemoveMember,
  onTransferMember,
}) => {
  const [selectedClassId, setSelectedClassId] = useState<string>(classrooms[0]?.id ?? '');
  const [newName, setNewName] = useState('');
  const [newGrade, setNewGrade] = useState(1);
  const [newTutorId, setNewTutorId] = useState(tutors[0]?.id ?? '');
  const [newCapacity, setNewCapacity] = useState(25);
  const [studentToAdd, setStudentToAdd] = useState('');

  const selectedClass = classrooms.find((c) => c.id === selectedClassId) ?? classrooms[0];
  const membersInSelected = selectedClass
    ? classMembers.filter((m) => m.classId === selectedClass.id)
    : [];

  const assignedStudentIds = new Set(classMembers.map((m) => m.studentId));
  const unassignedStudents = students.filter(
    (s) => s.status === 'Aktif' && !assignedStudentIds.has(s.id)
  );

  const handleCreateClass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !newName.trim()) return;
    const created: Classroom = {
      id: createId('cls'),
      name: newName.trim(),
      gradeLevel: newGrade,
      fase: mapGradeToFase(newGrade),
      academicYearId: activeAcademicYear.id,
      homeroomTutorId: newTutorId,
      capacity: newCapacity,
    };
    onAddClassroom(created);
    setSelectedClassId(created.id);
    setNewName('');
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-xl font-bold text-slate-900">
          Rombongan Belajar & Pemetaan Fase (Kelas 1–6)
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Otomatis memetakan Kelas 1–2 ke Fase A, Kelas 3–4 ke Fase B, dan Kelas 5–6 ke Fase C
          beserta penugasan Wali Kelas dan mutasi anggota rombel.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Classroom List + Create Form */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-slate-900">
                Daftar Rombongan Belajar ({classrooms.length})
              </h2>
            </div>
            <div className="divide-y divide-slate-200">
              {classrooms.length === 0 ? (
                <p className="px-5 py-6 text-xs text-slate-500">
                  Belum ada rombongan belajar. Tambahkan rombel di bawah.
                </p>
              ) : (
                classrooms.map((cls) => {
                  const count = classMembers.filter((m) => m.classId === cls.id).length;
                  const tutor = tutors.find((t) => t.id === cls.homeroomTutorId);
                  const active = selectedClass?.id === cls.id;
                  return (
                    <div
                      key={cls.id}
                      onClick={() => setSelectedClassId(cls.id)}
                      className={`cursor-pointer px-5 py-3.5 transition-colors ${
                        active ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{cls.name}</p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {getFaseLabel(cls.fase)} · Wali:{' '}
                            {tutor ? `${tutor.fullName}, ${tutor.degree}` : 'Belum dipilih'}
                          </p>
                        </div>
                        <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                          {count}/{cls.capacity}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {canEdit && (
            <form
              onSubmit={handleCreateClass}
              className="space-y-3 rounded-xl border border-slate-200 bg-white p-5"
            >
              <h3 className="text-sm font-semibold text-slate-900">Buat Rombongan Belajar</h3>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Nama Rombel</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Contoh: Kelas 3 Paket A — Kamboja"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Tingkat & Fase Otomatis
                  </label>
                  <select
                    value={newGrade}
                    onChange={(e) => setNewGrade(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                  >
                    {[1, 2, 3, 4, 5, 6].map((g) => (
                      <option key={g} value={g}>
                        Kelas {g} → Fase {mapGradeToFase(g)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Kapasitas</label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={newCapacity}
                    onChange={(e) => setNewCapacity(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Wali Kelas</label>
                <select
                  value={newTutorId}
                  onChange={(e) => setNewTutorId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                >
                  <option value="">-- Pilih Wali Kelas --</option>
                  {tutors.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName}, {t.degree}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0f5257] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c4145]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Simpan Rombel</span>
              </button>
            </form>
          )}
        </div>

        {/* Right: Selected Classroom Detail & Members */}
        <div className="lg:col-span-7">
          {selectedClass ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    {getFaseLabel(selectedClass.fase)} · Kelas {selectedClass.gradeLevel}
                  </p>
                  <h2 className="mt-0.5 text-lg font-bold text-slate-900">
                    {selectedClass.name}
                  </h2>
                </div>
                {canEdit && (
                  <div className="flex items-center gap-2">
                    <select
                      value={selectedClass.homeroomTutorId}
                      onChange={(e) =>
                        onUpdateClassroom({
                          ...selectedClass,
                          homeroomTutorId: e.target.value,
                        })
                      }
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    >
                      <option value="">-- Wali Kelas --</option>
                      {tutors.map((t) => (
                        <option key={t.id} value={t.id}>
                          Wali: {t.fullName}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => onDeleteClassroom(selectedClass.id)}
                      className="rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      Hapus
                    </button>
                  </div>
                )}
              </div>

              {canEdit && (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <select
                    value={studentToAdd}
                    onChange={(e) => setStudentToAdd(e.target.value)}
                    className="flex-1 min-w-[200px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    <option value="">
                      -- Pilih Peserta Didik Belum Masuk Rombel ({unassignedStudents.length}) --
                    </option>
                    {unassignedStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.fullName} (NIS {s.nis} · Kelas {s.gradeLevel})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!studentToAdd}
                    onClick={() => {
                      if (!studentToAdd) return;
                      onAssignMember(selectedClass.id, studentToAdd);
                      setStudentToAdd('');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f5257] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0c4145] disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>Masukkan ke Rombel</span>
                  </button>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">Nama Peserta Didik</th>
                      <th className="px-4 py-2.5">NIS / NISN</th>
                      <th className="px-4 py-2.5">Tgl Bergabung</th>
                      {canEdit && <th className="px-4 py-2.5 text-right">Mutasi / Keluarkan</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {membersInSelected.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-8 text-center text-xs text-slate-500">
                          Belum ada anggota pada rombongan belajar ini.
                        </td>
                      </tr>
                    ) : (
                      membersInSelected.map((m) => {
                        const student = students.find((s) => s.id === m.studentId);
                        if (!student) return null;
                        return (
                          <tr key={m.id} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-medium text-slate-900">
                              {student.fullName}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums">
                              {student.nis} · {student.nisn}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums">
                              {m.joinedAt || todayWitaDateInput()}
                            </td>
                            {canEdit && (
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex items-center gap-2">
                                  <div className="inline-flex items-center gap-1">
                                    <ArrowRightLeft className="h-3 w-3 text-slate-400" />
                                    <select
                                      defaultValue=""
                                      onChange={(e) => {
                                        if (e.target.value) {
                                          onTransferMember(m.id, e.target.value);
                                          e.target.value = '';
                                        }
                                      }}
                                      className="rounded border border-slate-300 px-2 py-1 text-[11px] text-slate-700"
                                    >
                                      <option value="">Pindah Rombel...</option>
                                      {classrooms
                                        .filter((c) => c.id !== selectedClass.id)
                                        .map((target) => (
                                          <option key={target.id} value={target.id}>
                                            {target.name}
                                          </option>
                                        ))}
                                    </select>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => onRemoveMember(m.id)}
                                    className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700"
                                    title="Keluarkan dari rombel"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                            )}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Pilih atau buat rombongan belajar untuk mengelola anggota kelas.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
