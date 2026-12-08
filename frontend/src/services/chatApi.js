const token = () => window.sessionStorage.getItem('saf-chat-token');

export function createChatMessageId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function chatRequest(prefix, path, options = {}, missingMessage = 'Vui lòng đăng nhập để sử dụng chat.') {
  const auth = token();
  if (!auth) throw new Error(missingMessage);
  const response = await fetch(`${prefix}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${auth}`,
      ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...options.headers,
    },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const error = new Error(body.detail || body.message || `Yêu cầu thất bại (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return response.status === 204 ? null : response.json();
}

function uploadChatFile(url, file, onProgress) {
  return new Promise((resolve, reject) => {
    const auth = token();
    if (!auth) { reject(new Error('Phiên chat đã hết. Đăng nhập lại.')); return; }
    const body = new FormData();
    body.append('file', file);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.timeout = 120000;
    xhr.setRequestHeader('Authorization', `Bearer ${auth}`);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(Math.round((event.loaded * 100) / event.total));
    };
    xhr.onload = () => {
      let result;
      try { result = JSON.parse(xhr.responseText || '{}'); } catch { result = {}; }
      if (xhr.status >= 200 && xhr.status < 300) {
        if (Number.isSafeInteger(result?.id) && result.id > 0) resolve(result);
        else reject(new Error('Máy chủ không trả mã tệp đính kèm. Vui lòng thử lại.'));
        return;
      }
      if (xhr.status === 413) {
        reject(new Error('Tệp đính kèm tối đa 8 MB.'));
        return;
      }
      reject(new Error(result?.detail || result?.message || `Tải tệp thất bại (${xhr.status}).`));
    };
    xhr.onerror = () => reject(new Error('Mất kết nối khi tải tệp.'));
    xhr.ontimeout = () => reject(new Error('Tải tệp quá thời gian chờ. Vui lòng thử lại.'));
    xhr.send(body);
  });
}

async function fetchAttachmentBlob(url) {
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token()}` },
  });
  if (!response.ok) throw new Error('Không thể tải tệp.');
  return response.blob();
}

async function triggerBlobDownload(blobPromise, fileName) {
  const url = URL.createObjectURL(await blobPromise);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName || 'attachment';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}

const request = (path, options) => chatRequest(
  '/api/groups',
  path,
  options,
  'Phiên chat chưa sẵn sàng. Đăng nhập lại bằng tài khoản sinh viên trong database.',
);

const accountRequest = (path, options) => chatRequest('/api/chat', path, options);

export const directChatApi = {
  list: () => accountRequest('/direct'),
  start: (lecturerAccountId) => accountRequest('/direct', { method: 'POST', body: JSON.stringify({ lecturerAccountId }) }),
  history: (id, beforeId, limit = 30) => accountRequest(`/direct/${id}/messages?limit=${limit}${beforeId ? `&beforeId=${beforeId}` : ''}`),
  markRead: (id) => accountRequest(`/direct/${id}/read`, { method: 'PUT' }),
  send: (id, content, clientMessageId, attachmentIds = []) => accountRequest(`/direct/${id}/messages`, {
    method: 'POST', body: JSON.stringify({ content, clientMessageId, attachmentIds }),
  }),
  upload: (id, file, onProgress) => uploadChatFile(`/api/chat/direct/${id}/attachments`, file, onProgress),
  blob: (id, attachment) => fetchAttachmentBlob(`/api/chat/direct/${id}/attachments/${attachment.id}`),
  download: (id, attachment) => triggerBlobDownload(directChatApi.blob(id, attachment), attachment.name),
};

export const lecturerGroupApi = {
  list: () => accountRequest('/lecturer-groups'),
  create: (data) => accountRequest('/lecturer-groups', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, data) => accountRequest(`/lecturer-groups/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  invite: (id) => accountRequest(`/lecturer-groups/${id}/invite`),
  history: (id, beforeId, limit = 30) => accountRequest(`/lecturer-groups/${id}/messages?limit=${limit}${beforeId ? `&beforeId=${beforeId}` : ''}`),
  send: (id, content, clientMessageId, attachmentIds = []) => accountRequest(`/lecturer-groups/${id}/messages`, {
    method: 'POST', body: JSON.stringify({ content, clientMessageId, attachmentIds }),
  }),
  upload: (id, file, onProgress) => uploadChatFile(`/api/chat/lecturer-groups/${id}/attachments`, file, onProgress),
  leave: (id) => accountRequest(`/lecturer-groups/${id}/leave`, { method: 'POST' }),
  disband: (id) => accountRequest(`/lecturer-groups/${id}`, { method: 'DELETE' }),
  members: (id) => accountRequest(`/lecturer-groups/${id}/members`),
  removeMember: (id, code) => accountRequest(`/lecturer-groups/${id}/members/${encodeURIComponent(code)}`, { method: 'DELETE' }),
  files: (id) => accountRequest(`/lecturer-groups/${id}/attachments`),
  blob: (id, attachment) => fetchAttachmentBlob(`/api/chat/lecturer-groups/${id}/attachments/${attachment.id}`),
  download: (id, attachment) => triggerBlobDownload(lecturerGroupApi.blob(id, attachment), attachment.name),
};

export const chatApi = {
  token,
  groups: () => request(''),
  create: (data) => request('', { method: 'POST', body: JSON.stringify(data) }),
  join: (id) => request(`/${id}/join`, { method: 'POST' }),
  joinInvite: (inviteToken) => request('/join-invite', { method: 'POST', body: JSON.stringify({ inviteToken }) }),
  leave: (id) => request(`/${id}/leave`, { method: 'POST' }),
  invite: (id, code) => request(`/${id}/members/${encodeURIComponent(code)}`, { method: 'POST' }),
  inviteLecturer: (id, accountId) => request(`/${id}/lecturers/${encodeURIComponent(accountId)}`, { method: 'POST' }),
  removeLecturer: (id, accountId) => request(`/${id}/lecturers/${encodeURIComponent(accountId)}`, { method: 'DELETE' }),
  remove: (id, code) => request(`/${id}/members/${encodeURIComponent(code)}`, { method: 'DELETE' }),
  members: (id) => request(`/${id}/members`),
  history: (id, beforeId, limit = 30) => request(`/${id}/messages?limit=${limit}${beforeId ? `&beforeId=${beforeId}` : ''}`),
  send: (id, content, clientMessageId, attachmentIds = []) => request(`/${id}/messages`, {
    method: 'POST', body: JSON.stringify({ content, clientMessageId, attachmentIds }),
  }),
  upload: (id, file, onProgress) => uploadChatFile(`/api/groups/${id}/attachments`, file, onProgress),
  files: (id) => request(`/${id}/attachments`),
  blob: (id, attachment) => fetchAttachmentBlob(`/api/groups/${id}/attachments/${attachment.id}`),
  download: (id, attachment) => triggerBlobDownload(chatApi.blob(id, attachment), attachment.name),
};
