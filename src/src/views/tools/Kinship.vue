<template>
  <div class="theme-page max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="亲戚关系计算器" />
    <div class="liquid-glass p-5 sm:p-6 space-y-5">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconUsers class="w-4 h-4 text-ios-blue" /> 过年必备 · 防社死
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">亲戚关系计算器</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">依次点选关系链，算出应该怎么称呼对方。</p>
      </div>

      <div class="rounded-[18px] liquid-glass-inset p-5 text-center space-y-2">
        <p class="text-[0.9375rem] text-zinc-300 break-all">{{ chainText || '我' }}</p>
        <p class="text-[0.8125rem] text-zinc-500">应该称呼为</p>
        <p class="text-3xl font-bold text-white">{{ result }}</p>
        <p v-if="note" class="text-[0.8125rem] text-zinc-500">{{ note }}</p>
        <button v-if="chain.length" type="button" @click="copyResult"
          class="px-4 py-2.5 rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-200 hover:text-white transition">
          {{ copied === 'ok' ? '已复制' : copied === 'fail' ? '复制失败，请手动复制' : '复制结果' }}
        </button>
      </div>

      <div class="grid grid-cols-5 gap-2">
        <button v-for="r in relations" :key="r" type="button" @click="add(r)"
          class="py-3 rounded-[16px] liquid-glass-inset text-[0.9375rem] font-medium text-zinc-100 active:bg-ios-blue active:text-white active:scale-[0.96] transition">
          {{ r }}
        </button>
      </div>

      <p v-if="chainHint" class="text-[0.8125rem] text-ios-red text-center">{{ chainHint }}</p>
      <div class="flex gap-2">
        <button type="button" :disabled="!chain.length" @click="chain.pop(); chainHint = ''"
          class="flex-1 py-3 rounded-[16px] liquid-glass-inset text-zinc-200 disabled:opacity-40 transition">退一步</button>
        <button type="button" :disabled="!chain.length" @click="chain = []; chainHint = ''"
          class="flex-1 py-3 rounded-[16px] bg-ios-red/20 text-ios-red disabled:opacity-40 transition">清空重来</button>
      </div>
      <p class="text-[0.8125rem] text-zinc-500">例：妈妈 → 哥哥 → 女儿 = 表姐/表妹；妈妈 → 妻子 = 另一个妈妈。链可以点很长，试试爷爷的爷爷的爷爷。</p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';
import { copyText } from '../../lib/clipboard-copy';
import { IconUsers } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';

const relations = ['爸爸', '妈妈', '哥哥', '弟弟', '姐姐', '妹妹', '丈夫', '妻子', '儿子', '女儿'];
const chain = ref([]);
const chainHint = ref('');
const copied = ref('');
let copyTimer;
function add(r) {
  if (chain.value.length >= 12) {
    chainHint.value = '关系链已满 12 步，再长就超出称呼体系了，退一步或清空重来。';
    return;
  }
  chainHint.value = '';
  chain.value.push(r);
}
async function copyResult() {
  copied.value = (await copyText(`${chainText.value} = ${result.value}`)) ? 'ok' : 'fail';
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => { copied.value = ''; }, 1500);
}
const chainText = computed(() => chain.value.length ? `我的${chain.value.join('的')}` : '');

// 称呼转移表：当前称呼 + 下一层关系 -> 新称呼
const T = {
  '我': { 爸爸: '爸爸', 妈妈: '妈妈', 哥哥: '哥哥', 弟弟: '弟弟', 姐姐: '姐姐', 妹妹: '妹妹', 丈夫: '丈夫', 妻子: '妻子', 儿子: '儿子', 女儿: '女儿' },
  '爸爸': { 爸爸: '爷爷', 妈妈: '奶奶', 哥哥: '伯伯', 弟弟: '叔叔', 姐姐: '姑姑', 妹妹: '姑姑', 妻子: '妈妈', 儿子: '兄弟', 女儿: '姐妹' },
  '妈妈': { 爸爸: '外公', 妈妈: '外婆', 哥哥: '舅舅', 弟弟: '舅舅', 姐姐: '姨妈', 妹妹: '姨妈', 丈夫: '爸爸', 儿子: '兄弟', 女儿: '姐妹' },
  '爷爷': { 妻子: '奶奶', 儿子: '爸爸/伯伯/叔叔', 女儿: '姑姑', 爸爸: '太爷爷', 妈妈: '太奶奶' },
  '奶奶': { 丈夫: '爷爷', 儿子: '爸爸/伯伯/叔叔', 女儿: '姑姑' },
  '外公': { 妻子: '外婆', 儿子: '舅舅', 女儿: '妈妈/姨妈' },
  '外婆': { 丈夫: '外公', 儿子: '舅舅', 女儿: '妈妈/姨妈' },
  '伯伯': { 妻子: '伯母', 儿子: '堂哥/堂弟', 女儿: '堂姐/堂妹', 爸爸: '爷爷', 妈妈: '奶奶' },
  '叔叔': { 妻子: '婶婶', 儿子: '堂哥/堂弟', 女儿: '堂姐/堂妹', 爸爸: '爷爷', 妈妈: '奶奶' },
  '姑姑': { 丈夫: '姑父', 儿子: '表哥/表弟', 女儿: '表姐/表妹', 爸爸: '爷爷', 妈妈: '奶奶' },
  '舅舅': { 妻子: '舅妈', 儿子: '表哥/表弟', 女儿: '表姐/表妹', 爸爸: '外公', 妈妈: '外婆' },
  '姨妈': { 丈夫: '姨父', 儿子: '表哥/表弟', 女儿: '表姐/表妹', 爸爸: '外公', 妈妈: '外婆' },
  '哥哥': { 妻子: '嫂子', 儿子: '侄子', 女儿: '侄女', 爸爸: '爸爸', 妈妈: '妈妈' },
  '弟弟': { 妻子: '弟妹', 儿子: '侄子', 女儿: '侄女', 爸爸: '爸爸', 妈妈: '妈妈' },
  '姐姐': { 丈夫: '姐夫', 儿子: '外甥', 女儿: '外甥女', 爸爸: '爸爸', 妈妈: '妈妈' },
  '妹妹': { 丈夫: '妹夫', 儿子: '外甥', 女儿: '外甥女', 爸爸: '爸爸', 妈妈: '妈妈' },
  '丈夫': { 爸爸: '公公', 妈妈: '婆婆', 哥哥: '大伯子', 弟弟: '小叔子', 姐姐: '大姑子', 妹妹: '小姑子', 儿子: '儿子', 女儿: '女儿' },
  '妻子': { 爸爸: '岳父', 妈妈: '岳母', 哥哥: '大舅子', 弟弟: '小舅子', 姐姐: '大姨子', 妹妹: '小姨子', 儿子: '儿子', 女儿: '女儿' },
  '儿子': { 妻子: '儿媳', 儿子: '孙子', 女儿: '孙女' },
  '女儿': { 丈夫: '女婿', 儿子: '外孙', 女儿: '外孙女' },
  '孙子': { 儿子: '曾孙', 女儿: '曾孙女' },
  '孙女': { 儿子: '曾外孙', 女儿: '曾外孙女' },
  '侄子': { 儿子: '侄孙', 女儿: '侄孙女' },
  '侄女': { 儿子: '侄外孙', 女儿: '侄外孙女' },
  '外甥': { 儿子: '外甥孙', 女儿: '外甥孙女' },
  '外甥女': { 儿子: '外甥外孙', 女儿: '外甥外孙女' },
  '兄弟': { 爸爸: '爸爸', 妈妈: '妈妈', 哥哥: '哥哥', 弟弟: '弟弟', 姐姐: '姐姐', 妹妹: '妹妹', 妻子: '嫂子/弟妹', 丈夫: '哥夫/弟夫', 儿子: '侄子', 女儿: '侄女' },
  '姐妹': { 爸爸: '爸爸', 妈妈: '妈妈', 哥哥: '哥哥', 弟弟: '弟弟', 姐姐: '姐姐', 妹妹: '妹妹', 丈夫: '姐夫/妹夫', 妻子: '姐妻/妹妻', 儿子: '外甥', 女儿: '外甥女' },
  '嫂子': { 儿子: '侄子', 女儿: '侄女', 丈夫: '哥哥' },
  '弟妹': { 儿子: '侄子', 女儿: '侄女', 丈夫: '弟弟' },
  '姐夫': { 儿子: '外甥', 女儿: '外甥女', 妻子: '姐姐' },
  '妹夫': { 儿子: '外甥', 女儿: '外甥女', 妻子: '妹妹' },
  '儿媳': { 儿子: '孙子', 女儿: '孙女', 丈夫: '儿子' },
  '女婿': { 儿子: '外孙', 女儿: '外孙女', 妻子: '女儿' },
  '伯母': { 儿子: '堂哥/堂弟', 女儿: '堂姐/堂妹', 丈夫: '伯伯' },
  '婶婶': { 儿子: '堂哥/堂弟', 女儿: '堂姐/堂妹', 丈夫: '叔叔' },
  '姑父': { 儿子: '表哥/表弟', 女儿: '表姐/表妹', 妻子: '姑姑' },
  '舅妈': { 儿子: '表哥/表弟', 女儿: '表姐/表妹', 丈夫: '舅舅' },
  '姨父': { 儿子: '表哥/表弟', 女儿: '表姐/表妹', 妻子: '姨妈' },
  '公公': { 妻子: '婆婆', 儿子: '丈夫/大伯子/小叔子', 女儿: '大姑子/小姑子' },
  '婆婆': { 丈夫: '公公', 儿子: '丈夫/大伯子/小叔子', 女儿: '大姑子/小姑子' },
  '岳父': { 妻子: '岳母', 儿子: '大舅子/小舅子', 女儿: '妻子/大姨子/小姨子' },
  '岳母': { 丈夫: '岳父', 儿子: '大舅子/小舅子', 女儿: '妻子/大姨子/小姨子' },
  '太爷爷': { 妻子: '太奶奶', 儿子: '爷爷/伯祖父/叔祖父', 女儿: '姑祖母' },
  '太奶奶': { 丈夫: '太爷爷', 儿子: '爷爷/伯祖父/叔祖父', 女儿: '姑祖母' },
  '太外公': { 妻子: '太外婆', 儿子: '舅姥爷', 女儿: '外婆/姨姥姥' },
  '太外婆': { 丈夫: '太外公', 儿子: '舅姥爷', 女儿: '外婆/姨姥姥' },
  '曾外祖父': { 妻子: '曾外祖母', 儿子: '舅祖父', 女儿: '奶奶/姨祖母' },
  '曾外祖母': { 丈夫: '曾外祖父', 儿子: '舅祖父', 女儿: '奶奶/姨祖母' },
};

// 配偶称呼（含同性配偶趣味叫法）
const SPOUSE = {
  '爸爸': { 妻子: '妈妈', 丈夫: '爸爸（另一个爸爸，双倍父爱）' },
  '妈妈': { 丈夫: '爸爸', 妻子: '妈妈（另一个妈妈，双倍母爱）' },
  '爷爷': { 妻子: '奶奶', 丈夫: '爷爷（另一个爷爷）' },
  '奶奶': { 丈夫: '爷爷', 妻子: '奶奶（另一个奶奶）' },
  '外公': { 妻子: '外婆', 丈夫: '外公（另一个外公）' },
  '外婆': { 丈夫: '外公', 妻子: '外婆（另一个外婆）' },
  '伯伯': { 妻子: '伯母', 丈夫: '伯伯（另一个伯伯）' },
  '叔叔': { 妻子: '婶婶', 丈夫: '叔叔（另一个叔叔）' },
  '姑姑': { 丈夫: '姑父', 妻子: '姑姑（另一个姑姑）' },
  '舅舅': { 妻子: '舅妈', 丈夫: '舅舅（另一个舅舅）' },
  '姨妈': { 丈夫: '姨父', 妻子: '姨妈（另一个姨妈）' },
  '哥哥': { 妻子: '嫂子', 丈夫: '哥夫' },
  '弟弟': { 妻子: '弟妹', 丈夫: '弟夫' },
  '姐姐': { 丈夫: '姐夫', 妻子: '姐妻' },
  '妹妹': { 丈夫: '妹夫', 妻子: '妹妻' },
  '儿子': { 妻子: '儿媳', 丈夫: '儿婿' },
  '女儿': { 丈夫: '女婿', 妻子: '女媳' },
  '丈夫': { 妻子: '我', 丈夫: '丈夫（另一个丈夫）' },
  '妻子': { 丈夫: '我', 妻子: '妻子（另一个妻子）' },
  '孙子': { 妻子: '孙媳', 丈夫: '孙婿' },
  '孙女': { 丈夫: '孙女婿', 妻子: '孙女媳' },
  '侄子': { 妻子: '侄媳', 丈夫: '侄婿' },
  '侄女': { 丈夫: '侄女婿', 妻子: '侄女媳' },
  '外甥': { 妻子: '外甥媳', 丈夫: '外甥婿' },
  '外甥女': { 丈夫: '外甥女婿', 妻子: '外甥女媳' },
  '大伯子': { 妻子: '大嫂', 丈夫: '大伯子（另一个大伯子）' },
  '小叔子': { 妻子: '小婶', 丈夫: '小叔子（另一个小叔子）' },
  '大姑子': { 丈夫: '大姑夫', 妻子: '大姑子（另一个大姑子）' },
  '小姑子': { 丈夫: '小姑夫', 妻子: '小姑子（另一个小姑子）' },
  '大舅子': { 妻子: '大舅嫂', 丈夫: '大舅子（另一个大舅子）' },
  '小舅子': { 妻子: '小舅妹', 丈夫: '小舅子（另一个小舅子）' },
  '大姨子': { 丈夫: '大姨夫', 妻子: '大姨子（另一个大姨子）' },
  '小姨子': { 丈夫: '小姨夫', 妻子: '小姨子（另一个小姨子）' },
  '哥夫': { 妻子: '哥哥', 丈夫: '哥夫（另一个哥夫）' },
  '弟夫': { 妻子: '弟弟', 丈夫: '弟夫（另一个弟夫）' },
  '姐妻': { 丈夫: '姐姐', 妻子: '姐妻（另一个姐妻）' },
  '妹妻': { 丈夫: '妹妹', 妻子: '妹妻（另一个妹妻）' },
  '儿婿': { 妻子: '儿子', 丈夫: '儿婿（另一个儿婿）' },
  '女媳': { 丈夫: '女儿', 妻子: '女媳（另一个女媳）' },
};

// 通用推导：表格查不到时按构词规则拼
function derive(cur, r) {
  if (cur.includes('/') && !cur.includes('（')) {
    const parts = cur.split('/').map((part) => T[part]?.[r] || derive(part, r));
    if (parts.some((part) => part.includes('的'))) return `${cur}的${r}`;
    return [...new Set(parts.flatMap((part) => part.split('/')))].join('/');
  }
  const baseTitle = cur.replace(/（.*）$/, '');
  if (baseTitle !== cur) return T[baseTitle]?.[r] || derive(baseTitle, r);
  // 祖辈通用：伯祖父/叔祖父/姑祖母/舅祖父/姨祖母/舅姥爷/姨姥姥
  if (/(祖父|祖母|姥爷|姥姥)$/.test(cur)) {
    if (r === '丈夫' || r === '妻子') {
      const swap = { 祖父: '祖母', 祖母: '祖父', 姥爷: '姥姥', 姥姥: '姥爷' };
      const suffix = cur.slice(-2);
      const isFemaleTitle = suffix === '祖母' || suffix === '姥姥';
      if ((r === '妻子') === isFemaleTitle) return `${cur}（另一个${cur}）`;
      return cur.slice(0, -2) + swap[suffix];
    }
    if (r === '爸爸' || r === '妈妈') return r === '爸爸' ? '太爷爷/太外公' : '太奶奶/太外婆';
    if (['哥哥', '弟弟', '姐姐', '妹妹'].includes(r)) return cur;
    if (r === '儿子' || r === '女儿') return '祖辈的子女（伯伯/叔叔/姑姑/舅舅/姨妈辈）';
  }
  if (/^太(爷爷|奶奶|外公|外婆)$/.test(cur) && (r === '丈夫' || r === '妻子')) {
    const isFemaleTitle = /奶奶|外婆/.test(cur);
    if ((r === '妻子') === isFemaleTitle) return `${cur}（另一个${cur}）`;
    return { 太爷爷: '太奶奶', 太奶奶: '太爷爷', 太外公: '太外婆', 太外婆: '太外公' }[cur];
  }
  // 配偶
  if (r === '丈夫' || r === '妻子') {
    if (SPOUSE[cur]?.[r]) return SPOUSE[cur][r];
    const base = cur.replace(/（.*）$/, '');
    if (SPOUSE[base]?.[r]) return SPOUSE[base][r];
    // 堂哥的妻子=堂嫂，表姐的丈夫=表姐夫……
    const m = cur.match(/^(堂|表)(哥|弟|姐|妹)/);
    if (m) {
      if (r === '妻子') return `${m[1]}${m[2] === '哥' ? '嫂' : m[2] === '弟' ? '弟妹' : m[2] + '妻'}`;
      return `${m[1]}${m[2] === '姐' ? '姐夫' : m[2] === '妹' ? '妹夫' : m[2] + '夫'}`;
    }
    return `${cur}的${r}`;
  }
  // 父母辈往上：太爷爷、太太爷爷、高祖父……
  if (r === '爸爸' || r === '妈妈') {
    const male = r === '爸爸';
    if (cur === '奶奶') return male ? '曾外祖父' : '曾外祖母';
    if (cur === '爷爷') return male ? '太爷爷' : '太奶奶';
    if (cur === '外公' || cur === '外婆') return male ? '太外公' : '太外婆';
    if (/^太+/.test(cur)) return `太${cur.replace(/奶奶|外婆/g, male ? '爷爷' : '奶奶')}`;
    if (cur === '伯伯' || cur === '叔叔' || cur === '姑姑') return male ? '爷爷' : '奶奶';
    if (cur === '舅舅' || cur === '姨妈') return male ? '外公' : '外婆';
    if (/^堂/.test(cur)) return male ? '伯伯/叔叔' : '伯母/婶婶';
    if (/^表/.test(cur)) return male ? '舅舅/姑父/姨父' : '姑姑/舅妈/姨妈';
    if (cur === '哥哥' || cur === '弟弟' || cur === '姐姐' || cur === '妹妹') return male ? '爸爸' : '妈妈';
    if (cur === '丈夫') return male ? '公公' : '婆婆';
    if (cur === '妻子') return male ? '岳父' : '岳母';
    if (cur === '儿子' || cur === '女儿') return '我/配偶';
    if (cur === '侄子' || cur === '侄女') return male ? '哥哥/弟弟' : '嫂子/弟妹';
    if (cur === '外甥' || cur === '外甥女') return male ? '姐夫/妹夫' : '姐姐/妹妹';
    if (cur === '孙子' || cur === '孙女') return male ? '儿子' : '儿媳';
    if (cur === '外孙' || cur === '外孙女') return male ? '女婿' : '女儿';
    if (/^堂(侄|侄女)$/.test(cur)) return male ? '堂哥/堂弟' : '堂嫂/堂弟妹';
    if (/^表(侄|侄女)$/.test(cur)) return male ? '表哥/表弟' : '表嫂/表弟妹';
    if (/^表(外甥|外甥女)$/.test(cur)) return male ? '表姐夫/表妹夫' : '表姐/表妹';
    // 亲家只指子女配偶的父母；嫂子/姐夫/伯母等人的父母没有专称，走描述式兜底
    if (cur === '儿媳' || cur === '女婿') {
      return male ? '亲家公' : '亲家母';
    }
    if (cur === '丈夫') return male ? '公公' : '婆婆';
    if (cur === '妻子') return male ? '岳父' : '岳母';
    return `${cur}的${r}`;
  }
  // 子女辈往下
  if (r === '儿子' || r === '女儿') {
    const male = r === '儿子';
    if (cur.startsWith('爸爸/')) return male ? '兄弟/堂兄弟' : '姐妹/堂姐妹';
    if (cur.startsWith('妈妈/')) return male ? '兄弟/表兄弟' : '姐妹/表姐妹';
    const cousin = cur.match(/^(堂|表)(哥|弟|姐|妹)/);
    if (cousin) {
      const [, prefix, sib] = cousin;
      if (prefix === '堂') return male ? '堂侄' : '堂侄女';
      return (sib === '哥' || sib === '弟') ? (male ? '表侄' : '表侄女') : (male ? '表外甥' : '表外甥女');
    }
    if (cur === '孙子') return male ? '曾孙' : '曾孙女';
    if (cur === '孙女') return male ? '曾外孙' : '曾外孙女';
    if (/^曾/.test(cur)) return `玄${'外'.repeat((cur.match(/外/g) || []).length + (cur.endsWith('女') ? 1 : 0))}孙${male ? '' : '女'}`;
    if (/^玄/.test(cur)) return `来${'外'.repeat((cur.match(/外/g) || []).length + (cur.endsWith('女') ? 1 : 0))}孙${male ? '' : '女'}`;
    if (cur === '侄子') return male ? '侄孙' : '侄孙女';
    if (cur === '侄女') return male ? '侄外孙' : '侄外孙女';
    if (cur === '外甥') return male ? '外甥孙' : '外甥孙女';
    if (cur === '外甥女') return male ? '外甥外孙' : '外甥外孙女';
    if (cur === '外孙') return male ? '曾外孙' : '曾外孙女';
    if (cur === '外孙女') return male ? '曾外外孙' : '曾外外孙女';
    if (/^(太|高祖)/.test(cur)) return '祖辈的子女（太绕了）';
    return `${cur}的${r}`;
  }
  // 兄弟姐妹：堂表之间互转
  if (['哥哥', '弟弟', '姐姐', '妹妹'].includes(r)) {
    const male = r === '哥哥' || r === '弟弟';
    if (cur === '爷爷' || cur === '奶奶') {
      if (cur === '爷爷') return r === '哥哥' ? '伯祖父' : r === '弟弟' ? '叔祖父' : '姑祖母';
      return male ? '舅祖父' : '姨祖母';
    }
    if (cur === '外公' || cur === '外婆') return male ? '舅姥爷' : '姨姥姥';
    if (cur === '爸爸') return r === '哥哥' ? '伯伯' : r === '弟弟' ? '叔叔' : '姑姑';
    if (cur === '妈妈') return male ? '舅舅' : '姨妈';
    if (['伯伯', '叔叔', '姑姑'].includes(cur)) return male ? '爸爸/伯伯/叔叔' : '姑姑';
    if (['舅舅', '姨妈'].includes(cur)) return male ? '舅舅' : '妈妈/姨妈';
    if (/^太/.test(cur)) return male ? '太爷爷/太外公辈' : '太奶奶/太外婆辈';
    const descendantPairs = [['孙子', '孙女'], ['外孙', '外孙女'], ['侄子', '侄女'], ['外甥', '外甥女'], ['堂侄', '堂侄女'], ['表侄', '表侄女'], ['表外甥', '表外甥女'], ['侄孙', '侄孙女'], ['外甥孙', '外甥孙女'], ['曾孙', '曾孙女'], ['曾外孙', '曾外孙女']];
    const descendantPair = descendantPairs.find((pair) => pair.includes(cur));
    if (descendantPair) return male ? descendantPair[0] : descendantPair[1];
    const cousin = cur.match(/^(堂|表)(哥|弟|姐|妹)/);
    if (cousin) return `${cousin[1]}${r[0]}`;
    if (['哥哥', '弟弟', '姐姐', '妹妹'].includes(cur)) return r;
    if (cur === '儿子' || cur === '女儿') return maleChild(r);
    return `${cur}的${r}`;
  }
  return `${cur}的${r}`;
}
function maleChild(r) {
  return { 哥哥: '儿子', 弟弟: '儿子', 姐姐: '女儿', 妹妹: '女儿' }[r];
}

const computedResult = computed(() => {
  let cur = '我';
  for (const r of chain.value) {
    const next = T[cur]?.[r] || derive(cur, r);
    cur = next;
  }
  let note = '';
  if (cur.includes('双倍')) {
    note = '爱不分性别，称呼也不用分 🏳️‍🌈';
  } else if (cur.includes('/')) {
    const parts = cur.split('/');
    const identityTitles = ['我', '配偶', '爸爸', '妈妈', '丈夫', '妻子'];
    if (parts.some((x) => identityTitles.includes(x))) {
      note = '具体是哪一位取决于链中那位亲属的身份（如爸爸还是伯伯、我还是配偶），链里没给出这个信息';
    } else if (parts.every((x) => /(哥|弟|姐|妹|嫂|夫|妻)$/.test(x.replace(/（.*）$/, '')))) {
      note = '具体叫法取决于对方年龄比你大还是小';
    } else {
      note = '具体叫法取决于链中亲属的身份与年龄，链里没给出足够信息';
    }
  }
  return { title: cur, note };
});
const result = computed(() => computedResult.value.title);
const note = computed(() => computedResult.value.note);
</script>
