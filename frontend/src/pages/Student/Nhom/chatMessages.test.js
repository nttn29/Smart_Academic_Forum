import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeChatMessages } from './chatMessages.js';

test('REST reply and WebSocket event for the same message appear once', () => {
  const live = { id: 11, content: 'Xin chào' };
  const afterSocket = mergeChatMessages([], [live]);
  const afterRest = mergeChatMessages(afterSocket, [{ ...live }]);
  assert.deepEqual(afterRest, [live]);
});

test('older history merges in server order without dropping a live message', () => {
  const live = [{ id: 12 }, { id: 13 }];
  assert.deepEqual(mergeChatMessages(live, [{ id: 10 }, { id: 11 }, { id: 12 }]).map((item) => item.id),
    [10, 11, 12, 13]);
});
