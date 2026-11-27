const baseUrl = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function request(path, options = {}, authenticated = true) {
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (authenticated) {
    const token = window.sessionStorage.getItem('saf-admin-token');
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  let response;
  try {
    response = await fetch(`${baseUrl}/api/admin${path}`, { ...options, headers });
  } catch {
    const error = new Error('Không kết nối được API quản trị. Kiểm tra backend và Vite proxy.');
    error.code = 'NETWORK_ERROR';
    throw error;
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const message = body.detail || body.message || body.error || `Lỗi HTTP ${response.status}`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return response.status === 204 ? null : response.json().catch(() => null);
}

export const adminApi = {
  login: (username, password) => request('/auth/login', {
    method: 'POST', body: JSON.stringify({ username, password }),
  }, false),
  logout: () => request('/auth/logout', { method: 'POST' }),
  bootstrap: () => request('/bootstrap'),
  setUserActive: (id, active) => request(`/users/${id}/active`, {
    method: 'PATCH', body: JSON.stringify({ active }),
  }),
  updateUser: (id, user) => request(`/users/${id}`, {
    method: 'PUT', body: JSON.stringify(user),
  }),
  deleteUser: (id) => request(`/users/${id}`, { method: 'DELETE' }),
  createLecturer: (lecturer) => request('/lecturers', {
    method: 'POST', body: JSON.stringify(lecturer),
  }),
  moderatePost: (id, status, note) => request(`/posts/${id}/moderation`, {
    method: 'PATCH', body: JSON.stringify({ status, note }),
  }),
  setDocumentHidden: (id, hidden) => request(`/documents/${id}/hidden`, {
    method: 'PATCH', body: JSON.stringify({ hidden }),
  }),
  resolveReport: (id, action) => request(`/reports/${id}/resolve`, {
    method: 'POST', body: JSON.stringify({ action }),
  }),
  readNotification: (id) => request(`/notifications/${id}/read`, {
    method: 'PATCH', body: JSON.stringify({ read: true }),
  }),
  readAll: () => request('/notifications/read-all', { method: 'POST' }),
  deleteRead: () => request('/notifications/read', { method: 'DELETE' }),
  deleteNotification: (id) => request(`/notifications/${id}`, { method: 'DELETE' }),
  saveProfile: (profile) => request('/profile', {
    method: 'PUT', body: JSON.stringify(profile),
  }),
  saveSettings: (settings) => request('/settings', {
    method: 'PUT', body: JSON.stringify(settings),
  }),
};
