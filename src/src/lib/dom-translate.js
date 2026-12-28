// 全站 DOM 翻译：EN 模式下把可见中文文本节点/属性按词典替换，MutationObserver 跟随动态内容。
// 支持中途启停：切回中文时按缓存原文恢复，不刷新页面、不丢工具页状态。
import { lang } from './i18n';

let dict = null;
let sortedKeys = [];
let observer = null;
const originals = new WeakMap();
const trackedNodes = new Set();
const attrOriginals = new Map();
const ZH = /[\u4e00-\u9fff]/;
const EXCLUDE_SELECTOR = '[data-no-translate], pre, code, [contenteditable="true"], [contenteditable=""], textarea, script, style';

async function loadDict() {
  if (dict) return dict;
  try {
    const res = await fetch('/i18n-zh-en.json');
    dict = await res.json();
  } catch { dict = {}; }
  sortedKeys = Object.keys(dict).sort((a, b) => b.length - a.length);
  return dict;
}

function translateText(text) {
  const trimmed = text.trim();
  if (!trimmed || !ZH.test(trimmed)) return null;
  if (dict[trimmed]) return text.replace(trimmed, dict[trimmed]);
  let out = text;
  let changed = false;
  for (const key of sortedKeys) {
    if (key.length >= 2 && out.includes(key)) { out = out.split(key).join(dict[key]); changed = true; }
  }
  return changed ? out : null;
}

function isExcluded(node) {
  const el = node.nodeType === 1 ? node : node.parentElement;
  return !!el?.closest?.(EXCLUDE_SELECTOR);
}

function translateNode(node) {
  if (!ZH.test(node.nodeValue) || isExcluded(node)) return;
  if (!originals.has(node) || (node.nodeValue !== originals.get(node) && node.nodeValue !== translateText(originals.get(node)))) {
    originals.set(node, node.nodeValue);
  }
  const translated = translateText(originals.get(node));
  if (translated && node.nodeValue !== translated) {
    node.nodeValue = translated;
    trackedNodes.add(node);
  }
}

function translateAttrs(root) {
  const els = [];
  if (root.nodeType === 1 && root.matches?.('[placeholder],[title],[aria-label]')) els.push(root);
  root.querySelectorAll?.('[placeholder],[title],[aria-label]').forEach((el) => els.push(el));
  for (const el of els) {
    if (isExcluded(el)) continue;
    for (const attr of ['placeholder', 'title', 'aria-label']) {
      const val = el.getAttribute(attr);
      if (!val || !ZH.test(val)) continue;
      if (!attrOriginals.has(el)) attrOriginals.set(el, new Map());
      const store = attrOriginals.get(el);
      if (!store.has(attr) || (val !== store.get(attr) && val !== translateText(store.get(attr)))) store.set(attr, val);
      const translated = translateText(store.get(attr));
      if (translated && val !== translated) el.setAttribute(attr, translated);
    }
  }
}

function walk(root) {
  if (!root || isExcluded(root)) return;
  if (root.nodeType === 3) { translateNode(root); return; }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (ZH.test(n.nodeValue) && !isExcluded(n) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(translateNode);
  translateAttrs(root);
}

const OBSERVE_OPTS = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'title', 'aria-label'] };
function startObserver() {
  if (observer) observer.disconnect();
  observer = new MutationObserver((mutations) => {
    if (lang.value !== 'en') return;
    observer.disconnect();
    for (const m of mutations) {
      if (m.type === 'characterData') translateNode(m.target);
      m.addedNodes?.forEach((n) => walk(n));
      if (m.type === 'attributes') translateAttrs(m.target);
    }
    if (lang.value === 'en') observer.observe(document.body, OBSERVE_OPTS);
  });
  observer.observe(document.body, OBSERVE_OPTS);
}

export async function applyDomTranslation() {
  if (lang.value !== 'en') return;
  await loadDict();
  if (lang.value !== 'en') return;
  walk(document.body);
  startObserver();
}

export function stopDomTranslation() {
  observer?.disconnect();
  observer = null;
  for (const node of trackedNodes) {
    const original = originals.get(node);
    if (original != null && dict && node.nodeValue === translateText(original)) node.nodeValue = original;
    if (!node.isConnected) trackedNodes.delete(node);
  }
  for (const [el, store] of attrOriginals) {
    for (const [attr, original] of store) {
      if (dict && el.getAttribute(attr) === translateText(original)) el.setAttribute(attr, original);
    }
    if (!el.isConnected) attrOriginals.delete(el);
  }
}

export function syncDomTranslation() {
  return lang.value === 'en' ? applyDomTranslation() : stopDomTranslation();
}
