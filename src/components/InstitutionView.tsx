import React, { useState } from 'react';
import { Calendar, Image as ImageIcon, Plus, Save, Upload } from 'lucide-react';
import {
  AcademicYear,
  InstitutionProfile,
  SemesterType,
} from '../types';
import { createId, formatWitaDateLong, nowIso } from '../utils/wita';

interface InstitutionViewProps {
  institution: InstitutionProfile;
  academicYears: AcademicYear[];
  canEdit: boolean;
  googleConnected: boolean;
  onSaveInstitution: (next: InstitutionProfile) => void;
  onUploadLogoToDrive: (file: File) => Promise<string | null>;
  onAddAcademicYear: (ay: AcademicYear) => void;
  onSetActiveAcademicYear: (id: string, semester: SemesterType) => void;
}

export const InstitutionView: React.FC<InstitutionViewProps> = ({
  institution,
  academicYears,
  canEdit,
  googleConnected,
  onSaveInstitution,
  onUploadLogoToDrive,
  onAddAcademicYear,
  onSetActiveAcademicYear,
}) => {
  const [form, setForm] = useState<InstitutionProfile>({ ...institution });
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const [newYearLabel, setNewYearLabel] = useState('2027/2028');
  const [newStartDate, setNewStartDate] = useState('2027-07-12');
  const [newEndDate, setNewEndDate] = useState('2028-06-17');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    onSaveInstitution({ ...form, updatedAt: nowIso() });
    setSavedNotice('Identitas lembaga tersimpan dan diterapkan ke kop rapor.');
    setTimeout(() => setSavedNotice(null), 4000);
  };

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !canEdit) return;
    setUploadingLogo(true);
    try {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setForm((prev) => ({ ...prev, logoUrl: reader.result as string }));
        }
      };
      reader.readAsDataURL(file);

      if (googleConnected) {
        await onUploadLogoToDrive(file);
      }
      setSavedNotice('Logo lembaga diperbarui.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleCreateYear = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !newYearLabel.trim()) return;
    onAddAcademicYear({
      id: createId('ay'),
      yearLabel: newYearLabel.trim(),
      activeSemester: 'Ganjil',
      isActive: false,
      startDate: newStartDate,
      endDate: newEndDate,
    });
    setSavedNotice(`Tahun ajaran ${newYearLabel} ditambahkan.`);
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-xl font-bold text-slate-900">
          Identitas Lembaga & Kalender Akademik
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Pengaturan profil resmi UPTD SPNF SKB Kabupaten Gianyar untuk kop surat dan kolom
          pengesahan rapor serta pengelolaan tahun ajaran dan semester aktif.
        </p>
      </div>

      {savedNotice && (
        <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-xs font-medium text-teal-900">
          {savedNotice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Identitas Lembaga Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-4">
              <img
                src={form.logoUrl || '/assets/aistudio/image_404bbd66.png'}
                alt="Logo Lembaga"
                referrerPolicy="no-referrer"
                className="h-16 w-16 rounded-lg border border-slate-200 bg-slate-50 object-contain p-1.5"
              />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Logo Resmi Lembaga</h2>
                <p className="text-xs text-slate-500">
                  Ditampilkan pada sampul dan kop rapor A4. Tersimpan ke folder 02 Logo & Foto
                  Siswa.
                </p>
                {canEdit && (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{uploadingLogo ? 'Mengunggah...' : 'Unggah Logo Baru'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handleLogoFileChange(e)}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          logoUrl: '/assets/aistudio/image_404bbd66.png',
                        }))
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                      <span>Gunakan Lambang Gianyar</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Nama Satuan Pendidikan
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">NPSN</label>
              <input
                type="text"
                disabled={!canEdit}
                value={form.npsn}
                onChange={(e) => setForm({ ...form, npsn: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Nomor Telepon</label>
              <input
                type="text"
                disabled={!canEdit}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">Alamat Lengkap</label>
              <input
                type="text"
                disabled={!canEdit}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Kecamatan</label>
              <input
                type="text"
                disabled={!canEdit}
                value={form.district}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Kabupaten / Kota</label>
              <input
                type="text"
                disabled={!canEdit}
                value={form.regency}
                onChange={(e) => setForm({ ...form, regency: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Email Lembaga</label>
              <input
                type="email"
                disabled={!canEdit}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Kode Pos</label>
              <input
                type="text"
                disabled={!canEdit}
                value={form.postalCode}
                onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm disabled:bg-slate-50"
              />
            </div>

            <div className="border-t border-slate-200 pt-4 sm:col-span-2">
              <p className="text-xs font-semibold text-slate-900">
                Data Penandatangan & Pengesahan Rapor
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Nama Kepala UPTD SPNF SKB
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={form.headName}
                onChange={(e) => setForm({ ...form, headName: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">NIP Kepala UPTD</label>
              <input
                type="text"
                disabled={!canEdit}
                value={form.headNip}
                onChange={(e) => setForm({ ...form, headNip: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Jabatan Penandatangan
              </label>
              <input
                type="text"
                disabled={!canEdit}
                value={form.signerTitle}
                onChange={(e) => setForm({ ...form, signerTitle: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Tempat Terbit Rapor
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={form.reportPlace}
                  onChange={(e) => setForm({ ...form, reportPlace: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Tanggal Terbit Rapor
                </label>
                <input
                  type="date"
                  disabled={!canEdit}
                  value={form.reportDate}
                  onChange={(e) => setForm({ ...form, reportDate: e.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                />
              </div>
            </div>
          </div>

          {canEdit && (
            <div className="flex justify-end border-t border-slate-200 pt-4">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-[#0f5257] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0c4145] whitespace-nowrap shrink-0"
              >
                <Save className="h-4 w-4" />
                <span>Simpan Identitas Lembaga</span>
              </button>
            </div>
          )}
        </form>

        {/* Kalender Akademik */}
        <div className="space-y-6 lg:col-span-4">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#0f5257]" />
              <h2 className="text-base font-semibold text-slate-900">Tahun Ajaran & Semester</h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Pilih tahun ajaran aktif dan beralih antara Semester Ganjil atau Genap.
            </p>

            <div className="mt-4 space-y-3">
              {academicYears.map((ay) => (
                <div
                  key={ay.id}
                  className={`rounded-lg border p-4 ${
                    ay.isActive ? 'border-[#0f5257] bg-teal-50/40' : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                        TA {ay.yearLabel}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatWitaDateLong(ay.startDate)} – {formatWitaDateLong(ay.endDate)}
                      </p>
                    </div>
                    {ay.isActive && (
                      <span className="text-xs font-semibold text-[#0f5257]">Aktif</span>
                    )}
                  </div>

                  {canEdit && (
                    <div className="mt-3 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSetActiveAcademicYear(ay.id, 'Ganjil')}
                        className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                          ay.isActive && ay.activeSemester === 'Ganjil'
                            ? 'bg-[#0f5257] text-white'
                            : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        Semester Ganjil
                      </button>
                      <button
                        type="button"
                        onClick={() => onSetActiveAcademicYear(ay.id, 'Genap')}
                        className={`flex-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                          ay.isActive && ay.activeSemester === 'Genap'
                            ? 'bg-[#0f5257] text-white'
                            : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        Semester Genap
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {canEdit && (
              <form onSubmit={handleCreateYear} className="mt-6 space-y-3 border-t border-slate-200 pt-5">
                <p className="text-xs font-semibold text-slate-800">Tambah Tahun Ajaran Baru</p>
                <input
                  type="text"
                  value={newYearLabel}
                  onChange={(e) => setNewYearLabel(e.target.value)}
                  placeholder="2027/2028"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={newStartDate}
                    onChange={(e) => setNewStartDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                  />
                  <input
                    type="date"
                    value={newEndDate}
                    onChange={(e) => setNewEndDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Tambah Tahun Ajaran</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
