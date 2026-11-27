// Shared by all workspaces: this caption can be inserted beside #root.
// Only remove the exact reported text outside the React application.
const caption = /^\s*She rewrote the article to make it clearer\.\s*She rewrote\.?\s*$/;

export function removeInjectedCaption() {
  const root = document.getElementById('root');
  const removeCaption = node => {
    if (node === root || root?.contains(node)) return;
    const inspectText = text => {
      if (root?.contains(text)) return;
      if (text.parentElement?.closest('script, style, textarea, input, [contenteditable]')) return;
      if (caption.test(text.textContent)) text.remove();
    };
    if (node.nodeType === Node.TEXT_NODE) {
      inspectText(node);
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
      const candidates = [];
      while (walker.nextNode()) candidates.push(walker.currentNode);
      candidates.forEach(inspectText);
    }
  };

  removeCaption(document.body);
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'characterData') removeCaption(record.target);
      else record.addedNodes.forEach(removeCaption);
    }
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  return () => observer.disconnect();
}
