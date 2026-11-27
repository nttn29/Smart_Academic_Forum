import { apiFetch as fetch } from './services/apiFetch.js';
import './index.css';
import React, { useEffect, useState } from 'react';
import ForumPage from './pages/Student/TrangChu/TrangChu';
import AuthPage from './pages/Login/AuthPage';

export default function App() {
  const [currentPage, setCurrentPage] = useState(() =>
    ['/login', '/register', '/verify-otp', '/set-password', '/verification-result', '/resend-email'].includes(window.location.pathname.replace(/\/+$/, ''))
      || (new URLSearchParams(window.location.search).has('invite') && !window.sessionStorage.getItem('saf-auth-role')) ? 'auth' : 'forum'
  );
  const [authRole, setAuthRole] = useState(() => window.sessionStorage.getItem('saf-auth-role'));
  const [studentProfile, setStudentProfile] = useState(() => {
    try {
      const role = window.sessionStorage.getItem('saf-auth-role');
      return JSON.parse(window.sessionStorage.getItem(role === 'lecturer' ? 'saf-account-profile' : 'saf-student-profile') || 'null');
    } catch {
      return null;
    }
  });
  const handleLogout = () => {
    fetch('/api/auth/account/logout', { method: 'POST' }).catch(() => {});
    window.sessionStorage.removeItem('saf-auth-role');
    window.sessionStorage.removeItem('saf-student-profile');
    window.sessionStorage.removeItem('saf-account-profile');
    window.sessionStorage.removeItem('saf-chat-token');
    setAuthRole(null);
    setStudentProfile(null);
    setCurrentPage('forum');
  };
  useEffect(() => {
    const token = window.sessionStorage.getItem('saf-chat-token');
    const isMember = authRole === 'student' || authRole === 'lecturer';
    if (!isMember && !token) return;
    let active = true;
    fetch('/api/auth/me').then(async (response) => {
      if (!active) return;
      if (response.status === 401 && token) {
        handleLogout();
        return;
      }
      if (!isMember || !response.ok) return;
      const account = await response.json();
      if (!active || !account || account.role !== authRole) return;
      setStudentProfile(previous => {
        const updated = {
          ...previous,
          fullName: account.name,
          name: account.name,
          studentId: account.code,
          faculty: account.faculty,
          avatarUrl: account.avatar || previous?.avatarUrl || ''
        };
        window.sessionStorage.setItem('saf-account-profile', JSON.stringify(updated));
        if (authRole === 'student') window.sessionStorage.setItem('saf-student-profile', JSON.stringify(updated));
        return updated;
      });
    }).catch(() => {});
    return () => { active = false; };
  }, [authRole]);
  const handleLogin = (account) => {
    setAuthRole(account.role);
    if (account.role === 'student') {
      setStudentProfile(account);
      window.sessionStorage.setItem('saf-student-profile', JSON.stringify(account));
    }
    if (window.location.pathname === '/login') {
      window.location.assign('/');
      return;
    }
    setCurrentPage('forum');
  };
  const handleProfileUpdate = async (profile) => {
    const response = await fetch('/api/student/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentId: profile.studentId,
        fullName: profile.fullName,
        faculty: profile.faculty,
        cohort: profile.cohort,
        avatarUrl: profile.avatarUrl || null,
      }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.success) {
      throw new Error(result.message || 'Không thể cập nhật hồ sơ sinh viên.');
    }
    const updatedProfile = { ...profile, ...result };
    setStudentProfile(updatedProfile);
    window.sessionStorage.setItem('saf-student-profile', JSON.stringify(updatedProfile));
    window.sessionStorage.setItem('saf-account-profile', JSON.stringify(updatedProfile));
    return updatedProfile;
  };
  const handleRequireLogin = () => {
    setCurrentPage('auth');
  };
  const handleNavigateToForum = () => {
    if (currentPage === 'auth') {
      window.location.assign('/');
      return;
    }
    setCurrentPage('forum');
  };

  return currentPage === 'forum' ? (
    <ForumPage
      key={authRole || 'guest'}
      authRole={authRole}
      isAuthenticated={authRole === 'student' || authRole === 'lecturer'}
      studentProfile={studentProfile}
      onProfileUpdate={handleProfileUpdate}
      onRequireLogin={handleRequireLogin}
      onLogout={handleLogout}
    />
  ) : (
    <AuthPage
      onNavigateToForum={handleNavigateToForum}
      onAuthenticated={handleLogin}
    />
  );
}
