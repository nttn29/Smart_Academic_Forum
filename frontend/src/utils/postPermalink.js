function validPostId(id) {
  return /^[1-9]\d{0,18}$/.test(String(id));
}

export function postIdFromSearch(search) {
  const id = new URLSearchParams(search).get('post');
  return validPostId(id) ? id : null;
}

export function postPermalink(id, origin) {
  if (!validPostId(id)) return null;
  const url = new URL('/', origin);
  url.searchParams.set('post', String(id));
  return url.href;
}

export async function copyPostPermalink(id) {
  const link = postPermalink(id, window.location.origin);
  if (!link) throw new Error('Không tạo được liên kết cho bài viết này.');

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(link);
      return;
    }
  } catch {
    // Some browsers deny the Clipboard API but allow copying a selected field.
  }

  const previouslyFocused = document.activeElement;
  const field = document.createElement('textarea');
  field.value = link;
  field.readOnly = true;
  field.style.cssText = 'position:fixed;left:-9999px;top:0';
  document.body.appendChild(field);
  try {
    field.select();
    if (document.execCommand?.('copy')) return;
  } finally {
    field.remove();
    previouslyFocused?.focus();
  }
  throw new Error('Trình duyệt không cho phép sao chép liên kết.');
}
