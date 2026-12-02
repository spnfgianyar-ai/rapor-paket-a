import * as XLSX from 'xlsx';
import {
  AttendanceRecord,
  Classroom,
  Student,
  StudentStatus,
  Subject,
  Tutor,
} from '../types';
import { createId, nowIso } from '../utils/wita';

export function exportStudentsToXlsx(students: Student[]): Blob {
  const rows = students.map((s, idx) => ({
    No: idx + 1,
    NIS: s.nis,
    NISN: s.nisn,
    NIK: s.nik,
    'Nama Lengkap': s.fullName,
    'Jenis Kelamin (L/P)': s.gender,
    'Tempat Lahir': s.birthPlace,
    'Tanggal Lahir (YYYY-MM-DD)': s.birthDate,
    Agama: s.religion,
    Alamat: s.address,
    'Nama Ayah': s.fatherName,
    'Nama Ibu': s.motherName,
    'Nama Wali': s.guardianName,
    'Pekerjaan Orang Tua': s.parentJob,
    'No HP Orang Tua': s.parentPhone,
    'Asal Sekolah': s.previousSchool,
    'Tanggal Diterima': s.acceptedDate,
    'Diterima di Kelas': s.acceptedClass,
    'Tingkat Kelas Sekarang': s.gradeLevel,
    Status: s.status,
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Peserta_Didik');
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export function exportStudentTemplateXlsx(): Blob {
  const sample = [
    {
      NIS: 'PA260101',
      NISN: '0151234567',
      NIK: '5104031205150001',
      'Nama Lengkap': 'I Putu Arya Wiguna',
      'Jenis Kelamin (L/P)': 'L',
      'Tempat Lahir': 'Gianyar',
      'Tanggal Lahir (YYYY-MM-DD)': '2015-05-12',
      Agama: 'Hindu',
      Alamat: 'Br. Teges Kawan, Peliatan, Ubud, Gianyar',
      'Nama Ayah': 'I Wayan Sudarma',
      'Nama Ibu': 'Ni Made Sariani',
      'Nama Wali': '-',
      'Pekerjaan Orang Tua': 'Pengrajin Kayu',
      'No HP Orang Tua': '081236778899',
      'Asal Sekolah': 'SDN 1 Peliatan',
      'Tanggal Diterima': '2026-07-13',
      'Diterima di Kelas': 4,
      'Tingkat Kelas Sekarang': 4,
      Status: 'Aktif',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(sample);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template_Peserta_Didik');
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export async function importStudentsFromXlsx(file: File): Promise<Student[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

  return rows
    .filter((r) => String(r['Nama Lengkap'] ?? r['fullName'] ?? '').trim() !== '')
    .map((r) => ({
      id: createId('std'),
      nis: String(r['NIS'] ?? r['nis'] ?? '').trim(),
      nisn: String(r['NISN'] ?? r['nisn'] ?? '').trim(),
      nik: String(r['NIK'] ?? r['nik'] ?? '').trim(),
      fullName: String(r['Nama Lengkap'] ?? r['fullName'] ?? '').trim(),
      gender: String(r['Jenis Kelamin (L/P)'] ?? r['gender'] ?? 'L').toUpperCase().startsWith('P')
        ? 'P'
        : 'L',
      birthPlace: String(r['Tempat Lahir'] ?? r['birthPlace'] ?? 'Gianyar').trim(),
      birthDate: String(r['Tanggal Lahir (YYYY-MM-DD)'] ?? r['birthDate'] ?? '2016-01-01').trim(),
      religion: String(r['Agama'] ?? r['religion'] ?? 'Hindu').trim(),
      address: String(r['Alamat'] ?? r['address'] ?? '').trim(),
      fatherName: String(r['Nama Ayah'] ?? r['fatherName'] ?? '').trim(),
      motherName: String(r['Nama Ibu'] ?? r['motherName'] ?? '').trim(),
      guardianName: String(r['Nama Wali'] ?? r['guardianName'] ?? '-').trim(),
      parentJob: String(r['Pekerjaan Orang Tua'] ?? r['parentJob'] ?? '').trim(),
      parentPhone: String(r['No HP Orang Tua'] ?? r['parentPhone'] ?? '').trim(),
      previousSchool: String(r['Asal Sekolah'] ?? r['previousSchool'] ?? '').trim(),
      acceptedDate: String(r['Tanggal Diterima'] ?? r['acceptedDate'] ?? '2026-07-13').trim(),
      acceptedClass: Number(r['Diterima di Kelas'] ?? r['acceptedClass'] ?? 1) || 1,
      gradeLevel: Number(r['Tingkat Kelas Sekarang'] ?? r['gradeLevel'] ?? 1) || 1,
      status: (String(r['Status'] ?? 'Aktif').trim() as StudentStatus) || 'Aktif',
      createdAt: nowIso(),
    }));
}

export function exportTutorsToXlsx(tutors: Tutor[]): Blob {
  const rows = tutors.map((t, idx) => ({
    No: idx + 1,
    'NIP / NUPTK': t.nipNuptk,
    'Nama Lengkap': t.fullName,
    Gelar: t.degree,
    'Jenis Kelamin (L/P)': t.gender,
    'Pendidikan Terakhir': t.education,
    'Mata Pelajaran Ampuan': t.subjects.join(', '),
    'No HP': t.phone,
    Email: t.email,
    Alamat: t.address,
    Status: t.status,
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data_Tutor');
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export async function importTutorsFromXlsx(file: File): Promise<Tutor[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

  return rows
    .filter((r) => String(r['Nama Lengkap'] ?? r['fullName'] ?? '').trim() !== '')
    .map((r) => ({
      id: createId('tut'),
      nipNuptk: String(r['NIP / NUPTK'] ?? r['nipNuptk'] ?? '-').trim(),
      fullName: String(r['Nama Lengkap'] ?? r['fullName'] ?? '').trim(),
      degree: String(r['Gelar'] ?? r['degree'] ?? 'S.Pd.').trim(),
      gender: String(r['Jenis Kelamin (L/P)'] ?? r['gender'] ?? 'L').toUpperCase().startsWith('P')
        ? 'P'
        : 'L',
      education: String(r['Pendidikan Terakhir'] ?? r['education'] ?? 'S1 Pendidikan').trim(),
      subjects: String(r['Mata Pelajaran Ampuan'] ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      phone: String(r['No HP'] ?? r['phone'] ?? '').trim(),
      email: String(r['Email'] ?? r['email'] ?? '').trim(),
      address: String(r['Alamat'] ?? r['address'] ?? 'Gianyar').trim(),
      status: String(r['Status'] ?? 'Aktif') === 'Nonaktif' ? 'Nonaktif' : 'Aktif',
      createdAt: nowIso(),
    }));
}

export function exportGradeRecapXlsx(params: {
  classroom: Classroom;
  students: Student[];
  subjects: Subject[];
  getScore: (studentId: string, subjectId: string) => number | null;
  attendance: AttendanceRecord[];
}): Blob {
  const { classroom, students, subjects, getScore, attendance } = params;
  const rows = students.map((st, idx) => {
    const row: Record<string, string | number> = {
      No: idx + 1,
      NIS: st.nis,
      NISN: st.nisn,
      'Nama Peserta Didik': st.fullName,
      Kelas: classroom.name,
    };
    let total = 0;
    let count = 0;
    subjects.forEach((subj) => {
      const val = getScore(st.id, subj.id);
      row[subj.code] = val !== null ? val : '-';
      if (val !== null) {
        total += val;
        count += 1;
      }
    });
    const att = attendance.find((a) => a.studentId === st.id && a.classId === classroom.id);
    row['Rata-Rata'] = count > 0 ? Number((total / count).toFixed(1)) : '-';
    row['Hadir'] = att?.present ?? 0;
    row['Sakit'] = att?.sick ?? 0;
    row['Izin'] = att?.permit ?? 0;
    row['Tanpa Ket.'] = att?.absent ?? 0;
    return row;
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Rekap_Nilai_Kehadiran');
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
