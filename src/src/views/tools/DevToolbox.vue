<template>
  <div class="theme-page max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="开发小工具" />
    <div class="liquid-glass p-5 sm:p-6 space-y-4">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconCode class="w-4 h-4 text-ios-blue" /> 纯前端 · 数据不上传
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">开发小工具</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">正则测试、JWT 解析、UUID 生成、模拟数据、TOTP 动态口令、HTTP 状态码与 UA 解析。</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <button v-for="t in tabs" :key="t.key" type="button" @click="tab = t.key"
          class="px-4 py-2 rounded-full text-[0.875rem] font-medium transition-all"
          :class="tab === t.key ? 'bg-ios-blue text-white shadow-md shadow-ios-blue/20' : 'liquid-glass-inset text-zinc-300 hover:text-white'">
          {{ t.label }}
        </button>
      </div>

      <!-- 正则 -->
      <div v-if="tab === 'regex'" class="space-y-4">
        <div class="flex items-center gap-2">
          <span class="font-mono text-zinc-500">/</span>
          <input v-model="pattern" placeholder="正则表达式，如 1[3-9]\d{9}" spellcheck="false"
            class="flex-1 min-w-0 px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none font-mono text-[0.875rem]" />
          <span class="font-mono text-zinc-500">/</span>
          <input v-model="flags" placeholder="gim" spellcheck="false"
            class="w-16 px-3 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none font-mono text-center" />
        </div>
        <div class="flex flex-wrap gap-2">
          <button v-for="p in regexPresets" :key="p.label" type="button" @click="pattern = p.pattern; flags = p.flags"
            class="px-3 py-1.5 rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-300 hover:text-white transition">{{ p.label }}</button>
        </div>
        <textarea v-model="testText" rows="4" spellcheck="false" placeholder="要测试的文本"
          class="w-full px-4 py-3.5 rounded-[18px] liquid-glass-inset text-zinc-100 placeholder:text-zinc-500 outline-none resize-y font-mono text-[0.8125rem] leading-relaxed"></textarea>
        <p v-if="regexError" class="text-[0.875rem] text-ios-red">{{ regexError }}</p>
        <template v-else-if="pattern">
          <p class="text-[0.8125rem] text-zinc-400">匹配 {{ matches.length }} 处</p>
          <div class="rounded-[18px] liquid-glass-inset p-4 font-mono text-[0.8125rem] leading-relaxed text-zinc-200 whitespace-pre-wrap break-words" v-html="highlighted"></div>
          <ul v-if="matches.length" class="space-y-1.5">
            <li v-for="(m, i) in matches.slice(0, 20)" :key="i" class="rounded-[14px] liquid-glass-inset px-4 py-2 font-mono text-[0.8125rem] text-zinc-200 break-all">
              #{{ i + 1 }} {{ m[0] }}<span v-if="m.length > 1" class="text-zinc-500"> · 分组：{{ m.slice(1).map((g) => g ?? '∅').join(' | ') }}</span>
            </li>
          </ul>
        </template>
      </div>

      <!-- JWT -->
      <div v-else-if="tab === 'jwt'" class="space-y-4">
        <textarea v-model="jwtInput" rows="4" spellcheck="false" placeholder="粘贴 JWT（eyJ... 开头），纯本地解码不上传"
          class="w-full px-4 py-3.5 rounded-[18px] liquid-glass-inset text-zinc-100 placeholder:text-zinc-500 outline-none resize-y font-mono text-[0.75rem] leading-relaxed"></textarea>
        <p v-if="jwtError" class="text-[0.875rem] text-ios-red">{{ jwtError }}</p>
        <template v-else-if="jwt">
          <div v-if="jwt.expText" class="rounded-[18px] p-4" :class="jwt.expired ? 'bg-ios-red/15 border border-ios-red/30' : 'bg-ios-green/15 border border-ios-green/30'">
            <p class="text-[0.9375rem] font-semibold" :class="jwt.expired ? 'text-ios-red' : 'text-ios-green'">{{ jwt.expText }}</p>
          </div>
          <div>
            <p class="text-[0.8125rem] font-medium text-zinc-300 mb-1.5">Header</p>
            <pre class="overflow-auto rounded-[18px] liquid-glass-inset p-4 font-mono text-[0.8125rem] text-zinc-100">{{ jwt.header }}</pre>
          </div>
          <div>
            <p class="text-[0.8125rem] font-medium text-zinc-300 mb-1.5">Payload</p>
            <pre class="overflow-auto rounded-[18px] liquid-glass-inset p-4 font-mono text-[0.8125rem] text-zinc-100">{{ jwt.payload }}</pre>
          </div>
          <p class="text-[0.8125rem] text-zinc-500">只解码不验签——签名是否可信要拿密钥在服务端验证，别把生产 token 贴到不可信网站（本站纯本地处理）。</p>
        </template>
      </div>

      <!-- 模拟数据 -->
      <div v-else-if="tab === 'mock'" class="space-y-4">
        <div class="flex flex-wrap items-center gap-3">
          <label class="flex items-center gap-2 text-[0.875rem] text-zinc-300">条数
            <input v-model.number="mockCount" type="number" min="1" max="100" class="w-20 px-3 py-2 rounded-[14px] liquid-glass-inset text-white outline-none text-center" />
          </label>
          <button type="button" class="px-4 py-2 rounded-full bg-ios-blue text-white text-[0.875rem] font-medium active:scale-[0.97] transition" @click="genMock">重新生成</button>
          <button type="button" class="px-4 py-2 rounded-full liquid-glass-inset text-[0.875rem] text-zinc-200 hover:text-white transition" @click="copy(JSON.stringify(mockRows, null, 2))">{{ copied ? '已复制 JSON' : '复制 JSON' }}</button>
        </div>
        <pre class="overflow-auto rounded-[18px] liquid-glass-inset p-4 font-mono text-[0.75rem] leading-relaxed text-zinc-100 max-h-96">{{ JSON.stringify(mockRows, null, 2) }}</pre>
        <p class="text-[0.8125rem] text-zinc-500">姓名/手机号/身份证均为随机生成，仅供开发测试，身份证校验位正确但不对应真实个人。</p>
      </div>

      <!-- TOTP -->
      <div v-else-if="tab === 'totp'" class="space-y-4">
        <input v-model="totpSecret" placeholder="粘贴 Base32 密钥（开通 2FA 时那串）" spellcheck="false"
          class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none font-mono text-[0.875rem]" />
        <p v-if="totpError" class="text-[0.875rem] text-ios-red">{{ totpError }}</p>
        <div v-if="totpCode" class="rounded-[18px] liquid-glass-inset p-5 text-center">
          <p class="font-mono text-4xl font-bold tracking-[0.2em] text-white">{{ totpCode.slice(0, 3) }} {{ totpCode.slice(3) }}</p>
          <p class="mt-2 text-[0.8125rem] text-zinc-400">{{ totpLeft }} 秒后刷新</p>
          <div class="mt-3 h-1.5 rounded-full bg-white/10 overflow-hidden"><div class="h-full bg-ios-blue transition-all duration-1000" :style="{ width: (totpLeft / 30 * 100) + '%' }"></div></div>
        </div>
        <p class="text-[0.8125rem] text-zinc-500">纯本地计算，密钥不上传、不保存，刷新页面即消失。正式使用请用手机验证器 App 托管密钥。</p>
      </div>

      <!-- HTTP 状态码 / UA -->
      <div v-else-if="tab === 'http'" class="space-y-4">
        <input v-model="httpQuery" placeholder="搜状态码或关键词，如 502 / 重定向 / 未找到"
          class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none" />
        <ul class="space-y-1.5 max-h-72 overflow-auto pr-1">
          <li v-for="c in filteredCodes" :key="c[0]" class="flex items-baseline gap-3 rounded-[14px] liquid-glass-inset px-4 py-2.5">
            <span class="font-mono font-bold shrink-0" :class="c[0] < 300 ? 'text-ios-green' : c[0] < 400 ? 'text-ios-blue' : c[0] < 500 ? 'text-ios-orange' : 'text-ios-red'">{{ c[0] }}</span>
            <span class="text-[0.875rem] text-zinc-200">{{ c[1] }}</span>
            <span class="text-[0.8125rem] text-zinc-500">{{ c[2] }}</span>
          </li>
        </ul>
        <textarea v-model="uaInput" rows="2" spellcheck="false" placeholder="粘贴 User-Agent 解析浏览器/系统/设备"
          class="w-full px-4 py-3.5 rounded-[18px] liquid-glass-inset text-zinc-100 placeholder:text-zinc-500 outline-none resize-y font-mono text-[0.75rem] leading-relaxed"></textarea>
        <div class="flex flex-wrap gap-2">
          <button type="button" class="px-3 py-1.5 rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-300 hover:text-white transition" @click="uaInput = currentUa">填入我当前的 UA</button>
        </div>
        <dl v-if="uaInfo" class="space-y-2">
          <div v-for="row in uaInfo" :key="row[0]" class="flex items-baseline justify-between gap-3 rounded-[14px] liquid-glass-inset px-4 py-2.5">
            <dt class="text-[0.8125rem] text-zinc-400 shrink-0">{{ row[0] }}</dt>
            <dd class="text-[0.875rem] text-zinc-100 text-right break-all">{{ row[1] }}</dd>
          </div>
        </dl>
      </div>

      <!-- UUID -->
      <div v-else class="space-y-4">
        <div class="flex flex-wrap items-center gap-3">
          <label class="flex items-center gap-2 text-[0.875rem] text-zinc-300">数量
            <input v-model.number="uuidCount" type="number" min="1" max="100" class="w-20 px-3 py-2 rounded-[14px] liquid-glass-inset text-white outline-none text-center" />
          </label>
          <label class="flex items-center gap-2 text-[0.875rem] text-zinc-300 cursor-pointer select-none">
            <input type="checkbox" class="w-4 h-4 accent-[#007AFF]" v-model="uuidUpper" /> 大写
          </label>
          <label class="flex items-center gap-2 text-[0.875rem] text-zinc-300 cursor-pointer select-none">
            <input type="checkbox" class="w-4 h-4 accent-[#007AFF]" v-model="uuidNoDash" /> 去连字符
          </label>
          <button type="button" class="px-4 py-2 rounded-full bg-ios-blue text-white text-[0.875rem] font-medium active:scale-[0.97] transition" @click="genUuids">重新生成</button>
          <button v-if="uuids.length" type="button" class="px-4 py-2 rounded-full liquid-glass-inset text-[0.875rem] text-zinc-200 hover:text-white transition" @click="copy(uuids.join('\n'))">{{ copied ? '已复制全部' : '复制全部' }}</button>
        </div>
        <ul class="space-y-1.5">
          <li v-for="u in uuids" :key="u" class="flex items-center justify-between rounded-[14px] liquid-glass-inset px-4 py-2.5 font-mono text-[0.875rem] text-zinc-100 break-all">
            {{ u }}<button type="button" class="ml-2 shrink-0 text-ios-blue text-[0.75rem]" @click="copy(u)">复制</button>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue';
import { IconCode } from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';

const tabs = [
  { key: 'regex', label: '正则测试' },
  { key: 'jwt', label: 'JWT 解析' },
  { key: 'uuid', label: 'UUID 生成' },
  { key: 'mock', label: '模拟数据' },
  { key: 'totp', label: 'TOTP 口令' },
  { key: 'http', label: '状态码 / UA' },
];
const tab = ref('regex');
const copied = ref(false);
async function copy(t) {
  try { await navigator.clipboard.writeText(t); } catch {}
  copied.value = true; setTimeout(() => { copied.value = false; }, 1500);
}

// 正则
const pattern = ref('1[3-9]\\d{9}');
const flags = ref('g');
const testText = ref('联系电话 13812345678，备用 19987654321，座机 010-88888888');
const regexPresets = [
  { label: '手机号', pattern: '1[3-9]\\d{9}', flags: 'g' },
  { label: '邮箱', pattern: '[\\w.+-]+@[\\w-]+\\.[\\w.]+', flags: 'g' },
  { label: '身份证', pattern: '\\d{17}[\\dXx]', flags: 'g' },
  { label: 'IPv4', pattern: '(?:\\d{1,3}\\.){3}\\d{1,3}', flags: 'g' },
  { label: 'URL', pattern: 'https?://[^\\s]+', flags: 'g' },
  { label: '中文', pattern: '[\\u4e00-\\u9fa5]+', flags: 'g' },
  { label: '日期', pattern: '\\d{4}-\\d{2}-\\d{2}', flags: 'g' },
];
const regexParsed = computed(() => {
  if (!pattern.value) return { matches: [], error: '' };
  try {
    const f = flags.value.includes('g') ? flags.value : flags.value + 'g';
    const re = new RegExp(pattern.value, f);
    const matches = [...testText.value.matchAll(re)].filter((m) => m[0] !== '');
    return { matches, error: '' };
  } catch (e) { return { matches: [], error: `正则语法错误：${e.message}` }; }
});
const matches = computed(() => regexParsed.value.matches);
const regexError = computed(() => regexParsed.value.error);
const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const highlighted = computed(() => {
  let out = '', last = 0;
  for (const m of matches.value) {
    out += escHtml(testText.value.slice(last, m.index));
    out += `<mark class="bg-ios-blue/40 text-white rounded px-0.5">${escHtml(m[0])}</mark>`;
    last = m.index + m[0].length;
  }
  return out + escHtml(testText.value.slice(last));
});

// JWT
const jwtInput = ref('');
const jwtParsed = computed(() => {
  const s = jwtInput.value.trim();
  if (!s) return { jwt: null, error: '' };
  const parts = s.split('.');
  if (parts.length !== 3) return { jwt: null, error: 'JWT 应为三段式（header.payload.signature）' };
  try {
    const decode = (p) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(p.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));
    const header = decode(parts[0]);
    const payload = decode(parts[1]);
    let expText = '', expired = false;
    if (payload.exp) {
      const expDate = new Date(payload.exp * 1000);
      expired = Date.now() > expDate;
      expText = expired
        ? `已过期（${expDate.toLocaleString('zh-CN', { hour12: false })}）`
        : `有效，到期 ${expDate.toLocaleString('zh-CN', { hour12: false })}`;
    }
    return { jwt: { header: JSON.stringify(header, null, 2), payload: JSON.stringify(payload, null, 2), expText, expired }, error: '' };
  } catch { return { jwt: null, error: '解码失败，检查 token 是否完整' }; }
});
const jwt = computed(() => jwtParsed.value.jwt);
const jwtError = computed(() => jwtParsed.value.error);

// UUID
const uuidCount = ref(5);
const uuidUpper = ref(false);
const uuidNoDash = ref(false);
const uuids = ref([]);
function genUuids() {
  const n = Math.min(100, Math.max(1, uuidCount.value || 1));
  uuids.value = Array.from({ length: n }, () => {
    let u = crypto.randomUUID();
    if (uuidNoDash.value) u = u.replace(/-/g, '');
    if (uuidUpper.value) u = u.toUpperCase();
    return u;
  });
}
onMounted(genUuids);

// 模拟数据
const mockCount = ref(5);
const mockRows = ref([]);
const SURNAMES = '王李张刘陈杨黄赵周吴徐孙胡朱高林何郭马罗梁宋郑谢韩唐冯于董萧程曹袁邓许傅沈曾彭吕苏卢蒋蔡贾丁魏薛叶阎余潘杜戴夏钟汪田任姜范方石姚谭廖邹熊金陆郝孔白崔康毛邱秦江史顾侯邵孟龙万段雷钱汤尹黎易常武莫贺赖龚文';
const GIVEN = '伟芳娜敏静磊洋艳勇杰涛明超雪霞平刚桂英华建文军玲萍红玉兰凤梅鑫晨浩宇子涵雨泽欣怡梓萱一诺依诺奕辰宇轩浩然子墨';
const CITIES = [['110101','北京市东城区'],['310115','上海市浦东新区'],['440305','深圳市南山区'],['330106','杭州市西湖区'],['510107','成都市武侯区'],['420106','武汉市武昌区'],['320106','南京市鼓楼区'],['610113','西安市雁塔区']];
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
function mockIdCard() {
  const [area] = pick(CITIES);
  const year = 1970 + Math.floor(Math.random() * 36);
  const month = String(1 + Math.floor(Math.random() * 12)).padStart(2, '0');
  const day = String(1 + Math.floor(Math.random() * 28)).padStart(2, '0');
  const seq = String(Math.floor(Math.random() * 1000)).padStart(3, '0');
  const body = area + year + month + day + seq;
  const weights = [7,9,10,5,8,4,2,1,6,3,7,9,10,5,8,4,2];
  const codes = '10X98765432';
  const sum = [...body].reduce((a, d, i) => a + Number(d) * weights[i], 0);
  return body + codes[sum % 11];
}
function genMock() {
  const n = Math.min(100, Math.max(1, mockCount.value || 1));
  mockRows.value = Array.from({ length: n }, (_, i) => {
    const name = pick([...SURNAMES]) + pick([...GIVEN]) + (Math.random() < 0.5 ? pick([...GIVEN]) : '');
    const phone = '1' + pick(['3','5','7','8','9']) + String(Math.floor(Math.random() * 1e9)).padStart(9, '0');
    return {
      id: i + 1, name, phone,
      email: 'user' + Math.floor(Math.random() * 100000) + '@example.com',
      idCard: mockIdCard(),
      city: pick(CITIES)[1],
      ip: Array.from({ length: 4 }, () => Math.floor(Math.random() * 256)).join('.'),
    };
  });
}
genMock();

// TOTP
const totpSecret = ref('');
const totpCode = ref('');
const totpError = ref('');
const totpLeft = ref(30);
let totpTimer = null;
function base32Decode(s) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = s.toUpperCase().replace(/[^A-Z2-7]/g, '');
  if (clean.length < 8) throw new Error('密钥太短，检查是否粘贴完整');
  let bits = 0, value = 0;
  const bytes = [];
  for (const ch of clean) {
    value = (value << 5) | alphabet.indexOf(ch);
    bits += 5;
    if (bits >= 8) { bytes.push((value >>> (bits - 8)) & 0xff); bits -= 8; }
  }
  return new Uint8Array(bytes);
}
async function refreshTotp() {
  totpLeft.value = 30 - (Math.floor(Date.now() / 1000) % 30);
  if (!totpSecret.value.trim()) { totpCode.value = ''; totpError.value = ''; return; }
  try {
    const key = await crypto.subtle.importKey('raw', base32Decode(totpSecret.value), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
    const counter = Math.floor(Date.now() / 1000 / 30);
    const buf = new ArrayBuffer(8);
    new DataView(buf).setUint32(4, counter);
    const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, buf));
    const offset = sig[sig.length - 1] & 0x0f;
    const code = ((sig[offset] & 0x7f) << 24 | sig[offset + 1] << 16 | sig[offset + 2] << 8 | sig[offset + 3]) % 1000000;
    totpCode.value = String(code).padStart(6, '0');
    totpError.value = '';
  } catch (e) {
    totpCode.value = '';
    totpError.value = e.message || '密钥格式不对（应为 Base32）';
  }
}
watch(totpSecret, refreshTotp);
onMounted(() => { totpTimer = setInterval(refreshTotp, 1000); });
onBeforeUnmount(() => clearInterval(totpTimer));

// HTTP 状态码 / UA
const HTTP_CODES = [
  [200,'OK','请求成功'],[201,'Created','资源已创建'],[204,'No Content','成功无返回体'],
  [301,'Moved Permanently','永久重定向'],[302,'Found','临时重定向'],[304,'Not Modified','缓存未变化'],
  [307,'Temporary Redirect','临时重定向（保方法）'],[308,'Permanent Redirect','永久重定向（保方法）'],
  [400,'Bad Request','请求参数错误'],[401,'Unauthorized','未登录/凭证无效'],[403,'Forbidden','无权限访问'],
  [404,'Not Found','资源不存在'],[405,'Method Not Allowed','方法不允许'],[408,'Request Timeout','请求超时'],
  [409,'Conflict','资源冲突'],[410,'Gone','资源已删除'],[413,'Payload Too Large','请求体过大'],
  [414,'URI Too Long','URL 过长'],[415,'Unsupported Media Type','媒体类型不支持'],
  [422,'Unprocessable Entity','参数校验失败'],[429,'Too Many Requests','触发限流'],
  [500,'Internal Server Error','服务器内部错误'],[501,'Not Implemented','功能未实现'],
  [502,'Bad Gateway','网关错误，上游无响应'],[503,'Service Unavailable','服务不可用/维护中'],
  [504,'Gateway Timeout','网关超时，上游太慢'],[507,'Insufficient Storage','存储空间不足'],
];
const httpQuery = ref('');
const filteredCodes = computed(() => {
  const q = httpQuery.value.trim().toLowerCase();
  if (!q) return HTTP_CODES;
  return HTTP_CODES.filter((c) => String(c[0]).includes(q) || c[1].toLowerCase().includes(q) || c[2].includes(q));
});
const uaInput = ref('');
const currentUa = navigator.userAgent;
const uaInfo = computed(() => {
  const ua = uaInput.value.trim();
  if (!ua) return null;
  const browser = /MicroMessenger/.test(ua) ? '微信内置' : /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome'
    : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : '未知';
  const ver = ua.match(/(?:Edg|OPR|Chrome|Firefox|Version)\/([\d.]+)/);
  const os = /Windows NT 10/.test(ua) ? 'Windows 10/11' : /Windows/.test(ua) ? 'Windows'
    : /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'macOS'
    : /Linux/.test(ua) ? 'Linux' : '未知';
  const device = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android.*Mobile/.test(ua) ? 'Android 手机'
    : /Android/.test(ua) ? 'Android 平板' : /Mobile/.test(ua) ? '移动设备' : '桌面';
  const engine = /AppleWebKit/.test(ua) ? 'WebKit/Blink' : /Gecko\//.test(ua) ? 'Gecko' : '未知';
  return [['浏览器', browser + (ver ? ' ' + ver[1] : '')], ['操作系统', os], ['设备', device], ['渲染引擎', engine]];
});
</script>
