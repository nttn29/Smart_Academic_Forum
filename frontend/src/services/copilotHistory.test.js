import assert from 'node:assert/strict';
import test from 'node:test';
import {
  attachmentContextForHistory, copilotHistoryKey, copilotRecentHistory, loadCopilotHistory, saveCopilotHistory
} from './copilotHistory.js';

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value)
  };
}

function member(id, role = 'student') {
  return memoryStorage({
    'saf-auth-role': role,
    'saf-chat-token': 'test-token',
    'saf-student-profile': JSON.stringify({ userId: id }),
    'saf-account-profile': JSON.stringify({ userId: id })
  });
}

test('chat history follows its account and does not import legacy shared chats', () => {
  const storage = memoryStorage({
    saf_copilot_chat_history: JSON.stringify([{ id: 'shared', messages: [] }])
  });
  const student = copilotHistoryKey(member(17));
  const other = copilotHistoryKey(member(18));
  const lecturer = copilotHistoryKey(member(17, 'lecturer'));
  const chat = { id: 'coffee', messages: [{ sender: 'user', text: 'Giải thích vòng lặp' }] };
  const signedOut = copilotHistoryKey(memoryStorage({ 'saf-auth-role': 'student' }));
  assert.ok(student);
  assert.equal(signedOut, null);
  saveCopilotHistory(storage, student, [chat]);

  assert.deepEqual(loadCopilotHistory(storage, student), [chat]);
  assert.deepEqual(loadCopilotHistory(storage, other), []);
  assert.deepEqual(loadCopilotHistory(storage, lecturer), []);
  assert.deepEqual(loadCopilotHistory(storage, signedOut), []);
  assert.ok(storage.getItem('saf_copilot_chat_history'));
});

test('opening a saved chat restores bounded text for a follow-up with a file', () => {
  const storage = memoryStorage();
  const key = copilotHistoryKey(member(22));
  const file = { fileName: 'java.txt', text: 'Phân tích vòng lặp', previewUrl: 'data:fixture' };
  const attachmentContext = attachmentContextForHistory(file);
  const messages = [
    { id: 'greeting', sender: 'copilot', text: 'Xin chào!' },
    { id: 'question', sender: 'user', text: 'Đọc ví dụ' },
    { id: 'answer', sender: 'copilot', text: 'Phân tích vòng lặp' }
  ];
  saveCopilotHistory(storage, key, [{ id: 'java', attachmentContext, messages }]);
  const [saved] = loadCopilotHistory(storage, key);
  assert.deepEqual(saved.attachmentContext, { fileName: 'java.txt', text: 'Phân tích vòng lặp' });
  assert.deepEqual(copilotRecentHistory(saved.messages, 'greeting'), ['Người dùng: Đọc ví dụ', 'AI: Phân tích vòng lặp']);
  assert.equal(attachmentContextForHistory({ fileName: 'large.txt', text: 'a'.repeat(9000) }).text.length, 4400);
});

test('request context includes only the most recent twelve bounded turns', () => {
  const messages = Array.from({ length: 20 }, (_, index) => ({ id: index, sender: 'user', text: String(index).repeat(1500) }));
  const turns = copilotRecentHistory(messages);
  assert.equal(turns.length, 12);
  assert.equal(turns[0], 'Người dùng: ' + '8'.repeat(1000));
});

test('saved Copilot notices remain visible in chat and stay out of model context', () => {
  const storage = memoryStorage();
  const key = copilotHistoryKey(member(22));
  const notice = { id: 'offline', sender: 'copilot', text: 'Dịch vụ AI đang tạm gián đoạn.', isNotice: true };
  const question = { id: 'question', sender: 'user', text: 'Giải thích truy vấn SQL.' };
  const answer = { id: 'answer', sender: 'copilot', text: 'Hãy xem kế hoạch thực thi.' };
  saveCopilotHistory(storage, key, [{ id: 'sql', messages: [question, notice, answer] }]);

  const [saved] = loadCopilotHistory(storage, key);
  assert.deepEqual(saved.messages, [question, notice, answer]);
  assert.deepEqual(copilotRecentHistory(saved.messages, 'greeting'), [
    'Người dùng: Giải thích truy vấn SQL.',
    'AI: Hãy xem kế hoạch thực thi.'
  ]);
});
