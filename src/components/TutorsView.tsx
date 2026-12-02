import React, { useMemo, useState } from 'react';
import { Download, Edit2, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { Subject, Tutor } from '../types';
import { createId, nowIso } from '../utils/wita';
import {
  exportTutorsToXlsx,
  importTutorsFromXlsx,
  triggerBlobDownload,
} from '../services/excelService';

interface TutorsViewProps {
  tutors: Tutor[];
  subjects: Subject[];
  canEdit: boolean;
  onAddTutor: (t: Tutor) => void;
  onUpdateTutor: (t: Tutor) => void;
  onDeleteTutor: (id: string) => void;
  onBulkImportTutors: (list: Tutor[]) => void;
}

export const TutorsView: React.FC<TutorsViewProps> = ({
  tutors,
  subjects,
  canEdit,
  onAddTutor,
  onUpdateTutor,
  onDeleteTutor,
  onBulkImportTutors,
}) => {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Tutor | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [form, setForm] = useState<Omit<Tutor, 'id' | 'createdAt'>>({
    nipNuptk: '',
    fullName: '',
    degree: 'S.Pd.',
    gender: 'L',
    education: 'S1 Pendidikan',
    subjects: [],
    phone: '',
    email: '',
    address: '',
    status: 'Aktif',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tutors;
    return tutors.filter(
      (t) =>
        t.fullName.toLowerCase().includes(q) ||
        t.nipNuptk.toLowerCase().includes(q) ||
        t.email.toLowerCase().includes(q)
    );
  }, [tutors, search]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      nipNuptk: '',
      fullName: '',
      degree: 'S.Pd.',
      gender: 'L',
      education: 'S1 Pendidikan',
      subjects: [],
      phone: '',
      email: '',
      address: '',
      status: 'Aktif',
    });
    setModalOpen(true);
  };

  const openEdit = (t: Tutor) => {
    setEditing(t);
    setForm({
      nipNuptk: t.nipNuptk,
      fullName: t.fullName,
      degree: t.degree,
      gender: t.gender,
      education: t.education,
      subjects: [...t.subjects],
      phone: t.phone,
      email: t.email,
      address: t.address,
      status: t.status,
    });
    setModalOpen(true);
  };

  const toggleSubject = (subjId: string) => {
    setForm((prev) => ({
      ...prev,
      subjects: prev.subjects.includes(subjId)
        ? prev.subjects.filter((id) => id !== subjId)
        : [...prev.subjects, subjId],
    }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    if (editing) {
      onUpdateTutor({ ...editing, ...form });
      setNotice(`Data tutor ${form.fullName} diperbarui.`);
    } else {
      onAddTutor({
        id: createId('tut'),
        createdAt: nowIso(),
        ...form,
      });
      setNotice(`Tutor baru ${form.fullName} ditambahkan.`);
    }
    setModalOpen(false);
  };

  const handleImportXlsx = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const imported = await importTutorsFromXlsx(file);
    if (imported.length > 0) {
      onBulkImportTutors(imported);
      setNotice(`${imported.length} data tutor berhasil diimpor dari Excel.`);
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Data Tutor & Pamong Belajar</h1>
          <p className="mt-1 text-sm text-slate-600">
            Pengelolaan profil pendidik Pendidikan Kesetaraan Paket A beserta mata pelajaran yang
            diampu.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => triggerBlobDownload(exportTutorsToXlsx(tutors), 'Data_Tutor_SKB_Gianyar.xlsx')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Ekspor Excel</span>
          </button>

          {canEdit && (
            <>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0">
                <Upload className="h-3.5 w-3.5" />
                <span>Impor Excel</span>
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={(e) => void handleImportXlsx(e)}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f5257] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c4145] whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Tutor</span>
              </button>
            </>
          )}
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-medium text-teal-900">
          {notice}
        </div>
      )}

      <div className="flex items-center justify-between gap-4">
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama tutor atau NIP/NUPTK..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs focus:border-[#0f5257] focus:outline-none"
          />
        </div>
        <span className="font-mono text-xs text-slate-500 tabular-nums">
          Menampilkan {filtered.length} dari {tutors.length} tutor
        </span>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-5 py-3">Nama Tutor</th>
                <th className="px-4 py-3">NIP / NUPTK</th>
                <th className="px-4 py-3">Mata Pelajaran Ampuan</th>
                <th className="px-4 py-3">Kontak</th>
                <th className="px-4 py-3">Status</th>
                {canEdit && <th className="px-5 py-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-xs text-slate-500">
                    Belum ada data tutor yang cocok.
                  </td>
                </tr>
              ) : (
                filtered.map((t) => {
                  const subjNames = t.subjects
                    .map((sid) => subjects.find((s) => s.id === sid)?.code || sid)
                    .join(', ');
                  return (
                    <tr key={t.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900">
                          {t.fullName}, {t.degree}
                        </p>
                        <p className="text-xs text-slate-500">{t.education}</p>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-700 tabular-nums">
                        {t.nipNuptk}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700">
                        {subjNames || '-'}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        <p className="font-mono tabular-nums">{t.phone}</p>
                        <p className="text-slate-500">{t.email}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold">
                        <span className={t.status === 'Aktif' ? 'text-emerald-700' : 'text-slate-500'}>
                          {t.status}
                        </span>
                      </td>
                      {canEdit && (
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(t)}
                              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                              title="Sunting Tutor"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteTutor(t.id)}
                              className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                              title="Hapus Tutor"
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

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="text-base font-semibold text-slate-900">
                {editing ? 'Sunting Data Tutor' : 'Tambah Tutor Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 p-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Nama Lengkap</label>
                  <input
                    type="text"
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Gelar</label>
                  <input
                    type="text"
                    value={form.degree}
                    onChange={(e) => setForm({ ...form, degree: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">NIP / NUPTK</label>
                  <input
                    type="text"
                    required
                    value={form.nipNuptk}
                    onChange={(e) => setForm({ ...form, nipNuptk: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Jenis Kelamin</label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value as 'L' | 'P' })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Pendidikan Terakhir
                  </label>
                  <input
                    type="text"
                    value={form.education}
                    onChange={(e) => setForm({ ...form, education: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as 'Aktif' | 'Nonaktif' })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Nonaktif">Nonaktif</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">No. Telepon</label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Email</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">Alamat</label>
                  <input
                    type="text"
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Mata Pelajaran yang Diampu
                  </label>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {subjects.map((subj) => (
                      <label
                        key={subj.id}
                        className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs hover:bg-slate-50"
                      >
                        <input
                          type="checkbox"
                          checked={form.subjects.includes(subj.id)}
                          onChange={() => toggleSubject(subj.id)}
                          className="rounded border-slate-300 text-[#0f5257]"
                        />
                        <span className="truncate font-medium text-slate-800">{subj.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0f5257] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c4145]"
                >
                  Simpan Tutor
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
