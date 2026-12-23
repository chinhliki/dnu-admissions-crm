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
  const [majorGroups, setMajorGroups] = useState([]);
  const [groupFilter, setGroupFilter] = useState('');
  const [majorSearch, setMajorSearch] = useState('');
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [showModal, setShowModal] = useState(false);

  const [newUser, setNewUser] = useState({
    fullName: '',
    email: '',
    password: 'Password@123',
    phone: '',
    role: 'CONSULTANT',
    department: 'Bộ phận Tư vấn Tuyển sinh (TVT)',
    majorGroupId: '',
  });
  const [newMajor, setNewMajor] = useState({
    code: '',
    name: '',
    faculty: '',
    groupId: '',
    quota: 200,
    combinations: 'A00, A01, D01',
    minScoreMoet: 15.0,
    minScoreDnu: 17.0,
    tuitionPerTerm: 14.0,
    scholarshipPolicy: 'Học bổng Khuyến khích 50%, Tân sinh viên 10%',
  });

  const [editingUser, setEditingUser] = useState(null);
  const [editingMajor, setEditingMajor] = useState(null);

  const loadAll = async () => {
    const [uRes, mRes, gRes] = await Promise.all([
      api.get('/users'),
      api.get('/majors'),
      api.get('/ai/major-groups'),
    ]);
    setUsers(uRes.data.data || []);
    setMajors(mRes.data.data || []);
    setMajorGroups(gRes.data.data || []);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      const grp = majorGroups.find((g) => g.id === newUser.majorGroupId);
      const managedGroupCodes = grp ? [grp.code] : undefined;
      await api.post('/users', { ...newUser, managedGroupCodes });
      setNewUser({
        fullName: '',
        email: '',
        password: 'Password@123',
        phone: '',
        role: 'CONSULTANT',
        department: 'Bộ phận Tư vấn Tuyển sinh (TVT)',
        majorGroupId: '',
      });
      setShowModal(false);
      setMsg({ type: 'success', text: 'Đã thêm tài khoản nhân sự mới.' });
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
      const grp = majorGroups.find((g) => g.id === editingUser.majorGroupId);
      const payload = {
        fullName: editingUser.fullName,
        phone: editingUser.phone,
        role: editingUser.role,
        department: editingUser.department,
        majorGroupId: editingUser.majorGroupId || null,
        managedGroupCodes:
          editingUser.role === 'MANAGER_L1' && grp
            ? [grp.code]
            : editingUser.role === 'MANAGER_L2' && grp
            ? majorGroups.filter((x) => x.parentLevel2 === grp.parentLevel2).map((x) => x.code)
            : ['ADMIN', 'MANAGER_L3', 'MANAGER', 'REVIEWER'].includes(editingUser.role)
            ? majorGroups.map((x) => x.code)
            : grp
            ? [grp.code]
            : [],
      };
      if (editingUser.newPassword && editingUser.newPassword.trim()) {
        payload.newPassword = editingUser.newPassword.trim();
      }
      await api.put(`/users/${editingUser.id}`, payload);
      setEditingUser(null);
      setMsg({ type: 'success', text: 'Đã cập nhật thông tin & phân quyền nhân sự.' });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Không thể cập nhật tài khoản.' });
    }
  };

  const handleToggleUser = async (u) => {
    await api.put(`/users/${u.id}`, { isActive: !u.isActive });
    loadAll();
  };

  const handleCreateMajor = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      await api.post('/majors', newMajor);
      setNewMajor({
        code: '',
        name: '',
        faculty: '',
        groupId: '',
        quota: 200,
        combinations: 'A00, A01, D01',
        minScoreMoet: 15.0,
        minScoreDnu: 17.0,
        tuitionPerTerm: 14.0,
        scholarshipPolicy: 'Học bổng Khuyến khích 50%, Tân sinh viên 10%',
      });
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
      await api.put(`/majors/${editingMajor.id}`, editingMajor);
      setEditingMajor(null);
      setMsg({ type: 'success', text: 'Đã cập nhật thông tin ngành học.' });
      loadAll();
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Không thể cập nhật ngành học.' });
    }
  };

  const isAdmin = user?.role === 'ADMIN';

  const filteredMajors = majors.filter((m) => {
    if (groupFilter && m.group?.code !== groupFilter) return false;
    if (majorSearch.trim()) {
      const q = majorSearch.trim().toLowerCase();
      return (
        m.code.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q) ||
        m.faculty.toLowerCase().includes(q) ||
        (m.combinations || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Cơ cấu Phòng ban (3 cấp) &amp; 59 Ngành học</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Phân cấp IT – QL Cấp 3 (Chung) – QL Cấp 2 (Liên khối) – QL Cấp 1 (Khối ngành) – TVT – QC &amp; danh mục tổ hợp, ngưỡng Bộ GD&amp;ĐT, học bổng.
          </p>
        </div>
        {((tab === 'users' && isAdmin) || tab === 'majors') && (
          <button onClick={() => setShowModal(true)} className="btn-primary text-[13px] self-start sm:self-auto">
            <Plus className="w-4 h-4" />
            {tab === 'users' ? 'Thêm nhân sự' : 'Thêm ngành học'}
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

      {/* 4 Major Groups Summary */}
      <div className="panel grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 overflow-hidden">
        {majorGroups.map((g) => (
          <div key={g.id} className="p-3.5">
            <div className="text-[11px] text-slate-400 truncate">{g.parentLevel2Name}</div>
            <div className="text-[13.5px] font-semibold text-dnu-navy mt-0.5">{g.name}</div>
            <div className="text-xs text-slate-500 mt-1 tabular-nums">
              {g.majorCount} ngành · {g.userCount} nhân sự gắn khối
            </div>
          </div>
        ))}
      </div>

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
            Nhân sự &amp; Phân cấp 3 tầng ({users.length})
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
            Danh mục ngành, tổ hợp &amp; học bổng ({majors.length})
          </button>
        </div>

        {/* Users Table */}
        {tab === 'users' && (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead className="bg-[#f9fafb] border-b border-slate-200 text-[11.5px] font-semibold text-slate-500">
                <tr>
                  <th className="py-2.5 px-4 text-left">Nhân sự</th>
                  <th className="py-2.5 px-3 text-left">Vai trò / Cấp bậc</th>
                  <th className="py-2.5 px-3 text-left">Phòng ban / Khối ngành</th>
                  <th className="py-2.5 px-3 text-right">HS phụ trách</th>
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
                      <span className="text-xs font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {ROLE_META[u.role]?.label || u.role}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="text-slate-700 text-xs">{u.department || 'Phòng Tuyển sinh'}</div>
                      {u.majorGroup && (
                        <div className="text-[11px] text-dnu-navy mt-0.5">{u.majorGroup.name}</div>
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
                              department: u.department || '',
                              majorGroupId: u.majorGroupId || '',
                              newPassword: '',
                            })
                          }
                          className="text-xs font-medium text-slate-600 hover:text-dnu-navy px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-50"
                        >
                          Sửa / Phân khối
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

        {/* 59 Majors Table */}
        {tab === 'majors' && (
          <div>
            <div className="p-3.5 border-b border-slate-200 flex flex-wrap items-center gap-2 bg-white">
              <input
                type="text"
                value={majorSearch}
                onChange={(e) => setMajorSearch(e.target.value)}
                placeholder="Tìm mã ngành, tên ngành, tổ hợp (A00, B00, D01)..."
                className="px-3 py-1.5 border border-slate-300 rounded-md text-[13px] w-full sm:w-72 focus:outline-none focus:border-dnu-navy"
              />
              <select
                value={groupFilter}
                onChange={(e) => setGroupFilter(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-300 rounded-md text-[13px] bg-white text-slate-700"
              >
                <option value="">Tất cả 4 khối ngành ({majors.length})</option>
                {majorGroups.map((g) => (
                  <option key={g.code} value={g.code}>
                    {g.name} ({g.majorCount})
                  </option>
                ))}
              </select>
              <span className="text-xs text-slate-400 ml-auto tabular-nums">
                Hiển thị {filteredMajors.length} / {majors.length} ngành
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-[12.5px]">
                <thead className="bg-[#f9fafb] border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                  <tr>
                    <th className="py-2.5 px-4 text-left">Mã / Tên ngành</th>
                    <th className="py-2.5 px-3 text-left">Khối / Tổ hợp</th>
                    <th className="py-2.5 px-3 text-right">Sàn Bộ / ĐH ĐN</th>
                    <th className="py-2.5 px-3 text-left">Học phí &amp; Học bổng</th>
                    <th className="py-2.5 px-3 text-right">Chỉ tiêu / HS</th>
                    <th className="py-2.5 px-4 text-right w-16" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredMajors.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-900">{m.name}</div>
                        <div className="text-[11px] text-slate-400">
                          <span className="font-mono text-dnu-navy font-medium">{m.code}</span> · {m.faculty}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="text-slate-700">{m.group?.name || '—'}</div>
                        <div className="text-[11px] font-mono text-slate-400">{m.combinations || '—'}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                        <div className="text-slate-800 font-medium">
                          {m.minScoreMoet ?? 15}đ / {m.minScoreDnu ?? 17}đ
                        </div>
                        <div className="text-[11px] text-slate-400">HB: {m.minHocBaDnu ?? 18}đ</div>
                      </td>
                      <td className="py-2.5 px-3 max-w-[240px]">
                        <div className="text-slate-700 tabular-nums">~{m.tuitionPerTerm ?? 14} triệu/kỳ</div>
                        <div className="text-[11px] text-slate-400 truncate" title={m.scholarshipPolicy || ''}>
                          {m.scholarshipPolicy || '—'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                        <span className="text-slate-600">{m.quota}</span> /{' '}
                        <strong className="text-dnu-navy">{m.applicantCount}</strong>
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          onClick={() => setEditingMajor({ ...m, groupId: m.groupId || '' })}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-dnu-navy"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Add User Modal */}
      {showModal && tab === 'users' && isAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md shadow-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-semibold text-[15px] text-slate-900">Thêm tài khoản nhân sự</h2>
              <button onClick={() => setShowModal(false)} className="p-1 rounded hover:bg-slate-100 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateUser} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Họ và tên *</label>
                <input required value={newUser.fullName} onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })} className="input-base" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email *</label>
                <input required type="email" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} className="input-base" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Mật khẩu *</label>
                  <input required value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} className="input-base" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Số điện thoại</label>
                  <input value={newUser.phone} onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })} className="input-base" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Vai trò / Cấp bậc</label>
                  <select value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value })} className="input-base">
                    {['ADMIN', 'MANAGER_L3', 'MANAGER_L2', 'MANAGER_L1', 'CONSULTANT', 'REVIEWER'].map((k) => (
                      <option key={k} value={k}>{ROLE_META[k].label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Khối ngành phụ trách</label>
                  <select value={newUser.majorGroupId} onChange={(e) => setNewUser({ ...newUser, majorGroupId: e.target.value })} className="input-base">
                    <option value="">Toàn trường</option>
                    {majorGroups.map((g) => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Phòng ban / Bộ phận</label>
                <input value={newUser.department} onChange={(e) => setNewUser({ ...newUser, department: e.target.value })} className="input-base" />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Hủy</button>
                <button type="submit" className="btn-primary">Tạo tài khoản</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {editingUser && isAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md shadow-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-semibold text-[15px] text-slate-900">Cập nhật nhân sự &amp; phân khối</h2>
              <button onClick={() => setEditingUser(null)} className="p-1 rounded hover:bg-slate-100 text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEditUser} className="p-5 space-y-3.5">
              <div className="text-xs text-slate-500">
                Email: <span className="font-mono text-slate-700">{editingUser.email}</span>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Họ và tên *</label>
                <input required value={editingUser.fullName} onChange={(e) => setEditingUser({ ...editingUser, fullName: e.target.value })} className="input-base" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Vai trò / Cấp bậc</label>
                  <select value={editingUser.role} onChange={(e) => setEditingUser({ ...editingUser, role: e.target.value })} className="input-base">
                    {['ADMIN', 'MANAGER_L3', 'MANAGER_L2', 'MANAGER_L1', 'CONSULTANT', 'REVIEWER'].map((k) => (
                      <option key={k} value={k}>{ROLE_META[k].label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Khối ngành</label>
                  <select value={editingUser.majorGroupId} onChange={(e) => setEditingUser({ ...editingUser, majorGroupId: e.target.value })} className="input-base">
                    <option value="">Toàn trường</option>
                    {majorGroups.map((g) => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Phòng ban</label>
                <input value={editingUser.department} onChange={(e) => setEditingUser({ ...editingUser, department: e.target.value })} className="input-base" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Đặt lại mật khẩu mới (tùy chọn)</label>
                <input type="password" minLength={6} value={editingUser.newPassword} onChange={(e) => setEditingUser({ ...editingUser, newPassword: e.target.value })} placeholder="Để trống nếu giữ nguyên" className="input-base" />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setEditingUser(null)} className="btn-secondary">Hủy</button>
                <button type="submit" className="btn-primary">Lưu thay đổi</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Major Modal */}
      {((showModal && tab === 'majors') || editingMajor) && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-lg shadow-lg overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-semibold text-[15px] text-slate-900">
                {editingMajor ? 'Chỉnh sửa ngành đào tạo' : 'Thêm ngành đào tạo mới'}
              </h2>
              <button
                onClick={() => { setShowModal(false); setEditingMajor(null); }}
                className="p-1 rounded hover:bg-slate-100 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={editingMajor ? handleSaveEditMajor : handleCreateMajor}
              className="p-5 overflow-y-auto space-y-3.5"
            >
              {(() => {
                const target = editingMajor || newMajor;
                const setTarget = editingMajor ? setEditingMajor : setNewMajor;
                return (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Mã ngành *</label>
                        <input required value={target.code} onChange={(e) => setTarget({ ...target, code: e.target.value })} className="input-base" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Khối ngành</label>
                        <select value={target.groupId || ''} onChange={(e) => setTarget({ ...target, groupId: e.target.value })} className="input-base">
                          <option value="">-- Chọn khối --</option>
                          {majorGroups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Tên ngành *</label>
                      <input required value={target.name} onChange={(e) => setTarget({ ...target, name: e.target.value })} className="input-base" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Khoa quản lý *</label>
                        <input required value={target.faculty} onChange={(e) => setTarget({ ...target, faculty: e.target.value })} className="input-base" />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Tổ hợp xét tuyển</label>
                        <input value={target.combinations || ''} onChange={(e) => setTarget({ ...target, combinations: e.target.value })} placeholder="A00, A01, D01" className="input-base" />
                      </div>
                    </div>
                    <div className="grid grid-cols-4 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">Sàn Bộ GD</label>
                        <input type="number" step="0.5" value={target.minScoreMoet ?? 15} onChange={(e) => setTarget({ ...target, minScoreMoet: e.target.value })} className="input-base px-2" />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">Chuẩn ĐH ĐN</label>
                        <input type="number" step="0.5" value={target.minScoreDnu ?? 17} onChange={(e) => setTarget({ ...target, minScoreDnu: e.target.value })} className="input-base px-2" />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">Học phí/kỳ</label>
                        <input type="number" step="0.5" value={target.tuitionPerTerm ?? 14} onChange={(e) => setTarget({ ...target, tuitionPerTerm: e.target.value })} className="input-base px-2" />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">Chỉ tiêu</label>
                        <input type="number" value={target.quota ?? 200} onChange={(e) => setTarget({ ...target, quota: e.target.value })} className="input-base px-2" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Chính sách học bổng</label>
                      <input value={target.scholarshipPolicy || ''} onChange={(e) => setTarget({ ...target, scholarshipPolicy: e.target.value })} className="input-base" />
                    </div>
                  </>
                );
              })()}
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => { setShowModal(false); setEditingMajor(null); }} className="btn-secondary">Hủy</button>
                <button type="submit" className="btn-primary">Lưu ngành học</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
