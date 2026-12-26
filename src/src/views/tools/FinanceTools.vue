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
            <input v-model.number="loanWan" type="number" inputmode="decimal" min="0" class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white outline-none" />
          </div>
          <div>
            <label class="block text-[0.8125rem] text-zinc-400 mb-1.5">年利率（%，参考值，以银行/LPR 为准）</label>
            <input v-model.number="rate" type="number" inputmode="decimal" step="0.01" min="0" max="100" class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white outline-none" />
          </div>
          <div>
            <label class="block text-[0.8125rem] text-zinc-400 mb-1.5">贷款年限（1–30 年，可自定义）</label>
            <input v-model.number="years" type="number" inputmode="numeric" min="1" max="30" step="1" list="loan-years" class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white outline-none" />
            <datalist id="loan-years"><option v-for="y in [5, 10, 15, 20, 25, 30]" :key="y" :value="y" /></datalist>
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
        <p v-if="mortgageError" class="text-[0.875rem] text-ios-red">{{ mortgageError }}</p>

        <div class="rounded-[16px] liquid-glass-inset p-4 space-y-3">
          <label class="flex items-center gap-2 py-1.5 text-[0.875rem] text-zinc-200 cursor-pointer select-none">
            <input type="checkbox" v-model="prepayEnabled" class="w-4 h-4 accent-[#007AFF]" /> 提前还款测算
          </label>
          <div v-if="prepayEnabled" class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-[0.8125rem] text-zinc-400 mb-1.5">提前还款金额（万元）</label>
              <input v-model.number="prepayWan" type="number" inputmode="decimal" min="0" class="w-full px-3 py-2.5 rounded-[14px] liquid-glass-inset text-white outline-none" />
            </div>
            <div>
              <label class="block text-[0.8125rem] text-zinc-400 mb-1.5">在第几年末还</label>
              <input v-model.number="prepayYear" type="number" inputmode="numeric" min="1" step="1" class="w-full px-3 py-2.5 rounded-[14px] liquid-glass-inset text-white outline-none" />
            </div>
            <div class="col-span-2">
              <label class="block text-[0.8125rem] text-zinc-400 mb-1.5">提前还款方式</label>
              <select v-model="prepayMode" class="w-full px-3 py-2.5 rounded-[14px] liquid-glass-inset text-white outline-none">
                <option value="shorten">月供不变，缩短年限</option>
                <option value="reduce">年限不变，减少月供</option>
              </select>
            </div>
          </div>
          <p v-if="prepayEnabled && prepayError" class="text-[0.875rem] text-ios-red">{{ prepayError }}</p>
          <dl v-if="prepayEnabled && prepay" class="space-y-2 text-[0.9375rem]">
            <div class="flex justify-between"><dt class="text-zinc-500">节省利息</dt><dd class="font-semibold text-ios-green">{{ fmt(prepay.savedInterest) }} 元</dd></div>
            <div v-if="prepayMode === 'shorten'" class="flex justify-between"><dt class="text-zinc-500">提前结清</dt><dd class="text-zinc-200">{{ prepay.monthsSaved }} 个月（共还 {{ prepay.totalMonths }} 期）</dd></div>
            <div v-else-if="prepay.cleared" class="flex justify-between"><dt class="text-zinc-500">之后每月还款</dt><dd class="text-zinc-200">已一次结清，无需再还</dd></div>
            <div v-else class="flex justify-between"><dt class="text-zinc-500">之后每月还款</dt><dd class="text-zinc-200">{{ fmt(prepay.newMonthly) }} 元</dd></div>
            <div class="flex justify-between"><dt class="text-zinc-500">新总利息</dt><dd class="text-zinc-200">{{ fmt(prepay.newInterest) }} 元</dd></div>
          </dl>
        </div>

        <div v-if="schedule.length">
          <button type="button" @click="showSchedule = !showSchedule" class="py-2 text-[0.875rem] text-ios-blue">
            {{ showSchedule ? '收起还款计划表' : '展开还款计划表（按年汇总）' }}
          </button>
          <div v-if="showSchedule" class="mt-2 overflow-x-auto rounded-[14px] liquid-glass-inset">
            <table class="w-full text-[0.8125rem] text-zinc-200">
              <thead><tr class="text-zinc-500">
                <th class="px-3 py-2 text-left font-medium">年份</th><th class="px-3 py-2 text-right font-medium">年还款</th>
                <th class="px-3 py-2 text-right font-medium">其中本金</th><th class="px-3 py-2 text-right font-medium">其中利息</th>
                <th class="px-3 py-2 text-right font-medium">年末剩余本金</th>
              </tr></thead>
              <tbody>
                <tr v-for="row in schedule" :key="row.year" class="border-t border-white/5">
                  <td class="px-3 py-2">第 {{ row.year }} 年</td>
                  <td class="px-3 py-2 text-right">{{ fmt(row.payment) }}</td>
                  <td class="px-3 py-2 text-right">{{ fmt(row.principal) }}</td>
                  <td class="px-3 py-2 text-right">{{ fmt(row.interest) }}</td>
                  <td class="px-3 py-2 text-right">{{ fmt(row.balance) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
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
            <input v-model.number="salary" type="number" inputmode="decimal" min="0" class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white outline-none" />
          </div>
          <div>
            <label class="block text-[0.8125rem] text-zinc-400 mb-1.5">五险一金（元/月）</label>
            <input v-model.number="insurance" type="number" inputmode="decimal" min="0" class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white outline-none" />
          </div>
          <div class="col-span-2">
            <label class="block text-[0.8125rem] text-zinc-400 mb-1.5">专项附加扣除（元/月）</label>
            <input v-model.number="special" type="number" inputmode="decimal" min="0" class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white outline-none" />
            <p class="mt-1.5 text-[0.75rem] text-zinc-500 leading-relaxed">标准额度参考：子女教育 2000 元/孩、住房贷款利息 1000 元、住房租金 800–1500 元（按城市）、赡养老人 3000 元（独生子女）、继续教育 400 元、大病医疗据实（年累计超 15000 元部分限额内）。多项可叠加填总数。</p>
          </div>
          <div class="col-span-2">
            <label class="block text-[0.8125rem] text-zinc-400 mb-1.5">年终奖（元，可选，填了对比两种计税方式）</label>
            <input v-model.number="bonus" type="number" inputmode="decimal" min="0" class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white outline-none" />
          </div>
        </div>
        <dl v-if="tax" class="rounded-[16px] liquid-glass-inset p-4 space-y-2 text-[0.9375rem]">
          <div class="flex justify-between"><dt class="text-zinc-500">应纳税所得额（月）</dt><dd class="text-zinc-200">{{ fmt(tax.taxableMonthly) }} 元</dd></div>
          <div class="flex justify-between"><dt class="text-zinc-500">适用税率</dt><dd class="text-zinc-200">{{ tax.rateText }}</dd></div>
          <div class="flex justify-between"><dt class="text-zinc-500">全年个税</dt><dd class="text-zinc-200">{{ fmt(tax.yearTax) }} 元</dd></div>
          <div class="flex justify-between"><dt class="text-zinc-500">平均每月个税</dt><dd class="font-semibold text-white">{{ fmt(tax.monthTax) }} 元</dd></div>
          <div class="flex justify-between"><dt class="text-zinc-500">税后月薪（约）</dt><dd class="font-semibold text-ios-green">{{ fmt(tax.afterTax) }} 元</dd></div>
        </dl>
        <p v-if="taxError" class="text-[0.875rem] text-ios-red">{{ taxError }}</p>
        <dl v-if="bonusCompare" class="rounded-[16px] liquid-glass-inset p-4 space-y-2 text-[0.9375rem]">
          <div class="flex justify-between"><dt class="text-zinc-500">年终奖单独计税</dt><dd class="text-zinc-200">{{ fmt(bonusCompare.separateTax) }} 元（{{ bonusCompare.separateRateText }}）</dd></div>
          <div class="flex justify-between"><dt class="text-zinc-500">年终奖并入综合所得</dt><dd class="text-zinc-200">{{ fmt(bonusCompare.combinedTax) }} 元</dd></div>
          <div class="flex justify-between"><dt class="text-zinc-500">更优选择</dt><dd class="font-semibold text-ios-green">{{ bonusCompare.recommendation }}</dd></div>
        </dl>
        <p class="text-[0.75rem] text-zinc-500">按全年累计预扣法估算：起征点 5000 元/月，七级超额累进；平均每月个税为全年均摊，累计预扣实际年初少、年末多。年终奖单独计税政策延续至 2027 年底。实际以单位申报为准。</p>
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
const prepayEnabled = ref(false);
const prepayWan = ref(20);
const prepayYear = ref(5);
const prepayMode = ref('shorten');
const showSchedule = ref(false);

// __PURE_START__
// 逐月模拟：返回每月 {payment, principal, interest, balance}
function simulateLoan({ principal, months, monthlyRate, method: m, prepayAtMonth = 0, prepayAmount = 0, prepayMode: pm = 'shorten' }) {
  const r = monthlyRate;
  const rows = [];
  let balance = principal;
  let remaining = months;
  let monthlyPayment = 0; // 等额本息月供
  let principalPerMonth = 0; // 等额本金每月本金
  const calcPayment = () => {
    if (m === 'equal-payment') {
      monthlyPayment = r === 0 ? balance / remaining
        : balance * r * Math.pow(1 + r, remaining) / (Math.pow(1 + r, remaining) - 1);
    } else {
      principalPerMonth = balance / remaining;
    }
  };
  calcPayment();
  let month = 0;
  while (balance > 0.005 && month < months + 600) {
    month += 1;
    const interest = balance * r;
    let principalPaid = m === 'equal-payment' ? monthlyPayment - interest : principalPerMonth;
    if (principalPaid > balance) principalPaid = balance;
    balance -= principalPaid;
    remaining -= 1;
    rows.push({ month, payment: principalPaid + interest, principal: principalPaid, interest, balance: Math.max(0, balance) });
    if (prepayAtMonth && month === prepayAtMonth && balance > 0.005 && prepayAmount > 0) {
      const actual = Math.min(prepayAmount, balance);
      balance -= actual;
      rows[rows.length - 1].prepay = actual;
      rows[rows.length - 1].balance = Math.max(0, balance);
      if (balance <= 0.005) break;
      if (pm === 'reduce') calcPayment(); // 年限不变，按剩余期数重算月供
      // shorten：月供/本金不变，期数自然缩短
    }
    if (remaining <= 0 && balance > 0.005 && pm !== 'shorten') break;
  }
  return rows;
}
function summarizeLoan(rows, principal) {
  const interest = rows.reduce((a, x) => a + x.interest, 0);
  return {
    first: rows[0]?.payment || 0,
    last: rows[rows.length - 1]?.payment || 0,
    decrease: rows.length > 1 ? rows[0].payment - rows[1].payment : 0,
    interest, total: principal + interest, months: rows.length,
  };
}
const ANNUAL_BRACKETS = [
  [36000, 0.03, 0], [144000, 0.10, 2520], [300000, 0.20, 16920],
  [420000, 0.25, 31920], [660000, 0.30, 52920], [960000, 0.35, 85920],
  [Infinity, 0.45, 181920],
];
// 年终奖单独计税：奖金/12 对照月度税率表
const BONUS_BRACKETS = [
  [3000, 0.03, 0], [12000, 0.10, 210], [25000, 0.20, 1410],
  [35000, 0.25, 2660], [55000, 0.30, 4410], [80000, 0.35, 7160],
  [Infinity, 0.45, 15160],
];
function annualTax(taxable) {
  if (taxable <= 0) return { tax: 0, rate: 0, quick: 0 };
  const [, rateV, quick] = ANNUAL_BRACKETS.find(([l]) => taxable <= l);
  return { tax: Math.max(0, taxable * rateV - quick), rate: rateV, quick };
}
function bonusSeparateTax(bonus) {
  if (bonus <= 0) return { tax: 0, rate: 0, quick: 0 };
  const [, rateV, quick] = BONUS_BRACKETS.find(([l]) => bonus / 12 <= l);
  return { tax: Math.max(0, bonus * rateV - quick), rate: rateV, quick };
}
// __PURE_END__

const mortgageError = computed(() => {
  if (!(loanWan.value > 0) || !Number.isFinite(loanWan.value)) return '贷款金额需为大于 0 的有限数值（万元）。';
  if (rate.value === null || rate.value === '' || Number.isNaN(rate.value)) return '请填写年利率。';
  if (!Number.isFinite(rate.value) || rate.value < 0 || rate.value > 100) return '年利率需在 0–100% 之间。';
  if (!Number.isInteger(years.value) || years.value < 1 || years.value > 30) return '贷款年限需为 1–30 的整数年。';
  return '';
});
const loanParams = computed(() => ({
  principal: (loanWan.value || 0) * 10000,
  months: years.value * 12,
  monthlyRate: (rate.value || 0) / 100 / 12,
  method: method.value,
}));
const baseRows = computed(() => (mortgageError.value ? [] : simulateLoan(loanParams.value)));
const mortgage = computed(() => (mortgageError.value ? null : summarizeLoan(baseRows.value, loanParams.value.principal)));

const prepayError = computed(() => {
  if (!prepayEnabled.value || mortgageError.value) return '';
  if (!(prepayWan.value > 0)) return '提前还款金额需大于 0 万元。';
  if (!Number.isInteger(prepayYear.value) || prepayYear.value < 1) return '提前还款年份需为正整数。';
  if (prepayYear.value >= years.value) return `提前还款年份需小于贷款年限（${years.value} 年），到最后一刻还不如正常还完。`;
  const atMonth = prepayYear.value * 12;
  const balanceThen = baseRows.value[atMonth - 1]?.balance ?? 0;
  if (prepayWan.value * 10000 > balanceThen) {
    return `第 ${prepayYear.value} 年末剩余本金约 ${(balanceThen / 10000).toFixed(2)} 万元，提前还款金额不能超过它（想一次结清就填这个数）。`;
  }
  return '';
});
const prepay = computed(() => {
  if (!prepayEnabled.value || mortgageError.value || prepayError.value) return null;
  const rows = simulateLoan({
    ...loanParams.value,
    prepayAtMonth: prepayYear.value * 12,
    prepayAmount: prepayWan.value * 10000,
    prepayMode: prepayMode.value,
  });
  const sum = summarizeLoan(rows, loanParams.value.principal);
  const atMonth = prepayYear.value * 12;
  return {
    savedInterest: mortgage.value.interest - sum.interest,
    newInterest: sum.interest,
    totalMonths: rows.length,
    monthsSaved: loanParams.value.months - rows.length,
    newMonthly: rows[atMonth]?.payment || 0,
    cleared: rows.length <= atMonth,
  };
});

const schedule = computed(() => {
  const rows = (prepayEnabled.value && prepay.value)
    ? simulateLoan({ ...loanParams.value, prepayAtMonth: prepayYear.value * 12, prepayAmount: prepayWan.value * 10000, prepayMode: prepayMode.value })
    : baseRows.value;
  const byYear = [];
  for (const row of rows) {
    const y = Math.ceil(row.month / 12);
    if (!byYear[y - 1]) byYear[y - 1] = { year: y, payment: 0, principal: 0, interest: 0, balance: 0 };
    const agg = byYear[y - 1];
    agg.payment += row.payment + (row.prepay || 0);
    agg.principal += row.principal + (row.prepay || 0);
    agg.interest += row.interest;
    agg.balance = row.balance;
  }
  return byYear;
});

// 个税
const salary = ref(15000);
const insurance = ref(2000);
const special = ref(0);
const bonus = ref(0);
const taxError = computed(() => {
  if ([salary.value, insurance.value, special.value, bonus.value].some((v) => v !== '' && v !== null && !Number.isFinite(v))) return '金额需为有限数值。';
  if (salary.value < 0 || insurance.value < 0 || special.value < 0 || bonus.value < 0) return '金额不能为负数。';
  if ((insurance.value || 0) > (salary.value || 0)) return '五险一金已超过税前月薪，请核对输入。';
  return '';
});
const tax = computed(() => {
  if (taxError.value) return null;
  const taxableMonthly = Math.max(0, (salary.value || 0) - (insurance.value || 0) - (special.value || 0) - 5000);
  const { tax: yearTax, rate: rateV, quick } = annualTax(taxableMonthly * 12);
  const monthTax = yearTax / 12;
  return {
    taxableMonthly,
    rateText: taxableMonthly === 0 ? '免税' : `${rateV * 100}%（速算扣除 ${quick}）`,
    yearTax, monthTax,
    afterTax: (salary.value || 0) - (insurance.value || 0) - monthTax,
  };
});
const bonusCompare = computed(() => {
  if (taxError.value || !(bonus.value > 0)) return null;
  const separate = bonusSeparateTax(bonus.value);
  // 并入综合所得：全年应纳税所得（含未用完的扣除额度抵减）增量税额
  const annualBase = (salary.value || 0) * 12 - (insurance.value || 0) * 12 - (special.value || 0) * 12 - 60000;
  const combinedTax = annualTax(Math.max(0, annualBase + bonus.value)).tax - annualTax(Math.max(0, annualBase)).tax;
  const diff = Math.abs(separate.tax - combinedTax);
  const recommendation = diff < 0.5
    ? '两种方式税额相同'
    : separate.tax < combinedTax
      ? `单独计税更划算，少缴 ${fmt(diff)} 元`
      : `并入综合所得更划算，少缴 ${fmt(diff)} 元`;
  return {
    separateTax: separate.tax,
    separateRateText: `税率 ${separate.rate * 100}%`,
    combinedTax, recommendation,
  };
});
</script>
