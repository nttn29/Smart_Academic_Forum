import { test } from 'node:test';
import assert from 'node:assert/strict';
import { requestDocumentSummary } from './aiSummaryRequests.js';

test('duplicate modal requests share a fetch and reopening revalidates with Backend', async () => {
  globalThis.sessionStorage = { getItem: () => 'test-token' };
  let calls = 0;
  let complete;
  globalThis.window = { fetch: () => {
    calls += 1;
    return new Promise(resolve => { complete = resolve; });
  } };
  const first = requestDocumentSummary(1);
  const second = requestDocumentSummary(1);
  assert.equal(first, second);
  assert.equal(calls, 1);
  complete(new Response(JSON.stringify({ summary: 'Upstream summary', aiGenerated: true })));
  await first;
  const reopened = requestDocumentSummary(1);
  assert.equal(calls, 2);
  complete(new Response(JSON.stringify({ summary: 'Updated summary', aiGenerated: true })));
  await reopened;
});

test('daily quota is exposed with API delay and never retried automatically', async () => {
  globalThis.sessionStorage = { getItem: () => 'test-token' };
  let calls = 0;
  globalThis.window = { fetch: async () => {
    calls += 1;
    return new Response(JSON.stringify({ detail: 'Quota exhausted', code: 'GEMINI_DAILY_QUOTA_EXHAUSTED',
      retryAt: '2099-01-01T08:00:00Z', apiRetryDelaySeconds: 43 }), { status: 429 });
  } };
  await assert.rejects(requestDocumentSummary(2), error => {
    assert.equal(error.code, 'GEMINI_DAILY_QUOTA_EXHAUSTED');
    assert.equal(error.apiRetryDelaySeconds, 43);
    assert.match(error.message, /43/);
    return true;
  });
  assert.equal(calls, 1);
});
