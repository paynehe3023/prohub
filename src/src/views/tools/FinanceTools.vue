<template>
  <div class="theme-page max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="房贷与个税计算器" />
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <section class="liquid-glass p-5 sm:p-6 space-y-4">
        <div>
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
            <IconHome class="w-4 h-4 text-ios-blue" /> 纯前端计算
          </div>
          <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">房贷计算器</h1>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-[0.8125rem] text-zinc-400 mb-1.5">贷款金额（万元）</label>
            <input v-model.number="loanWan" type="number" min="0" class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white outline-none" />
          </div>
          <div>
            <label class="block text-[0.8125rem] text-zinc-400 mb-1.5">年利率（%）</label>
            <input v-model.number="rate" type="number" step="0.01" min="0" class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white outline-none" />
          </div>
          <div>
            <label class="block text-[0.8125rem] text-zinc-400 mb-1.5">贷款年限</label>
            <select v-model.number="years" class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white outline-none">
              <option v-for="y in [5, 10, 15, 20, 25, 30]" :key="y" :value="y">{{ y }} 年</option>
            </select>
          </div>
          <div>
            <label class="block text-[0.8125rem] text-zinc-400 mb-1.5">还款方式</label>
            <select v-model="method" class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white outline-none">
              <option value="equal-payment">等额本息</option>
              <option value="equal-principal">等额本金</option>
            </select>
          </div>
        </div>
        <dl v-if="mortgage" class="rounded-[16px] liquid-glass-inset p-4 space-y-2 text-[0.9375rem]">
          <div class="flex justify-between"><dt class="text-zinc-500">{{ method === 'equal-payment' ? '每月还款' : '首月还款' }}</dt><dd class="font-semibold text-white">{{ fmt(mortgage.first) }} 元</dd></div>
          <div v-if="method === 'equal-principal'" class="flex justify-between"><dt class="text-zinc-500">末月还款</dt><dd class="text-zinc-200">{{ fmt(mortgage.last) }} 元</dd></div>
          <div v-if="method === 'equal-principal'" class="flex justify-between"><dt class="text-zinc-500">每月递减</dt><dd class="text-zinc-200">{{ fmt(mortgage.decrease) }} 元</dd></div>
          <div class="flex justify-between"><dt class="text-zinc-500">总利息</dt><dd class="text-zinc-200">{{ fmt(mortgage.interest) }} 元</dd></div>
          <div class="flex justify-between"><dt class="text-zinc-500">还款总额</dt><dd class="text-zinc-200">{{ fmt(mortgage.total) }} 元</dd></div>
        </dl>
      </section>

      <section class="liquid-glass p-5 sm:p-6 space-y-4">
        <div>
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
            <IconReceiptTax class="w-4 h-4 text-ios-blue" /> 工资薪金所得
          </div>
          <h2 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">个税计算器</h2>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-[0.8125rem] text-zinc-400 mb-1.5">税前月薪（元）</label>
            <input v-model.number="salary" type="number" min="0" class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white outline-none" />
          </div>
          <div>
            <label class="block text-[0.8125rem] text-zinc-400 mb-1.5">五险一金（元/月）</label>
            <input v-model.number="insurance" type="number" min="0" class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white outline-none" />
          </div>
          <div class="col-span-2">
            <label class="block text-[0.8125rem] text-zinc-400 mb-1.5">专项附加扣除（元/月，如子女教育/房贷/租房）</label>
            <input v-model.number="special" type="number" min="0" class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white outline-none" />
          </div>
        </div>
        <dl v-if="tax" class="rounded-[16px] liquid-glass-inset p-4 space-y-2 text-[0.9375rem]">
          <div class="flex justify-between"><dt class="text-zinc-500">应纳税所得额（月）</dt><dd class="text-zinc-200">{{ fmt(tax.taxableMonthly) }} 元</dd></div>
          <div class="flex justify-between"><dt class="text-zinc-500">适用税率</dt><dd class="text-zinc-200">{{ tax.rateText }}</dd></div>
          <div class="flex justify-between"><dt class="text-zinc-500">全年个税</dt><dd class="text-zinc-200">{{ fmt(tax.yearTax) }} 元</dd></div>
          <div class="flex justify-between"><dt class="text-zinc-500">平均每月个税</dt><dd class="font-semibold text-white">{{ fmt(tax.monthTax) }} 元</dd></div>
          <div class="flex justify-between"><dt class="text-zinc-500">税后月薪（约）</dt><dd class="font-semibold text-ios-green">{{ fmt(tax.afterTax) }} 元</dd></div>
        </dl>
        <p class="text-[0.75rem] text-zinc-500">按全年累计预扣法估算：起征点 5000 元/月，七级超额累进。实际以单位申报为准。</p>
      </section>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';
import { IconHome, IconReceiptTax } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';

const fmt = (n) => n.toLocaleString('zh-CN', { maximumFractionDigits: 2 });

// 房贷
const loanWan = ref(100);
const rate = ref(3.1);
const years = ref(30);
const method = ref('equal-payment');
const mortgage = computed(() => {
  const principal = (loanWan.value || 0) * 10000;
  const months = years.value * 12;
  const r = (rate.value || 0) / 100 / 12;
  if (principal <= 0 || months <= 0) return null;
  if (method.value === 'equal-payment') {
    const monthly = r === 0 ? principal / months
      : principal * r * Math.pow(1 + r, months) / (Math.pow(1 + r, months) - 1);
    const total = monthly * months;
    return { first: monthly, total, interest: total - principal };
  }
  const principalPerMonth = principal / months;
  const first = principalPerMonth + principal * r;
  const decrease = principalPerMonth * r;
  const last = principalPerMonth + principalPerMonth * r;
  const interest = (months + 1) * principal * r / 2;
  return { first, last, decrease, interest, total: principal + interest };
});

// 个税
const salary = ref(15000);
const insurance = ref(2000);
const special = ref(0);
const BRACKETS = [
  [36000, 0.03, 0], [144000, 0.10, 2520], [300000, 0.20, 16920],
  [420000, 0.25, 31920], [660000, 0.30, 52920], [960000, 0.35, 85920],
  [Infinity, 0.45, 181920],
];
const tax = computed(() => {
  const taxableMonthly = Math.max(0, (salary.value || 0) - (insurance.value || 0) - (special.value || 0) - 5000);
  const yearTaxable = taxableMonthly * 12;
  const [limit, rateV, quick] = BRACKETS.find(([l]) => yearTaxable <= l);
  const yearTax = Math.max(0, yearTaxable * rateV - quick);
  const monthTax = yearTax / 12;
  return {
    taxableMonthly,
    rateText: taxableMonthly === 0 ? '免税' : `${rateV * 100}%（速算扣除 ${quick}）`,
    yearTax, monthTax,
    afterTax: (salary.value || 0) - (insurance.value || 0) - monthTax,
  };
});
</script>
