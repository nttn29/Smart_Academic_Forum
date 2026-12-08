import assert from 'node:assert/strict';
import test from 'node:test';
import { postIdFromSearch, postPermalink } from './postPermalink.js';

test('a shared link contains the exact post ID without carrying the current query or path', () => {
  const url = postPermalink(156, 'https://forum.example.test/?invite=private-value');
  assert.equal(url, 'https://forum.example.test/?post=156');
  assert.equal(postIdFromSearch(new URL(url).search), '156');
});

test('malformed and missing IDs do not create links or trigger post detail navigation', () => {
  for (const search of ['', '?post=0', '?post=-7', '?post=8%2Fcomments', '?post=%3Cscript%3E']) {
    assert.equal(postIdFromSearch(search), null);
  }
  assert.equal(postPermalink(undefined, 'https://forum.example.test'), null);
});
