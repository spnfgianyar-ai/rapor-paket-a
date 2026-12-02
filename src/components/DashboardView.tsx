import React from 'react';
import { ArrowRight, CheckCircle2, Clock, FileCheck2, Users } from 'lucide-react';
import { AppDatabase, ModuleKey, UserAccount } from '../types';
import { computeStudentSubjectGrade } from '../services/gradingEngine';

interface DashboardViewProps {
  db: AppDatabase;
  currentUser: UserAccount;
  allowedModules: ModuleKey[];
  onNavigate: (mod: ModuleKey) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  db,
  currentUser,
  allowedModules,
  onNavigate,
}) => {
  const activeAy = db.academicYears.find((a) => a.isActive) ?? db.academicYears[0];
  const activeStudents = db.students.filter((s) => s.status === 'Aktif');
  const activeTutors = db.tutors.filter((t) => t.status === 'Aktif');
  const activeClasses = db.classrooms.filter((c) => !activeAy || c.academicYearId === activeAy.id);

  // Score completeness calculation
  const totalPossibleScoreCells = db.assessments.reduce((acc, asm) => {
    const membersCount = db.classMembers.filter((m) => m.classId === asm.classId).length;
    return acc + membersCount;
  }, 0);
  const filledScoreCells = db.scores.length;
  const scoreProgressPct =
    totalPossibleScoreCells > 0
      ? Math.min(100, Math.round((filledScoreCells / totalPossibleScoreCells) * 100))
      : 0;

  // Rapor statuses
  const raporApprovedCount = db.raporStatuses.filter(
    (r) => r.status === 'Disahkan' || r.status === 'Terarsip'
  ).length;
  const raporWaitingApproval = db.raporStatuses.filter(
    (r) => r.status === 'Menunggu Pengesahan'
  ).length;

  // Grade distribution across Kelas 1-6
  const gradeDistribution = [1, 2, 3, 4, 5, 6].map((grade) => ({
    grade,
    count: activeStudents.filter((s) => s.gradeLevel === grade).length,
  }));
  const maxGradeCount = Math.max(1, ...gradeDistribution.map((g) => g.count));

  // Subject mastery percentage across all scored student-subject pairs
  const weightPolicy =
    db.weightPolicies.find((w) => activeAy && w.academicYearId === activeAy.id) ??
    db.weightPolicies[0];

  const subjectMastery = db.subjects
    .filter((s) => s.isActive)
    .slice(0, 6)
    .map((subj) => {
      let passed = 0;
      let total = 0;
      if (activeAy && weightPolicy) {
        db.classMembers.forEach((cm) => {
          const res = computeStudentSubjectGrade({
            studentId: cm.studentId,
            classId: cm.classId,
            subject: subj,
            academicYearId: activeAy.id,
            semester: activeAy.activeSemester,
            assessments: db.assessments,
            scores: db.scores,
            curriculumTP: db.curriculumTP,
            weightPolicy,
            overrides: db.finalGrades,
          });
          if (res.finalScore !== null) {
            total += 1;
            if (res.finalScore >= weightPolicy.kktpThreshold) passed += 1;
          }
        });
      }
      return {
        code: subj.code,
        name: subj.name,
        pct: total > 0 ? Math.round((passed / total) * 100) : 0,
        total,
      };
    });

  return (
    <div className="space-y-8">
      {/* Welcome & Academic Context Banner */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {db.institution.name} · Tahun Ajaran {activeAy?.yearLabel ?? '2026/2027'} · Semester{' '}
            {activeAy?.activeSemester ?? 'Ganjil'}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Selamat Datang, {currentUser.fullName}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Ringkasan capaian akademik, progres penilaian Kurikulum Merdeka, dan status pengesahan
            rapor digital Paket A.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {allowedModules.includes('assessments') && (
            <button
              type="button"
              onClick={() => onNavigate('assessments')}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Input Nilai Kelas
            </button>
          )}
          {allowedModules.includes('rapor') && (
            <button
              type="button"
              onClick={() => onNavigate('rapor')}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0f5257] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c4145] whitespace-nowrap shrink-0"
            >
              <span>Buka Rapor Digital</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 4 Primary KPI Metrics (Single-Elevation Surface) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Peserta Didik Aktif</span>
            <Users className="h-4 w-4 text-[#0f5257]" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {activeStudents.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {activeClasses.length} rombongan belajar · {activeTutors.length} tutor aktif
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Progres Pengisian Nilai</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {scoreProgressPct}%
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full bg-[#0f5257] transition-all"
              style={{ width: `${scoreProgressPct}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {filledScoreCells} dari {totalPossibleScoreCells} entri asesmen
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Menunggu Pengesahan</span>
            <FileCheck2 className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {raporWaitingApproval}
          </p>
          <p className="mt-1 text-xs text-slate-500">Rapor diajukan Wali Kelas ke Kepala UPTD</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Rapor Disahkan & Terarsip</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {raporApprovedCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Total arsip Drive: {db.archiveLogs.length} berkas PDF
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Sebaran Peserta Didik per Kelas 1-6 */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Sebaran Peserta Didik Paket A
              </h2>
              <p className="text-xs text-slate-500">
                Distribusi siswa aktif pada Kelas 1–6 (Fase A, Fase B, Fase C)
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              Total: {activeStudents.length}
            </span>
          </div>

          <div className="mt-6 grid grid-cols-6 items-end gap-3 h-44 border-b border-slate-200 pb-3">
            {gradeDistribution.map((item) => {
              const heightPct = Math.round((item.count / maxGradeCount) * 100);
              const fase = item.grade <= 2 ? 'A' : item.grade <= 4 ? 'B' : 'C';
              return (
                <div key={item.grade} className="flex h-full flex-col items-center justify-end gap-2">
                  <span className="font-mono text-xs font-semibold text-slate-800 tabular-nums">
                    {item.count}
                  </span>
                  <div className="flex w-full max-w-[42px] flex-1 items-end rounded-t-md bg-slate-100">
                    <div
                      className="w-full rounded-t-md bg-[#0f5257] transition-all"
                      style={{ height: `${Math.max(8, heightPct)}%` }}
                    />
                  </div>
                  <div className="text-center">
                    <p className="text-xs font-semibold text-slate-800">Kls {item.grade}</p>
                    <p className="text-[11px] text-slate-500">Fase {fase}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Ketuntasan KKTP per Mata Pelajaran */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Ketuntasan Belajar per Mata Pelajaran
              </h2>
              <p className="text-xs text-slate-500">
                Persentase pencapaian di atas ambang KKTP ({weightPolicy?.kktpThreshold ?? 70})
              </p>
            </div>
            <span className="text-xs text-slate-500">Kurikulum Merdeka</span>
          </div>

          <div className="mt-5 space-y-3.5">
            {subjectMastery.map((item) => (
              <div key={item.code} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="truncate font-medium text-slate-800">
                    {item.code} · {item.name}
                  </span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                    {item.total > 0 ? `${item.pct}%` : 'Belum dinilai'}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full transition-all ${
                      item.pct >= 75
                        ? 'bg-emerald-600'
                        : item.pct >= 50
                          ? 'bg-amber-500'
                          : 'bg-slate-400'
                    }`}
                    style={{ width: `${item.total > 0 ? item.pct : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Status Rombongan Belajar Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Ringkasan Rombongan Belajar Aktif
            </h2>
            <p className="text-xs text-slate-500">
              Pantauan wali kelas, anggota rombel, dan status penyusunan rapor semester berjalan
            </p>
          </div>
          {allowedModules.includes('classes') && (
            <button
              type="button"
              onClick={() => onNavigate('classes')}
              className="text-xs font-semibold text-[#0f5257] hover:underline whitespace-nowrap shrink-0"
            >
              Kelola Rombel
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-6 py-3">Rombongan Belajar</th>
                <th className="px-4 py-3">Fase / Tingkat</th>
                <th className="px-4 py-3">Wali Kelas</th>
                <th className="px-4 py-3 text-right">Siswa</th>
                <th className="px-4 py-3 text-right">Rapor Disahkan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {activeClasses.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-xs text-slate-500">
                    Belum ada rombongan belajar terdaftar untuk tahun ajaran aktif.
                  </td>
                </tr>
              ) : (
                activeClasses.map((cls) => {
                  const homeroom = db.tutors.find((t) => t.id === cls.homeroomTutorId);
                  const members = db.classMembers.filter((m) => m.classId === cls.id);
                  const approvedInClass = db.raporStatuses.filter(
                    (r) =>
                      r.classId === cls.id &&
                      (r.status === 'Disahkan' || r.status === 'Terarsip')
                  ).length;

                  return (
                    <tr key={cls.id} className="hover:bg-slate-50">
                      <td className="px-6 py-3.5 font-medium text-slate-900">{cls.name}</td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        Fase {cls.fase} · Kelas {cls.gradeLevel}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700">
                        {homeroom ? `${homeroom.fullName}, ${homeroom.degree}` : 'Belum ditetapkan'}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                        {members.length} / {cls.capacity}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {approvedInClass} / {members.length}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
