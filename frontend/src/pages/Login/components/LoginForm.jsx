import React, { useState } from 'react';
import { User, Lock, Eye, EyeOff, ArrowRight, ShieldCheck } from 'lucide-react';

export default function LoginForm({ onLoginSuccess, onRegisterClick, onResendClick, onForgotPassword }) {
  const [adminLogin, setAdminLogin] = useState(() => new URLSearchParams(window.location.search).get('role') === 'admin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (!email || !email.trim()) return setError('Vui lòng nhập email hoặc mã số sinh viên / giảng viên.');
    if (/\s/.test(email)) return setError('Email hoặc mã số không được chứa khoảng trắng.');
    if (!password) return setError('Vui lòng nhập mật khẩu.');
    if (/^\s|\s$/.test(password)) return setError('Mật khẩu không được chứa khoảng trắng ở đầu hoặc cuối.');
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/auth/account/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.token) throw new Error(response.status === 429 ? 'Bạn thử đăng nhập quá nhiều lần. Vui lòng đợi một phút.'
        : result.detail || result.message || 'Email, mã số hoặc mật khẩu không hợp lệ, hoặc tài khoản chưa kích hoạt.');
      sessionStorage.setItem(result.role === 'admin' ? 'saf-admin-token' : 'saf-chat-token', result.token);
      onLoginSuccess({ ...result, username: result.email });
    } catch (caught) {
      setError(caught instanceof TypeError ? 'Không kết nối được máy chủ.' : caught.message);
    } finally { setLoading(false); }
  }

  return <div className="dtu-right-col">
    <div className="dtu-mode-switcher" role="group" aria-label="Loại tài khoản">
      <button type="button" className={`dtu-mode-tab ${!adminLogin ? 'active' : ''}`} onClick={() => setAdminLogin(false)}>Sinh viên / Giảng viên</button>
      <button type="button" className={`dtu-mode-tab ${adminLogin ? 'active' : ''}`} onClick={() => setAdminLogin(true)}>Quản trị viên</button>
    </div>
    <div className="dtu-role-pill">{adminLogin ? 'ĐĂNG NHẬP QUẢN TRỊ' : 'CỔNG ĐĂNG NHẬP HỌC THUẬT'}</div>
    <h1 className="dtu-form-title">Chào mừng bạn trở lại!</h1>
    <p className="dtu-form-sub">Đăng nhập bằng email hoặc mã sinh viên và mật khẩu.</p>
    {error && <div className="dtu-error-banner" role="alert">{error}</div>}
    <form className="dtu-form" onSubmit={submit}>
      <div className="dtu-form-group"><label className="dtu-label" htmlFor="login-email">Email hoặc Mã sinh viên / Giảng viên</label>
        <div className="dtu-input-box"><span className="dtu-input-icon"><User size={18} /></span>
          <input id="login-email" className="dtu-input" type="text" placeholder="Nhập email hoặc MSSV (VD: 29204665230)" value={email} onChange={e => setEmail(e.target.value)} autoComplete="username" required /></div></div>
      <div className="dtu-form-group"><label className="dtu-label" htmlFor="login-password">Mật khẩu</label>
        <div className="dtu-input-box"><span className="dtu-input-icon"><Lock size={18} /></span>
          <input id="login-password" className="dtu-input has-eye" type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" required />
          <button type="button" className="dtu-eye-btn" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></div>
      {!adminLogin && <button type="button" className="dtu-forgot-link" onClick={() => onForgotPassword(email)}>Quên mật khẩu?</button>}
      <button type="submit" className="dtu-submit-btn" disabled={loading}>{loading ? 'Đang xác thực...' : <>Đăng nhập <ArrowRight size={18} /></>}</button>
    </form>
    <div className="dtu-support-text">Chưa có tài khoản sinh viên? <button type="button" onClick={onRegisterClick}>Đăng ký</button></div>
    <div className="dtu-support-text"><button type="button" onClick={onResendClick}>Gửi lại mã OTP</button></div>
    <div className="dtu-security-box"><ShieldCheck size={18} className="dtu-security-icon" />Không chia sẻ mật khẩu. Email xác thực không đồng nghĩa MSSV đã được trường xác minh.</div>
  </div>;
}
