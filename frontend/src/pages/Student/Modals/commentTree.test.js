import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCommentTree } from './commentTree.js';

test('groups replies directly under their parent comment in order', () => {
  const flat = [
    { id: 1, parentCommentId: null, content: 'Bình luận 1' },
    { id: 2, parentCommentId: null, content: 'Bình luận 2' },
    { id: 3, parentCommentId: 1, content: 'Trả lời 1.1' },
    { id: 4, parentCommentId: 1, content: 'Trả lời 1.2' },
    { id: 5, parentCommentId: 3, content: 'Trả lời 1.1.1' }
  ];

  const tree = buildCommentTree(flat);
  assert.equal(tree.length, 2);
  assert.equal(tree[0].comment.id, 1);
  assert.equal(tree[1].comment.id, 2);
  assert.deepEqual(tree[0].children.map((n) => n.comment.id), [3, 4]);
  assert.deepEqual(tree[0].children[0].children.map((n) => n.comment.id), [5]);
  assert.deepEqual(tree[1].children, []);
});

test('matches numeric and string parentCommentId values', () => {
  const flat = [
    { id: 10, parentCommentId: null, content: 'Root' },
    { id: 'cmt_11', parentCommentId: '10', content: 'Optimistic reply' }
  ];

  const tree = buildCommentTree(flat);
  assert.equal(tree.length, 1);
  assert.equal(tree[0].children.length, 1);
  assert.equal(tree[0].children[0].comment.id, 'cmt_11');
});

test('keeps orphan and cyclic comments visible as top-level entries', () => {
  const flat = [
    { id: 1, parentCommentId: 999, content: 'Orphan reply' },
    { id: 2, parentCommentId: 2, content: 'Self parent' },
    { id: 3, parentCommentId: 4, content: 'Cycle A' },
    { id: 4, parentCommentId: 3, content: 'Cycle B' }
  ];

  const tree = buildCommentTree(flat);
  const collectIds = (nodes) =>
    nodes.flatMap((n) => [n.comment.id, ...collectIds(n.children)]);

  assert.deepEqual(collectIds(tree).sort(), [1, 2, 3, 4]);
});
