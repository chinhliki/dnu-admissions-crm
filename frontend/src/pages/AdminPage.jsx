import React, { useEffect, useState } from 'react';
import { Shield, BookOpen, Plus } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { ROLE_META } from '../utils/labels';

export default function AdminPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState('users');
  const [users, setUsers] = useState([]);
  const [majors, setMajors] = useState([]);
  const [msg, setMsg] = useState('');

  const [newUser, setNewUser] = useState({ fullName: '', email: '', password: 'Password@123', phone: '', role: 'CONSULTANT' });
  const [newMajor, setNewMajor] = useState({ code: '', name: '', faculty: '', quota: 200 });

  const loadAll = async () => {
    const [uRes, mRes] = await Promise.all([api.get('/users'), api.get('/majors')]);
    setUsers(uRes.data.data || []);
    setMajors(mRes.data.data || []);
  };

  useEffect(() => { loadAll(); }, []);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setMsg('');
    try {
      await api.post('/users', newUser);
      setNewUser({ fullName: '', email: '', password: 'Password@123', phone: '', role: 'CONSULTANT' });
      setMsg('Đã tạo tài khoản cán bộ mới thành công.');
      loadAll();
    } catch (err) {
      setMsg(err.response?.data?.message || 'Lỗi tạo tài khoản.');
    }
  };

  const handleToggleUser = async (u) => {
    await api.put(`/users/${u.id}`, { isActive: !u.isActive });
    loadAll();
  };

  const handleRoleChange = async (u, role) => {
    await api.put(`/users/${u.id}`, { role });
    loadAll();
  };

  const handleCreateMajor = async (e) => {
    e.preventDefault();
    setMsg('');
    try {
      await api.post('/majors', newMajor);
      setNewMajor({ code: '', name: '', faculty: '', quota: 200 });
      setMsg('Đã thêm ngành học mới thành công.');
      loadAll();
    } catch (err) {
      setMsg(err.response?.data?.message || 'Lỗi thêm ngành học.');
    }
  };

  const isAdmin = user?.role === 'ADMIN';

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-dnu-navy">Quản trị Tài khoản &amp; Danh mục ngành học</h1>
        <p className="text-sm text-slate-500">Quản lý tài khoản cán bộ nội bộ, phân quyền RBAC và danh mục ngành đào tạo.</p>
      </div>

      {msg && <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-sm font-semibold">{msg}</div>}

      <div className="flex gap-2">
        <button
          onClick={() => setTab('users')}
          className={`px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 ${tab === 'users' ? 'bg-dnu-navy text-white' : 'bg-white border text-slate-600'}`}
        >
          <Shield className="w-4 h-4" />
          Tài khoản &amp; Phân quyền ({users.length})
        </button>
        <button
          onClick={() => setTab('majors')}
          className={`px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 ${tab === 'majors' ? 'bg-dnu-navy text-white' : 'bg-white border text-slate-600'}`}
        >
          <BookOpen className="w-4 h-4" />
          Danh mục ngành học ({majors.length})
        </button>
      </div>

      {tab === 'users' && (
        <div className="space-y-4">
          {isAdmin && (
            <form onSubmit={handleCreateUser} className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-6 gap-3 items-end">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Họ và tên *</label>
                <input required value={newUser.fullName} onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Email *</label>
                <input required type="email" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Mật khẩu *</label>
                <input required value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">SĐT</label>
                <input value={newUser.phone} onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Vai trò RBAC</label>
                <select value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm bg-white">
                  {Object.entries(ROLE_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
              </div>
              <button type="submit" className="px-3.5 py-2 rounded-lg bg-dnu-navy text-white text-sm font-bold flex items-center justify-center gap-1">
                <Plus className="w-4 h-4" /> Tạo mới
              </button>
            </form>
          )}

          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b text-xs uppercase text-slate-600">
                <tr>
                  <th className="py-3 px-4 text-left">Họ tên / Email</th>
                  <th className="py-3 px-3 text-left">Vai trò</th>
                  <th className="py-3 px-3 text-center">Hồ sơ phụ trách</th>
                  <th className="py-3 px-3 text-center">Trạng thái</th>
                  {isAdmin && <th className="py-3 px-4 text-right">Thao tác</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-800">{u.fullName}</div>
                      <div className="text-xs text-slate-500">{u.email}</div>
                    </td>
                    <td className="py-3 px-3">
                      {isAdmin ? (
                        <select
                          value={u.role}
                          onChange={(e) => handleRoleChange(u, e.target.value)}
                          className="px-2.5 py-1 border rounded-lg text-xs font-semibold bg-white"
                        >
                          {Object.entries(ROLE_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                        </select>
                      ) : (
                        <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${ROLE_META[u.role]?.badge}`}>
                          {ROLE_META[u.role]?.label}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center font-bold">{u.assignedCount}</td>
                    <td className="py-3 px-3 text-center">
                      <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${u.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                        {u.isActive ? 'Đang hoạt động' : 'Đã khóa'}
                      </span>
                    </td>
                    {isAdmin && (
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => handleToggleUser(u)}
                          className="text-xs font-bold px-3 py-1 rounded-lg border hover:bg-slate-50"
                        >
                          {u.isActive ? 'Khóa' : 'Mở khóa'}
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'majors' && (
        <div className="space-y-4">
          <form onSubmit={handleCreateMajor} className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Mã ngành *</label>
              <input required value={newMajor.code} onChange={(e) => setNewMajor({ ...newMajor, code: e.target.value })} placeholder="7480201" className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Tên ngành *</label>
              <input required value={newMajor.name} onChange={(e) => setNewMajor({ ...newMajor, name: e.target.value })} placeholder="Công nghệ thông tin" className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Khoa quản lý *</label>
              <input required value={newMajor.faculty} onChange={(e) => setNewMajor({ ...newMajor, faculty: e.target.value })} placeholder="Khoa CNTT" className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Chỉ tiêu dự kiến</label>
              <input type="number" value={newMajor.quota} onChange={(e) => setNewMajor({ ...newMajor, quota: e.target.value })} className="w-full px-3 py-2 border rounded-lg text-sm" />
            </div>
            <button type="submit" className="px-3.5 py-2 rounded-lg bg-dnu-navy text-white text-sm font-bold flex items-center justify-center gap-1">
              <Plus className="w-4 h-4" /> Thêm ngành
            </button>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b text-xs uppercase text-slate-600">
                <tr>
                  <th className="py-3 px-4 text-left">Mã ngành</th>
                  <th className="py-3 px-3 text-left">Tên ngành</th>
                  <th className="py-3 px-3 text-left">Khoa quản lý</th>
                  <th className="py-3 px-3 text-center">Chỉ tiêu</th>
                  <th className="py-3 px-4 text-center">Hồ sơ quan tâm</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {majors.map((m) => (
                  <tr key={m.id}>
                    <td className="py-3 px-4 font-mono font-bold text-dnu-navy">{m.code}</td>
                    <td className="py-3 px-3 font-semibold text-slate-800">{m.name}</td>
                    <td className="py-3 px-3 text-slate-600">{m.faculty}</td>
                    <td className="py-3 px-3 text-center">{m.quota}</td>
                    <td className="py-3 px-4 text-center font-bold text-blue-700">{m.applicantCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
