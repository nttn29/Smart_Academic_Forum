export const MIN_PASSWORD_LENGTH = 16;
const MAX_BCRYPT_BYTES = 72;
export const PASSWORD_REQUIREMENTS =
  `Mật khẩu cần ít nhất ${MIN_PASSWORD_LENGTH} ký tự, tối đa ${MAX_BCRYPT_BYTES} byte, gồm chữ và số, không có khoảng trắng ở hai đầu.`;

export function isNewPasswordValid(password) {
  return typeof password === 'string'
    && Array.from(password).length >= MIN_PASSWORD_LENGTH
    && new TextEncoder().encode(password).length <= MAX_BCRYPT_BYTES
    && password === password.trim() && !/[\r\n]/.test(password)
    && /[A-Za-z]/.test(password) && /[0-9]/.test(password);
}
