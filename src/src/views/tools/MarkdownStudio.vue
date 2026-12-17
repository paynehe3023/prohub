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
            {{ copied === 'html' ? '已复制 HTML' : '复制 HTML' }}
          </button>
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
        <div :class="{ 'hidden lg:block': mobileTab !== 'preview' }"
          class="h-[60vh] overflow-y-auto px-5 py-4 rounded-[18px] liquid-glass-inset md-preview" v-html="html"></div>
      </div>
      <p class="text-[0.8125rem] text-zinc-500">{{ stats }}</p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { IconMarkdown } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';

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
`;
const text = ref(localStorage.getItem(KEY) ?? SAMPLE);
const mobileTab = ref('edit');
const copied = ref('');
watch(text, (v) => { try { localStorage.setItem(KEY, v); } catch {} });

const stats = computed(() => {
  const chars = text.value.length;
  const words = (text.value.match(/[\u4e00-\u9fff]|[A-Za-z0-9]+/g) || []).length;
  const lines = text.value ? text.value.split('\n').length : 0;
  return `${chars} 字符 · 约 ${words} 字/词 · ${lines} 行`;
});

function esc(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function inline(s) {
  return esc(s)
    .replace(/!\[([^\]]*)\]\((https?:[^)\s]+)\)/g, '<img alt="$1" src="$2" style="max-width:100%;border-radius:12px" />')
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/~~([^~]+)~~/g, '<del>$1</del>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
}
const html = computed(() => {
  const lines = text.value.split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (/^```/.test(line)) {
      const buf = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`);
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
      out.push(`<table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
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
  try { await navigator.clipboard.writeText(html.value); } catch {}
  copied.value = 'html';
  setTimeout(() => { copied.value = ''; }, 1500);
}
function downloadMd() {
  const url = URL.createObjectURL(new Blob([text.value], { type: 'text/markdown' }));
  const a = document.createElement('a');
  a.href = url; a.download = 'document.md'; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
function clearAll() { text.value = ''; }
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
.md-preview :deep(table) { border-collapse: collapse; margin: 0.7em 0; width: 100%; }
.md-preview :deep(th), .md-preview :deep(td) { border: 1px solid rgba(127,127,127,0.3); padding: 6px 10px; text-align: left; }
.md-preview :deep(th) { background: rgba(127,127,127,0.12); }
</style>
