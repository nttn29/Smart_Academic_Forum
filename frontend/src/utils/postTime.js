const VIETNAM_TIMEZONE = 'Asia/Ho_Chi_Minh';
const OFFSET_PATTERN = /(Z|[+-]\d{2}:\d{2})$/i;
const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const LOCAL_ISO_PATTERN = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)$/;
const ISO_FRACTION_PATTERN = /(\d{2}:\d{2}:\d{2})\.(\d+)(?=Z|[+-]\d{2}:\d{2}|$)/i;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const ALREADY_RELATIVE_PATTERN = /^(Vừa xong|\d+\s+(giây|phút|giờ|ngày|tuần|tháng)\s+trước)$/i;

function parseAppDate(value) {
  if (value == null || value === '') return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === 'number') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  if (Array.isArray(value) && value.length >= 3) {
    const [year, month, day, hour = 0, minute = 0, second = 0] = value;
    const pad = (n) => String(n).padStart(2, '0');
    const iso = `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:${pad(second)}+07:00`;
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim().replace(ISO_FRACTION_PATTERN,
      (_, time, fraction) => `${time}.${fraction.slice(0, 3).padEnd(3, '0')}`);
    if (!trimmed || ALREADY_RELATIVE_PATTERN.test(trimmed)) return null;

    if (DATE_ONLY_PATTERN.test(trimmed)) {
      const date = new Date(`${trimmed}T00:00:00+07:00`);
      return Number.isNaN(date.getTime()) ? null : date;
    }

    if (OFFSET_PATTERN.test(trimmed)) {
      const date = new Date(trimmed);
      return Number.isNaN(date.getTime()) ? null : date;
    }

    const localMatch = trimmed.match(LOCAL_ISO_PATTERN);
    if (localMatch) {
      const normalized = `${localMatch[1]}T${localMatch[2]}+07:00`;
      const date = new Date(normalized);
      return Number.isNaN(date.getTime()) ? null : date;
    }

    const fallback = new Date(trimmed);
    return Number.isNaN(fallback.getTime()) ? null : fallback;
  }
  return null;
}

function formatExactDateTime(value) {
  const date = parseAppDate(value);
  if (!date) return value ? String(value) : '';
  const timePart = new Intl.DateTimeFormat('vi-VN', {
    timeZone: VIETNAM_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
  const datePart = new Intl.DateTimeFormat('vi-VN', {
    timeZone: VIETNAM_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
  return `${timePart} · ${datePart}`;
}

export function formatPostTime(value, nowMs = Date.now()) {
  const date = parseAppDate(value);
  if (!date) return { label: '—' };

  const createdAt = date.getTime();
  const elapsed = Math.max(0, nowMs - createdAt);
  const unit = elapsed < DAY_MS ? HOUR_MS : DAY_MS;
  const count = Math.floor(elapsed / unit);
  const label = count === 0 ? 'Chưa đầy 1h' : unit === HOUR_MS ? `${count}h trước` : `${count} ngày trước`;

  return {
    label,
    exact: formatExactDateTime(date),
    iso: date.toISOString(),
    nextUpdateAt: createdAt + (count + 1) * unit,
  };
}
