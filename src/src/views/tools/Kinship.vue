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
      </div>

      <div class="grid grid-cols-5 gap-2">
        <button v-for="r in relations" :key="r" type="button" @click="add(r)"
          class="py-3 rounded-[16px] liquid-glass-inset text-[0.9375rem] font-medium text-zinc-100 hover:text-white active:scale-[0.96] transition">
          {{ r }}
        </button>
      </div>

      <div class="flex gap-2">
        <button type="button" :disabled="!chain.length" @click="chain.pop()"
          class="flex-1 py-3 rounded-[16px] liquid-glass-inset text-zinc-200 disabled:opacity-40 transition">退一步</button>
        <button type="button" :disabled="!chain.length" @click="chain = []"
          class="flex-1 py-3 rounded-[16px] bg-ios-red/20 text-ios-red disabled:opacity-40 transition">清空重来</button>
      </div>
      <p class="text-[0.8125rem] text-zinc-500">例：妈妈 → 哥哥 → 女儿 = 表姐/表妹。部分关系因年龄大小有多种叫法，会给出说明。</p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';
import { IconUsers } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';

const relations = ['爸爸', '妈妈', '哥哥', '弟弟', '姐姐', '妹妹', '丈夫', '妻子', '儿子', '女儿'];
const chain = ref([]);
function add(r) { if (chain.value.length < 8) chain.value.push(r); }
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
};

const computedResult = computed(() => {
  let cur = '我';
  for (const r of chain.value) {
    const next = T[cur]?.[r];
    if (!next) return { title: `${cur}的${r}`, note: '这条关系链比较绕，通用叫法就是按链读，或直接叫名字吧' };
    cur = next;
  }
  const note = cur.includes('/') ? '具体叫法取决于对方年龄比你大还是小' : '';
  return { title: cur, note };
});
const result = computed(() => computedResult.value.title);
const note = computed(() => computedResult.value.note);
</script>
