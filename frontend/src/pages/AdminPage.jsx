import React, { useEffect, useState } from 'react';
import { Plus, X, Pencil } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { ROLE_META } from '../utils/labels';

export default function AdminPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState('users');
  const [users, setUsers] = useState([]);
  const [majors, setMajors] = useState([]);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [showModal, setShowModal] = useState(false);

  const [newUser, setNewUser] = useState({
    fullName: '',
    email: '',
    password: 'Password@123',
    phone: '',
    role: 'CONSULTANT',
  });
  const [newMajor, setNewMajor] = useState({ code: '', name: '', faculty: '', quota: 200 });

  // Edit modals
  const [editingUser, setEditingUser] = useState(null);
  const [editingMajor, setEditingMajor] = useState(null);

  const loadAll = async () => {
    const [uRes, mRes] = await Promise.all([api.get('/users'), api.get('/majors')]);
    setUsers(uRes.data.data || []);
    setMajors(mRes.data.data || []);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      await api.post('/users', newUser);
      setNewUser({ fullName: '', email: '', password: 'Password@123', phone: '', role: 'CONSULTANT' });
      setShowModal(false);
      setMsg({ type: 'success', text: 'Đã thêm tài khoản cán bộ mới.' });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Không thể tạo tài khoản.' });
    }
  };

  const handleSaveEditUser = async (e) => {
    e.preventDefault();
    if (!editingUser) return;
    setMsg({ type: '', text: '' });
    try {
      const payload = {
        fullName: editingUser.fullName,
        phone: editingUser.phone,
        role: editingUser.role,
      };
      if (editingUser.newPassword && editingUser.newPassword.trim()) {
        payload.newPassword = editingUser.newPassword.trim();
      }
      await api.put(`/users/${editingUser.id}`, payload);
      setEditingUser(null);
      setMsg({ type: 'success', text: 'Đã cập nhật tài khoản cán bộ.' });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Không thể cập nhật tài khoản.' });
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
    setMsg({ type: '', text: '' });
    try {
      await api.post('/majors', newMajor);
      setNewMajor({ code: '', name: '', faculty: '', quota: 200 });
      setShowModal(false);
      setMsg({ type: 'success', text: 'Đã thêm ngành đào tạo mới.' });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Không thể thêm ngành học.' });
    }
  };

  const handleSaveEditMajor = async (e) => {
    e.preventDefault();
    if (!editingMajor) return;
    setMsg({ type: '', text: '' });
    try {
      await api.put(`/majors/${editingMajor.id}`, {
        code: editingMajor.code,
        name: editingMajor.name,
        faculty: editingMajor.faculty,
        quota: editingMajor.quota,
      });
      setEditingMajor(null);
      setMsg({ type: 'success', text: 'Đã cập nhật thông tin ngành học.' });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Không thể cập nhật ngành học.' });
    }
  };

  const isAdmin = user?.role === 'ADMIN';

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-lg font-semibold text-slate-900">Tài khoản &amp; Danh mục ngành học</h1>
        {((tab === 'users' && isAdmin) || tab === 'majors') && (
          <button onClick={() => setShowModal(true)} className="btn-primary text-[13px] self-start sm:self-auto">
            <Plus className="w-4 h-4" />
            {tab === 'users' ? 'Thêm tài khoản' : 'Thêm ngành học'}
          </button>
        )}
      </div>

      {msg.text && (
        <div
          className={`px-4 py-2.5 rounded-md text-[13px] border ${
            msg.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Tabbed Panel */}
      <div className="panel overflow-hidden">
        <div className="flex border-b border-slate-200 px-2 bg-[#fafbfc]">
          <button
            onClick={() => {
              setTab('users');
              setShowModal(false);
            }}
            className={`px-4 py-3 text-[13px] font-medium border-b-2 -mb-px transition ${
              tab === 'users'
                ? 'border-dnu-navy text-dnu-navy'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Tài khoản cán bộ ({users.length})
          </button>
          <button
            onClick={() => {
              setTab('majors');
              setShowModal(false);
            }}
            className={`px-4 py-3 text-[13px] font-medium border-b-2 -mb-px transition ${
              tab === 'majors'
                ? 'border-dnu-navy text-dnu-navy'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Danh mục ngành học ({majors.length})
          </button>
        </div>

        {/* Users Table */}
        {tab === 'users' && (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead className="bg-[#f9fafb] border-b border-slate-200 text-[11.5px] font-semibold text-slate-500">
                <tr>
                  <th className="py-2.5 px-4 text-left">Cán bộ</th>
                  <th className="py-2.5 px-3 text-left">Vai trò</th>
                  <th className="py-2.5 px-3 text-right">Hồ sơ phụ trách</th>
                  <th className="py-2.5 px-3 text-left">Trạng thái</th>
                  {isAdmin && <th className="py-2.5 px-4 text-right">Thao tác</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-slate-900">{u.fullName}</div>
                      <div className="text-xs text-slate-400">
                        {u.email}
                        {u.phone ? ` · ${u.phone}` : ''}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      {isAdmin ? (
                        <select
                          value={u.role}
                          onChange={(e) => handleRoleChange(u, e.target.value)}
                          className="px-2.5 py-1 border border-slate-300 rounded-md text-xs text-slate-700 bg-white focus:outline-none focus:border-dnu-navy"
                        >
                          {Object.entries(ROLE_META).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-slate-700">{ROLE_META[u.role]?.label || u.role}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-slate-700 tabular-nums">
                      {u.assignedCount}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            u.isActive ? 'bg-emerald-500' : 'bg-rose-500'
                          }`}
                        />
                        {u.isActive ? 'Hoạt động' : 'Đã khóa'}
                      </span>
                    </td>
                    {isAdmin && (
                      <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-1.5">
                        <button
                          onClick={() =>
                            setEditingUser({
                              id: u.id,
                              fullName: u.fullName,
                              email: u.email,
                              phone: u.phone || '',
                              role: u.role,
                              newPassword: '',
                            })
                          }
                          className="text-xs font-medium text-slate-600 hover:text-dnu-navy px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-50"
                        >
                          Sửa / Đổi MK
                        </button>
                        <button
                          onClick={() => handleToggleUser(u)}
                          className="text-xs font-medium text-slate-600 hover:text-dnu-navy px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-50"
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
        )}

        {/* Majors Table */}
        {tab === 'majors' && (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead className="bg-[#f9fafb] border-b border-slate-200 text-[11.5px] font-semibold text-slate-500">
                <tr>
                  <th className="py-2.5 px-4 text-left">Mã ngành</th>
                  <th className="py-2.5 px-3 text-left">Tên ngành</th>
                  <th className="py-2.5 px-3 text-left">Khoa quản lý</th>
                  <th className="py-2.5 px-3 text-right">Chỉ tiêu</th>
                  <th className="py-2.5 px-3 text-right">Hồ sơ đăng ký</th>
                  <th className="py-2.5 px-4 text-right w-20">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {majors.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono text-xs font-medium text-dnu-navy">{m.code}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">{m.name}</td>
                    <td className="py-2.5 px-3 text-slate-600">{m.faculty}</td>
                    <td className="py-2.5 px-3 text-right text-slate-700">{m.quota}</td>
                    <td className="py-2.5 px-3 text-right font-medium text-slate-900">
                      {m.applicantCount}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        onClick={() =>
                          setEditingMajor({
                            id: m.id,
                            code: m.code,
                            name: m.name,
                            faculty: m.faculty,
                            quota: m.quota,
                          })
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-dnu-navy"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Sửa
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add User Modal */}
      {showModal && tab === 'users' && isAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md shadow-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-semibold text-[15px] text-slate-900">Thêm tài khoản cán bộ</h2>
              <button
                onClick={() => setShowModal(false)}
                className="p-1 rounded hover:bg-slate-100 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateUser} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Họ và tên *</label>
                <input
                  required
                  value={newUser.fullName}
                  onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })}
                  className="input-base"
                  placeholder="Nguyễn Thị Lan"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email *</label>
                <input
                  required
                  type="email"
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                  className="input-base"
                  placeholder="lan@dainam.edu.vn"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Mật khẩu *</label>
                  <input
                    required
                    value={newUser.password}
                    onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                    className="input-base"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Số điện thoại</label>
                  <input
                    value={newUser.phone}
                    onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
                    className="input-base"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Vai trò</label>
                <select
                  value={newUser.role}
                  onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                  className="input-base"
                >
                  {Object.entries(ROLE_META).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">
                  Hủy
                </button>
                <button type="submit" className="btn-primary">
                  Tạo tài khoản
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User / Reset Password Modal */}
      {editingUser && isAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md shadow-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-semibold text-[15px] text-slate-900">Cập nhật tài khoản</h2>
              <button
                onClick={() => setEditingUser(null)}
                className="p-1 rounded hover:bg-slate-100 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEditUser} className="p-5 space-y-3.5">
              <div className="text-xs text-slate-500">
                Email: <span className="font-mono text-slate-700">{editingUser.email}</span>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Họ và tên *</label>
                <input
                  required
                  value={editingUser.fullName}
                  onChange={(e) => setEditingUser({ ...editingUser, fullName: e.target.value })}
                  className="input-base"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Số điện thoại</label>
                  <input
                    value={editingUser.phone}
                    onChange={(e) => setEditingUser({ ...editingUser, phone: e.target.value })}
                    className="input-base"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Vai trò</label>
                  <select
                    value={editingUser.role}
                    onChange={(e) => setEditingUser({ ...editingUser, role: e.target.value })}
                    className="input-base"
                  >
                    {Object.entries(ROLE_META).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Đặt lại mật khẩu mới (để trống nếu giữ nguyên)
                </label>
                <input
                  type="password"
                  minLength={6}
                  value={editingUser.newPassword}
                  onChange={(e) => setEditingUser({ ...editingUser, newPassword: e.target.value })}
                  placeholder="Tối thiểu 6 ký tự..."
                  className="input-base"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setEditingUser(null)} className="btn-secondary">
                  Hủy
                </button>
                <button type="submit" className="btn-primary">
                  Lưu thay đổi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Major Modal */}
      {showModal && tab === 'majors' && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md shadow-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-semibold text-[15px] text-slate-900">Thêm ngành đào tạo</h2>
              <button
                onClick={() => setShowModal(false)}
                className="p-1 rounded hover:bg-slate-100 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateMajor} className="p-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Mã ngành *</label>
                  <input
                    required
                    value={newMajor.code}
                    onChange={(e) => setNewMajor({ ...newMajor, code: e.target.value })}
                    placeholder="7480201"
                    className="input-base"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Chỉ tiêu</label>
                  <input
                    type="number"
                    value={newMajor.quota}
                    onChange={(e) => setNewMajor({ ...newMajor, quota: e.target.value })}
                    className="input-base"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tên ngành *</label>
                <input
                  required
                  value={newMajor.name}
                  onChange={(e) => setNewMajor({ ...newMajor, name: e.target.value })}
                  placeholder="Công nghệ thông tin"
                  className="input-base"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Khoa quản lý *</label>
                <input
                  required
                  value={newMajor.faculty}
                  onChange={(e) => setNewMajor({ ...newMajor, faculty: e.target.value })}
                  placeholder="Khoa Công nghệ thông tin"
                  className="input-base"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">
                  Hủy
                </button>
                <button type="submit" className="btn-primary">
                  Lưu ngành học
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Major Modal */}
      {editingMajor && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md shadow-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-semibold text-[15px] text-slate-900">Chỉnh sửa ngành đào tạo</h2>
              <button
                onClick={() => setEditingMajor(null)}
                className="p-1 rounded hover:bg-slate-100 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEditMajor} className="p-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Mã ngành *</label>
                  <input
                    required
                    value={editingMajor.code}
                    onChange={(e) => setEditingMajor({ ...editingMajor, code: e.target.value })}
                    className="input-base"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Chỉ tiêu</label>
                  <input
                    type="number"
                    value={editingMajor.quota}
                    onChange={(e) => setEditingMajor({ ...editingMajor, quota: e.target.value })}
                    className="input-base"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tên ngành *</label>
                <input
                  required
                  value={editingMajor.name}
                  onChange={(e) => setEditingMajor({ ...editingMajor, name: e.target.value })}
                  className="input-base"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Khoa quản lý *</label>
                <input
                  required
                  value={editingMajor.faculty}
                  onChange={(e) => setEditingMajor({ ...editingMajor, faculty: e.target.value })}
                  className="input-base"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setEditingMajor(null)} className="btn-secondary">
                  Hủy
                </button>
                <button type="submit" className="btn-primary">
                  Lưu thay đổi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
