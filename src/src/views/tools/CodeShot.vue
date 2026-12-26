<template>
  <div class="theme-page max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="代码转图片" />
    <div class="liquid-glass p-5 sm:p-6 space-y-4">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconPhotoCode class="w-4 h-4 text-ios-blue" /> 纯前端 · 即时生成
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">代码转图片</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">把代码/命令生成带窗口边框的漂亮截图，发群、写博客、做 PPT 都好看。</p>
      </div>
      <textarea v-model="code" rows="8" spellcheck="false" placeholder="粘贴代码…"
        class="w-full px-4 py-3.5 rounded-[18px] liquid-glass-inset text-zinc-100 placeholder:text-zinc-500 outline-none resize-y font-mono text-[0.8125rem] leading-relaxed"></textarea>
      <div class="flex flex-wrap items-center gap-3">
        <div class="flex gap-2">
          <button v-for="t in themes" :key="t.key" type="button" @click="theme = t.key"
            class="px-3.5 py-1.5 rounded-full text-[0.8125rem] font-medium transition-all"
            :class="theme === t.key ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300 hover:text-white'">{{ t.label }}</button>
        </div>
        <input v-model="title" placeholder="窗口标题（可选）" class="px-3.5 py-1.5 rounded-full liquid-glass-inset text-white placeholder:text-zinc-500 outline-none text-[0.8125rem] w-44" />
        <label class="flex items-center gap-2 text-[0.8125rem] text-zinc-300 cursor-pointer select-none">
          <input type="checkbox" class="w-4 h-4 accent-[#007AFF]" v-model="lineNumbers" /> 行号
        </label>
        <div class="flex items-center gap-1.5">
          <span class="text-[0.8125rem] text-zinc-400">字号</span>
          <button v-for="fs in [12, 14, 16]" :key="fs" type="button" @click="fontSizeOpt = fs"
            class="px-2.5 min-h-[36px] rounded-full text-[0.8125rem] font-medium transition-all"
            :class="fontSizeOpt === fs ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300 hover:text-white'">{{ fs }}</button>
        </div>
        <div class="flex items-center gap-1.5">
          <span class="text-[0.8125rem] text-zinc-400">内边距</span>
          <button v-for="pd in padOptions" :key="pd.key" type="button" @click="padOpt = pd.key"
            class="px-2.5 min-h-[36px] rounded-full text-[0.8125rem] font-medium transition-all"
            :class="padOpt === pd.key ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300 hover:text-white'">{{ pd.label }}</button>
        </div>
      </div>
      <div class="rounded-[18px] overflow-auto liquid-glass-inset p-3">
        <canvas ref="canvasEl" class="max-w-full h-auto rounded-[12px]"></canvas>
      </div>
      <p v-if="saveHint" class="text-[0.875rem] text-ios-orange">{{ saveHint }}</p>
      <button type="button" :disabled="!code.trim()" @click="save"
        class="px-6 py-3 rounded-[16px] bg-ios-green text-white font-semibold disabled:opacity-40 active:scale-[0.97] transition-all">
        保存图片 PNG
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, nextTick } from 'vue';
import { IconPhotoCode } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';
import { saveBlob } from '../../lib/download';

const code = ref('docker run -d \\\n  --name prohub \\\n  -p 3000:3000 \\\n  --restart unless-stopped \\\n  prohub:latest');
const title = ref('terminal');
const theme = ref('dark');
const lineNumbers = ref(false);
const fontSizeOpt = ref(14);
const padOpt = ref('normal');
const padOptions = [
  { key: 'compact', label: '紧凑' },
  { key: 'normal', label: '标准' },
  { key: 'roomy', label: '宽松' },
];
const canvasEl = ref(null);
const saveHint = ref('');
const themes = [
  { key: 'dark', label: '深色' },
  { key: 'light', label: '浅色' },
  { key: 'gradient', label: '渐变底' },
];

// 极简语法着色：注释/字符串/数字/关键字
// # 注释启发规则（避免误判 CSS 颜色与 C 预处理）：
//   1. # 后紧跟 3/4/6/8 位十六进制且其后不是字母数字/下划线（如 #ff0000、#fff）→ CSS 颜色，不算注释；
//   2. #include / #define / #pragma / #ifdef 等预处理指令 → 不算注释（按普通/关键字着色）；
//   3. 行首 # 后跟空格（# 注释）、或 # 后跟非十六进制字符 → 注释；
//   4. 其余 #xxx（如 #TODO、#fffabc 后的字母续连）按注释处理，与 shell/Python 习惯一致。
function isHashComment(line, index) {
  const rest = line.slice(index + 1);
  if (/^(include|define|pragma|ifdef|ifndef|endif|else|elif|error|warning|undef|if)\b/.test(rest)) return false;
  if (/^(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})(?![0-9a-zA-Z_])/.test(rest)) return false;
  return true;
}
function tokenizeLine(line) {
  const tokens = [];
  const re = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|\b(\d+(?:\.\d+)?)\b|\b(const|let|var|function|return|if|else|for|while|import|from|export|class|new|await|async|def|print|echo|sudo|docker|git|npm|cd|ls|mkdir|rm|cp|mv|cat|grep|curl|ssh|systemctl)\b|(#)/g;
  let last = 0, m;
  while ((m = re.exec(line))) {
    if (m.index > last) tokens.push({ text: line.slice(last, m.index), kind: 'plain' });
    if (m[5]) {
      // # 分支：是注释则整行剩余为注释；不是（CSS 颜色/预处理）则只输出 # 本身继续扫描
      if (isHashComment(line, m.index)) {
        tokens.push({ text: line.slice(m.index), kind: 'comment' });
        last = line.length;
        break;
      }
      tokens.push({ text: '#', kind: 'plain' });
      last = m.index + 1;
      continue;
    }
    const kind = m[1] ? 'comment' : m[2] ? 'string' : m[3] ? 'number' : 'keyword';
    tokens.push({ text: m[0], kind });
    last = m.index + m[0].length;
  }
  if (last < line.length) tokens.push({ text: line.slice(last), kind: 'plain' });
  return tokens;
}

const PALETTES = {
  dark: { bg: '#1c1e26', bar: '#262933', plain: '#e6e6e6', comment: '#7a8194', string: '#a7d38a', number: '#e8b26a', keyword: '#7ab5f5', title: '#9aa0b0', lineNo: '#565d70' },
  light: { bg: '#fbfbfd', bar: '#ececf0', plain: '#24292f', comment: '#8a919c', string: '#2e7d32', number: '#b26a00', keyword: '#0550ae', title: '#6a737d', lineNo: '#b6bcc6' },
  gradient: { bg: '#1c1e26', bar: '#262933', plain: '#e6e6e6', comment: '#7a8194', string: '#a7d38a', number: '#e8b26a', keyword: '#7ab5f5', title: '#9aa0b0', lineNo: '#565d70' },
};

function roundRectPath(ctx, x, y, w, h, r) {
  if (typeof ctx.roundRect === 'function') { ctx.roundRect(x, y, w, h, r); return; }
  ctx.rect(x, y, w, h);
}

function draw() {
  const canvas = canvasEl.value;
  if (!canvas) return;
  const lines = code.value.replace(/\t/g, '  ').split('\n');
  const fontSize = fontSizeOpt.value, lineHeight = Math.round(fontSize * 1.55), pad = { compact: 14, normal: 22, roomy: 34 }[padOpt.value] ?? 22, barH = 42;
  const font = `${fontSize}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  const measure = document.createElement('canvas').getContext('2d');
  measure.font = font;
  const charW = measure.measureText('M').width;
  const maxLineW = Math.max(...lines.map((l) => measure.measureText(l).width), charW * 20);
  const lineNoW = lineNumbers.value ? charW * (String(lines.length).length + 2) : 0;
  const winW = Math.ceil(pad * 2 + lineNoW + maxLineW);
  const winH = barH + pad + lines.length * lineHeight + pad - 6;
  const outer = theme.value === 'gradient' ? 56 : 0;
  // 浏览器 canvas 单边上限约 16384px：超长代码自动降倍率，避免导出空白图
  const scale = Math.max(0.5, Math.min(2, 16000 / Math.max(winW + outer * 2, winH + outer * 2)));
  saveHint.value = scale < 2 ? `代码较长（${lines.length} 行），图片已按 ${scale.toFixed(2)} 倍导出以免超出浏览器画布上限，清晰度会略降` : '';
  canvas.width = (winW + outer * 2) * scale;
  canvas.height = (winH + outer * 2) * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  const p = PALETTES[theme.value];
  if (theme.value === 'gradient') {
    const g = ctx.createLinearGradient(0, 0, canvas.width / scale, canvas.height / scale);
    g.addColorStop(0, '#4f7df9'); g.addColorStop(0.55, '#8b5cf6'); g.addColorStop(1, '#ec4899');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, winW + outer * 2, winH + outer * 2);
  }
  const ox = outer, oy = outer;
  const r = 14;
  ctx.beginPath();
  roundRectPath(ctx, ox, oy, winW, winH, r);
  ctx.fillStyle = p.bg;
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = theme.value === 'gradient' ? 32 : 0; ctx.shadowOffsetY = 10;
  ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.save();
  ctx.beginPath(); roundRectPath(ctx, ox, oy, winW, barH, [r, r, 0, 0]); ctx.clip();
  ctx.fillStyle = p.bar; ctx.fillRect(ox, oy, winW, barH);
  ctx.restore();
  ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => {
    ctx.beginPath();
    ctx.arc(ox + 20 + i * 20, oy + barH / 2, 6, 0, Math.PI * 2);
    ctx.fillStyle = c; ctx.fill();
  });
  if (title.value) {
    ctx.font = '13px -apple-system, "PingFang SC", sans-serif';
    ctx.fillStyle = p.title;
    ctx.textAlign = 'center';
    let displayTitle = title.value;
    const maxTitleW = Math.max(40, winW - 170);
    while (displayTitle.length > 1 && ctx.measureText(displayTitle).width > maxTitleW) {
      displayTitle = displayTitle.slice(0, -2).trimEnd() + '…';
    }
    ctx.fillText(displayTitle, ox + winW / 2, oy + barH / 2 + 4.5);
    ctx.textAlign = 'left';
  }
  ctx.font = font;
  ctx.textBaseline = 'top';
  lines.forEach((line, i) => {
    const y = oy + barH + pad - 6 + i * lineHeight;
    let x = ox + pad;
    if (lineNumbers.value) {
      ctx.fillStyle = p.lineNo;
      const num = String(i + 1).padStart(String(lines.length).length, ' ');
      ctx.fillText(num, x, y);
      x += lineNoW;
    }
    for (const tok of tokenizeLine(line)) {
      ctx.fillStyle = p[tok.kind];
      ctx.fillText(tok.text, x, y);
      x += ctx.measureText(tok.text).width;
    }
  });
}
watch([code, title, theme, lineNumbers, fontSizeOpt, padOpt], () => nextTick(draw));
onMounted(draw);
async function save() {
  draw();
  const blob = await new Promise((r) => canvasEl.value.toBlob(r, 'image/png'));
  if (!blob) { saveHint.value = '图片生成失败（代码可能太长），请分段截图或减少行数后重试'; return; }
  await saveBlob(blob, 'code.png');
}
</script>
