<template>
  <div class="theme-page max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="Markdown 编辑器" />
    <div class="liquid-glass p-5 sm:p-6 space-y-4">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
            <IconMarkdown class="w-4 h-4 text-ios-blue" /> 纯前端 · 自动保存草稿
          </div>
          <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">Markdown 编辑器</h1>
        </div>
        <div class="flex flex-wrap gap-2">
          <button type="button" class="px-4 py-2 rounded-full liquid-glass-inset text-[0.875rem] text-zinc-200 hover:text-white transition" @click="copyHtml">
            {{ copied === 'html' ? '已复制 HTML' : copied === 'fail' ? '复制失败，请手动复制' : '复制 HTML' }}
          </button>
          <label class="px-4 py-2 rounded-full liquid-glass-inset text-[0.875rem] text-zinc-200 hover:text-white transition cursor-pointer">
            导入 .md
            <input type="file" class="hidden" accept=".md,.markdown,.txt" @change="onImport" />
          </label>
          <button type="button" class="px-4 py-2 rounded-full liquid-glass-inset text-[0.875rem] text-zinc-200 hover:text-white transition" @click="downloadMd">下载 .md</button>
          <button type="button" class="px-4 py-2 rounded-full liquid-glass-inset text-[0.875rem] text-zinc-200 hover:text-white transition" @click="clearAll">清空</button>
        </div>
      </div>

      <div class="flex items-center gap-2 lg:hidden">
        <button v-for="m in ['edit', 'preview']" :key="m" type="button" @click="mobileTab = m"
          class="px-4 py-1.5 rounded-full text-[0.875rem] font-medium transition"
          :class="mobileTab === m ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300'">
          {{ m === 'edit' ? '编辑' : '预览' }}
        </button>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <textarea v-model="text" :class="{ 'hidden lg:block': mobileTab !== 'edit' }"
          class="w-full h-[60vh] px-4 py-3.5 rounded-[18px] liquid-glass-inset text-zinc-100 placeholder:text-zinc-500 outline-none resize-none font-mono text-[0.875rem] leading-relaxed"
          placeholder="# 在这里写 Markdown…"></textarea>
        <div ref="previewEl" :class="{ 'hidden lg:block': mobileTab !== 'preview' }"
          class="h-[60vh] overflow-y-auto px-5 py-4 rounded-[18px] liquid-glass-inset md-preview" v-html="html"></div>
      </div>
      <p class="text-[0.8125rem] text-zinc-500">{{ stats }}</p>
    </div>
  </div>
</template>

<script setup>
import { copyText } from '../../lib/clipboard-copy';
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue';
import { IconMarkdown } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';
import { saveBlob } from '../../lib/download';

const KEY = 'prohub-markdown-draft';
const SAMPLE = `# 欢迎使用 Markdown 编辑器

左边写，右边实时预览。草稿自动保存在本浏览器。

## 常用语法
- **加粗**、*斜体*、~~删除线~~
- [链接](https://prohub.paynehe.me/)
- \`行内代码\`

> 引用一段话

\`\`\`js
console.log('代码块');
\`\`\`

| 列 A | 列 B |
| --- | --- |
| 1 | 2 |

\`\`\`mermaid
flowchart LR
    A[写 Markdown] --> B[自动渲染成图]
\`\`\`
`;
const text = ref(localStorage.getItem(KEY) ?? SAMPLE);
const mobileTab = ref('edit');
const copied = ref('');
const previewEl = ref(null);
watch(text, (v) => { try { localStorage.setItem(KEY, v); } catch {} });

// mermaid 代码块渲染：只在文档含 mermaid 块时才懒加载渲染库
let mermaidTimer = null;
let mermaidSeq = 0;
async function renderMermaidBlocks() {
  const seq = ++mermaidSeq;
  await nextTick();
  const root = previewEl.value;
  if (!root || seq !== mermaidSeq) return;
  const blocks = root.querySelectorAll('.md-mermaid[data-code]');
  if (!blocks.length) return;
  let renderMermaid;
  try {
    ({ renderMermaid } = await import('../../lib/mermaid-render'));
  } catch {
    return; // 渲染库加载失败时保留代码块
  }
  for (const el of blocks) {
    if (seq !== mermaidSeq || !el.isConnected) return;
    const codeText = decodeURIComponent(el.dataset.code || '');
    try {
      const svg = await renderMermaid(codeText, 'default');
      if (seq !== mermaidSeq || !el.isConnected) return;
      el.innerHTML = svg;
      el.classList.add('md-mermaid-done');
    } catch {
      if (!el.isConnected) return;
      const note = document.createElement('div');
      note.className = 'md-mermaid-error';
      note.textContent = 'Mermaid 语法有误，未能渲染成图，已保留代码块。';
      el.appendChild(note);
    }
  }
}
function scheduleMermaid() {
  clearTimeout(mermaidTimer);
  mermaidTimer = setTimeout(renderMermaidBlocks, 400);
}
watch(text, scheduleMermaid);
onMounted(scheduleMermaid);
onBeforeUnmount(() => clearTimeout(mermaidTimer));

const stats = computed(() => {
  const chars = text.value.length;
  const words = (text.value.match(/[\u4e00-\u9fff]|[A-Za-z0-9]+/g) || []).length;
  const lines = text.value ? text.value.split('\n').length : 0;
  return `${chars} 字符 · 约 ${words} 字/词 · ${lines} 行`;
});

function esc(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
const SAFE_URL = /^(https?:\/\/|mailto:|tel:|#|\/|\.\/|\.\.\/)/i;
function inline(s) {
  // 先保护行内代码，内部不再解析链接/加粗等格式
  const codeSpans = [];
  const protectedText = s.replace(/[\uE000\uE001]/g, '').replace(/`([^`]+)`/g, (m, code) => {
    codeSpans.push(`<code>${esc(code)}</code>`);
    return `\uE000${codeSpans.length - 1}\uE001`;
  });
  const rendered = esc(protectedText)
    .replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, (m, alt, url) => (SAFE_URL.test(url) ? `<img alt="${alt}" src="${url}" style="max-width:100%;border-radius:12px" />` : m))
    .replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, (m, text, url) => {
      if (!SAFE_URL.test(url)) return m;
      const external = /^https?:\/\//i.test(url);
      return `<a href="${url}"${external ? ' target="_blank" rel="noopener"' : ''}>${text}</a>`;
    })
    .replace(/\*\*([^*]+(?:\*[^*]+)*)\*\*/g, '<strong>$1</strong>')
    .replace(/__([^_]+)__/g, '<strong>$1</strong>')
    .replace(/~~([^~]+)~~/g, '<del>$1</del>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/(?<![\w])_([^_]+)_(?![\w])/g, '<em>$1</em>');
  return rendered.replace(/\uE000(\d+)\uE001/g, (m, i) => codeSpans[Number(i)] || m);
}
const html = computed(() => {
  const lines = text.value.split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (/^```/.test(line)) {
      const lang = line.replace(/^```/, '').trim().toLowerCase();
      const buf = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      const codeText = buf.join('\n');
      if (lang === 'mermaid') {
        out.push(`<div class="md-mermaid" data-code="${encodeURIComponent(codeText)}"><pre><code>${esc(codeText)}</code></pre></div>`);
      } else {
        out.push(`<pre><code>${esc(codeText)}</code></pre>`);
      }
    } else if (/^#{1,6}\s/.test(line)) {
      const level = line.match(/^#+/)[0].length;
      out.push(`<h${level}>${inline(line.replace(/^#+\s/, ''))}</h${level}>`);
      i++;
    } else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      out.push('<hr />'); i++;
    } else if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      out.push(`<blockquote>${buf.map(inline).join('<br />')}</blockquote>`);
    } else if (/^\s*[-*+]\s+/.test(line)) {
      const buf = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) buf.push(lines[i++].replace(/^\s*[-*+]\s+/, ''));
      out.push(`<ul>${buf.map((b) => `<li>${inline(b)}</li>`).join('')}</ul>`);
    } else if (/^\s*\d+[.)]\s+/.test(line)) {
      const buf = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) buf.push(lines[i++].replace(/^\s*\d+[.)]\s+/, ''));
      out.push(`<ol>${buf.map((b) => `<li>${inline(b)}</li>`).join('')}</ol>`);
    } else if (/^\|.*\|\s*$/.test(line) && i + 1 < lines.length && /^\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
      const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const head = cells(line);
      i += 2;
      const rows = [];
      while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) rows.push(cells(lines[i++]));
      out.push(`<div class="md-table-wrap"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
    } else if (!line.trim()) {
      i++;
    } else {
      const buf = [line];
      i++;
      while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|>|```|\s*[-*+]\s|\s*\d+[.)]\s)/.test(lines[i])) buf.push(lines[i++]);
      out.push(`<p>${buf.map(inline).join('<br />')}</p>`);
    }
  }
  return out.join('\n');
});

async function copyHtml() {
  const rendered = previewEl.value?.querySelector('.md-mermaid-done') ? previewEl.value.innerHTML : html.value;
  copied.value = (await copyText(rendered)) ? 'html' : 'fail';
  
  setTimeout(() => { copied.value = ''; }, 1500);
}
async function onImport(e) {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  if (f.size > 5 * 1024 * 1024) { window.alert('文件超过 5MB，编辑器处理会卡，请拆分后再导入'); return; }
  const content = await f.text();
  if (text.value.trim() && text.value !== SAMPLE && !window.confirm('导入会覆盖当前草稿，确定继续？')) return;
  text.value = content;
}
async function downloadMd() {
  await saveBlob(new Blob([text.value], { type: 'text/markdown' }), 'document.md');
}
function clearAll() {
  if (text.value.trim() && !window.confirm('确定清空编辑器？草稿会一并删除，无法恢复。')) return;
  text.value = '';
}
</script>

<style scoped>
.md-preview { color: inherit; line-height: 1.75; font-size: 0.9375rem; word-break: break-word; }
.md-preview :deep(h1) { font-size: 1.625rem; font-weight: 700; margin: 0.6em 0 0.4em; color: inherit; }
.md-preview :deep(h2) { font-size: 1.375rem; font-weight: 700; margin: 0.9em 0 0.4em; color: inherit; }
.md-preview :deep(h3) { font-size: 1.125rem; font-weight: 600; margin: 0.9em 0 0.35em; color: inherit; }
.md-preview :deep(h4), .md-preview :deep(h5), .md-preview :deep(h6) { font-weight: 600; margin: 0.8em 0 0.3em; color: inherit; }
.md-preview :deep(p) { margin: 0.55em 0; }
.md-preview :deep(a) { color: #60a5fa; text-decoration: underline; }
.md-preview :deep(code) { background: rgba(127,127,127,0.18); padding: 0.1em 0.35em; border-radius: 6px; font-size: 0.85em; }
.md-preview :deep(pre) { background: rgba(127,127,127,0.14); padding: 14px 16px; border-radius: 14px; overflow-x: auto; margin: 0.7em 0; }
.md-preview :deep(pre code) { background: none; padding: 0; }
.md-preview :deep(blockquote) { border-left: 3px solid rgba(96,165,250,0.6); padding-left: 14px; margin: 0.7em 0; opacity: 0.75; }
.md-preview :deep(ul), .md-preview :deep(ol) { padding-left: 1.4em; margin: 0.55em 0; }
.md-preview :deep(ul) { list-style: disc; }
.md-preview :deep(ol) { list-style: decimal; }
.md-preview :deep(hr) { border: none; border-top: 1px solid rgba(127,127,127,0.3); margin: 1.2em 0; }
.md-preview :deep(.md-table-wrap) { overflow-x: auto; margin: 0.7em 0; }
.md-preview :deep(table) { border-collapse: collapse; width: 100%; min-width: max-content; }
.md-preview :deep(th), .md-preview :deep(td) { border: 1px solid rgba(127,127,127,0.3); padding: 6px 10px; text-align: left; }
.md-preview :deep(th) { background: rgba(127,127,127,0.12); }
.md-preview :deep(.md-mermaid) { margin: 0.7em 0; overflow-x: auto; }
.md-preview :deep(.md-mermaid-done) { background: #ffffff; border-radius: 14px; padding: 14px; }
.md-preview :deep(.md-mermaid-done svg) { max-width: 100%; height: auto; }
.md-preview :deep(.md-mermaid-error) { color: #fca5a5; font-size: 0.8125rem; margin-top: 6px; }
</style>
