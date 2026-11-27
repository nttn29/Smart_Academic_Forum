const normalizeCommentId = (value) => {
  if (value === null || value === undefined) return null;
  const normalized = String(value).trim();
  return normalized === '' ? null : normalized;
};

/**
 * Converts a flat list of comments into a nested tree using `parentCommentId`.
 * Preserves the input order within each sibling group, treats missing parents
 * as top-level comments so nothing is dropped, and prevents cycles.
 */
export function buildCommentTree(comments = []) {
  if (!Array.isArray(comments) || comments.length === 0) {
    return [];
  }

  const nodes = comments.map((comment, index) => ({
    key: normalizeCommentId(comment?.id) ?? `__idx_${index}`,
    id: normalizeCommentId(comment?.id),
    parentId: normalizeCommentId(comment?.parentCommentId),
    comment,
    children: []
  }));

  const nodeById = new Map();
  for (const node of nodes) {
    if (node.id !== null && !nodeById.has(node.id)) {
      nodeById.set(node.id, node);
    }
  }

  const createsCycle = (childId, parentNode) => {
    if (childId === null) return false;
    let cursor = parentNode;
    const visited = new Set([childId]);
    while (cursor) {
      if (cursor.id !== null && visited.has(cursor.id)) {
        return true;
      }
      if (cursor.id !== null) visited.add(cursor.id);
      cursor = cursor.parentId !== null ? nodeById.get(cursor.parentId) : null;
    }
    return false;
  };

  const roots = [];
  for (const node of nodes) {
    const parentNode = node.parentId !== null ? nodeById.get(node.parentId) : null;
    if (parentNode && parentNode !== node && !createsCycle(node.id, parentNode)) {
      parentNode.children.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}
