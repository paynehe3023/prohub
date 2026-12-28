// 全站 DOM 翻译：EN 模式下把可见中文文本节点/属性按词典替换，MutationObserver 跟随动态内容
import { lang } from './i18n';

let dict = null;
let observer = null;
const originals = new WeakMap();
const ZH = /[\u4e00-\u9fff]/;

async function loadDict() {
  if (dict) return dict;
  try {
    const res = await fetch('/i18n-zh-en.json');
    dict = await res.json();
  } catch { dict = {}; }
  return dict;
}

function translateText(text) {
  const trimmed = text.trim();
  if (!trimmed || !ZH.test(trimmed)) return null;
  if (dict[trimmed]) return text.replace(trimmed, dict[trimmed]);
  // 子串替换：长词优先
  let out = text;
  let changed = false;
  for (const key of sortedKeys) {
    if (key.length >= 2 && out.includes(key)) { out = out.split(key).join(dict[key]); changed = true; }
  }
  return changed ? out : null;
}
let sortedKeys = [];

const EXCLUDE_SELECTOR = '[data-no-translate], pre, code, [contenteditable="true"], [contenteditable=""], textarea, script, style';
function isExcluded(node) {
  const el = node.nodeType === 1 ? node : node.parentElement;
  return !!el?.closest?.(EXCLUDE_SELECTOR);
}
function walk(root) {
  if (isExcluded(root)) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (ZH.test(n.nodeValue) && !isExcluded(n) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    // 文本被应用改过（与缓存原文及上次译文都不同）时刷新原文，避免翻旧内容
    if (!originals.has(node) || (node.nodeValue !== originals.get(node) && node.nodeValue !== translateText(originals.get(node)))) {
      originals.set(node, node.nodeValue);
    }
    const translated = translateText(originals.get(node));
    if (translated && node.nodeValue !== translated) node.nodeValue = translated;
  }
  root.querySelectorAll?.('[placeholder],[title],[aria-label]').forEach((el) => {
    if (isExcluded(el)) return;
    for (const attr of ['placeholder', 'title', 'aria-label']) {
      const val = el.getAttribute(attr);
      if (val && ZH.test(val)) {
        const key = `attr:${attr}`;
        if (!el.dataset[key]) el.dataset[key] = val;
        const translated = translateText(el.dataset[key]);
        if (translated) el.setAttribute(attr, translated);
      }
    }
  });
}

export async function applyDomTranslation() {
  if (lang.value !== 'en') return;
  await loadDict();
  sortedKeys = Object.keys(dict).sort((a, b) => b.length - a.length);
  walk(document.body);
  if (observer) observer.disconnect();
  observer = new MutationObserver((mutations) => {
    if (lang.value !== 'en') return;
    observer.disconnect();
    for (const m of mutations) {
      if (m.type === 'characterData' && ZH.test(m.target.nodeValue) && !isExcluded(m.target)) {
        if (!originals.has(m.target) || (m.target.nodeValue !== originals.get(m.target) && m.target.nodeValue !== translateText(originals.get(m.target)))) {
          originals.set(m.target, m.target.nodeValue);
        }
        const translated = translateText(originals.get(m.target));
        if (translated && m.target.nodeValue !== translated) m.target.nodeValue = translated;
      }
      m.addedNodes?.forEach((n) => { if (n.nodeType === 1) walk(n); else if (n.nodeType === 3 && ZH.test(n.nodeValue) && !isExcluded(n)) { const tr = translateText(n.nodeValue); if (tr) n.nodeValue = tr; } });
    }
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
}

export function stopDomTranslation() {
  observer?.disconnect();
  observer = null;
}
