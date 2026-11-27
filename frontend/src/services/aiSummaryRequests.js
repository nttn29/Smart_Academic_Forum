import { aiRequest } from './apiFetch.js';

const pending = new Map();

export function requestDocumentSummary(documentId) {
  const token = sessionStorage.getItem('saf-auth-role') === 'admin'
    ? sessionStorage.getItem('saf-admin-token') : sessionStorage.getItem('saf-chat-token');
  const key = JSON.stringify([token, Number(documentId)]);
  if (!pending.has(key)) {
    const request = aiRequest('/api/ai/summarize', { documentId: Number(documentId) }, 240000)
      .finally(() => pending.delete(key));
    pending.set(key, request);
  }
  return pending.get(key);
}
