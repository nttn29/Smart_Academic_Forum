import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, X } from 'lucide-react';
import { lecturerGroupApi } from '../../services/chatApi';

const empty = { name: '', code: '', faculty: '', description: '', isPublic: true };

export default function LecturerGroupCreate({ onClose, onCreated, initialCreated = null }) {
  const [form, setForm] = useState(empty);
  const [created, setCreated] = useState(initialCreated);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const inviteUrl = created ? `${window.location.origin}/?invite=${encodeURIComponent(created.inviteToken)}` : '';

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      const result = await lecturerGroupApi.create({
        ...form,
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        faculty: form.faculty.trim(),
        description: form.description.trim()
      });
      setCreated(result);
      onCreated?.(result.group);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSaving(false);
    }
  };

  const copyLink = () => {
    navigator.clipboard?.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={created ? 'Mã QR tham gia nhóm' : 'Tạo nhóm giảng viên'}
        className="w-full max-w-lg max-h-[90vh] overflow-hidden rounded-2xl bg-white text-left shadow-2xl border border-slate-200 flex flex-col"
      >
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-[#0F2942]">
              {created ? `Mã mời nhóm ${created.group.name}` : 'Tạo nhóm giảng viên'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {created
                ? created.group.isPublic
                  ? 'Nhóm công khai sẽ xuất hiện trên diễn đàn.'
                  : 'Nhóm riêng tư chỉ hiện với sinh viên đã quét mã mời.'
                : 'Sau khi tạo, mã QR mời sinh viên sẽ xuất hiện ngay.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {created ? (
          <div className="p-6 text-center overflow-y-auto">
            <div className="inline-block rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <QRCodeSVG value={inviteUrl} size={210} />
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Sinh viên quét mã QR, đăng nhập và tự động tham gia nhóm.
            </p>
            <input
              readOnly
              value={inviteUrl}
              aria-label="Đường dẫn mời nhóm"
              onFocus={(event) => event.target.select()}
              className="mt-3 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 outline-none focus:border-blue-500"
            />
            <div className="mt-5 flex justify-center gap-2.5">
              <button
                type="button"
                onClick={copyLink}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                {copied ? <Check size={15} className="text-emerald-600" /> : <Copy size={15} />}
                <span>{copied ? 'Đã sao chép' : 'Sao chép liên kết'}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-blue-600 px-5 py-2 text-xs sm:text-sm font-bold text-white hover:bg-blue-700 transition-colors shadow-sm cursor-pointer"
              >
                Xong
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="flex flex-col flex-1 min-h-0">
            <div className="p-6 space-y-4 overflow-y-auto">
              <label className="block text-xs font-bold text-slate-700">
                Tên nhóm
                <input
                  required
                  maxLength={100}
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  placeholder="Ví dụ: Nhóm ôn tập CMU-SE450"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-bold text-slate-700">
                  Mã nhóm
                  <input
                    required
                    minLength={2}
                    maxLength={20}
                    pattern="[A-Za-z0-9_-]{2,20}"
                    value={form.code}
                    onChange={(event) =>
                      setForm({ ...form, code: event.target.value.replace(/[^A-Za-z0-9_-]/g, '') })
                    }
                    placeholder="SE450_01"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                  />
                </label>
                <label className="block text-xs font-bold text-slate-700">
                  Khoa / lớp
                  <input
                    required
                    maxLength={100}
                    value={form.faculty}
                    onChange={(event) => setForm({ ...form, faculty: event.target.value })}
                    placeholder="Khoa Đào tạo Quốc tế"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                  />
                </label>
              </div>
              <label className="block text-xs font-bold text-slate-700">
                Mô tả
                <textarea
                  required
                  maxLength={500}
                  rows={3}
                  value={form.description}
                  onChange={(event) => setForm({ ...form, description: event.target.value })}
                  placeholder="Mô tả ngắn mục tiêu học tập và nội dung trao đổi trong nhóm..."
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                />
              </label>
              <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isPublic}
                  onChange={(event) => setForm({ ...form, isPublic: event.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 accent-blue-600"
                />
                <span>Công khai trên diễn đàn học thuật</span>
              </label>
              {error && (
                <p
                  role="alert"
                  className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-700"
                >
                  {error}
                </p>
              )}
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-blue-600 px-5 py-2 text-xs sm:text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors shadow-sm cursor-pointer"
              >
                {saving ? 'Đang tạo...' : 'Tạo nhóm'}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
