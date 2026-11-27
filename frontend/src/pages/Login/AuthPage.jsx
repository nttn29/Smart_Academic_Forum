import React, { useState } from 'react';
import Navbar from './components/Navbar';
import AcademicShowcase from './components/AcademicShowcase';
import LoginForm from './components/LoginForm';
import RegistrationFlow from './components/RegistrationFlow';
import '../../styles/auth.css';

export default function AuthPage({ onNavigateToForum, onAuthenticated }) {
  const [route, setRoute] = useState(() => window.location.pathname.replace(/\/+$/, '') || '/login');
  function navigate(path) { window.history.pushState({}, '', path); setRoute(path); }
  React.useEffect(() => {
    const handlePop = () => setRoute(window.location.pathname.replace(/\/+$/, '') || '/login');
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  function loginSuccess(account) {
    window.sessionStorage.setItem('saf-account-profile', JSON.stringify(account));
    window.sessionStorage.setItem('saf-auth-role', account.role);
    if (account.role === 'admin') window.location.assign('/admin');
    else if (account.role === 'lecturer') window.location.assign('/giang-vien');
    else onAuthenticated?.(account);
  }

  return <div className="dtu-auth-wrapper">
    <Navbar onForumClick={onNavigateToForum} onHelpClick={() => window.location.assign('mailto:support@duytan.edu.vn')} />
    <main className="dtu-main">
      <AcademicShowcase />
      {(route === '/login' || route === '/') ? <LoginForm onLoginSuccess={loginSuccess}
        onRegisterClick={() => navigate('/register')} onResendClick={() => navigate('/resend-email')} />
        : <RegistrationFlow route={route} navigate={navigate} />}
    </main>
    <footer className="dtu-footer"><span>© 2026 Đại học Duy Tân. Bảo lưu mọi quyền.</span>
      <span>Email xác thực không đồng nghĩa MSSV đã được trường xác minh.</span></footer>
  </div>;
}
