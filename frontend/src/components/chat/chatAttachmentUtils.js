export const CHAT_ALLOWED_REGEX = /\.(pdf|png|jpe?g|docx?|pptx?|xlsx?|txt)$/i;
export const CHAT_MAX_BYTES = 8 * 1024 * 1024;
export const CHAT_IMAGE_ACCEPT = 'image/png,image/jpeg,.png,.jpg,.jpeg';
export const CHAT_FILE_ACCEPT = '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.png,.jpg,.jpeg';

export function validateChatFile(file) {
  if (!file) return null;
  if (!CHAT_ALLOWED_REGEX.test(file.name)) {
    return 'Chỉ hỗ trợ hình ảnh (PNG, JPG) và tài liệu (PDF, DOC/DOCX, PPT/PPTX, XLS/XLSX, TXT).';
  }
  if (file.size > CHAT_MAX_BYTES) {
    return 'Tệp đính kèm tối đa 8 MB.';
  }
  return null;
}
