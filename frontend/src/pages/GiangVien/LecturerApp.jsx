import React, { useEffect, Component } from 'react';
import '../../index.css';
import LecturerWorkspace from './LecturerWorkspace';
import '../../styles/GiangVien/index.css';
import '../../styles/GiangVien/LecturerWorkspace.css';
import '../../styles/GiangVien/ForumTheme.css';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error('LecturerWorkspace caught error:', error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '40px', textAlign: 'center', fontFamily: 'sans-serif' }}>
          <h2 style={{ color: '#C8102E' }}>Đã có lỗi xảy ra trong Không gian Giảng viên</h2>
          <p style={{ color: '#64748b' }}>{this.state.error?.message || 'Vui lòng làm mới trang.'}</p>
          <button 
            style={{ padding: '10px 20px', backgroundColor: '#0F2942', color: 'white', borderRadius: '8px', border: 'none', cursor: 'pointer', marginTop: '16px' }}
            onClick={() => window.location.reload()}
          >
            Tải lại trang
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function LecturerApp() {
  const isLoggedIn = window.sessionStorage.getItem('saf-auth-role') === 'lecturer';
  useEffect(() => {
    if (!isLoggedIn) window.location.replace('/login');
  }, [isLoggedIn]);

  return isLoggedIn ? (
    <ErrorBoundary>
      <LecturerWorkspace />
    </ErrorBoundary>
  ) : null;
}
