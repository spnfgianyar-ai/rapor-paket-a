import React, { useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Download,
  FolderArchive,
  Lock,
  Printer,
  Send,
  Unlock,
} from 'lucide-react';
import {
  AcademicYear,
  AppDatabase,
  RaporStatusRecord,
  RaporWorkflowStatus,
  UserAccount,
} from '../types';
import { computeStudentSubjectGrade } from '../services/gradingEngine';
import {
  generateClassRaporZipBlob,
  generateStudentRaporPdfBlob,
  StudentRaporBundle,
} from '../services/raporPdfService';
import { triggerBlobDownload } from '../services/excelService';
import { formatWitaDateLong, getFaseLabel } from '../utils/wita';

interface RaporViewProps {
  db: AppDatabase;
  currentUser: UserAccount;
  canApprove: boolean;
  canUnlock: boolean;
  canSubmit: boolean;
  googleConnected: boolean;
  onUpdateRaporStatus: (
    studentId: string,
    classId: string,
    nextStatus: RaporWorkflowStatus,
    extra?: { unlockReason?: string }
  ) => void;
  onArchiveToDrive: (bundle: StudentRaporBundle) => Promise<void>;
}

const STATUS_ORDER: RaporWorkflowStatus[] = [
  'Dalam Proses',
  'Menunggu Pemeriksaan',
  'Menunggu Pengesahan',
  'Disahkan',
  'Terarsip',
];

export const RaporView: React.FC<RaporViewProps> = ({
  db,
  canApprove,
  canUnlock,
  canSubmit,
  googleConnected,
  onUpdateRaporStatus,
  onArchiveToDrive,
}) => {
  const activeAy = db.academicYears.find((a) => a.isActive) ?? db.academicYears[0];
  const weightPolicy =
    db.weightPolicies.find((w) => activeAy && w.academicYearId === activeAy.id) ??
    db.weightPolicies[0];

  const [selectedClassId, setSelectedClassId] = useState(db.classrooms[0]?.id ?? '');
  const selectedClass = db.classrooms.find((c) => c.id === selectedClassId) ?? db.classrooms[0];

  const classStudents = useMemo(() => {
    if (!selectedClass) return [];
    const ids = db.classMembers
      .filter((m) => m.classId === selectedClass.id)
      .map((m) => m.studentId);
    return db.students.filter((s) => ids.includes(s.id));
  }, [selectedClass, db.classMembers, db.students]);

  const [selectedStudentId, setSelectedStudentId] = useState(classStudents[0]?.id ?? '');
  const activeStudent =
    classStudents.find((s) => s.id === selectedStudentId) ?? classStudents[0];

  const [activePage, setActivePage] = useState<1 | 2 | 3 | 4>(1);
  const [busyAction, setBusyAction] = useState(false);
  const [unlockModalOpen, setUnlockModalOpen] = useState(false);
  const [unlockReason, setUnlockReason] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const buildBundleForStudent = (studentId: string): StudentRaporBundle | null => {
    if (!selectedClass || !activeAy || !weightPolicy) return null;
    const student = db.students.find((s) => s.id === studentId);
    if (!student) return null;

    const subjectResults = db.subjects
      .filter((s) => s.isActive)
      .sort((a, b) => a.orderIndex - b.orderIndex)
      .map((subj) =>
        computeStudentSubjectGrade({
          studentId: student.id,
          classId: selectedClass.id,
          subject: subj,
          academicYearId: activeAy.id,
          semester: activeAy.activeSemester,
          assessments: db.assessments,
          scores: db.scores,
          curriculumTP: db.curriculumTP,
          weightPolicy,
          overrides: db.finalGrades,
        })
      );

    return {
      student,
      classroom: selectedClass,
      homeroomTutor: db.tutors.find((t) => t.id === selectedClass.homeroomTutorId),
      institution: db.institution,
      academicYear: activeAy,
      subjectResults,
      attendance: db.attendance.find(
        (a) =>
          a.studentId === student.id &&
          a.classId === selectedClass.id &&
          a.academicYearId === activeAy.id &&
          a.semester === activeAy.activeSemester
      ),
      extracurriculars: db.extracurriculars.filter(
        (e) =>
          e.studentId === student.id &&
          e.classId === selectedClass.id &&
          e.academicYearId === activeAy.id &&
          e.semester === activeAy.activeSemester
      ),
      homeroomNote: db.homeroomNotes.find(
        (n) =>
          n.studentId === student.id &&
          n.classId === selectedClass.id &&
          n.academicYearId === activeAy.id &&
          n.semester === activeAy.activeSemester
      ),
      promotion: db.promotions.find(
        (p) =>
          p.studentId === student.id &&
          p.classId === selectedClass.id &&
          p.academicYearId === activeAy.id
      ),
    };
  };

  const activeBundle = activeStudent ? buildBundleForStudent(activeStudent.id) : null;

  const activeStatusRec: RaporStatusRecord | undefined =
    activeStudent && selectedClass && activeAy
      ? db.raporStatuses.find(
          (r) =>
            r.studentId === activeStudent.id &&
            r.classId === selectedClass.id &&
            r.academicYearId === activeAy.id &&
            r.semester === activeAy.activeSemester
        )
      : undefined;

  const currentStatus: RaporWorkflowStatus = activeStatusRec?.status ?? 'Dalam Proses';
  const isLocked = Boolean(activeStatusRec?.isLocked);

  const handleDownloadSinglePdf = async () => {
    if (!activeBundle) return;
    setBusyAction(true);
    try {
      const blob = await generateStudentRaporPdfBlob(activeBundle);
      const safeName = activeBundle.student.fullName.replace(/[^a-zA-Z0-9_-]+/g, '_');
      triggerBlobDownload(blob, `Rapor_A4_${activeBundle.student.nisn}_${safeName}.pdf`);
      setNotice(`PDF Rapor 4 halaman untuk ${activeBundle.student.fullName} berhasil diunduh.`);
    } finally {
      setBusyAction(false);
    }
  };

  const handleDownloadClassZip = async () => {
    if (!selectedClass) return;
    setBusyAction(true);
    try {
      const bundles = classStudents
        .map((st) => buildBundleForStudent(st.id))
        .filter((b): b is StudentRaporBundle => b !== null);
      if (bundles.length === 0) return;
      const zipBlob = await generateClassRaporZipBlob(bundles);
      const safeClass = selectedClass.name.replace(/[^a-zA-Z0-9_-]+/g, '_');
      triggerBlobDownload(zipBlob, `Rapor_Sekelas_${safeClass}.zip`);
      setNotice(`Paket ZIP berisi ${bundles.length} rapor siswa berhasil diunduh.`);
    } finally {
      setBusyAction(false);
    }
  };

  const handleArchiveDrive = async () => {
    if (!activeBundle) return;
    setBusyAction(true);
    try {
      await onArchiveToDrive(activeBundle);
      setNotice(`Rapor ${activeBundle.student.fullName} diarsipkan ke Google Drive.`);
    } finally {
      setBusyAction(false);
    }
  };

  const renderPageContent = (pageNum: 1 | 2 | 3 | 4, bundle: StudentRaporBundle) => {
    const {
      student,
      classroom,
      homeroomTutor,
      institution,
      academicYear,
      subjectResults,
      attendance,
      extracurriculars,
      homeroomNote,
      promotion,
    } = bundle;

    if (pageNum === 1) {
      return (
        <div className="a4-page mx-auto w-full max-w-[794px] rounded-lg border-[3px] border-double border-[#0f5257] bg-white p-10 text-slate-900 shadow-sm">
          <div className="flex flex-col items-center text-center">
            <img
              src={institution.logoUrl || '/assets/aistudio/image_404bbd66.png'}
              alt="Logo Lembaga"
              referrerPolicy="no-referrer"
              className="h-24 w-24 object-contain"
            />
            <p className="mt-4 font-serif text-sm font-bold tracking-wide text-slate-800">
              PEMERINTAH KABUPATEN GIANYAR · DINAS PENDIDIKAN
            </p>
            <h2 className="mt-1 font-serif text-xl font-bold text-slate-950">
              {institution.name.toUpperCase()}
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              {institution.address}, Kec. {institution.district}, Kab. {institution.regency},{' '}
              {institution.province} {institution.postalCode}
            </p>
            <p className="font-mono text-xs text-slate-600">
              NPSN: {institution.npsn} · Telp: {institution.phone} · Email: {institution.email}
            </p>
          </div>

          <div className="my-6 border-y-2 border-[#0f5257] py-4 text-center">
            <h3 className="font-serif text-lg font-bold tracking-wide text-slate-950">
              LAPORAN HASIL BELAJAR (E-RAPOR)
            </h3>
            <p className="mt-1 text-xs font-semibold text-slate-700">
              PENDIDIKAN KESETARAAN PROGRAM PAKET A (SETARA SEKOLAH DASAR)
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Kurikulum Merdeka · Tahun Ajaran {academicYear.yearLabel} · Semester{' '}
              {academicYear.activeSemester}
            </p>
          </div>

          <div className="mx-auto my-6 max-w-md rounded-lg border border-slate-300 bg-slate-50 px-6 py-4 text-center">
            <p className="text-[11px] font-semibold tracking-wider text-slate-500">
              NAMA PESERTA DIDIK
            </p>
            <p className="mt-1 font-serif text-lg font-bold text-slate-950">
              {student.fullName.toUpperCase()}
            </p>
            <p className="mt-1 font-mono text-xs text-slate-600 tabular-nums">
              NIS: {student.nis} · NISN: {student.nisn} · NIK: {student.nik}
            </p>
          </div>

          <div className="mt-6">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-700">
              Identitas Lengkap Peserta Didik
            </p>
            <table className="w-full text-xs">
              <tbody className="divide-y divide-slate-200">
                {[
                  ['Satuan Pendidikan', institution.name],
                  ['Rombongan Belajar / Fase', `${classroom.name} / ${getFaseLabel(classroom.fase)}`],
                  ['Tempat, Tanggal Lahir', `${student.birthPlace}, ${formatWitaDateLong(student.birthDate)}`],
                  ['Jenis Kelamin / Agama', `${student.gender === 'L' ? 'Laki-laki' : 'Perempuan'} / ${student.religion}`],
                  ['Alamat Peserta Didik', student.address],
                  ['Asal Sekolah / Tgl Diterima', `${student.previousSchool} / ${formatWitaDateLong(student.acceptedDate)}`],
                  ['Nama Ayah / Ibu', `${student.fatherName} / ${student.motherName}`],
                  ['Wali & Pekerjaan Orang Tua', `${student.guardianName} (${student.parentJob})`],
                  ['No. Telepon Orang Tua/Wali', student.parentPhone],
                ].map(([label, val]) => (
                  <tr key={label}>
                    <td className="w-52 py-2 font-medium text-slate-600">{label}</td>
                    <td className="w-4 py-2 text-slate-500">:</td>
                    <td className="py-2 font-medium text-slate-900">{val}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-8 flex items-center justify-between border-t border-slate-200 pt-3 text-[11px] text-slate-500">
            <span>{institution.name}</span>
            <span>Halaman 1 dari 4</span>
          </div>
        </div>
      );
    }

    if (pageNum === 2) {
      return (
        <div className="a4-page mx-auto w-full max-w-[794px] rounded-lg border border-slate-300 bg-white p-10 text-slate-900 shadow-sm">
          <div className="border-b-2 border-[#0f5257] pb-3">
            <h3 className="font-serif text-base font-bold text-slate-950">
              CAPAIAN HASIL BELAJAR MATA PELAJARAN
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Peserta Didik: <span className="font-semibold text-slate-900">{student.fullName}</span>{' '}
              · NISN: <span className="font-mono">{student.nisn}</span> · {classroom.name} (
              {getFaseLabel(classroom.fase)}) · TA {academicYear.yearLabel} (
              {academicYear.activeSemester})
            </p>
          </div>

          <table className="mt-5 w-full border-collapse border border-slate-300 text-xs">
            <thead>
              <tr className="bg-[#0f5257] text-white">
                <th className="border border-slate-300 px-2.5 py-2 text-center w-10">No</th>
                <th className="border border-slate-300 px-3 py-2 text-left w-52">
                  Mata Pelajaran
                </th>
                <th className="border border-slate-300 px-2.5 py-2 text-center w-20">
                  Nilai Akhir
                </th>
                <th className="border border-slate-300 px-3 py-2 text-left">
                  Capaian Kompetensi / Deskripsi Ketercapaian TP
                </th>
              </tr>
            </thead>
            <tbody>
              {subjectResults.map((res, i) => (
                <tr key={res.subject.id} className="align-top">
                  <td className="border border-slate-300 px-2.5 py-2.5 text-center font-mono tabular-nums">
                    {i + 1}
                  </td>
                  <td className="border border-slate-300 px-3 py-2.5 font-semibold text-slate-900">
                    {res.subject.name}
                  </td>
                  <td className="border border-slate-300 px-2.5 py-2.5 text-center font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {res.finalScore !== null ? res.finalScore : '-'}
                  </td>
                  <td className="border border-slate-300 px-3 py-2.5 leading-relaxed text-slate-700">
                    {res.activeDescription}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-8 flex items-center justify-between border-t border-slate-200 pt-3 text-[11px] text-slate-500">
            <span>{institution.name}</span>
            <span>Halaman 2 dari 4</span>
          </div>
        </div>
      );
    }

    if (pageNum === 3) {
      return (
        <div className="a4-page mx-auto w-full max-w-[794px] rounded-lg border border-slate-300 bg-white p-10 text-slate-900 shadow-sm space-y-6">
          <div className="border-b-2 border-[#0f5257] pb-3">
            <h3 className="font-serif text-base font-bold text-slate-950">
              REKAPITULASI KEHADIRAN, EKSTRAKURIKULER & CATATAN WALI KELAS
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Peserta Didik: <span className="font-semibold text-slate-900">{student.fullName}</span>{' '}
              · {classroom.name} · Semester {academicYear.activeSemester}
            </p>
          </div>

          <div>
            <p className="mb-2 text-xs font-bold text-slate-800">
              A. Rekapitulasi Kehadiran Semester
            </p>
            <table className="w-full max-w-md border-collapse border border-slate-300 text-xs">
              <tbody>
                {[
                  ['Hadir Efektif', `${attendance?.present ?? 0} hari`],
                  ['Sakit', `${attendance?.sick ?? 0} hari`],
                  ['Izin', `${attendance?.permit ?? 0} hari`],
                  ['Tanpa Keterangan', `${attendance?.absent ?? 0} hari`],
                ].map(([k, v]) => (
                  <tr key={k}>
                    <td className="border border-slate-300 px-3 py-2 text-slate-700">{k}</td>
                    <td className="border border-slate-300 px-3 py-2 font-mono font-semibold text-slate-900 tabular-nums">
                      {v}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div>
            <p className="mb-2 text-xs font-bold text-slate-800">
              B. Kegiatan Ekstrakurikuler & Pemberdayaan
            </p>
            <table className="w-full border-collapse border border-slate-300 text-xs">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-300 px-2.5 py-2 w-10 text-center">No</th>
                  <th className="border border-slate-300 px-3 py-2 text-left w-48">Kegiatan</th>
                  <th className="border border-slate-300 px-2.5 py-2 text-center w-20">Predikat</th>
                  <th className="border border-slate-300 px-3 py-2 text-left">Keterangan</th>
                </tr>
              </thead>
              <tbody>
                {extracurriculars.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="border border-slate-300 px-3 py-3 text-slate-500">
                      Belum ada kegiatan ekstrakurikuler tercatat.
                    </td>
                  </tr>
                ) : (
                  extracurriculars.map((ex, i) => (
                    <tr key={ex.id}>
                      <td className="border border-slate-300 px-2.5 py-2 text-center font-mono">
                        {i + 1}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 font-medium">
                        {ex.activityName}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2 text-center font-bold">
                        {ex.predicate}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 text-slate-700">
                        {ex.description}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div>
            <p className="mb-2 text-xs font-bold text-slate-800">
              C. Catatan Perkembangan & Pendampingan Wali Kelas
            </p>
            <div className="divide-y divide-slate-300 border border-slate-300 text-xs">
              {[
                ['Perkembangan Belajar', homeroomNote?.developmentNote || '-'],
                ['Potensi Unggulan', homeroomNote?.potentialNote || '-'],
                ['Karakter & Sikap', homeroomNote?.characterNote || '-'],
                ['Saran Pembimbingan Orang Tua', homeroomNote?.parentAdvice || '-'],
                ['Program Pengayaan', homeroomNote?.enrichmentProgram || '-'],
                ['Program Pendampingan', homeroomNote?.mentoringProgram || '-'],
              ].map(([title, body]) => (
                <div key={title} className="p-2.5">
                  <p className="font-semibold text-slate-800">{title}</p>
                  <p className="mt-0.5 text-slate-700">{body}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-3 text-[11px] text-slate-500">
            <span>{institution.name}</span>
            <span>Halaman 3 dari 4</span>
          </div>
        </div>
      );
    }

    return (
      <div className="a4-page mx-auto w-full max-w-[794px] rounded-lg border border-slate-300 bg-white p-10 text-slate-900 shadow-sm space-y-8">
        <div className="border-b-2 border-[#0f5257] pb-3">
          <h3 className="font-serif text-base font-bold text-slate-950">
            KEPUTUSAN & LEMBAR PENGESAHAN RAPOR
          </h3>
          <p className="mt-1 text-xs text-slate-600">
            Peserta Didik: <span className="font-semibold text-slate-900">{student.fullName}</span>{' '}
            · NISN: <span className="font-mono">{student.nisn}</span> · {classroom.name}
          </p>
        </div>

        <div className="rounded-lg border border-[#0f5257] bg-slate-50 p-6">
          <p className="text-xs font-bold uppercase tracking-wider text-[#0f5257]">
            Keputusan Akhir Semester / Tahun Ajaran
          </p>
          <p className="mt-2 text-sm leading-relaxed text-slate-900">
            {academicYear.activeSemester === 'Ganjil'
              ? 'Berdasarkan pencapaian kompetensi pada Semester Ganjil, peserta didik melanjutkan program pembelajaran ke Semester Genap.'
              : promotion?.decision === 'Lulus Paket A'
                ? 'Berdasarkan hasil asesmen akhir dan rapat dewan tutor, peserta didik dinyatakan LULUS Pendidikan Kesetaraan Program Paket A.'
                : promotion?.decision === 'Naik Kelas'
                  ? `Berdasarkan capaian kompetensi tahun ajaran ${academicYear.yearLabel}, peserta didik ditetapkan NAIK KE KELAS ${promotion.targetGradeLevel}.`
                  : promotion?.decision === 'Tinggal Kelas'
                    ? `Peserta didik ditetapkan mengulang pembelajaran pada Kelas ${student.gradeLevel}.`
                    : 'Keputusan kenaikan kelas / kelulusan ditetapkan pada akhir tahun ajaran.'}
          </p>
          {promotion?.note && (
            <p className="mt-2 text-xs text-slate-600">Catatan: {promotion.note}</p>
          )}
        </div>

        <div className="grid grid-cols-2 gap-10 pt-8 text-xs">
          <div>
            <p>Mengetahui,</p>
            <p className="font-medium">Orang Tua / Wali Peserta Didik</p>
            <div className="h-20" />
            <p className="border-b border-slate-400 pb-1 font-bold text-slate-900">
              {student.guardianName && student.guardianName !== '-'
                ? student.guardianName
                : student.fatherName || '........................................'}
            </p>
          </div>

          <div>
            <p>
              {institution.reportPlace}, {formatWitaDateLong(institution.reportDate)}
            </p>
            <p className="font-medium">Wali Kelas / Pamong Belajar</p>
            <div className="h-20" />
            <p className="border-b border-slate-400 pb-1 font-bold text-slate-900">
              {homeroomTutor
                ? `${homeroomTutor.fullName}, ${homeroomTutor.degree}`
                : 'Wali Kelas Paket A'}
            </p>
            <p className="mt-1 font-mono text-[11px] text-slate-600">
              NIP/NUPTK. {homeroomTutor?.nipNuptk || '-'}
            </p>
          </div>
        </div>

        <div className="pt-8 text-center text-xs">
          <p>Mengesahkan,</p>
          <p className="font-medium">{institution.signerTitle || `Kepala ${institution.name}`}</p>
          <div className="mx-auto mt-16 max-w-xs border-b border-slate-400 pb-1 font-bold text-slate-900">
            {institution.headName}
          </div>
          <p className="mt-1 font-mono text-[11px] text-slate-600">NIP. {institution.headNip}</p>
        </div>

        <div className="mt-8 flex items-center justify-between border-t border-slate-200 pt-3 text-[11px] text-slate-500">
          <span>Status Dokumen: {currentStatus}</span>
          <span>Halaman 4 dari 4</span>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Rapor Digital Format A4 (4 Halaman) & Pengesahan
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Pratinjau 4 halaman A4, cetak massal, unduh PDF satuan maupun .ZIP sekelas, pengarsipan
            Google Drive, serta alur finalisasi & kunci nilai resmi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!activeBundle || busyAction}
            onClick={() => void handleDownloadSinglePdf()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Unduh PDF Siswa</span>
          </button>

          <button
            type="button"
            disabled={!activeBundle}
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Cetak A4</span>
          </button>

          <button
            type="button"
            disabled={classStudents.length === 0 || busyAction}
            onClick={() => void handleDownloadClassZip()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <FolderArchive className="h-3.5 w-3.5" />
            <span>Unduh Sekelas (.ZIP)</span>
          </button>

          <button
            type="button"
            disabled={!activeBundle || !googleConnected || busyAction}
            onClick={() => void handleArchiveDrive()}
            title={
              googleConnected
                ? 'Simpan PDF ke folder 06_Arsip_Rapor_PDF di Google Drive'
                : 'Hubungkan Google Drive pada menu Integrasi Workspace terlebih dahulu'
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f5257] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0c4145] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Archive className="h-3.5 w-3.5" />
            <span>Arsipkan ke Drive</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="no-print rounded-lg border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-medium text-teal-900">
          {notice}
        </div>
      )}

      <div className="no-print grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Student & Workflow List */}
        <div className="space-y-4 lg:col-span-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <label className="block text-xs font-semibold text-slate-700">
              Rombongan Belajar
            </label>
            <select
              value={selectedClass?.id ?? ''}
              onChange={(e) => {
                setSelectedClassId(e.target.value);
                setSelectedStudentId('');
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium"
            >
              {db.classrooms.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-3">
              <p className="text-xs font-semibold text-slate-800">
                Daftar Siswa & Status Pengesahan
              </p>
            </div>
            <div className="divide-y divide-slate-200">
              {classStudents.length === 0 ? (
                <p className="px-4 py-6 text-center text-xs text-slate-500">
                  Belum ada anggota di rombel ini.
                </p>
              ) : (
                classStudents.map((st) => {
                  const rec = db.raporStatuses.find(
                    (r) =>
                      r.studentId === st.id &&
                      r.classId === selectedClass?.id &&
                      r.academicYearId === activeAy?.id &&
                      r.semester === activeAy?.activeSemester
                  );
                  const stStatus = rec?.status ?? 'Dalam Proses';
                  const selected = activeStudent?.id === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setSelectedStudentId(st.id)}
                      className={`flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs transition-colors ${
                        selected ? 'bg-teal-50/80' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">{st.fullName}</p>
                        <p className="text-[11px] text-slate-500">{stStatus}</p>
                      </div>
                      {rec?.isLocked && <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600" />}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Workflow & Locking Control Card */}
          {activeStudent && selectedClass && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div>
                <p className="text-xs font-semibold text-slate-800">Alur Finalisasi & Kunci Nilai</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Status saat ini: <span className="font-semibold text-slate-900">{currentStatus}</span>
                </p>
              </div>

              <div className="space-y-1.5">
                {STATUS_ORDER.map((step, i) => {
                  const currentIdx = STATUS_ORDER.indexOf(currentStatus);
                  const reached = i <= currentIdx;
                  return (
                    <div key={step} className="flex items-center gap-2 text-xs">
                      <span
                        className={`h-2 w-2 rounded-full ${
                          reached ? 'bg-[#0f5257]' : 'bg-slate-200'
                        }`}
                      />
                      <span className={reached ? 'font-medium text-slate-900' : 'text-slate-400'}>
                        {step}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-2 border-t border-slate-200 pt-3">
                {canSubmit && currentStatus === 'Dalam Proses' && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateRaporStatus(activeStudent.id, selectedClass.id, 'Menunggu Pemeriksaan')
                    }
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Kirim untuk Pemeriksaan</span>
                  </button>
                )}

                {canSubmit &&
                  (currentStatus === 'Dalam Proses' || currentStatus === 'Menunggu Pemeriksaan') && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateRaporStatus(
                          activeStudent.id,
                          selectedClass.id,
                          'Menunggu Pengesahan'
                        )
                      }
                      className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#0f5257] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0c4145]"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Ajukan Pengesahan ke Kepala UPTD</span>
                    </button>
                  )}

                {canApprove && !isLocked && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateRaporStatus(activeStudent.id, selectedClass.id, 'Disahkan')
                    }
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Sahkan & Kunci Nilai Rapor</span>
                  </button>
                )}

                {canUnlock && isLocked && (
                  <button
                    type="button"
                    onClick={() => setUnlockModalOpen(true)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    <Unlock className="h-3.5 w-3.5" />
                    <span>Buka Kunci Nilai (Dengan Alasan)</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Preview Area */}
        <div className="space-y-4 lg:col-span-8">
          {!activeBundle ? (
            <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
              Pilih rombongan belajar dan peserta didik untuk melihat pratinjau rapor A4 4 halaman.
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2.5">
                <span className="text-xs font-semibold text-slate-700">
                  Pratinjau Halaman Rapor A4
                </span>
                <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                  {([1, 2, 3, 4] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setActivePage(p)}
                      className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                        activePage === p
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Hal {p}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto pb-4">
                {renderPageContent(activePage, activeBundle)}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Print-Only All 4 Pages Rendered Sequentially */}
      {activeBundle && (
        <div className="hidden print:block print-only-container space-y-0">
          {([1, 2, 3, 4] as const).map((p) => (
            <div key={p}>{renderPageContent(p, activeBundle)}</div>
          ))}
        </div>
      )}

      {/* Unlock Reason Modal */}
      {unlockModalOpen && activeStudent && selectedClass && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-base font-semibold text-slate-900">
              Buka Kunci Nilai Rapor
            </h3>
            <p className="text-xs text-slate-600">
              Pembukaan kunci nilai untuk{' '}
              <span className="font-semibold text-slate-900">{activeStudent.fullName}</span> akan
              dicatat permanen pada Audit Log lembaga.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Alasan Resmi Pembukaan Kunci
              </label>
              <textarea
                rows={3}
                required
                value={unlockReason}
                onChange={(e) => setUnlockReason(e.target.value)}
                placeholder="Contoh: Perbaikan input nilai sumatif mata pelajaran Matematika sesuai berita acara tutor."
                className="mt-1.5 w-full rounded-lg border border-slate-300 p-2.5 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setUnlockModalOpen(false)}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={!unlockReason.trim()}
                onClick={() => {
                  onUpdateRaporStatus(activeStudent.id, selectedClass.id, 'Dalam Proses', {
                    unlockReason: unlockReason.trim(),
                  });
                  setUnlockReason('');
                  setUnlockModalOpen(false);
                }}
                className="rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
              >
                Konfirmasi Buka Kunci
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
