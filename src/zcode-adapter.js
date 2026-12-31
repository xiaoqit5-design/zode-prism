/* Zcode Prism 0.2: structural adapter for ZCode 4.2.x.
 * Adds reversible selector anchors; never changes editor contents or application handlers. */
const zcodeAnchors = new Map();
let zcodeAnchorFrame = 0;
function anchorZcode(node, key, value = 'true') {
  if (!node) return;
  let previous = zcodeAnchors.get(node);
  if (!previous) zcodeAnchors.set(node, previous = new Map());
  if (!previous.has(key)) previous.set(key, node.getAttribute(key));
  if (node.getAttribute(key) !== value) node.setAttribute(key, value);
}
function scanZcodeAnchors() {
  zcodeAnchorFrame = 0;
  const root = document.getElementById('root');
  if (!root) return;
  anchorZcode(root.querySelector('[data-workspace-shell]') || root.firstElementChild, 'data-app-shell-frame');
  anchorZcode(root.querySelector('[data-workspace-shell]'),'data-app-shell-workspace-row');
  const workspace=root.querySelector('[data-workspace-shell]');
  for(let node=workspace?.parentElement;node&&node!==root;node=node.parentElement)anchorZcode(node,'data-zcode-prism-window-surface');
  anchorZcode(root.querySelector('[data-workspace-sidebar-panel]') || root.querySelector('aside'), 'data-app-shell-left-panel-appearance');
  anchorZcode(root.querySelector('[data-testid="sidebar"]') || root.querySelector('aside'), 'data-sidebar-navigation-root');
  for (const node of root.querySelectorAll('[data-workspace-conversation-frame]')) anchorZcode(node,'data-app-shell-main-pane');
  for (const node of root.querySelectorAll('[data-testid="workspace-header"]')) anchorZcode(node,'data-app-shell-titlebar');
  for (const node of root.querySelectorAll('main')) anchorZcode(node,'data-app-shell-main-surface');
  for (const editor of root.querySelectorAll('[data-testid="v4-composer-input"],[data-lexical-editor="true"]')) {
    const box = editor.closest('[data-composer-layout]') || editor.closest('form');
    anchorZcode(box,'data-composer-surface-variant','default');
    anchorZcode(editor.parentElement,'data-composer-input-layout');
  }
  for (const node of root.querySelectorAll('[data-testid="v4-timeline"]')) anchorZcode(node,'data-zcode-prism-timeline');
  // ZCode's own stable message classes are adapted without copying message text.
  for (const node of root.querySelectorAll('[data-message-role="user"],[data-role="user"],.user-message-bubble')) anchorZcode(node,'data-user-message-bubble');
  for (const [node] of zcodeAnchors) if (!node.isConnected) zcodeAnchors.delete(node);
}
scanZcodeAnchors();
const zcodeAnchorObserver = new MutationObserver(changes => {
  if (zcodeAnchorFrame || !changes.some(c => !c.target.closest?.('[data-zp-usage],#zcode-prism-mascot-host') && [...c.addedNodes].some(n => n.nodeType === 1 && !n.id?.startsWith('zcode-prism') && !n.matches?.('[data-zp-usage],.cp-dual-stage')))) return;
  zcodeAnchorFrame = requestAnimationFrame(scanZcodeAnchors);
});
zcodeAnchorObserver.observe(document.getElementById('root'),{childList:true,subtree:true});
function disposeZcodeAnchors() {
  zcodeAnchorObserver.disconnect();cancelAnimationFrame(zcodeAnchorFrame);
  for (const [node,attrs] of zcodeAnchors) for (const [name,value] of attrs) {
    if(value===null)node.removeAttribute(name);else node.setAttribute(name,value);
  }
  zcodeAnchors.clear();
}
