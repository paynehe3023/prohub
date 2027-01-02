<template>
  <div class="theme-page max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="抽奖转盘 / 随机分组 / 投票" />
    <div class="liquid-glass p-5 sm:p-6 space-y-5">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconGift class="w-4 h-4 text-ios-blue" /> 转盘与分组纯前端 · 投票生成链接分享
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">抽奖转盘 / 随机分组 / 投票</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">
          年会抽奖、聚餐选店、课堂点名、团建分组、群里投票，一页搞定。转盘用密码学随机选定结果、动画落点与结果严格一致。
        </p>
      </div>

      <div class="scroll-fade-x no-scrollbar flex gap-2 overflow-x-auto pb-1 -mx-1 px-1" role="tablist">
        <button v-for="t in tabs" :key="t.id" type="button" role="tab" :aria-selected="tab === t.id"
          class="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap px-4 min-h-[40px] rounded-full text-[0.875rem] font-medium transition"
          :class="tab === t.id ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300'"
          @click="tab = t.id"><component :is="t.icon" class="h-4 w-4" />{{ t.label }}</button>
      </div>

      <!-- 转盘 -->
      <section v-if="tab === 'wheel'" class="space-y-4">
        <div class="flex flex-wrap gap-2">
          <button v-for="tpl in templates" :key="tpl.name" type="button"
            class="px-3 min-h-[36px] rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-200 disabled:opacity-40" :disabled="spinning"
            @click="applyTemplate(tpl)">{{ tpl.name }}</button>
        </div>

        <div ref="wheelWrap" class="relative mx-auto w-full max-w-[420px] aspect-square select-none" data-testid="wheel-wrap">
          <div class="absolute left-1/2 -translate-x-1/2 -top-1 z-10 w-0 h-0 border-l-[14px] border-r-[14px] border-t-[22px] border-l-transparent border-r-transparent border-t-[#ff453a] drop-shadow"></div>
          <svg viewBox="0 0 200 200" class="w-full h-full cursor-pointer" :style="wheelStyle" data-testid="wheel-svg"
            role="button" aria-label="点击转盘开始抽奖" @click="spin"
            :data-rotation="rotation" :data-result="lastResult">
            <g v-for="(seg, i) in segments" :key="i">
              <path :d="seg.path" :fill="colors[i % colors.length]" stroke="rgba(255,255,255,.85)" stroke-width="1" />
              <text :x="seg.tx" :y="seg.ty" :transform="`rotate(${seg.center} ${seg.tx} ${seg.ty})`"
                text-anchor="middle" dominant-baseline="middle" fill="#fff" font-size="8" font-weight="600"
                style="text-shadow:0 1px 2px rgba(0,0,0,.4)">{{ shortLabel((validOptions[i] || options[i] || {}).label || '') }}</text>
            </g>
            <circle cx="100" cy="100" r="16" fill="#fff" stroke="rgba(0,0,0,.15)" />
          </svg>
          <button type="button" data-testid="spin-btn" :disabled="spinning || options.length < 2"
            class="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full bg-ios-blue text-white font-bold text-[0.9375rem] shadow-lg disabled:opacity-50"
            @click="spin">{{ spinning ? '…' : '抽奖' }}</button>
        </div>

        <div class="flex justify-center">
          <button type="button" data-testid="spin-btn-big" :disabled="spinning || options.length < 2"
            class="px-10 min-h-[52px] rounded-full bg-ios-blue text-white font-bold text-[1.0625rem] shadow-lg disabled:opacity-50"
            @click="spin"><span class="inline-flex items-center gap-2"><IconDice class="h-5 w-5" />{{ spinning ? '转动中…' : '开始抽奖' }}</span></button>
        </div>
        <div class="flex flex-wrap items-center justify-center gap-2">
          <label class="flex items-center gap-1.5 text-[0.8125rem] text-zinc-300 cursor-pointer">
            <input v-model="removeAfterWin" type="checkbox" :disabled="spinning" class="w-4 h-4 accent-[#0a84ff]" /> 抽中后移除
          </label>
          <label class="flex items-center gap-1.5 text-[0.8125rem] text-zinc-300 cursor-pointer">
            <input v-model="soundOn" type="checkbox" class="w-4 h-4 accent-[#0a84ff]" /> 音效
          </label>
          <button type="button" class="px-3 min-h-[36px] rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-200" @click="fullscreen">全屏投屏</button>
          <button type="button" class="px-3 min-h-[36px] rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-200" @click="copyShareLink">复制分享链接</button>
        </div>
        <p v-if="wheelMsg" class="text-center text-[0.8125rem]" :class="wheelMsgOk ? 'text-ios-green' : 'text-ios-red'">{{ wheelMsg }}</p>

        <div class="grid sm:grid-cols-2 gap-4">
          <div class="space-y-2">
            <p class="text-[0.875rem] font-semibold text-white">选项（{{ options.length }} / 100，权重越大越容易中）</p>
            <div v-for="(o, i) in options" :key="i" class="flex gap-2 items-center">
              <span class="w-3 h-3 rounded-full shrink-0" :style="{ background: colors[i % colors.length] }"></span>
              <input v-model="o.label" maxlength="50" :disabled="spinning" class="flex-1 min-w-0 px-3 min-h-[40px] rounded-[10px] liquid-glass-inset text-white text-[0.875rem] outline-none" />
              <input v-model.number="o.weight" type="number" min="1" max="1000" step="1" title="权重" :disabled="spinning" @change="o.weight = clampWeight(o.weight)"
                class="w-[70px] px-2 min-h-[40px] rounded-[10px] liquid-glass-inset text-white text-[0.875rem] outline-none" />
              <button type="button" class="px-2 min-h-[40px] text-zinc-400" :disabled="spinning || options.length <= 2" @click="options.splice(i, 1)">✕</button>
            </div>
            <div class="flex gap-2">
              <button type="button" class="px-3 min-h-[40px] rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-200"
                :disabled="spinning || options.length >= 100" @click="options.push({ label: `选项${options.length + 1}`, weight: 1 })">+ 添加选项</button>
            </div>
            <details class="text-[0.8125rem] text-zinc-400">
              <summary class="cursor-pointer text-zinc-300">批量导入名单（一行一个）</summary>
              <textarea v-model="importText" :disabled="spinning" rows="4" placeholder="张三&#10;李四&#10;王五"
                class="mt-2 w-full px-3 py-2 rounded-[10px] liquid-glass-inset text-white outline-none"></textarea>
              <button type="button" class="mt-2 px-3 min-h-[36px] rounded-full bg-ios-blue text-white disabled:opacity-40" :disabled="spinning" @click="importOptions">导入为选项</button>
            </details>
          </div>
          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <p class="text-[0.875rem] font-semibold text-white">抽奖历史</p>
              <button v-if="spinHistory.length" type="button" class="text-[0.8125rem] text-zinc-400" @click="spinHistory = []">清空</button>
            </div>
            <p v-if="!spinHistory.length" class="text-[0.8125rem] text-zinc-500">还没抽过，点转盘中间的「抽奖」开始。</p>
            <ol class="space-y-1 text-[0.875rem] text-zinc-300">
              <li v-for="(h, i) in spinHistory" :key="i" class="liquid-glass-inset rounded-[10px] px-3 py-2 flex justify-between">
                <span>{{ spinHistory.length - i }}. {{ h.label }}</span><span class="text-zinc-500 text-[0.75rem]">{{ h.time }}</span>
              </li>
            </ol>
          </div>
        </div>
      </section>

      <!-- 分组 -->
      <section v-if="tab === 'group'" class="space-y-4">
        <div>
          <p class="text-[0.875rem] font-semibold text-white mb-2">名单（换行 / 逗号 / 顿号分隔，自动去重，上限 500 人）</p>
          <textarea v-model="groupText" rows="6" data-testid="group-input" placeholder="张三&#10;李四&#10;王五&#10;赵六"
            class="w-full px-3 py-2 rounded-[12px] liquid-glass-inset text-white text-[0.875rem] outline-none"></textarea>
          <p class="mt-1 text-[0.8125rem] text-zinc-400">{{ groupInfo }}</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <div class="flex rounded-full liquid-glass-inset p-1">
            <button type="button" class="px-3 min-h-[36px] rounded-full text-[0.8125rem]"
              :class="groupMode === 'count' ? 'bg-ios-blue text-white' : 'text-zinc-300'" @click="groupMode = 'count'">按组数</button>
            <button type="button" class="px-3 min-h-[36px] rounded-full text-[0.8125rem]"
              :class="groupMode === 'size' ? 'bg-ios-blue text-white' : 'text-zinc-300'" @click="groupMode = 'size'">按每组人数</button>
          </div>
          <input v-model.number="groupNum" type="number" min="1" max="500"
            class="w-[90px] px-3 min-h-[40px] rounded-[10px] liquid-glass-inset text-white outline-none" />
          <span class="text-[0.8125rem] text-zinc-400">{{ groupMode === 'count' ? '组' : '人 / 组' }}</span>
          <button type="button" data-testid="group-btn" class="px-4 min-h-[40px] rounded-full bg-ios-blue text-white font-medium" @click="doGroup">
            {{ groups.length ? '重新随机' : '开始分组' }}
          </button>
          <button v-if="groups.length" type="button" class="px-3 min-h-[40px] rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-200" @click="copyGroups">复制结果</button>
          <button v-if="groups.length" type="button" class="px-3 min-h-[40px] rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-200" @click="exportGroupsImage">导出图片</button>
        </div>
        <p v-if="groupMsg" class="text-[0.8125rem]" :class="groupMsgOk ? 'text-ios-green' : 'text-ios-red'">{{ groupMsg }}</p>
        <div v-if="groups.length" class="grid sm:grid-cols-2 lg:grid-cols-3 gap-3" data-testid="group-result">
          <div v-for="(g, i) in groups" :key="i" class="liquid-glass-inset rounded-[14px] p-4">
            <p class="font-semibold text-white mb-2">第 {{ i + 1 }} 组 <span class="text-zinc-500 text-[0.75rem] font-normal">{{ g.length }} 人</span></p>
            <div class="flex flex-wrap gap-1.5">
              <span v-for="n in g" :key="n" class="px-2.5 py-1 rounded-full bg-white/10 text-[0.8125rem] text-zinc-100">{{ n }}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- 投票 -->
      <section v-if="tab === 'poll'" class="space-y-4">
        <template v-if="!poll">
          <div class="space-y-3 max-w-xl">
            <input v-model="pollTitle" maxlength="100" placeholder="投票标题，如：周五团建去哪？" data-testid="poll-title"
              class="w-full px-3 min-h-[44px] rounded-[12px] liquid-glass-inset text-white outline-none" />
            <div v-for="(o, i) in pollOptions" :key="i" class="flex gap-2">
              <input v-model="pollOptions[i]" maxlength="50" :placeholder="`选项 ${i + 1}`"
                class="flex-1 min-w-0 px-3 min-h-[40px] rounded-[10px] liquid-glass-inset text-white text-[0.875rem] outline-none" />
              <button type="button" class="px-2 text-zinc-400" :disabled="pollOptions.length <= 2" @click="pollOptions.splice(i, 1)">✕</button>
            </div>
            <button type="button" class="px-3 min-h-[36px] rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-200"
              :disabled="pollOptions.length >= 20" @click="pollOptions.push('')">+ 添加选项（2-20 个）</button>
            <div class="flex flex-wrap items-center gap-3 text-[0.8125rem] text-zinc-300">
              <label class="flex items-center gap-1.5 cursor-pointer"><input v-model="pollMulti" type="checkbox" class="w-4 h-4 accent-[#0a84ff]" /> 多选</label>
              <select v-model.number="pollTtl" class="px-2 min-h-[36px] rounded-[8px] liquid-glass-inset text-white outline-none">
                <option :value="3600">1 小时后截止</option>
                <option :value="86400">1 天后截止</option>
                <option :value="604800">7 天后截止</option>
              </select>
              <button type="button" data-testid="poll-create" :disabled="pollBusy"
                class="px-4 min-h-[40px] rounded-full bg-ios-blue text-white font-medium disabled:opacity-50" @click="createPoll">创建投票</button>
            </div>
            <p class="text-[0.75rem] text-zinc-500 leading-relaxed">
              请合法使用：不要发布违法或侵权内容。运营者接到举报可删除违规投票。无账号体系，防重复靠浏览器本地标记，清缓存或换浏览器可再投，重要表决请勿只依赖本工具。
            </p>
          </div>
        </template>

        <template v-else>
          <div class="space-y-4 max-w-xl">
            <div>
              <h2 class="text-lg font-bold text-white" data-testid="poll-view-title">{{ poll.title }}</h2>
              <p class="text-[0.8125rem] text-zinc-400 mt-1">
                {{ poll.multi ? '多选' : '单选' }} · 已有 {{ poll.totalVotes }} 人投票 ·
                {{ poll.closed ? '已截止' : `截止 ${formatTime(poll.expiresAt)}` }}
              </p>
            </div>
            <div class="space-y-2">
              <button v-for="(o, i) in poll.options" :key="i" type="button" data-testid="poll-option"
                class="relative w-full text-left rounded-[12px] liquid-glass-inset px-4 min-h-[52px] overflow-hidden"
                :class="selected.includes(i) ? 'ring-2 ring-[#0a84ff]' : ''"
                :disabled="poll.closed || voted" @click="toggleChoice(i)">
                <span class="absolute inset-y-0 left-0 bg-[#0a84ff]/25 transition-all" :style="{ width: (voted || poll.closed ? pct(i) : 0) + '%' }"></span>
                <span class="relative flex justify-between items-center gap-2">
                  <span class="text-white text-[0.9375rem]">{{ o }} <span v-if="myChoices.includes(i)" class="text-ios-blue text-[0.75rem]">✓ 已投</span></span>
                  <span class="text-zinc-300 text-[0.8125rem] shrink-0">{{ voted || poll.closed ? `${poll.counts[i]} 票 · ${pct(i)}%` : '投票后可见' }}</span>
                </span>
              </button>
            </div>
            <div class="flex flex-wrap gap-2 items-center">
              <button v-if="!poll.closed && !voted" type="button" data-testid="poll-vote" :disabled="pollBusy || !selected.length"
                class="px-5 min-h-[44px] rounded-full bg-ios-blue text-white font-medium disabled:opacity-50" @click="vote">投票</button>
              <span v-if="voted && !poll.closed" class="text-[0.8125rem] text-ios-green">已投票，结果实时更新中</span>
              <button type="button" class="px-3 min-h-[40px] rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-200" @click="copyPollLink">复制投票链接</button>
              <button v-if="isOwner && !poll.closed" type="button" class="px-3 min-h-[40px] rounded-full liquid-glass-inset text-[0.8125rem] text-ios-red" @click="closePoll">提前关闭</button>
              <button type="button" class="px-3 min-h-[40px] rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-200" @click="newPoll">新建投票</button>
            </div>
            <div v-if="pollLink" class="flex items-center gap-4">
              <img v-if="pollQr" :src="pollQr" alt="投票二维码" class="w-28 h-28 rounded-[10px] bg-white p-1" />
              <p class="text-[0.75rem] text-zinc-400 break-all">{{ pollLink }}<br />把链接或二维码发到群里即可投票。</p>
            </div>
          </div>
        </template>
        <p v-if="pollMsg" class="text-[0.8125rem]" :class="pollMsgOk ? 'text-ios-green' : 'text-ios-red'">{{ pollMsg }}</p>
      </section>
    </div>

    <!-- 抽中弹窗 -->
    <div v-if="winLabel" class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4" @click.self="winLabel = ''">
      <div class="liquid-glass p-6 text-center max-w-xs w-full space-y-3" data-testid="win-dialog">
        <p class="text-zinc-400 text-[0.8125rem]">🎉 抽中了</p>
        <p class="text-2xl font-bold text-white break-words">{{ winLabel }}</p>
        <button type="button" class="px-5 min-h-[44px] rounded-full bg-ios-blue text-white font-medium" @click="winLabel = ''">好</button>
      </div>
    </div>
  </div>
</template>
<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue';
import { IconGift, IconDice, IconUsers, IconChartBar } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';
import {
  weightedPickIndex, segmentAngles, targetRotation, spinRotationAt, parseNames, groupNames, encodeShare, decodeShare,
} from '../../lib/lottery.js';
import { copyText } from '../../lib/clipboard-copy.js';
import { saveBlob } from '../../lib/download.ts';
import QRCode from 'qrcode/lib/browser.js';

const tabs = [
  { id: 'wheel', label: '抽奖转盘', icon: IconDice },
  { id: 'group', label: '随机分组', icon: IconUsers },
  { id: 'poll', label: '投票', icon: IconChartBar },
];
const tab = ref('wheel');
const colors = ['#0a84ff', '#ff453a', '#30d158', '#ffd60a', '#bf5af2', '#ff9f0a', '#64d2ff', '#ff6482', '#ac8e68', '#5e5ce6'];

// ---------- 转盘 ----------
const templates = [
  { name: '今天吃什么', options: ['火锅', '烧烤', '拉面', '麻辣烫', '寿司', '汉堡', '沙拉', '饺子'] },
  { name: '谁请客', options: ['我请', '你请', 'AA', '老板请', '下次一定'] },
  { name: '真心话大冒险', options: ['真心话', '大冒险', '真心话', '大冒险', '跳过一次'] },
  { name: '年会抽奖', options: ['一等奖', '二等奖', '三等奖', '阳光普照', '谢谢参与', '再来一次'] },
];
const options = ref(templates[0].options.map((label) => ({ label, weight: 1 })));
const rotation = ref(0);
const spinning = ref(false);
const removeAfterWin = ref(false);
const soundOn = ref(false);
const spinHistory = ref([]);
const winLabel = ref('');
const lastResult = ref('');
const importText = ref('');
const wheelMsg = ref('');
const wheelMsgOk = ref(true);
const wheelWrap = ref(null);
let spinTimer = null;
let tickTimer = null;
let spinRaf = null;

const validOptions = computed(() => options.value.filter((o) => o.label.trim() && Number(o.weight) > 0));
const segments = computed(() => segmentAngles(validOptions.value.length >= 2 ? validOptions.value : options.value).map((seg) => {
  const r = 98; const cx = 100; const cy = 100;
  const a0 = ((seg.start - 90) * Math.PI) / 180;
  const a1 = ((seg.end - 90) * Math.PI) / 180;
  const large = seg.span > 180 ? 1 : 0;
  const path = seg.span >= 359.9
    ? `M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${r * 2} 0 a ${r} ${r} 0 1 0 ${-r * 2} 0`
    : `M ${cx} ${cy} L ${cx + r * Math.cos(a0)} ${cy + r * Math.sin(a0)} A ${r} ${r} 0 ${large} 1 ${cx + r * Math.cos(a1)} ${cy + r * Math.sin(a1)} Z`;
  const am = ((seg.center - 90) * Math.PI) / 180;
  return { ...seg, path, tx: cx + 68 * Math.cos(am), ty: cy + 68 * Math.sin(am) };
}));
// 动画由 JS 逐帧改 rotation，不用 CSS transition：
// 全局 prefers-reduced-motion 规则会把 transition 压到 0.01ms，
// 关了系统动画的用户会看到转盘纹丝不动、4 秒后直接弹结果。
const wheelStyle = computed(() => ({
  transform: `rotate(${rotation.value}deg)`,
}));

function clampWeight(w) { return Math.min(1000, Math.max(1, Math.round(Number(w) || 1))); }
function shortLabel(s) { return s.length > 6 ? `${s.slice(0, 6)}…` : s; }
function applyTemplate(tpl) {
  if (spinning.value) return;
  options.value = tpl.options.map((label) => ({ label, weight: 1 }));
  rotation.value = 0; lastResult.value = '';
}
function importOptions() {
  const { names, dup } = parseNames(importText.value);
  if (names.length < 2) { wheelMsg.value = '至少导入 2 个不重复的选项'; wheelMsgOk.value = false; return; }
  options.value = names.slice(0, 100).map((label) => ({ label: label.slice(0, 50), weight: 1 }));
  wheelMsg.value = `已导入 ${options.value.length} 个选项${dup ? `，去掉 ${dup} 个重复` : ''}${names.length > 100 ? '，超过 100 个已截断' : ''}`;
  wheelMsgOk.value = true;
}

let audioCtx = null;
function tick() {
  if (!soundOn.value) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator(); const gain = audioCtx.createGain();
    osc.frequency.value = 880; gain.gain.value = 0.04;
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(); osc.stop(audioCtx.currentTime + 0.03);
  } catch { /* 音效失败不影响抽奖 */ }
}

function spin() {
  const opts = validOptions.value;
  if (spinning.value) return;
  if (opts.length < 2 || opts.length > 100) {
    wheelMsg.value = '选项需要 2-100 个且权重为正数'; wheelMsgOk.value = false; return;
  }
  options.value.forEach((o) => { o.weight = clampWeight(o.weight); });
  wheelMsg.value = '';
  winLabel.value = '';
  // 先用 crypto 随机定结果，再算动画落点，落点必然指向结果
  const idx = weightedPickIndex(opts);
  const winner = opts[idx];
  spinning.value = true;
  const startRotation = rotation.value;
  const endRotation = targetRotation(opts, idx, startRotation);
  const duration = 4200;
  const startAt = performance.now();
  const step = (now) => {
    const progress = (now - startAt) / duration;
    rotation.value = spinRotationAt(startRotation, endRotation, progress);
    if (progress < 1 && spinning.value) spinRaf = requestAnimationFrame(step);
  };
  spinRaf = requestAnimationFrame(step);
  if (soundOn.value) tickTimer = setInterval(tick, 120);
  spinTimer = setTimeout(() => {
    if (spinRaf) cancelAnimationFrame(spinRaf);
    rotation.value = endRotation; // 后台标签 rAF 被节流时也保证停在落点
    spinning.value = false;
    if (tickTimer) clearInterval(tickTimer);
    lastResult.value = winner.label;
    winLabel.value = winner.label;
    spinHistory.value.unshift({ label: winner.label, time: new Date().toLocaleTimeString('zh-CN', { hour12: false }) });
    if (removeAfterWin.value) {
      const at = options.value.indexOf(winner);
      if (at >= 0 && options.value.length > 2) options.value.splice(at, 1);
      else if (options.value.length <= 2) { wheelMsg.value = '只剩 2 个选项，不再移除'; wheelMsgOk.value = true; }
    }
  }, 4300);
}

function fullscreen() {
  if (!wheelWrap.value?.requestFullscreen) {
    wheelMsg.value = '当前浏览器不支持全屏投屏（iPhone Safari 等），可直接放大页面展示'; wheelMsgOk.value = false; return;
  }
  wheelWrap.value.requestFullscreen().catch(() => {
    wheelMsg.value = '全屏被浏览器拒绝，请检查权限后重试'; wheelMsgOk.value = false;
  });
}
async function copyShareLink() {
  const url = `${location.origin}/tools/lottery#wheel=${encodeShare(validOptions.value)}`;
  const ok = await copyText(url);
  wheelMsg.value = ok ? '分享链接已复制，对方打开就是这组选项' : `复制失败，链接：${url}`;
  wheelMsgOk.value = ok;
}

// ---------- 分组 ----------
const groupText = ref('');
const groupMode = ref('count');
const groupNum = ref(3);
const groups = ref([]);
const groupMsg = ref('');
const groupMsgOk = ref(true);
const groupInfo = computed(() => {
  const { names, dup } = parseNames(groupText.value);
  if (!names.length) return '粘贴名单后自动识别人数。';
  return `识别到 ${names.length} 人${dup ? `，去掉 ${dup} 个重复名字` : ''}${names.length > 500 ? '，超过 500 人上限' : ''}。`;
});
function doGroup() {
  const { names } = parseNames(groupText.value);
  if (names.length < 2) { groupMsg.value = '名单至少需要 2 人'; groupMsgOk.value = false; return; }
  if (names.length > 500) { groupMsg.value = '名单上限 500 人，请精简后重试'; groupMsgOk.value = false; return; }
  const num = Math.floor(Number(groupNum.value));
  if (!Number.isInteger(num) || num < 1) { groupMsg.value = '请输入正整数'; groupMsgOk.value = false; return; }
  let count = groupMode.value === 'count' ? num : Math.ceil(names.length / num);
  if (count > names.length) { groupMsg.value = `组数不能超过人数（${names.length} 人）`; groupMsgOk.value = false; return; }
  if (count < 1) count = 1;
  groups.value = groupNames(names, count);
  const sizes = groups.value.map((g) => g.length);
  groupMsg.value = names.length % count === 0
    ? `已分成 ${count} 组，每组 ${sizes[0]} 人。`
    : `已分成 ${count} 组，人数除不尽，已均匀分配（每组 ${Math.min(...sizes)}-${Math.max(...sizes)} 人）。`;
  groupMsgOk.value = true;
}
function groupsText() {
  return groups.value.map((g, i) => `第${i + 1}组（${g.length}人）：${g.join('、')}`).join('\n');
}
async function copyGroups() {
  const ok = await copyText(groupsText());
  groupMsg.value = ok ? '分组结果已复制' : '复制失败，请手动选中复制';
  groupMsgOk.value = ok;
}
async function exportGroupsImage() {
  const canvas = document.createElement('canvas');
  const measure = canvas.getContext('2d');
  measure.font = '24px sans-serif';
  const wrapped = [];
  for (const line of groupsText().split('\n')) {
    let cur = '';
    for (const ch of line) {
      if (measure.measureText(cur + ch).width > 820 && cur) { wrapped.push(cur); cur = ch; }
      else cur += ch;
    }
    if (cur) wrapped.push(cur);
  }
  canvas.width = 900; canvas.height = 90 + wrapped.length * 44;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#0f172a'; ctx.font = 'bold 30px sans-serif';
  ctx.fillText('随机分组结果', 40, 52);
  ctx.font = '24px sans-serif';
  wrapped.forEach((line, i) => ctx.fillText(line, 40, 110 + i * 44));
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
  if (blob) await saveBlob(blob, '随机分组.png');
}

// ---------- 投票 ----------
const pollTitle = ref('');
const pollOptions = ref(['', '']);
const pollMulti = ref(false);
const pollTtl = ref(86400);
const poll = ref(null);
const pollBusy = ref(false);
const pollMsg = ref('');
const pollMsgOk = ref(true);
const selected = ref([]);
const myChoices = ref([]);
const voted = ref(false);
const isOwner = ref(false);
const pollLink = ref('');
const pollQr = ref('');
let pollTimer = null;

function formatTime(ts) {
  return new Date(ts).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
}
function pct(i) {
  const total = poll.value?.totalChoices || 0;
  return total ? Math.round((poll.value.counts[i] / total) * 100) : 0;
}
function voterTokenFor(id) {
  const key = `poll-voter-${id}`;
  let token = localStorage.getItem(key);
  if (!token) {
    token = [...crypto.getRandomValues(new Uint8Array(24))].map((b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(key, token);
  }
  return token;
}
async function api(path, opts = {}) {
  try {
    const res = await fetch(path, { headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) }, ...opts });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  } catch {
    return { status: 0, data: { error: '网络异常，请检查连接后重试' } };
  }
}
async function showPollLink(id) {
  pollLink.value = `${location.origin}/tools/lottery?poll=${id}`;
  try { pollQr.value = await QRCode.toDataURL(pollLink.value, { width: 224, margin: 1 }); } catch { pollQr.value = ''; }
}
function startPolling() {
  stopPolling();
  pollTimer = setInterval(async () => {
    if (!poll.value) return;
    const { status, data } = await api(`/api/poll/${poll.value.id}`);
    if (status === 200 && data.poll) poll.value = data.poll;
    if (poll.value?.closed) stopPolling();
  }, 3000);
}
function stopPolling() { if (pollTimer) clearInterval(pollTimer); pollTimer = null; }

async function loadPoll(id) {
  tab.value = 'poll';
  const { status, data } = await api(`/api/poll/${id}`);
  if (status !== 200) {
    pollMsg.value = data.error || '投票不存在或已过期'; pollMsgOk.value = false; return;
  }
  poll.value = data.poll;
  tab.value = 'poll';
  voted.value = false; myChoices.value = []; selected.value = [];
  const saved = localStorage.getItem(`poll-voted-${id}`);
  if (saved) { try { const arr = JSON.parse(saved); if (Array.isArray(arr)) { voted.value = true; myChoices.value = arr; } } catch { localStorage.removeItem(`poll-voted-${id}`); } }
  isOwner.value = Boolean(localStorage.getItem(`poll-owner-${id}`));
  await showPollLink(id);
  startPolling();
}
async function createPoll() {
  const opts = pollOptions.value.map((o) => o.trim()).filter(Boolean);
  if (!pollTitle.value.trim()) { pollMsg.value = '请填写投票标题'; pollMsgOk.value = false; return; }
  if (opts.length < 2) { pollMsg.value = '至少填写 2 个选项'; pollMsgOk.value = false; return; }
  pollBusy.value = true;
  try {
    const { status, data } = await api('/api/poll', {
      method: 'POST',
      body: JSON.stringify({ title: pollTitle.value.trim(), options: opts, multi: pollMulti.value, expiresInSec: pollTtl.value }),
    });
    if (status !== 200) { pollMsg.value = data.error || '创建失败'; pollMsgOk.value = false; return; }
    localStorage.setItem(`poll-owner-${data.id}`, data.ownerToken);
    window.history.replaceState(null, '', `/tools/lottery?poll=${data.id}`);
    pollMsg.value = '投票已创建，把链接发到群里吧'; pollMsgOk.value = true;
    await loadPoll(data.id);
  } finally { pollBusy.value = false; }
}
function toggleChoice(i) {
  if (poll.value.multi) {
    selected.value = selected.value.includes(i) ? selected.value.filter((x) => x !== i) : [...selected.value, i];
  } else {
    selected.value = [i];
  }
}
async function vote() {
  pollBusy.value = true;
  try {
    const { status, data } = await api(`/api/poll/${poll.value.id}/vote`, {
      method: 'POST',
      body: JSON.stringify({ choices: selected.value, voterToken: voterTokenFor(poll.value.id) }),
    });
    if (data.poll) poll.value = data.poll;
    if (status === 200) {
      voted.value = true;
      myChoices.value = [...selected.value];
      localStorage.setItem(`poll-voted-${poll.value.id}`, JSON.stringify(myChoices.value));
      pollMsg.value = '投票成功'; pollMsgOk.value = true;
    } else {
      if (status === 409 && data.error?.includes('投过')) {
        voted.value = true;
        localStorage.setItem(`poll-voted-${poll.value.id}`, JSON.stringify(myChoices.value));
      }
      pollMsg.value = data.error || '投票失败'; pollMsgOk.value = false;
    }
  } finally { pollBusy.value = false; }
}
async function closePoll() {
  const token = localStorage.getItem(`poll-owner-${poll.value.id}`) || '';
  const { status, data } = await api(`/api/poll/${poll.value.id}/close`, {
    method: 'POST', headers: { 'x-owner-token': token }, body: '{}',
  });
  if (status === 200) { poll.value = data.poll; pollMsg.value = '投票已关闭'; pollMsgOk.value = true; stopPolling(); }
  else { pollMsg.value = data.error || '关闭失败'; pollMsgOk.value = false; }
}
async function copyPollLink() {
  const ok = await copyText(pollLink.value);
  pollMsg.value = ok ? '投票链接已复制' : `复制失败，链接：${pollLink.value}`;
  pollMsgOk.value = ok;
}
function newPoll() {
  stopPolling();
  poll.value = null; selected.value = []; myChoices.value = []; voted.value = false;
  pollLink.value = ''; pollQr.value = ''; pollMsg.value = ''; isOwner.value = false; pollBusy.value = false;
  pollTitle.value = ''; pollOptions.value = ['', '']; pollMulti.value = false; pollTtl.value = 86400;
  window.history.replaceState(null, '', '/tools/lottery');
}

watch(tab, (t) => { if (t !== 'poll') stopPolling(); else if (poll.value && !poll.value.closed) startPolling(); });

onMounted(() => {
  const hash = location.hash.match(/wheel=([A-Za-z0-9_-]+)/);
  if (hash) {
    const decoded = decodeShare(hash[1]);
    if (decoded) options.value = decoded;
  }
  const pollId = new URLSearchParams(location.search).get('poll');
  if (pollId) loadPoll(pollId);
});
onBeforeUnmount(() => {
  stopPolling();
  if (spinRaf) cancelAnimationFrame(spinRaf);
  if (spinTimer) clearTimeout(spinTimer);
  if (tickTimer) clearInterval(tickTimer);
});
</script>
