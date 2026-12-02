import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import {
  AcademicYear,
  AttendanceRecord,
  Classroom,
  ExtracurricularEntry,
  HomeroomNote,
  InstitutionProfile,
  PromotionDecision,
  Student,
  Tutor,
} from '../types';
import { ComputedSubjectResult } from './gradingEngine';
import { formatWitaDateLong, getFaseLabel } from '../utils/wita';

export interface StudentRaporBundle {
  student: Student;
  classroom: Classroom;
  homeroomTutor?: Tutor;
  institution: InstitutionProfile;
  academicYear: AcademicYear;
  subjectResults: ComputedSubjectResult[];
  attendance?: AttendanceRecord;
  extracurriculars: ExtracurricularEntry[];
  homeroomNote?: HomeroomNote;
  promotion?: PromotionDecision;
}

async function loadImageAsDataUrl(url: string): Promise<string | null> {
  try {
    if (!url) return null;
    if (url.startsWith('data:image/')) return url;
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function generateStudentRaporPdfBlob(bundle: StudentRaporBundle): Promise<Blob> {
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

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const logoDataUrl = await loadImageAsDataUrl(institution.logoUrl);

  const drawPageFooter = (pageNum: number) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.line(15, 282, 195, 282);
    doc.text(
      `E-Rapor Pendidikan Kesetaraan Paket A · ${institution.name} · ${student.fullName} (${student.nisn})`,
      15,
      287
    );
    doc.text(`Halaman ${pageNum} dari 4`, 195, 287, { align: 'right' });
    doc.setTextColor(15, 23, 42);
  };

  // ==================== HALAMAN 1: SAMPUL & IDENTITAS ====================
  doc.setDrawColor(15, 82, 87);
  doc.setLineWidth(0.7);
  doc.rect(12, 12, 186, 266);
  doc.setLineWidth(0.2);
  doc.rect(14, 14, 182, 262);

  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, 'PNG', 87, 24, 36, 36);
    } catch {
      // ignore if image format is unsupported
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('PEMERINTAH KABUPATEN GIANYAR', 105, 68, { align: 'center' });
  doc.text('DINAS PENDIDIKAN', 105, 74, { align: 'center' });
  doc.setFontSize(14);
  doc.text(institution.name.toUpperCase(), 105, 81, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `${institution.address}, Kec. ${institution.district}, Kab. ${institution.regency}, ${institution.province}`,
    105,
    88,
    { align: 'center' }
  );
  doc.text(`NPSN: ${institution.npsn} · Telp: ${institution.phone} · Email: ${institution.email}`, 105, 93, {
    align: 'center',
  });

  doc.setDrawColor(15, 82, 87);
  doc.setLineWidth(0.6);
  doc.line(25, 98, 185, 98);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('LAPORAN HASIL BELAJAR (RAPOR)', 105, 112, { align: 'center' });
  doc.setFontSize(11.5);
  doc.text('PENDIDIKAN KESETARAAN PROGRAM PAKET A (SETARA SD)', 105, 119, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text(
    `Kurikulum Merdeka · Tahun Ajaran ${academicYear.yearLabel} · Semester ${academicYear.activeSemester}`,
    105,
    126,
    { align: 'center' }
  );

  // Student Name Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(30, 134, 150, 22, 2, 2, 'FD');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('NAMA PESERTA DIDIK', 105, 141, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(student.fullName.toUpperCase(), 105, 149, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`NIS: ${student.nis}   |   NISN: ${student.nisn}   |   NIK: ${student.nik}`, 105, 154, {
    align: 'center',
  });

  // Identity Table
  let y = 168;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('IDENTITAS PESERTA DIDIK & SATUAN PENDIDIKAN', 24, y);
  y += 6;

  const identityRows: [string, string][] = [
    ['Satuan Pendidikan', institution.name],
    ['NPSN', institution.npsn],
    ['Rombongan Belajar / Fase', `${classroom.name} / ${getFaseLabel(classroom.fase)}`],
    ['Tempat, Tanggal Lahir', `${student.birthPlace}, ${formatWitaDateLong(student.birthDate)}`],
    ['Jenis Kelamin / Agama', `${student.gender === 'L' ? 'Laki-laki' : 'Perempuan'} / ${student.religion}`],
    ['Alamat Peserta Didik', student.address],
    ['Asal Sekolah / Tgl Diterima', `${student.previousSchool} / ${formatWitaDateLong(student.acceptedDate)}`],
    ['Nama Ayah / Ibu', `${student.fatherName} / ${student.motherName}`],
    ['Wali & Pekerjaan Orang Tua', `${student.guardianName} (${student.parentJob})`],
    ['Telepon Orang Tua / Wali', student.parentPhone],
  ];

  doc.setFontSize(9.5);
  identityRows.forEach(([label, value]) => {
    doc.setFont('helvetica', 'normal');
    doc.text(label, 24, y);
    doc.text(':', 76, y);
    const wrapped = doc.splitTextToSize(value || '-', 104);
    doc.text(wrapped, 80, y);
    y += Math.max(6.5, wrapped.length * 4.8);
  });

  drawPageFooter(1);

  // ==================== HALAMAN 2: CAPAIAN HASIL BELAJAR ====================
  doc.addPage();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('CAPAIAN HASIL BELAJAR MATA PELAJARAN', 15, 20);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Nama: ${student.fullName} · NISN: ${student.nisn} · Kelas: ${classroom.name} (${getFaseLabel(classroom.fase)}) · TA ${academicYear.yearLabel} (${academicYear.activeSemester})`,
    15,
    26
  );
  doc.line(15, 29, 195, 29);

  y = 35;
  // Table header
  doc.setFillColor(15, 82, 87);
  doc.setTextColor(255, 255, 255);
  doc.rect(15, y, 180, 9, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('No', 18, y + 6);
  doc.text('Mata Pelajaran', 28, y + 6);
  doc.text('Nilai', 93, y + 6, { align: 'center' });
  doc.text('Capaian Kompetensi / Deskripsi Ketercapaian TP', 105, y + 6);
  doc.setTextColor(15, 23, 42);
  y += 9;

  subjectResults.forEach((res, idx) => {
    const descLines = doc.splitTextToSize(res.activeDescription, 86);
    const subjLines = doc.splitTextToSize(res.subject.name, 56);
    const rowH = Math.max(12, descLines.length * 4.4 + 4, subjLines.length * 4.5 + 4);

    if (y + rowH > 274) {
      drawPageFooter(2);
      doc.addPage();
      y = 20;
    }

    doc.setDrawColor(203, 213, 225);
    doc.rect(15, y, 10, rowH);
    doc.rect(25, y, 60, rowH);
    doc.rect(85, y, 16, rowH);
    doc.rect(101, y, 94, rowH);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(String(idx + 1), 20, y + 6, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.text(subjLines, 27, y + 6);
    doc.setFontSize(10);
    doc.text(res.finalScore !== null ? String(res.finalScore) : '-', 93, y + 6.5, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(descLines, 103, y + 5.5);
    y += rowH;
  });

  drawPageFooter(2);

  // ==================== HALAMAN 3: PRESENSI, EKSKUL & CATATAN WALI ====================
  doc.addPage();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('PRESENSI, EKSTRAKURIKULER & CATATAN WALI KELAS', 15, 20);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Nama: ${student.fullName} · Kelas: ${classroom.name} · Semester ${academicYear.activeSemester}`, 15, 26);
  doc.line(15, 29, 195, 29);

  y = 37;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('A. Rekapitulasi Ketidakhadiran & Kehadiran Semester', 15, y);
  y += 5;

  const attRows: [string, string][] = [
    ['Hadir Efektif', `${attendance?.present ?? 0} hari`],
    ['Sakit', `${attendance?.sick ?? 0} hari`],
    ['Izin', `${attendance?.permit ?? 0} hari`],
    ['Tanpa Keterangan', `${attendance?.absent ?? 0} hari`],
  ];

  attRows.forEach(([k, v]) => {
    doc.setDrawColor(203, 213, 225);
    doc.rect(15, y, 90, 8);
    doc.rect(105, y, 90, 8);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text(k, 18, y + 5.5);
    doc.setFont('helvetica', 'bold');
    doc.text(v, 108, y + 5.5);
    y += 8;
  });

  y += 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('B. Kegiatan Ekstrakurikuler & Pemberdayaan', 15, y);
  y += 5;

  doc.setFillColor(241, 245, 249);
  doc.rect(15, y, 180, 8, 'FD');
  doc.setFontSize(9);
  doc.text('No', 18, y + 5.5);
  doc.text('Kegiatan', 28, y + 5.5);
  doc.text('Predikat', 92, y + 5.5, { align: 'center' });
  doc.text('Keterangan', 105, y + 5.5);
  y += 8;

  if (extracurriculars.length === 0) {
    doc.rect(15, y, 180, 9);
    doc.setFont('helvetica', 'normal');
    doc.text('Belum ada kegiatan ekstrakurikuler tercatat pada semester ini.', 18, y + 6);
    y += 9;
  } else {
    extracurriculars.forEach((ex, i) => {
      const lines = doc.splitTextToSize(ex.description, 88);
      const h = Math.max(9, lines.length * 4.5 + 3);
      doc.rect(15, y, 10, h);
      doc.rect(25, y, 58, h);
      doc.rect(83, y, 18, h);
      doc.rect(101, y, 94, h);
      doc.setFont('helvetica', 'normal');
      doc.text(String(i + 1), 20, y + 6, { align: 'center' });
      doc.text(ex.activityName, 27, y + 6);
      doc.setFont('helvetica', 'bold');
      doc.text(ex.predicate, 92, y + 6, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.text(lines, 103, y + 5.5);
      y += h;
    });
  }

  y += 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('C. Catatan Perkembangan & Pendampingan Wali Kelas', 15, y);
  y += 5;

  const noteFields: [string, string][] = [
    ['Perkembangan Belajar', homeroomNote?.developmentNote || '-'],
    ['Potensi Unggulan', homeroomNote?.potentialNote || '-'],
    ['Karakter & Sikap', homeroomNote?.characterNote || '-'],
    ['Saran Pembimbingan Orang Tua', homeroomNote?.parentAdvice || '-'],
    ['Program Pengayaan', homeroomNote?.enrichmentProgram || '-'],
    ['Program Pendampingan', homeroomNote?.mentoringProgram || '-'],
  ];

  noteFields.forEach(([title, body]) => {
    const lines = doc.splitTextToSize(body, 172);
    const h = Math.max(12, lines.length * 4.5 + 7);
    doc.setDrawColor(203, 213, 225);
    doc.rect(15, y, 180, h);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.text(title, 18, y + 5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(lines, 18, y + 10);
    y += h;
  });

  drawPageFooter(3);

  // ==================== HALAMAN 4: KEPUTUSAN & PENGESAHAN ====================
  doc.addPage();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('KEPUTUSAN & LEMBAR PENGESAHAN RAPOR', 15, 20);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Peserta Didik: ${student.fullName} · NISN: ${student.nisn} · ${classroom.name}`, 15, 26);
  doc.line(15, 29, 195, 29);

  y = 40;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(15, 82, 87);
  doc.roundedRect(15, y, 180, 46, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('KEPUTUSAN AKHIR SEMESTER / TAHUN AJARAN', 22, y + 10);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);

  const decisionText =
    academicYear.activeSemester === 'Ganjil'
      ? 'Berdasarkan capaian kompetensi semester ganjil, peserta didik melanjutkan pembelajaran ke Semester Genap.'
      : promotion?.decision === 'Lulus Paket A'
        ? 'Berdasarkan hasil asesmen akhir dan kriteria kelulusan Pendidikan Kesetaraan Paket A, peserta didik dinyatakan: LULUS PENDIDIKAN KESETARAAN PAKET A.'
        : promotion?.decision === 'Naik Kelas'
          ? `Berdasarkan pencapaian seluruh kompetensi pada tahun ajaran ${academicYear.yearLabel}, peserta didik ditetapkan: NAIK KE KELAS ${promotion.targetGradeLevel}.`
          : promotion?.decision === 'Tinggal Kelas'
            ? `Berdasarkan hasil evaluasi capaian pembelajaran, peserta didik memerlukan pengulangan pada Kelas ${student.gradeLevel}.`
            : 'Keputusan kenaikan kelas / kelulusan ditetapkan pada rapat pleno akhir tahun ajaran.';

  const decLines = doc.splitTextToSize(decisionText, 166);
  doc.text(decLines, 22, y + 20);
  if (promotion?.note) {
    doc.setFontSize(9);
    doc.text(`Catatan Keputusan: ${promotion.note}`, 22, y + 38);
  }

  // Signature Blocks
  y = 115;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);

  // Left: Orang Tua / Wali
  doc.text('Mengetahui,', 25, y);
  doc.text('Orang Tua / Wali Peserta Didik', 25, y + 6);
  doc.line(25, y + 32, 82, y + 32);
  doc.setFont('helvetica', 'bold');
  doc.text(student.guardianName && student.guardianName !== '-' ? student.guardianName : student.fatherName || '........................', 25, y + 37);

  // Right: Wali Kelas
  doc.setFont('helvetica', 'normal');
  doc.text(`${institution.reportPlace}, ${formatWitaDateLong(institution.reportDate)}`, 122, y);
  doc.text('Wali Kelas / Pamong Belajar', 122, y + 6);
  doc.line(122, y + 32, 185, y + 32);
  doc.setFont('helvetica', 'bold');
  doc.text(
    homeroomTutor ? `${homeroomTutor.fullName}, ${homeroomTutor.degree}` : 'Wali Kelas Paket A',
    122,
    y + 37
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`NIP/NUPTK. ${homeroomTutor?.nipNuptk || '-'}`, 122, y + 42);

  // Center Bottom: Kepala UPTD SPNF SKB
  y = 182;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Mengesahkan,', 105, y, { align: 'center' });
  doc.text(institution.signerTitle || `Kepala ${institution.name}`, 105, y + 6, { align: 'center' });
  doc.line(70, y + 34, 140, y + 34);
  doc.setFont('helvetica', 'bold');
  doc.text(institution.headName, 105, y + 39, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`NIP. ${institution.headNip}`, 105, y + 44, { align: 'center' });

  drawPageFooter(4);

  return doc.output('blob');
}

export async function generateClassRaporZipBlob(bundles: StudentRaporBundle[]): Promise<Blob> {
  const zip = new JSZip();
  for (const bundle of bundles) {
    const pdfBlob = await generateStudentRaporPdfBlob(bundle);
    const safeName = bundle.student.fullName.replace(/[^a-zA-Z0-9_-]+/g, '_');
    const fileName = `Rapor_${bundle.student.nisn || bundle.student.nis}_${safeName}.pdf`;
    zip.file(fileName, pdfBlob);
  }
  return zip.generateAsync({ type: 'blob' });
}
