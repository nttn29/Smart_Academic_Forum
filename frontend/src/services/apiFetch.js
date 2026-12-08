export function apiFetch(input, options = {}) {
  const headers = new Headers(options.headers);
  const token = sessionStorage.getItem('saf-auth-role') === 'admin'
    ? sessionStorage.getItem('saf-admin-token') : sessionStorage.getItem('saf-chat-token');
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return window.fetch(input, { ...options, headers });
}

export async function apiError(response, fallback = 'Yêu cầu thất bại.') {
  const body = await response.json().catch(() => ({}));
  const error = new Error(body.detail || body.message || fallback);
  error.code = body.code;
  error.retryAt = body.retryAt;
  error.apiRetryDelaySeconds = body.apiRetryDelaySeconds;
  if (body.retryAt) {
    const time = new Date(body.retryAt);
    if (!Number.isNaN(time.getTime())) error.message += ` Thời gian tại máy của bạn ${time.toLocaleString('vi-VN')}.`;
  }
  if (body.apiRetryDelaySeconds != null) error.message += ` API yêu cầu chờ ${body.apiRetryDelaySeconds} giây.`;
  return error;
}

export async function aiRequest(path, body, timeoutMs = 180000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await apiFetch(path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body), signal: controller.signal
    });
    if (!response.ok) throw await apiError(response, `AI trả lỗi HTTP ${response.status}.`);
    return await response.json();
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('AI xử lý quá thời gian chờ. Vui lòng thử lại.');
    throw error;
  } finally { clearTimeout(timer); }
}

export async function aiMultipartRequest(path, formData, timeoutMs = 180000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await apiFetch(path, {
      method: 'POST',
      body: formData,
      signal: controller.signal
    });
    if (!response.ok) throw await apiError(response, `AI trả lỗi HTTP ${response.status}.`);
    return await response.json();
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('AI xử lý quá thời gian chờ. Vui lòng thử lại.');
    throw error;
  } finally { clearTimeout(timer); }
}

export async function deleteResourceDocument(id) {
  const response = await apiFetch('/api/v1/resources/' + encodeURIComponent(id) + '/permanent', {
    method: 'DELETE'
  });
  if (!response.ok) {
    const error = await apiError(response, 'Không thể xóa tài liệu.');
    error.status = response.status;
    throw error;
  }
}

export async function resourceFile(document, download = false, inline = false) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 90000);
  let response;
  try {
    response = await apiFetch(download ? `/api/v1/resources/${document.id}/file?download=true`
      : `/api/v1/resources/${document.id}/preview`, { signal: controller.signal });
  } catch (error) {
    throw new Error(error.name === 'AbortError' ? 'Xem trước quá thời gian chờ.' : 'Không kết nối được máy chủ tài liệu.');
  } finally { clearTimeout(timeout); }
  if (!response.ok) throw new Error(response.status === 401 ? 'Phiên đăng nhập đã hết hạn.'
    : response.status === 403 ? 'Bạn không có quyền xem tài liệu.'
      : (await apiError(response, 'Không thể mở tài liệu.')).message);
  const blob = await response.blob();
  if (!download && !['application/pdf', 'image/png', 'image/jpeg'].includes(blob.type))
    throw new Error('Máy chủ không trả tài liệu xem trước hợp lệ.');
  const url = URL.createObjectURL(blob);
  if (download) {
    const link = window.document.createElement('a');
    link.href = url;
    link.download = document.originalFileName || document.fileName;
    link.click();
  } else if (!inline) {
    window.open(url, '_blank', 'noopener');
  }
  if (!inline) setTimeout(() => URL.revokeObjectURL(url), 60000);
  return inline ? { url, type: blob.type } : undefined;
}

export function resourceDocument(document) {
  return {
    ...document,
    format: (document.originalFileName || document.fileName)?.split('.').pop()?.toUpperCase() || 'FILE',
    size: document.fileSize,
    author: document.uploadedBy,
    isLecturer: document.uploaderRole === 'lecturer',
    fileName: document.originalFileName || document.fileName,
    downloads: document.downloads ?? 0,
    rating: '',
  };
}
