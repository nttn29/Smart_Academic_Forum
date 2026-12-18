import React, { useEffect, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import CustomSelect from '../../../components/common/CustomSelect';
import { MIN_PASSWORD_LENGTH, PASSWORD_REQUIREMENTS, isNewPasswordValid } from '../../../utils/passwordPolicy';

const schoolEmail = /^[A-Za-z0-9._%+-]+@dtu\.edu\.vn$/i;
const accountEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const currentYear = new Date().getFullYear();
const cohorts = Array.from({ length: 11 }, (_, index) => {
  const year = currentYear - index;
  return { year, code: `K${year - 1994}` };
});
async function post(path, body) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);
  try {
    const response = await fetch(`/api/auth/account/${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      signal: controller.signal,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.detail || data.message ||
      (response.status === 409 ? 'Email hoặc MSSV đã được sử dụng.'
        : response.status === 429 ? 'Bạn gửi yêu cầu quá nhiều lần. Vui lòng thử lại sau.'
        : response.status === 503 ? 'Dịch vụ OTP chưa sẵn sàng. Kiểm tra SMTP, AUTH_PUBLIC_URL và CHAT_JWT_SECRET trên Backend.'
        : response.status === 502 || response.status === 504 ? 'Frontend chưa kết nối được Backend. Kiểm tra proxy và trạng thái container Backend.'
        : response.status === 500 ? 'Máy chủ gặp lỗi khi đăng ký. Vui lòng liên hệ quản trị viên.'
          : 'Yêu cầu không thành công.'));
    return data;
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('Máy chủ gửi OTP quá thời gian chờ. Kiểm tra email trước khi yêu cầu gửi lại mã.');
    throw error;
  } finally { clearTimeout(timeout); }
}

export default function RegistrationFlow({ route, navigate }) {
  const [form, setForm] = useState({ fullName: '', studentId: '', email: '', faculty: '', cohort: '' });
  const [email, setEmail] = useState(() => sessionStorage.getItem('saf-verify-email') || '');
  const [otp, setOtp] = useState('');
  const [setupToken, setSetupToken] = useState(() => sessionStorage.getItem('saf-setup-token') || '');
  const [sentAt, setSentAt] = useState(() => Number(sessionStorage.getItem('saf-otp-sent-at') || 0));
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState('');
  useEffect(() => {
    if (route !== '/verify-otp') return;
    const tick = () => setSecondsLeft(Math.max(0, 90 - Math.floor((Date.now() - sentAt) / 1000)));
    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [route, sentAt]);

  function rememberOtpEmail(value) {
    const normalized = value.trim().toLowerCase();
    const now = Date.now();
    setEmail(normalized); setSentAt(now); setOtp('');
    sessionStorage.setItem('saf-verify-email', normalized);
    sessionStorage.setItem('saf-otp-sent-at', String(now));
  }

  function change(event) { setForm(previous => ({ ...previous, [event.target.name]: event.target.value })); setError(''); }
  async function submit(event, action, body, success) {
    event.preventDefault(); setBusy(true); setError('');
    try { const data = await post(action, body); success(data); }
    catch (caught) { setError(caught instanceof TypeError ? 'Không kết nối được máy chủ.' : caught.message); }
    finally { setBusy(false); }
  }
  const field = (label, name, type = 'text', required = false) => <div className="dtu-form-group" key={name}>
    <label className="dtu-label" htmlFor={name}>{label}</label>
    <input className="dtu-input dtu-plain-input" id={name} name={name} type={type} value={form[name]} onChange={change} required={required} maxLength={name === 'cohort' ? 50 : 255} />
  </div>;
  const link = (label, path) => <button type="button" className="dtu-forgot-link" onClick={() => { setError(''); navigate(path); }}>{label}</button>;

  return <div className="dtu-right-col">
    {route === '/register' && <>
      <div className="dtu-role-pill">TÀI KHOẢN SINH VIÊN</div>
      <h1 className="dtu-form-title">Đăng ký</h1>
      <p className="dtu-form-sub">Dùng email trường để nhận mã OTP 6 chữ số. Mã có hiệu lực 1 phút 30 giây.</p>
      {error && <div className="dtu-error-banner" role="alert">{error}</div>}
      <form className="dtu-form" onSubmit={event => {
        if (!schoolEmail.test(form.email.trim())) return (event.preventDefault(), setError('Chỉ chấp nhận email @dtu.edu.vn.'));
        submit(event, 'register', form, () => { rememberOtpEmail(form.email); navigate('/verify-otp'); });
      }}>
        {field('Họ tên', 'fullName', 'text', true)}
        {field('MSSV', 'studentId', 'text', true)}
        {field('Email trường', 'email', 'email', true)}
        {field('Khoa / Ngành', 'faculty', 'text', true)}
        <div className="dtu-form-group">
          <label className="dtu-label" htmlFor="cohort">Khóa học (tùy chọn)</label>
          <CustomSelect
            id="cohort"
            name="cohort"
            ariaLabel="Khóa học"
            value={form.cohort}
            onChange={(nextValue) => setForm(prev => ({ ...prev, cohort: nextValue }))}
            placeholder="Chọn khóa học"
            size="lg"
            variant="white"
            options={[
              { value: '', label: 'Chọn khóa học' },
              ...cohorts.map(({ code }) => ({ value: code, label: code }))
            ]}
          />
        </div>
        <button className="dtu-submit-btn" disabled={busy}>{busy ? 'Đang gửi mã...' : 'Đăng ký và gửi mã OTP'}</button>
      </form>
      <div className="dtu-support-text">{link('Đã có tài khoản? Đăng nhập', '/login')}</div>
    </>}

    {route === '/verify-otp' && <>
      <div className="dtu-role-pill">XÁC THỰC EMAIL</div>
      <h1 className="dtu-form-title">Nhập mã OTP</h1>
      <p className="dtu-form-sub">Nhập mã 6 chữ số đã gửi đến email của bạn. Mã chỉ dùng một lần và hết hạn sau 1 phút 30 giây.</p>
      {sentAt > 0 && <p className="dtu-form-sub" role="status">Thời gian còn lại: {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}</p>}
      {sentAt > 0 && secondsLeft === 0 && <div className="dtu-error-banner" role="alert">Mã OTP đã hết hạn. Vui lòng gửi lại mã.</div>}
      {error && <div className="dtu-error-banner" role="alert">{error}</div>}
      <form className="dtu-form" onSubmit={event => {
        if (!accountEmail.test(email.trim()) || !/^[0-9]{6}$/.test(otp))
          return (event.preventDefault(), setError('Vui lòng nhập email hợp lệ và đủ 6 chữ số OTP.'));
        submit(event, 'verify-otp', { email: email.trim(), otp }, data => {
          if (!data.setupToken) throw new Error('Không xác thực được mã OTP.');
          sessionStorage.setItem('saf-setup-token', data.setupToken);
          setSetupToken(data.setupToken); setOtp(''); navigate('/set-password');
        });
      }}>
        <div className="dtu-form-group"><label className="dtu-label" htmlFor="otp-email">Email tài khoản</label>
          <input className="dtu-input dtu-plain-input" id="otp-email" type="email" value={email} onChange={e => { setEmail(e.target.value); if (e.target.value.trim().toLowerCase() !== sessionStorage.getItem('saf-verify-email')) setSentAt(0); }} autoComplete="email" required /></div>
        <div className="dtu-form-group"><label className="dtu-label" htmlFor="otp-code">Mã OTP</label>
          <input className="dtu-input dtu-plain-input" id="otp-code" type="text" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code"
            value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" required /></div>
        <button className="dtu-submit-btn" disabled={busy}>{busy ? 'Đang xác thực...' : 'Xác thực OTP'}</button>
      </form>
      <div className="dtu-support-text">
        <button type="button" className="dtu-forgot-link" disabled={busy || !accountEmail.test(email.trim())}
          onClick={event => submit(event, 'resend-verification', { email: email.trim() }, () => rememberOtpEmail(email))}>Gửi lại mã OTP</button>
        {' · '}{link('Quay lại đăng nhập', '/login')}
      </div>
    </>}

    {route === '/set-password' && <>
      <h1 className="dtu-form-title">Thiết lập mật khẩu</h1>
      {!setupToken ? <>
        <div className="dtu-error-banner" role="alert">Bạn cần xác thực mã OTP trước khi thiết lập mật khẩu.</div>
        {link('Nhập mã OTP', '/verify-otp')}
      </> : <>
        <p className="dtu-form-sub">{PASSWORD_REQUIREMENTS}</p>
        {error && <div className="dtu-error-banner" role="alert">{error}</div>}
        <form className="dtu-form" onSubmit={event => {
          if (!isNewPasswordValid(password)) return (event.preventDefault(), setError(PASSWORD_REQUIREMENTS));
          if (password !== confirmPassword) return (event.preventDefault(), setError('Mật khẩu xác nhận không khớp.'));
          submit(event, 'set-password', { setupToken, password, confirmPassword }, () => {
            sessionStorage.removeItem('saf-setup-token');
            sessionStorage.removeItem('saf-verify-email');
            sessionStorage.removeItem('saf-otp-sent-at');
            setSetupToken(''); setResult('Tài khoản đã được kích hoạt. Đang chuyển đến trang đăng nhập...');
            navigate('/verification-result');
            window.setTimeout(() => navigate('/login'), 1800);
          });
        }}>
          <div className="dtu-form-group">
            <label className="dtu-label" htmlFor="new-password">Mật khẩu mới</label>
            <div className="dtu-input-box">
              <input className="dtu-input dtu-plain-input has-eye" id="new-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} maxLength={72} value={password} onChange={e => setPassword(e.target.value)} required />
              <button type="button" className="dtu-eye-btn" aria-label={showPassword ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'} aria-controls="new-password" aria-pressed={showPassword} onClick={() => setShowPassword(previous => !previous)}>
                {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
          </div>
          <div className="dtu-form-group">
            <label className="dtu-label" htmlFor="confirm-password">Xác nhận mật khẩu</label>
            <div className="dtu-input-box">
              <input className="dtu-input dtu-plain-input has-eye" id="confirm-password" type={showConfirmPassword ? 'text' : 'password'} autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required />
              <button type="button" className="dtu-eye-btn" aria-label={showConfirmPassword ? 'Ẩn mật khẩu xác nhận' : 'Hiện mật khẩu xác nhận'} aria-controls="confirm-password" aria-pressed={showConfirmPassword} onClick={() => setShowConfirmPassword(previous => !previous)}>
                {showConfirmPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
              </button>
            </div>
          </div>
          <button className="dtu-submit-btn" disabled={busy}>{busy ? 'Đang lưu...' : 'Hoàn tất và kích hoạt'}</button>
        </form>
      </>}
    </>}
    {route === '/verification-result' && <>
      <h1 className="dtu-form-title">Xác thực tài khoản</h1>
      <p className="dtu-form-sub">{result || 'Kiểm tra email để lấy mã OTP, sau đó xác thực trước khi thiết lập mật khẩu.'}</p>
      <div className="dtu-support-text">{link('Đến trang đăng nhập', '/login')} · {link('Nhập mã OTP', '/verify-otp')}</div>
    </>}

    {route === '/resend-email' && <>
      <h1 className="dtu-form-title">Gửi lại mã OTP</h1>
      <p className="dtu-form-sub">Nhập email của tài khoản đang chờ xác thực. Có thể gửi lại sau 60 giây.</p>
      {error && <div className="dtu-error-banner" role="alert">{error}</div>}
      {result && <div className="dtu-success-banner" role="status">{result}</div>}
      <form className="dtu-form" onSubmit={event => {
        if (!accountEmail.test(email.trim())) return (event.preventDefault(), setError('Vui lòng nhập email hợp lệ.'));
        submit(event, 'resend-verification', { email: email.trim() }, () => { rememberOtpEmail(email); navigate('/verify-otp'); });
      }}>
        <div className="dtu-form-group"><label className="dtu-label" htmlFor="resend-email">Email tài khoản</label><input className="dtu-input dtu-plain-input" id="resend-email" type="email" value={email} onChange={e => setEmail(e.target.value)} required /></div>
        <button className="dtu-submit-btn" disabled={busy}>{busy ? 'Đang gửi...' : 'Gửi lại mã OTP'}</button>
      </form>
      <div className="dtu-support-text">{link('Quay lại đăng nhập', '/login')}</div>
    </>}
  </div>;
}
