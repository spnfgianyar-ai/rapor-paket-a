import React, { useMemo, useState } from 'react';
import { Edit2, KeyRound, Plus, Shield, Trash2, Unlock, X } from 'lucide-react';
import {
  Classroom,
  ModuleKey,
  RolePermissionMatrix,
  Tutor,
  UserAccount,
  UserRole,
} from '../types';
import { hashPasswordSalted } from '../services/cryptoAuth';
import { createId, formatWitaDateTime, nowIso } from '../utils/wita';

const ALL_MODULES: { key: ModuleKey; label: string }[] = [
  { key: 'dashboard', label: 'Dashboard Analitik' },
  { key: 'institution', label: 'Identitas & Kalender' },
  { key: 'tutors', label: 'Data Tutor' },
  { key: 'students', label: 'Peserta Didik' },
  { key: 'classes', label: 'Rombongan Belajar' },
  { key: 'curriculum', label: 'Kurikulum 2026' },
  { key: 'assessments', label: 'Asesmen & Nilai' },
  { key: 'homeroom', label: 'Presensi & Catatan' },
  { key: 'rapor', label: 'Rapor Digital A4' },
  { key: 'promotions', label: 'Kenaikan & Rekap' },
  { key: 'users', label: 'Akun & RBAC' },
  { key: 'workspace', label: 'Sheets & Drive' },
  { key: 'system', label: 'Backup & Audit Log' },
];

interface UsersRbacViewProps {
  users: UserAccount[];
  rolePermissions: RolePermissionMatrix[];
  tutors: Tutor[];
  classrooms: Classroom[];
  currentUserId: string;
  onAddUser: (u: UserAccount) => void;
  onUpdateUser: (u: UserAccount) => void;
  onDeleteUser: (id: string) => void;
  onUnlockUser: (id: string) => void;
  onUpdateRolePermission: (rp: RolePermissionMatrix) => void;
}

export const UsersRbacView: React.FC<UsersRbacViewProps> = ({
  users,
  rolePermissions,
  tutors,
  classrooms,
  currentUserId,
  onAddUser,
  onUpdateUser,
  onDeleteUser,
  onUnlockUser,
  onUpdateRolePermission,
}) => {
  const [tab, setTab] = useState<'accounts' | 'matrix'>('accounts');
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);
  const [resetModalUser, setResetModalUser] = useState<UserAccount | null>(null);
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('TUTOR');
  const [password, setPassword] = useState('');
  const [linkedTutorId, setLinkedTutorId] = useState('');
  const [linkedClassId, setLinkedClassId] = useState('');
  const [isActive, setIsActive] = useState(true);

  const filteredUsers = useMemo(() => {
    if (roleFilter === 'ALL') return users;
    return users.filter((u) => u.role === roleFilter);
  }, [users, roleFilter]);

  const selectedRoleMatrix = rolePermissions.find((rp) => rp.role === role);

  const openCreate = () => {
    setEditingUser(null);
    setUsername('');
    setFullName('');
    setEmail('');
    setRole('TUTOR');
    setPassword('');
    setLinkedTutorId('');
    setLinkedClassId('');
    setIsActive(true);
    setModalOpen(true);
  };

  const openEdit = (u: UserAccount) => {
    setEditingUser(u);
    setUsername(u.username);
    setFullName(u.fullName);
    setEmail(u.email);
    setRole(u.role);
    setPassword('');
    setLinkedTutorId(u.linkedTutorId ?? '');
    setLinkedClassId(u.linkedClassId ?? '');
    setIsActive(u.isActive);
    setModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = nowIso();
    if (editingUser) {
      const nextHash = password.trim()
        ? await hashPasswordSalted(password.trim())
        : editingUser.passwordHash;
      onUpdateUser({
        ...editingUser,
        username: username.trim(),
        fullName: fullName.trim(),
        email: email.trim(),
        role,
        passwordHash: nextHash,
        linkedTutorId: linkedTutorId || undefined,
        linkedClassId: linkedClassId || undefined,
        isActive,
        updatedAt: now,
      });
      setNotice(`Akun ${username} diperbarui dan disinkronkan ke sheet USERS.`);
    } else {
      if (password.length < 8) {
        setNotice('Kata sandi akun baru minimal 8 karakter.');
        return;
      }
      const passwordHash = await hashPasswordSalted(password);
      onAddUser({
        id: createId('usr'),
        username: username.trim(),
        fullName: fullName.trim(),
        email: email.trim(),
        role,
        passwordHash,
        linkedTutorId: linkedTutorId || undefined,
        linkedClassId: linkedClassId || undefined,
        isActive,
        failedAttempts: 0,
        createdAt: now,
        updatedAt: now,
      });
      setNotice(`Akun ${username} dibuat dengan kata sandi terenkripsi salted hash.`);
    }
    setModalOpen(false);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetModalUser || newPasswordInput.length < 8) return;
    const passwordHash = await hashPasswordSalted(newPasswordInput);
    onUpdateUser({
      ...resetModalUser,
      passwordHash,
      failedAttempts: 0,
      lockedUntil: undefined,
      updatedAt: nowIso(),
    });
    setNotice(`Kata sandi akun ${resetModalUser.username} berhasil direset.`);
    setNewPasswordInput('');
    setResetModalUser(null);
  };

  const toggleModulePermission = (targetRole: UserRole, modKey: ModuleKey) => {
    const rp = rolePermissions.find((r) => r.role === targetRole);
    if (!rp) return;
    if (targetRole === 'SUPER_ADMIN' && modKey === 'users') return; // Prevent self-lockout
    const has = rp.modules.includes(modKey);
    const nextModules = has
      ? rp.modules.filter((m) => m !== modKey)
      : [...rp.modules, modKey];
    onUpdateRolePermission({ ...rp, modules: nextModules });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Manajemen Akun & Matriks Hak Akses (6 Peran RBAC)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Kelola akun pengguna, reset kata sandi (PBKDF2 salted hash), buka kunci akun, tautkan
            data Tutor/Wali Kelas, dan atur matriks hak akses modul.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setTab('accounts')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                tab === 'accounts' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Akun Pengguna ({users.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('matrix')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                tab === 'matrix' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Matriks Hak Akses
            </button>
          </div>

          {tab === 'accounts' && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f5257] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c4145] whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah Akun</span>
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-medium text-teal-900">
          {notice}
        </div>
      )}

      {tab === 'accounts' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'ALL' | UserRole)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="ALL">Semua Peran (6 Peran)</option>
              {rolePermissions.map((rp) => (
                <option key={rp.role} value={rp.role}>
                  {rp.label}
                </option>
              ))}
            </select>

            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {filteredUsers.length} akun terdaftar
            </span>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-5 py-3">Pengguna</th>
                    <th className="px-4 py-3">Peran RBAC</th>
                    <th className="px-4 py-3">Tautan Tutor / Kelas</th>
                    <th className="px-4 py-3">Keamanan & Status</th>
                    <th className="px-5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredUsers.map((u) => {
                    const roleInfo = rolePermissions.find((r) => r.role === u.role);
                    const linkedTutor = tutors.find((t) => t.id === u.linkedTutorId);
                    const linkedClass = classrooms.find((c) => c.id === u.linkedClassId);
                    const isLocked = Boolean(
                      u.lockedUntil && new Date(u.lockedUntil).getTime() > Date.now()
                    );

                    return (
                      <tr key={u.id} className="hover:bg-slate-50">
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-slate-900">{u.fullName}</p>
                          <p className="font-mono text-xs text-slate-500">
                            @{u.username} · {u.email}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-xs font-medium text-slate-800">
                          {roleInfo?.label ?? u.role}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-600">
                          {linkedTutor ? `Tutor: ${linkedTutor.fullName}` : '-'}
                          {linkedClass ? ` · Wali: ${linkedClass.name}` : ''}
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          {isLocked ? (
                            <span className="font-semibold text-red-700">
                              Terkunci ({u.failedAttempts}x gagal)
                            </span>
                          ) : u.isActive ? (
                            <span className="font-semibold text-emerald-700">
                              Aktif{u.lastLoginAt ? ` · Login ${formatWitaDateTime(u.lastLoginAt)}` : ''}
                            </span>
                          ) : (
                            <span className="text-slate-500">Nonaktif</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            {isLocked && (
                              <button
                                type="button"
                                onClick={() => {
                                  onUnlockUser(u.id);
                                  setNotice(`Akun ${u.username} dibuka kembali.`);
                                }}
                                title="Buka Kunci Akun"
                                className="rounded p-1.5 text-amber-700 hover:bg-amber-50"
                              >
                                <Unlock className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setResetModalUser(u)}
                              title="Reset Kata Sandi"
                              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(u)}
                              title="Sunting Akun"
                              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            {u.id !== currentUserId && (
                              <button
                                type="button"
                                onClick={() => onDeleteUser(u.id)}
                                title="Hapus Akun"
                                className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {tab === 'matrix' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Matriks Kewenangan Modul per Peran (Tersinkronisasi ke Sheet ROLE_PERMISSIONS)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <tr>
                  <th className="px-5 py-3">Modul Sistem</th>
                  {rolePermissions.map((rp) => (
                    <th key={rp.role} className="px-3 py-3 text-center">
                      {rp.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {ALL_MODULES.map((mod) => (
                  <tr key={mod.key} className="hover:bg-slate-50">
                    <td className="px-5 py-3 font-medium text-slate-900">{mod.label}</td>
                    {rolePermissions.map((rp) => (
                      <td key={rp.role} className="px-3 py-3 text-center">
                        <input
                          type="checkbox"
                          checked={rp.modules.includes(mod.key)}
                          onChange={() => toggleModulePermission(rp.role, mod.key)}
                          className="h-4 w-4 rounded border-slate-300 text-[#0f5257]"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit User Modal with Role Permission Preview */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="text-base font-semibold text-slate-900">
                {editingUser ? `Sunting Akun @${editingUser.username}` : 'Tambah Akun Pengguna'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveUser(e)} className="space-y-4 p-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Nama Lengkap</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Username</label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Peran RBAC</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {rolePermissions.map((rp) => (
                      <option key={rp.role} value={rp.role}>
                        {rp.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    {editingUser ? 'Kata Sandi Baru (Kosongkan jika tetap)' : 'Kata Sandi (Min 8 Karakter)'}
                  </label>
                  <input
                    type="password"
                    required={!editingUser}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Status Akun</label>
                  <select
                    value={isActive ? 'active' : 'inactive'}
                    onChange={(e) => setIsActive(e.target.value === 'active')}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="active">Aktif</option>
                    <option value="inactive">Nonaktif</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Tautkan Data Tutor (Opsional)
                  </label>
                  <select
                    value={linkedTutorId}
                    onChange={(e) => setLinkedTutorId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  >
                    <option value="">-- Tidak ditautkan --</option>
                    {tutors.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.fullName}, {t.degree}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Tautkan Rombel Wali Kelas (Opsional)
                  </label>
                  <select
                    value={linkedClassId}
                    onChange={(e) => setLinkedClassId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                  >
                    <option value="">-- Tidak ditautkan --</option>
                    {classrooms.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Pratinjau Hak Akses Modul per Tugas */}
              {selectedRoleMatrix && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                    <Shield className="h-4 w-4 text-[#0f5257]" />
                    <span>Pratinjau Hak Akses Modul — {selectedRoleMatrix.label}</span>
                  </div>
                  <p className="text-xs text-slate-600">{selectedRoleMatrix.description}</p>
                  <p className="text-xs text-slate-700">
                    <span className="font-semibold">Modul Aktif:</span>{' '}
                    {selectedRoleMatrix.modules
                      .map((mk) => ALL_MODULES.find((m) => m.key === mk)?.label ?? mk)
                      .join(' · ')}
                  </p>
                </div>
              )}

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
                  Simpan Akun
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetModalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={(e) => void handleResetPassword(e)}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-4"
          >
            <h3 className="text-base font-semibold text-slate-900">
              Reset Kata Sandi @{resetModalUser.username}
            </h3>
            <p className="text-xs text-slate-600">
              Kata sandi baru akan langsung dienkripsi menggunakan PBKDF2 salted hash dan akun
              otomatis dibuka jika sebelumnya terkunci.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Kata Sandi Baru (Min. 8 Karakter)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={newPasswordInput}
                onChange={(e) => setNewPasswordInput(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetModalUser(null)}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#0f5257] px-3.5 py-2 text-xs font-semibold text-white"
              >
                Simpan Sandi Baru
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
