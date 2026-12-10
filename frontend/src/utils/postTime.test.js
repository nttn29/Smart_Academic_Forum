import test from 'node:test';
import assert from 'node:assert/strict';
import { formatPostTime } from './postTime.js';

test('post age uses hours until 24 elapsed hours and days thereafter', () => {
  const createdAt = '2026-12-09T14:45:07.822423200';
  const sameInstant = Date.parse('2026-12-09T07:45:07.822Z');
  const hour = 60 * 60 * 1000;
  const cases = [
    [hour - 1, 'Chưa đầy 1h', hour],
    [hour, '1h trước', 2 * hour],
    [2 * hour, '2h trước', 3 * hour],
    [24 * hour - 1, '23h trước', 24 * hour],
    [24 * hour, '1 ngày trước', 48 * hour],
    [48 * hour, '2 ngày trước', 72 * hour],
    [9 * 24 * hour, '9 ngày trước', 10 * 24 * hour],
  ];

  for (const [elapsed, label, nextElapsed] of cases) {
    const result = formatPostTime(createdAt, sameInstant + elapsed);
    assert.equal(result.label, label);
    assert.equal(result.iso, '2026-12-09T07:45:07.822Z');
    assert.equal(result.nextUpdateAt, sameInstant + nextElapsed);
  }
});

test('post age respects explicit offsets, clamps future values, and hides invalid timestamps', () => {
  const now = Date.parse('2026-12-10T07:45:07.822Z');
  assert.equal(formatPostTime('2026-12-09T14:45:07.822423200+07:00', now).label, '1 ngày trước');
  assert.equal(formatPostTime('2026-12-09T07:45:07.822Z', now).label, '1 ngày trước');
  assert.equal(formatPostTime('2026-12-10T08:45:07.822Z', now).label, 'Chưa đầy 1h');
  assert.equal(formatPostTime('invalid timestamp', now).label, '—');
});
