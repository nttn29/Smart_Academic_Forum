import { apiFetch as fetch } from './apiFetch';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

function getMemberCode() {
  try {
    const role = window.sessionStorage.getItem('saf-auth-role');
    if ((role !== 'student' && role !== 'lecturer') || !window.sessionStorage.getItem('saf-chat-token')) {
      return null;
    }
    const profileKey = role === 'lecturer' ? 'saf-account-profile' : 'saf-student-profile';
    const profile = JSON.parse(window.sessionStorage.getItem(profileKey) || 'null');
    return profile?.studentId || profile?.code || profile?.username || null;
  } catch {
    return null;
  }
}

async function parseJsonSafe(response) {
  const text = await response.text().catch(() => '');
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 45000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('Quá thời gian xử lý OCR. Vui lòng thử lại với ảnh rõ nét hoặc dung lượng nhỏ hơn.');
    }
    throw new Error('Không thể kết nối tới máy chủ OCR. Vui lòng kiểm tra kết nối và thử lại.');
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Trích xuất văn bản từ ảnh đề bài qua Tesseract OCR và tìm bài viết tương đồng
 */
export async function extractTextFromImage(image) {
  const form = new FormData();
  form.append('image', image);
  const memberCode = getMemberCode();
  if (memberCode) form.append('studentId', memberCode);

  const response = await fetchWithTimeout(
    `${API_BASE}/api/student/ocr`,
    { method: 'POST', body: form },
    45000
  );

  const result = await parseJsonSafe(response);
  if (!response.ok) {
    throw new Error(
      result.error ||
        result.message ||
        (response.status === 413
          ? 'Dung lượng ảnh vượt quá giới hạn cho phép (tối đa 8 MB).'
          : 'Không thể nhận dạng ảnh. Vui lòng thử lại.')
    );
  }
  return result;
}

/**
 * Tìm kiếm bài viết tương đồng trên diễn đàn dựa vào văn bản OCR (hoặc văn bản đã sửa)
 */
export async function searchSimilarQuestions(query, scanId = null) {
  const memberCode = getMemberCode();
  const response = await fetchWithTimeout(
    `${API_BASE}/api/student/ocr/search`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, studentId: memberCode, scanId })
    },
    20000
  );

  const result = await parseJsonSafe(response);
  if (!response.ok) {
    throw new Error(result.error || result.message || 'Không thể tìm kiếm câu hỏi tương tự.');
  }
  return result;
}

/**
 * Lấy lịch sử quét OCR từ database
 */
export async function getStudentOcrHistory() {
  const memberCode = getMemberCode();
  if (!memberCode) return [];

  const response = await fetchWithTimeout(
    `${API_BASE}/api/student/ocr/history?studentId=${encodeURIComponent(memberCode)}`,
    {},
    15000
  );
  if (response.status === 401 || response.status === 403) return [];
  const result = await parseJsonSafe(response);
  if (!response.ok) {
    throw new Error(result.message || result.error || 'Không thể tải lịch sử OCR.');
  }
  return Array.isArray(result) ? result : [];
}

/**
 * Đánh dấu yêu thích một bản ghi OCR
 */
export async function toggleFavoriteOcr(scanId) {
  const memberCode = getMemberCode();
  if (!memberCode || !scanId) return null;
  const response = await fetchWithTimeout(
    `${API_BASE}/api/student/ocr/history/${encodeURIComponent(scanId)}/favorite?studentId=${encodeURIComponent(memberCode)}`,
    { method: 'PUT' },
    15000
  );
  if (!response.ok) return null;
  return parseJsonSafe(response);
}

/**
 * Xóa một bản ghi lịch sử OCR trong database
 */
export async function deleteOcrScan(scanId) {
  const memberCode = getMemberCode();
  if (!memberCode || !scanId) return false;
  const response = await fetchWithTimeout(
    `${API_BASE}/api/student/ocr/history/${encodeURIComponent(scanId)}?studentId=${encodeURIComponent(memberCode)}`,
    { method: 'DELETE' },
    15000
  );
  return response.ok;
}

/**
 * Xóa toàn bộ lịch sử OCR trong database
 */
export async function clearAllOcrHistory() {
  const memberCode = getMemberCode();
  if (!memberCode) return false;
  const response = await fetchWithTimeout(
    `${API_BASE}/api/student/ocr/history/clear-all?studentId=${encodeURIComponent(memberCode)}`,
    { method: 'DELETE' },
    15000
  );
  return response.ok;
}
