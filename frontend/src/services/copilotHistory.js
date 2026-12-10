const HISTORY_PREFIX = 'saf_copilot_chat_history';
export const MAX_SAVED_CHATS = 30;

export function copilotHistoryKey(sessionStorage) {
  try {
    const role = sessionStorage.getItem('saf-auth-role');
    if ((role !== 'student' && role !== 'lecturer') || !sessionStorage.getItem('saf-chat-token')) return null;

    const profileKey = role === 'lecturer' ? 'saf-account-profile' : 'saf-student-profile';
    const profile = JSON.parse(sessionStorage.getItem(profileKey));
    const id = profile?.userId ?? profile?.id ?? profile?.studentId ?? profile?.code ?? profile?.username;
    return id == null || id === '' ? null : `${HISTORY_PREFIX}:${role}:${encodeURIComponent(id)}`;
  } catch {
    return null;
  }
}

export function loadCopilotHistory(storage, key) {
  if (!key) return [];
  try {
    const chats = JSON.parse(storage.getItem(key));
    return Array.isArray(chats)
      ? chats.filter((chat) => chat?.id && Array.isArray(chat.messages)).slice(0, MAX_SAVED_CHATS)
      : [];
  } catch {
    return [];
  }
}

export function saveCopilotHistory(storage, key, chats) {
  if (!key) return;
  try {
    storage.setItem(key, JSON.stringify(chats.slice(0, MAX_SAVED_CHATS)));
  } catch {
    // Chat remains available in memory when browser storage is unavailable.
  }
}

export function attachmentContextForHistory(context) {
  if (typeof context?.fileName !== 'string' || typeof context?.text !== 'string' || !context.text.trim()) return null;
  return { fileName: context.fileName.slice(0, 255), text: context.text.slice(0, 4400) };
}

export function copilotRecentHistory(messages, initialMessageId) {
  return messages
    .filter((message) => message.id !== initialMessageId && !message.isNotice)
    .slice(-12)
    .map((message) => `${message.sender === 'user' ? 'Người dùng' : 'AI'}: ${String(message.text || '').slice(0, 1000)}`);
}
