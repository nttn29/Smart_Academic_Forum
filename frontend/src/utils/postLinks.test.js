import test from 'node:test';
import assert from 'node:assert/strict';
import { appendLinksToContent, extractPostLinks, normalizeExternalUrl } from './postLinks.js';

test('normalizes valid http/https and schemeless URLs while rejecting invalid schemes', () => {
  assert.equal(normalizeExternalUrl('youtube.com/watch?v=abc'), 'https://youtube.com/watch?v=abc');
  assert.equal(normalizeExternalUrl('https://drive.google.com/file/d/123'), 'https://drive.google.com/file/d/123');
  assert.equal(normalizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(normalizeExternalUrl('not a url'), null);
});

test('appends and extracts reference links cleanly from post content', () => {
  const combined = appendLinksToContent('Hướng dẫn cài đặt môi trường Java 21.', [
    { label: 'Video YouTube', url: 'https://youtu.be/demo123' },
    { label: '', url: 'github.com/dtu/sample-repo' }
  ]);

  const parsed = extractPostLinks(combined);
  assert.equal(parsed.bodyText, 'Hướng dẫn cài đặt môi trường Java 21.');
  assert.equal(parsed.links.length, 2);
  assert.equal(parsed.links[0].label, 'Video YouTube');
  assert.equal(parsed.links[0].url, 'https://youtu.be/demo123');
  assert.equal(parsed.links[1].url, 'https://github.com/dtu/sample-repo');
  assert.equal(parsed.links[1].host, 'github.com');
});

test('returns original text when no reference link block exists', () => {
  const parsed = extractPostLinks('Nội dung bình thường không có link.');
  assert.equal(parsed.bodyText, 'Nội dung bình thường không có link.');
  assert.deepEqual(parsed.links, []);
});
