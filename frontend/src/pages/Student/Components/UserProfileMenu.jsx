import React, { useRef, useState } from 'react';
import { MIN_PASSWORD_LENGTH, PASSWORD_REQUIREMENTS, isNewPasswordValid } from '../../../utils/passwordPolicy';
import { apiFetch } from '../../../services/apiFetch';
import AccountAvatar from '../../../components/common/AccountAvatar';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Camera,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Pencil,
  X
} from 'lucide-react';

import { currentUser } from '../Data/forumData';
import useHeaderMenu from './useHeaderMenu';

export default function UserProfileMenu({
  authRole,
  activeMenu,
  onMenuActivate,
  onMenuDeactivate,
  setActiveTab,
  onLogout,
  studentProfile,
  onProfileUpdate
}) {
  const { isOpen, menuRef, toggleMenu, closeMenu } = useHeaderMenu('profile', activeMenu, onMenuActivate, onMenuDeactivate);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editError, setEditError] = useState('');
  const [saveSuccess, setSaveSuccess] = useState('');
  const [form, setForm] = useState({ fullName: '', faculty: '', cohort: '' });

  const lecturer = authRole === 'lecturer';

  // Avatar states
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [avatarError, setAvatarError] = useState('');
  const avatarInputRef = useRef(null);

  // Password states
  const [editorView, setEditorView] = useState('profile');
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [currentPasswordError, setCurrentPasswordError] = useState('');
  const [confirmPasswordError, setConfirmPasswordError] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const currentAvatarUrl = studentProfile?.avatarUrl || studentProfile?.avatar || '';

  const profile = {
    ...currentUser,
    ...studentProfile,
    fullName: studentProfile?.fullName || (lecturer ? 'Giảng viên' : currentUser.fullName),
    name: studentProfile?.name || studentProfile?.fullName || (lecturer ? 'Giảng viên' : currentUser.name),
    studentId: studentProfile?.studentId || studentProfile?.username || (lecturer ? '' : currentUser.studentId),
    faculty: studentProfile?.faculty || (lecturer ? '' : currentUser.faculty),
    major: studentProfile?.faculty || (lecturer ? '' : currentUser.major),
    cohort: studentProfile?.cohort || (lecturer ? '' : currentUser.cohort),
    avatar: currentAvatarUrl,
  };

  const openEditor = () => {
    closeMenu();
    setForm({ fullName: profile.fullName, faculty: profile.faculty, cohort: profile.cohort });
    setAvatarPreview(null);
    setAvatarError('');
    setEditorView('profile');
    setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    setCurrentPasswordError('');
    setConfirmPasswordError('');
    setEditError('');
    setSaveSuccess('');
    setShowCurrentPassword(false);
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    setIsEditing(true);
  };

  const closeEditor = () => {
    setIsEditing(false);
    setEditorView('profile');
    setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    setCurrentPasswordError('');
    setConfirmPasswordError('');
    setAvatarError('');
    setEditError('');
    setSaveSuccess('');
  };

  const openPasswordView = () => {
    setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    setCurrentPasswordError('');
    setConfirmPasswordError('');
    setEditError('');
    setSaveSuccess('');
    setShowCurrentPassword(false);
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    setEditorView('password');
  };

  const backToProfileView = () => {
    setCurrentPasswordError('');
    setConfirmPasswordError('');
    setEditError('');
    setSaveSuccess('');
    setEditorView('profile');
  };

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = ['jpg', 'jpeg', 'png', 'webp'];
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!ext || !allowed.includes(ext)) {
      setAvatarError('Định dạng ảnh không hợp lệ. Chỉ chấp nhận các tệp .jpg, .jpeg, .png, .webp.');
      e.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setAvatarError('Dung lượng ảnh vượt quá 5MB. Vui lòng chọn ảnh nhỏ hơn.');
      e.target.value = '';
      return;
    }

    setAvatarError('');
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result;
      if (typeof dataUrl !== 'string') return;
      const img = new window.Image();
      img.onload = () => {
        try {
          const maxSize = 256;
          const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
          const width = Math.max(1, Math.round(img.width * scale));
          const height = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          setAvatarPreview(canvas.toDataURL('image/jpeg', 0.85));
        } catch {
          setAvatarPreview(dataUrl);
        }
      };
      img.onerror = () => setAvatarPreview(dataUrl);
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setEditError('');
    setSaveSuccess('');

    if (!form.fullName.trim()) {
      setEditError('Họ và tên không được để trống.');
      return;
    }
    if (!form.faculty.trim()) {
      setEditError('Khoa / ngành không được để trống.');
      return;
    }

    setIsSaving(true);
    try {
      await onProfileUpdate?.({
        ...studentProfile,
        ...form,
        name: form.fullName,
        studentId: profile.studentId,
        role: lecturer ? 'lecturer' : 'student',
        avatarUrl: avatarPreview || currentAvatarUrl || null
      });

      setSaveSuccess('Cập nhật thông tin thành công!');
      setTimeout(() => {
        closeEditor();
      }, 1200);
    } catch (error) {
      setEditError(error.message || 'Không thể lưu hồ sơ.');
    } finally {
      setIsSaving(false);
    }
  };

  const savePassword = async (event) => {
    event.preventDefault();
    setEditError('');
    setCurrentPasswordError('');
    setConfirmPasswordError('');
    setSaveSuccess('');

    const { currentPassword, newPassword, confirmPassword } = passwordForm;
    if (!currentPassword.trim()) {
      setCurrentPasswordError('Vui lòng nhập mật khẩu hiện tại');
      return;
    }
    if (!newPassword.trim()) {
      setConfirmPasswordError('Vui lòng nhập mật khẩu mới');
      return;
    }
    if (!isNewPasswordValid(newPassword)) {
      setConfirmPasswordError(PASSWORD_REQUIREMENTS);
      return;
    }
    if (newPassword !== confirmPassword) {
      setConfirmPasswordError('Mật khẩu xác nhận không khớp');
      return;
    }

    setIsSaving(true);
    try {
      const res = await apiFetch('/api/student/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          studentId: profile.studentId,
          currentPassword: currentPassword.trim(),
          newPassword: newPassword.trim(),
          confirmPassword: confirmPassword.trim()
        })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'Đổi mật khẩu thất bại. Vui lòng kiểm tra lại mật khẩu hiện tại.');
      }

      setSaveSuccess('Đổi mật khẩu thành công!');
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setTimeout(() => {
        backToProfileView();
      }, 1200);
    } catch (error) {
      setEditError(error.message || 'Không thể đổi mật khẩu.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <div className="relative shrink-0" ref={menuRef}>
        <button
          type="button"
          onClick={toggleMenu}
          className="flex items-center gap-2 p-1.5 hover:bg-slate-800 rounded-xl transition-colors cursor-pointer shrink-0"
        >
          <AccountAvatar name={profile.name} src={currentAvatarUrl} className="w-8 h-8 ring-2 ring-blue-500/60" />
          <span className="text-left hidden sm:block">
            <span className="block text-[13px] font-semibold text-white leading-tight">{profile.name}</span>
            <span className="block text-[11px] font-normal text-slate-300 leading-tight mt-0.5">
              {lecturer ? 'Giảng viên' : `MSSV: ${profile.studentId}`}
            </span>
          </span>
          <ChevronDown size={14} className="text-slate-400" />
        </button>

        {isOpen && (
          <div className="absolute right-0 mt-2 w-64 bg-white text-slate-800 rounded-[14px] shadow-2xl border border-slate-200 overflow-hidden z-50">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
              <p className="text-[13px] font-bold text-[#0F2942] leading-snug">{profile.fullName}</p>
              <p className="text-xs font-normal text-slate-500 leading-snug mt-0.5">{profile.faculty}</p>
            </div>
            <div className="py-1.5">
              {lecturer && (
                <a
                  href="/giang-vien"
                  className="w-full px-4 py-2.5 text-left hover:bg-slate-100 flex items-center gap-2.5 text-[13px] font-medium text-slate-700 leading-snug"
                >
                  Không gian giảng viên
                </a>
              )}
              <button
                type="button"
                onClick={() => {
                  closeMenu();
                  setActiveTab('my-questions');
                }}
                className="w-full px-4 py-2.5 text-left hover:bg-slate-100 flex items-center gap-2.5 text-[13px] font-medium text-slate-700 leading-snug"
              >
                <BookOpen size={15} className="shrink-0 text-slate-500" />
                <span>Câu hỏi & đóng góp của tôi</span>
              </button>
              {!lecturer && (
                <button
                  type="button"
                  onClick={openEditor}
                  className="w-full px-4 py-2.5 text-left hover:bg-slate-100 flex items-center gap-2.5 text-[13px] font-medium text-slate-700 leading-snug"
                >
                  <Pencil size={15} className="shrink-0 text-slate-500" />
                  <span>Chỉnh sửa thông tin sinh viên</span>
                </button>
              )}
            </div>
            <div className="border-t border-slate-200 py-1.5">
              <button
                type="button"
                onClick={() => {
                  closeMenu();
                  onLogout();
                }}
                className="w-full px-4 py-2.5 text-left hover:bg-red-50 text-red-600 flex items-center gap-2.5 text-[13px] font-medium leading-snug"
              >
                <LogOut size={15} className="shrink-0" />
                <span>Đăng xuất</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {isEditing && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeEditor();
          }}
        >
          <form
            onSubmit={editorView === 'password' ? savePassword : saveProfile}
            className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden flex flex-col max-h-[90vh] my-auto animate-in fade-in zoom-in-95 duration-200"
            role="dialog"
            aria-modal="true"
            aria-labelledby="student-profile-title"
          >
            {/* Header cố định */}
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                {editorView === 'password' && (
                  <button
                    type="button"
                    onClick={backToProfileView}
                    className="rounded-lg p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-200 transition-colors cursor-pointer shrink-0"
                    aria-label="Quay lại chỉnh sửa thông tin"
                  >
                    <ArrowLeft size={17} />
                  </button>
                )}
                <div className="min-w-0">
                  <h2 id="student-profile-title" className="text-base font-bold text-slate-900">
                    {editorView === 'password' ? 'Đổi mật khẩu' : 'Chỉnh sửa thông tin sinh viên'}
                  </h2>
                  <p className="text-xs text-slate-500">MSSV: {profile.studentId}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeEditor}
                className="rounded-lg p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition-colors cursor-pointer"
                aria-label="Đóng"
              >
                <X size={18} />
              </button>
            </div>

            {/* Nội dung có thể cuộn */}
            <div className="p-6 overflow-y-auto space-y-5 flex-1">
              {editorView === 'profile' ? (
                <>
                  {/* Khu vực ảnh đại diện */}
                  <div className="flex flex-col items-center gap-2">
                    <div className="relative group">
                      <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-slate-200 shadow-sm bg-slate-100 flex items-center justify-center">
                        {avatarPreview || currentAvatarUrl ? (
                          <img
                            src={avatarPreview || currentAvatarUrl}
                            alt={profile.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <AccountAvatar name={profile.name} className="w-full h-full text-xl" />
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => avatarInputRef.current?.click()}
                        className="absolute inset-0 bg-black/40 text-white rounded-full flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer text-[10px] font-medium"
                        title="Đổi ảnh đại diện"
                      >
                        <Camera size={18} className="mb-0.5" />
                        <span>Đổi ảnh</span>
                      </button>
                      <input
                        ref={avatarInputRef}
                        type="file"
                        accept=".jpg,.jpeg,.png,.webp"
                        className="hidden"
                        onChange={handleAvatarChange}
                      />
                    </div>
                    <div className="text-center">
                      <button
                        type="button"
                        onClick={() => avatarInputRef.current?.click()}
                        className="text-xs text-blue-600 hover:text-blue-700 font-semibold cursor-pointer"
                      >
                        Tải ảnh lên
                      </button>
                      <p className="text-[11px] text-slate-400">Định dạng JPG, PNG, WEBP (tối đa 5MB)</p>
                    </div>
                    {avatarError && (
                      <p className="text-xs text-red-600 font-medium flex items-center gap-1">
                        <AlertCircle size={13} className="shrink-0" />
                        <span>{avatarError}</span>
                      </p>
                    )}
                  </div>

                  {/* Thông tin cá nhân */}
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                      Thông tin cơ bản
                    </h3>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Họ và tên <span className="text-red-500">*</span>
                      </label>
                      <input
                        required
                        value={form.fullName}
                        onChange={(event) => setForm((prev) => ({ ...prev, fullName: event.target.value }))}
                        placeholder="Nhập họ và tên đầy đủ"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs sm:text-sm text-slate-800 outline-none focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Khoa / Ngành <span className="text-red-500">*</span>
                      </label>
                      <input
                        required
                        value={form.faculty}
                        onChange={(event) => setForm((prev) => ({ ...prev, faculty: event.target.value }))}
                        placeholder="Ví dụ: Công nghệ thông tin, Quản trị kinh doanh..."
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs sm:text-sm text-slate-800 outline-none focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Khóa học
                      </label>
                      <input
                        value={form.cohort}
                        onChange={(event) => setForm((prev) => ({ ...prev, cohort: event.target.value }))}
                        placeholder="Ví dụ: K27, K28..."
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs sm:text-sm text-slate-800 outline-none focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                      />
                    </div>
                  </div>

                  {/* Link chuyển sang trang Đổi mật khẩu */}
                  <div className="pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={openPasswordView}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
                    >
                      <KeyRound size={14} />
                      <span>Đổi mật khẩu</span>
                    </button>
                  </div>
                </>
              ) : (
                /* Trang riêng: Đổi mật khẩu */
                <div className="space-y-4">
                  <p className="text-xs text-slate-500">
                    Nhập mật khẩu hiện tại và thiết lập mật khẩu mới cho tài khoản sinh viên của bạn.
                  </p>

                  {/* Mật khẩu hiện tại */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Mật khẩu hiện tại <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type={showCurrentPassword ? 'text' : 'password'}
                        name="currentPassword"
                        autoComplete="current-password"
                        value={passwordForm.currentPassword}
                        onChange={(event) => {
                          setPasswordForm((prev) => ({ ...prev, currentPassword: event.target.value }));
                          if (currentPasswordError) setCurrentPasswordError('');
                        }}
                        placeholder="Nhập mật khẩu đang dùng"
                        className={`w-full rounded-xl border ${currentPasswordError ? 'border-red-500 bg-red-50/40' : 'border-slate-200 bg-slate-50'} p-2.5 pr-10 text-xs sm:text-sm text-slate-800 outline-none focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer p-0.5"
                      >
                        {showCurrentPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                    {currentPasswordError && (
                      <p className="mt-1 text-xs text-red-600 font-semibold flex items-center gap-1">
                        <AlertCircle size={13} className="shrink-0" />
                        <span>{currentPasswordError}</span>
                      </p>
                    )}
                  </div>

                  {/* Mật khẩu mới */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Mật khẩu mới <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        name="newPassword"
                        autoComplete="new-password"
                        value={passwordForm.newPassword}
                        onChange={(event) => {
                          setPasswordForm((prev) => ({ ...prev, newPassword: event.target.value }));
                          if (confirmPasswordError) setConfirmPasswordError('');
                        }}
                        placeholder={`Nhập mật khẩu mới (tối thiểu ${MIN_PASSWORD_LENGTH} ký tự)`}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 pr-10 text-xs sm:text-sm text-slate-800 outline-none focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer p-0.5"
                      >
                        {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  {/* Xác nhận mật khẩu mới */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Xác nhận mật khẩu mới <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type={showConfirmPassword ? 'text' : 'password'}
                        name="confirmPassword"
                        autoComplete="new-password"
                        value={passwordForm.confirmPassword}
                        onChange={(event) => {
                          setPasswordForm((prev) => ({ ...prev, confirmPassword: event.target.value }));
                          if (confirmPasswordError) setConfirmPasswordError('');
                        }}
                        placeholder="Nhập lại mật khẩu mới"
                        className={`w-full rounded-xl border ${confirmPasswordError ? 'border-red-500 bg-red-50/40' : 'border-slate-200 bg-slate-50'} p-2.5 pr-10 text-xs sm:text-sm text-slate-800 outline-none focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer p-0.5"
                      >
                        {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                    {confirmPasswordError && (
                      <p className="mt-1 text-xs text-red-600 font-semibold flex items-center gap-1">
                        <AlertCircle size={13} className="shrink-0" />
                        <span>{confirmPasswordError}</span>
                      </p>
                    )}
                  </div>
                </div>
              )}

              {editError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-1.5 font-medium">
                  <AlertCircle size={15} className="shrink-0 text-red-500" />
                  <span>{editError}</span>
                </div>
              )}

              {saveSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-700 flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 size={15} className="shrink-0 text-emerald-500" />
                  <span>{saveSuccess}</span>
                </div>
              )}
            </div>

            {/* Footer cố định */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={editorView === 'password' ? backToProfileView : closeEditor}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                {editorView === 'password' ? 'Quay lại' : 'Hủy'}
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="rounded-xl bg-blue-600 px-5 py-2 text-xs sm:text-sm font-bold text-white hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60 transition-all shadow-sm active:scale-95 cursor-pointer"
              >
                {isSaving ? 'Đang lưu...' : editorView === 'password' ? 'Đổi mật khẩu' : 'Lưu thay đổi'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}