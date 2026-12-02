import React, { useMemo, useState } from 'react';
import { BookOpen, GraduationCap, School, Search, UserCheck, X } from 'lucide-react';
import { AppDatabase, ModuleKey } from '../types';

interface GlobalSearchModalProps {
  open: boolean;
  db: AppDatabase;
  allowedModules: ModuleKey[];
  onClose: () => void;
  onNavigate: (module: ModuleKey) => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  open,
  db,
  allowedModules,
  onClose,
  onNavigate,
}) => {
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { students: [], tutors: [], classes: [], subjects: [] };

    return {
      students: db.students
        .filter(
          (s) =>
            s.fullName.toLowerCase().includes(q) ||
            s.nis.toLowerCase().includes(q) ||
            s.nisn.toLowerCase().includes(q)
        )
        .slice(0, 5),
      tutors: db.tutors
        .filter(
          (t) =>
            t.fullName.toLowerCase().includes(q) ||
            t.nipNuptk.toLowerCase().includes(q) ||
            t.email.toLowerCase().includes(q)
        )
        .slice(0, 4),
      classes: db.classrooms.filter((c) => c.name.toLowerCase().includes(q)).slice(0, 4),
      subjects: db.subjects
        .filter(
          (s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q)
        )
        .slice(0, 4),
    };
  }, [query, db]);

  if (!open) return null;

  const goTo = (mod: ModuleKey) => {
    if (allowedModules.includes(mod)) {
      onNavigate(mod);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/40 px-4 pt-20"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari peserta didik (nama/NIS/NISN), tutor, rombel, atau mata pelajaran..."
            className="w-full text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-4">
          {!query.trim() ? (
            <p className="py-8 text-center text-xs text-slate-500">
              Ketik nama peserta didik, NISN, nama tutor, rombongan belajar, atau mata pelajaran.
            </p>
          ) : results.students.length === 0 &&
            results.tutors.length === 0 &&
            results.classes.length === 0 &&
            results.subjects.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              Tidak ditemukan hasil untuk "{query}".
            </p>
          ) : (
            <div className="space-y-4">
              {results.students.length > 0 && (
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-slate-500">Peserta Didik</p>
                  <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                    {results.students.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => goTo(allowedModules.includes('students') ? 'students' : 'rapor')}
                        className="flex w-full items-center justify-between px-3.5 py-2.5 text-left hover:bg-slate-50"
                      >
                        <div className="flex items-center gap-2.5">
                          <GraduationCap className="h-4 w-4 text-[#0f5257]" />
                          <span className="text-sm font-medium text-slate-900">{st.fullName}</span>
                        </div>
                        <span className="font-mono text-xs text-slate-500 tabular-nums">
                          NIS {st.nis} · Kelas {st.gradeLevel}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.tutors.length > 0 && (
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-slate-500">Tutor / Pendidik</p>
                  <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                    {results.tutors.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => goTo(allowedModules.includes('tutors') ? 'tutors' : 'dashboard')}
                        className="flex w-full items-center justify-between px-3.5 py-2.5 text-left hover:bg-slate-50"
                      >
                        <div className="flex items-center gap-2.5">
                          <UserCheck className="h-4 w-4 text-[#0f5257]" />
                          <span className="text-sm font-medium text-slate-900">
                            {t.fullName}, {t.degree}
                          </span>
                        </div>
                        <span className="font-mono text-xs text-slate-500 tabular-nums">
                          {t.nipNuptk}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.classes.length > 0 && (
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-slate-500">Rombongan Belajar</p>
                  <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                    {results.classes.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => goTo(allowedModules.includes('classes') ? 'classes' : 'dashboard')}
                        className="flex w-full items-center justify-between px-3.5 py-2.5 text-left hover:bg-slate-50"
                      >
                        <div className="flex items-center gap-2.5">
                          <School className="h-4 w-4 text-[#0f5257]" />
                          <span className="text-sm font-medium text-slate-900">{c.name}</span>
                        </div>
                        <span className="text-xs text-slate-500">
                          Fase {c.fase} · Kelas {c.gradeLevel}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.subjects.length > 0 && (
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-slate-500">Mata Pelajaran</p>
                  <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                    {results.subjects.map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() =>
                          goTo(allowedModules.includes('curriculum') ? 'curriculum' : 'assessments')
                        }
                        className="flex w-full items-center justify-between px-3.5 py-2.5 text-left hover:bg-slate-50"
                      >
                        <div className="flex items-center gap-2.5">
                          <BookOpen className="h-4 w-4 text-[#0f5257]" />
                          <span className="text-sm font-medium text-slate-900">{sub.name}</span>
                        </div>
                        <span className="font-mono text-xs text-slate-500">{sub.code}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
