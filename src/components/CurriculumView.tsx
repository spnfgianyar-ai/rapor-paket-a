import React, { useState } from 'react';
import { CheckCircle, Plus, Trash2 } from 'lucide-react';
import {
  CurriculumCP,
  CurriculumKKTP,
  CurriculumTP,
  FaseCode,
  Subject,
} from '../types';
import { createId } from '../utils/wita';

interface CurriculumViewProps {
  subjects: Subject[];
  curriculumCP: CurriculumCP[];
  curriculumTP: CurriculumTP[];
  curriculumKKTP: CurriculumKKTP[];
  canEdit: boolean;
  onAddCP: (cp: CurriculumCP) => void;
  onToggleVerifyCP: (id: string) => void;
  onDeleteCP: (id: string) => void;
  onAddTP: (tp: CurriculumTP) => void;
  onToggleVerifyTP: (id: string) => void;
  onDeleteTP: (id: string) => void;
  onAddKKTP: (kktp: CurriculumKKTP) => void;
  onDeleteKKTP: (id: string) => void;
}

export const CurriculumView: React.FC<CurriculumViewProps> = ({
  subjects,
  curriculumCP,
  curriculumTP,
  curriculumKKTP,
  canEdit,
  onAddCP,
  onToggleVerifyCP,
  onDeleteCP,
  onAddTP,
  onToggleVerifyTP,
  onDeleteTP,
  onAddKKTP,
  onDeleteKKTP,
}) => {
  const [fase, setFase] = useState<FaseCode>('B');
  const [subjectId, setSubjectId] = useState<string>(subjects[2]?.id ?? subjects[0]?.id ?? '');

  // CP form
  const [elementName, setElementName] = useState('');
  const [cpDescription, setCpDescription] = useState('');
  const [docReference, setDocReference] = useState('Kepmendikbudristek No. 032/H/KR/2024');

  // TP form
  const [tpCpId, setTpCpId] = useState('');
  const [tpCode, setTpCode] = useState('');
  const [tpDescription, setTpDescription] = useState('');
  const [tpGrade, setTpGrade] = useState(4);

  // KKTP form
  const [kktpTpId, setKktpTpId] = useState('');
  const [kktpCriteria, setKktpCriteria] = useState('');
  const [kktpThreshold, setKktpThreshold] = useState(70);

  const cpList = curriculumCP.filter((c) => c.fase === fase && c.subjectId === subjectId);
  const tpList = curriculumTP.filter((t) => t.fase === fase && t.subjectId === subjectId);

  const handleAddCP = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !elementName.trim() || !cpDescription.trim()) return;
    onAddCP({
      id: createId('cp'),
      fase,
      subjectId,
      elementName: elementName.trim(),
      cpDescription: cpDescription.trim(),
      verificationStatus: 'Terverifikasi',
      docReference: docReference.trim(),
    });
    setElementName('');
    setCpDescription('');
  };

  const handleAddTP = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !tpCode.trim() || !tpDescription.trim()) return;
    onAddTP({
      id: createId('tp'),
      cpId: tpCpId || cpList[0]?.id || '',
      fase,
      subjectId,
      code: tpCode.trim().toUpperCase(),
      description: tpDescription.trim(),
      gradeLevelTarget: tpGrade,
      verificationStatus: 'Terverifikasi',
    });
    setTpCode('');
    setTpDescription('');
  };

  const handleAddKKTP = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !kktpCriteria.trim()) return;
    const targetTp = kktpTpId || tpList[0]?.id;
    if (!targetTp) return;
    onAddKKTP({
      id: createId('kktp'),
      tpId: targetTp,
      criteria: kktpCriteria.trim(),
      minThreshold: kktpThreshold,
      scaleLabel: `0-40 Perlu Bimbingan | 41-${kktpThreshold - 1} Cukup | ${kktpThreshold}-85 Baik | 86-100 Sangat Baik`,
    });
    setKktpCriteria('');
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-xl font-bold text-slate-900">
          Manajemen Kurikulum Merdeka 2026 (Paket A)
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Struktur Fase, Mata Pelajaran, Elemen, Capaian Pembelajaran (CP), Tujuan Pembelajaran
          (TP), dan KKTP beserta status verifikasi dokumen resmi.
        </p>
      </div>

      {/* Fase & Subject Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(['A', 'B', 'C'] as FaseCode[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => {
                setFase(f);
                setTpGrade(f === 'A' ? 1 : f === 'B' ? 4 : 6);
              }}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                fase === f
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Fase {f} (Kelas {f === 'A' ? '1–2' : f === 'B' ? '3–4' : '5–6'})
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-slate-600">Mata Pelajaran:</label>
          <select
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} · {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Capaian Pembelajaran (CP) */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            01. Elemen & Capaian Pembelajaran (CP)
          </h2>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {cpList.length} elemen
          </span>
        </div>

        <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
          {cpList.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-slate-500">
              Belum ada Capaian Pembelajaran untuk Fase {fase} pada mata pelajaran ini.
            </p>
          ) : (
            cpList.map((cp) => (
              <div key={cp.id} className="flex items-start justify-between gap-4 p-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-slate-900">{cp.elementName}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        cp.verificationStatus === 'Terverifikasi'
                          ? 'font-semibold text-emerald-700'
                          : 'font-semibold text-amber-700'
                      }
                    >
                      {cp.verificationStatus}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-500">{cp.docReference}</span>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-700">{cp.cpDescription}</p>
                </div>
                {canEdit && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleVerifyCP(cp.id)}
                      title="Ubah status verifikasi"
                      className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-emerald-700"
                    >
                      <CheckCircle className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCP(cp.id)}
                      className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {canEdit && (
          <form onSubmit={handleAddCP} className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-12">
            <input
              type="text"
              value={elementName}
              onChange={(e) => setElementName(e.target.value)}
              placeholder="Nama Elemen (mis. Bilangan)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-3"
            />
            <input
              type="text"
              value={cpDescription}
              onChange={(e) => setCpDescription(e.target.value)}
              placeholder="Deskripsi Capaian Pembelajaran..."
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-5"
            />
            <input
              type="text"
              value={docReference}
              onChange={(e) => setDocReference(e.target.value)}
              placeholder="Referensi SK Resmi"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-2"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#0f5257] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0c4145] sm:col-span-2"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah CP</span>
            </button>
          </form>
        )}
      </div>

      {/* Tujuan Pembelajaran (TP) */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            02. Tujuan Pembelajaran (TP)
          </h2>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {tpList.length} tujuan pembelajaran
          </span>
        </div>

        <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
          {tpList.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-slate-500">
              Belum ada Tujuan Pembelajaran untuk Fase {fase} pada mata pelajaran ini.
            </p>
          ) : (
            tpList.map((tp) => {
              const parentCp = cpList.find((c) => c.id === tp.cpId);
              return (
                <div key={tp.id} className="flex items-start justify-between gap-4 p-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#0f5257]">{tp.code}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-600">Target Kelas {tp.gradeLevelTarget}</span>
                      {parentCp && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-500">Elemen: {parentCp.elementName}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          tp.verificationStatus === 'Terverifikasi'
                            ? 'font-semibold text-emerald-700'
                            : 'font-semibold text-amber-700'
                        }
                      >
                        {tp.verificationStatus}
                      </span>
                    </div>
                    <p className="text-sm text-slate-800">{tp.description}</p>
                  </div>
                  {canEdit && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleVerifyTP(tp.id)}
                        className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-emerald-700"
                        title="Ubah status verifikasi"
                      >
                        <CheckCircle className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTP(tp.id)}
                        className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {canEdit && (
          <form onSubmit={handleAddTP} className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-12">
            <select
              value={tpCpId}
              onChange={(e) => setTpCpId(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-3"
            >
              <option value="">-- Pilih Elemen CP --</option>
              {cpList.map((cp) => (
                <option key={cp.id} value={cp.id}>
                  {cp.elementName}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={tpCode}
              onChange={(e) => setTpCode(e.target.value)}
              placeholder="Kode TP (mis. MTK.B.4.3)"
              className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs sm:col-span-2"
            />
            <input
              type="text"
              value={tpDescription}
              onChange={(e) => setTpDescription(e.target.value)}
              placeholder="Rumusan Tujuan Pembelajaran..."
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-4"
            />
            <select
              value={tpGrade}
              onChange={(e) => setTpGrade(Number(e.target.value))}
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs sm:col-span-1"
            >
              {[1, 2, 3, 4, 5, 6].map((g) => (
                <option key={g} value={g}>
                  Kls {g}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#0f5257] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0c4145] sm:col-span-2"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah TP</span>
            </button>
          </form>
        )}
      </div>

      {/* KKTP */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            03. Kriteria Ketercapaian Tujuan Pembelajaran (KKTP)
          </h2>
        </div>

        <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
          {curriculumKKTP.filter((k) => tpList.some((t) => t.id === k.tpId)).length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-slate-500">
              Belum ada KKTP untuk tujuan pembelajaran di atas.
            </p>
          ) : (
            curriculumKKTP
              .filter((k) => tpList.some((t) => t.id === k.tpId))
              .map((k) => {
                const tp = tpList.find((t) => t.id === k.tpId);
                return (
                  <div key={k.id} className="flex items-start justify-between gap-4 p-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-semibold text-[#0f5257]">
                          {tp?.code}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-slate-700 tabular-nums">
                          Ambang Tuntas: {k.minThreshold}
                        </span>
                      </div>
                      <p className="text-sm text-slate-800">{k.criteria}</p>
                      <p className="font-mono text-[11px] text-slate-500">{k.scaleLabel}</p>
                    </div>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => onDeleteKKTP(k.id)}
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

        {canEdit && tpList.length > 0 && (
          <form onSubmit={handleAddKKTP} className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-12">
            <select
              value={kktpTpId}
              onChange={(e) => setKktpTpId(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-3"
            >
              <option value="">-- Pilih TP --</option>
              {tpList.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.code}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={kktpCriteria}
              onChange={(e) => setKktpCriteria(e.target.value)}
              placeholder="Indikator kriteria ketercapaian..."
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-5"
            />
            <input
              type="number"
              min={50}
              max={95}
              value={kktpThreshold}
              onChange={(e) => setKktpThreshold(Number(e.target.value))}
              className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs sm:col-span-2"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#0f5257] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0c4145] sm:col-span-2"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah KKTP</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
