import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

async function postReset(action, body) {
  const response = await fetch(`/api/auth/account/${action}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(45000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || 'Không thể thực hiện yêu cầu. Vui lòng thử lại.');
  }
  return data;
}

export default function ForgotPasswordModal({ initialIdentifier, onClose }) {
  const dialog = useRef(null);
  const [step, setStep] = useState('request');
  const [identifier, setIdentifier] = useState(initialIdentifier.trim());
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [resendAt, setResendAt] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  useEffect(() => {
    dialog.current.querySelector('[data-initial-focus]')?.focus();
  }, [step]);

  useEffect(() => {
    if (!resendAt) return;
    const tick = () => {
      const seconds = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));
      setSecondsLeft(seconds);
      if (seconds === 0) setResendAt(0);
    };
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [resendAt]);

  async function submit(action, body, onSuccess) {
    setBusy(true);
    setError('');
    try {
      await postReset(action, body);
      onSuccess();
    } catch (caught) {
      if (caught.name === 'TimeoutError') setError('Máy chủ phản hồi chậm. Vui lòng kiểm tra email hoặc thử lại.');
      else if (caught instanceof TypeError) setError('Không kết nối được máy chủ.');
      else setError(caught.message);
    } finally {
      setBusy(false);
    }
  }

  function requestCode(event) {
    event.preventDefault();
    const value = identifier.trim();
    if (!value) return setError('Vui lòng nhập email đã đăng ký hoặc mã số sinh viên.');
    submit('request-password-reset', { identifier: value }, () => {
      setIdentifier(value);
      setOtp('');
      setSecondsLeft(60);
      setResendAt(Date.now() + 60000);
      setStep('reset');
    });
  }

  function resetPassword(event) {
    event.preventDefault();
    if (!/^[0-9]{6}$/.test(otp)) return setError('Vui lòng nhập đủ 6 chữ số của mã OTP.');
    if (password.length < 12 || new TextEncoder().encode(password).length > 72
      || password !== password.trim() || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      return setError('Mật khẩu cần ít nhất 12 ký tự, tối đa 72 byte, gồm chữ và số.');
    }
    if (password !== confirmation) return setError('Mật khẩu xác nhận không khớp.');
    submit('reset-password', { identifier, otp, password, confirmPassword: confirmation }, () => {
      setOtp('');
      setPassword('');
      setConfirmation('');
      setResendAt(0);
      setStep('done');
    });
  }

  return (
    <dialog ref={dialog} className="dtu-reset-dialog" aria-labelledby="password-reset-title"
      onCancel={event => { event.preventDefault(); onClose(); }}>
      <button type="button" className="dtu-reset-close" aria-label="Đóng" onClick={onClose}><X size={20} /></button>
      <h2 id="password-reset-title" className="dtu-form-title">
        {step === 'request' ? 'Quên mật khẩu' : step === 'reset' ? 'Đặt lại mật khẩu' : 'Đã đặt lại mật khẩu'}
      </h2>
      {error && <div className="dtu-error-banner" role="alert">{error}</div>}

      {step === 'request' && <>
        <p className="dtu-form-sub">Nhập email đã đăng ký hoặc mã số sinh viên để nhận mã OTP.</p>
        <form className="dtu-form" onSubmit={requestCode}>
          <div className="dtu-form-group">
            <label className="dtu-label" htmlFor="forgot-identifier">Email hoặc mã số sinh viên</label>
            <input id="forgot-identifier" className="dtu-input dtu-plain-input" type="text" autoComplete="username"
              maxLength={255} required data-initial-focus value={identifier} disabled={busy}
              onChange={event => { setIdentifier(event.target.value); setError(''); }} />
          </div>
          <button className="dtu-submit-btn" type="submit" disabled={busy}>{busy ? 'Đang gửi mã…' : 'Gửi mã OTP'}</button>
        </form>
      </>}

      {step === 'reset' && <>
        <p className="dtu-form-sub">Nếu tài khoản sinh viên đang hoạt động, mã OTP sẽ được gửi đến email đã đăng ký. Mã gồm 6 chữ số và có hiệu lực 5 phút.</p>
        <form className="dtu-form" onSubmit={resetPassword}>
          <div className="dtu-form-group">
            <label className="dtu-label" htmlFor="forgot-otp">Mã OTP</label>
            <input id="forgot-otp" className="dtu-input dtu-plain-input" type="text" inputMode="numeric"
              autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required data-initial-focus
              value={otp} onChange={event => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} />
          </div>
          <div className="dtu-form-group">
            <label className="dtu-label" htmlFor="forgot-password">Mật khẩu mới</label>
            <input id="forgot-password" className="dtu-input dtu-plain-input" type="password" autoComplete="new-password"
              required minLength={12} maxLength={72} value={password} onChange={event => setPassword(event.target.value)} />
            <small>Ít nhất 12 ký tự, gồm chữ và số.</small>
          </div>
          <div className="dtu-form-group">
            <label className="dtu-label" htmlFor="forgot-confirm">Xác nhận mật khẩu mới</label>
            <input id="forgot-confirm" className="dtu-input dtu-plain-input" type="password" autoComplete="new-password"
              required value={confirmation} onChange={event => setConfirmation(event.target.value)} />
          </div>
          <button className="dtu-submit-btn" type="submit" disabled={busy}>{busy ? 'Đang xử lý…' : 'Đặt lại mật khẩu'}</button>
        </form>
        <div className="dtu-support-text">
          <button className="dtu-forgot-link" type="button" onClick={requestCode} disabled={busy || secondsLeft > 0}>
            {secondsLeft > 0 ? `Gửi lại mã sau ${secondsLeft}s` : 'Gửi lại mã OTP'}
          </button>
          {' · '}
          <button className="dtu-forgot-link" type="button" disabled={busy} onClick={() => {
            setOtp(''); setPassword(''); setConfirmation(''); setError(''); setStep('request');
          }}>Đổi tài khoản</button>
        </div>
      </>}

      {step === 'done' && <>
        <p className="dtu-success-banner" role="status">Bạn có thể đăng nhập bằng mật khẩu mới.</p>
        <button type="button" className="dtu-submit-btn" onClick={onClose} data-initial-focus>Quay lại đăng nhập</button>
      </>}
    </dialog>
  );
}
