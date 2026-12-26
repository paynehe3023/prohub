<template>
  <div class="theme-page max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="开发小工具" />
    <div class="liquid-glass p-5 sm:p-6 space-y-4">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconCode class="w-4 h-4 text-ios-blue" /> 纯前端 · 数据不上传
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">开发小工具</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">正则测试、JWT 解析、UUID 生成、模拟数据、TOTP 动态口令、HTTP 状态码与 UA 解析、HMAC、XML↔JSON、JSON 转 TS 类型、URL 解析、Git 速查、日志信息提取。</p>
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
        <p v-else-if="regexWarning" class="text-[0.875rem] text-ios-orange">{{ regexWarning }}</p>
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
          <div v-for="w in jwt.warnings" :key="w" class="rounded-[18px] p-4 bg-ios-orange/15 border border-ios-orange/30">
            <p class="text-[0.875rem] text-ios-orange">{{ w }}</p>
          </div>
          <p v-if="jwt.claimsText" class="text-[0.8125rem] text-zinc-400">{{ jwt.claimsText }}</p>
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
          <button type="button" class="px-4 py-2 rounded-full liquid-glass-inset text-[0.875rem] text-zinc-200 hover:text-white transition" @click="copy(JSON.stringify(mockRows, null, 2))">{{ copied==='ok' ? '已复制 JSON' : copied==='fail' ? '复制失败，请手动复制' : '复制 JSON' }}</button>
        </div>
        <pre class="overflow-auto rounded-[18px] liquid-glass-inset p-4 font-mono text-[0.75rem] leading-relaxed text-zinc-100 max-h-96">{{ JSON.stringify(mockRows, null, 2) }}</pre>
        <p class="text-[0.8125rem] text-zinc-500">姓名/手机号/身份证均为随机生成，仅供开发测试，身份证校验位正确但不对应真实个人。</p>
      </div>

      <!-- TOTP -->
      <div v-else-if="tab === 'totp'" class="space-y-4">
        <input v-model="totpSecret" placeholder="粘贴 Base32 密钥或 otpauth:// 链接" spellcheck="false"
          class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none font-mono text-[0.875rem]" />
        <p v-if="totpError" class="text-[0.875rem] text-ios-red">{{ totpError }}</p>
        <div v-if="totpCode" class="rounded-[18px] liquid-glass-inset p-5 text-center">
          <p class="font-mono text-4xl font-bold tracking-[0.2em] text-white">{{ totpCode.length > 6 ? totpCode : totpCode.slice(0, 3) + ' ' + totpCode.slice(3) }}</p>
          <p class="mt-2 text-[0.8125rem] text-zinc-400">{{ totpLeft }} 秒后刷新<span v-if="totpMeta"> · {{ totpMeta }}</span></p>
          <div class="mt-3 h-1.5 rounded-full bg-white/10 overflow-hidden"><div class="h-full bg-ios-blue transition-all duration-1000" :style="{ width: (totpLeft / totpPeriod * 100) + '%' }"></div></div>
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

      <!-- HMAC -->
      <div v-else-if="tab === 'hmac'" class="space-y-4">
        <div class="flex flex-wrap gap-2">
          <button v-for="a in ['SHA-1', 'SHA-256', 'SHA-512']" :key="a" type="button" @click="hmacAlg = a"
            class="px-4 py-2 rounded-full text-[0.875rem] font-medium transition-all"
            :class="hmacAlg === a ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300 hover:text-white'">{{ a }}</button>
        </div>
        <input v-model="hmacKey" placeholder="密钥（Secret Key）" spellcheck="false" autocomplete="off"
          class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none font-mono text-[0.875rem]" />
        <textarea v-model="hmacMsg" rows="3" spellcheck="false" placeholder="要签名的内容"
          class="w-full px-4 py-3.5 rounded-[18px] liquid-glass-inset text-zinc-100 placeholder:text-zinc-500 outline-none resize-y font-mono text-[0.8125rem] leading-relaxed"></textarea>
        <template v-if="hmacOut">
          <div v-for="row in [['Hex', hmacOut.hex], ['Base64', hmacOut.base64]]" :key="row[0]"
            class="flex items-center gap-2 rounded-[14px] liquid-glass-inset px-4 py-2.5">
            <span class="text-[0.8125rem] text-zinc-400 shrink-0 w-14">{{ row[0] }}</span>
            <span class="font-mono text-[0.8125rem] text-zinc-100 break-all flex-1">{{ row[1] }}</span>
            <button type="button" class="shrink-0 text-ios-blue text-[0.8125rem] px-2 py-1.5 -my-1" @click="copy(row[1])">复制</button>
          </div>
        </template>
        <p v-if="hmacError" class="text-[0.875rem] text-ios-red">{{ hmacError }}</p>
        <p class="text-[0.8125rem] text-zinc-500">WebCrypto 本地计算，密钥不上传、不保存。调 API 签名对不上时，先核对算法、密钥和待签名串的拼接顺序。</p>
      </div>

      <!-- XML ↔ JSON -->
      <div v-else-if="tab === 'xml'" class="space-y-4">
        <div class="flex flex-wrap gap-2">
          <button type="button" @click="xmlDir = 'xml2json'"
            class="px-4 py-2 rounded-full text-[0.875rem] font-medium transition-all"
            :class="xmlDir === 'xml2json' ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300 hover:text-white'">XML → JSON</button>
          <button type="button" @click="xmlDir = 'json2xml'"
            class="px-4 py-2 rounded-full text-[0.875rem] font-medium transition-all"
            :class="xmlDir === 'json2xml' ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300 hover:text-white'">JSON → XML</button>
        </div>
        <textarea v-model="xmlInput" rows="6" spellcheck="false" :placeholder="xmlDir === 'xml2json' ? '粘贴 XML' : '粘贴 JSON（单根对象用其键作根标签，其余用 root 包裹）'"
          class="w-full px-4 py-3.5 rounded-[18px] liquid-glass-inset text-zinc-100 placeholder:text-zinc-500 outline-none resize-y font-mono text-[0.8125rem] leading-relaxed"></textarea>
        <p v-if="xmlError" class="text-[0.875rem] text-ios-red">{{ xmlError }}</p>
        <template v-else-if="xmlOutput">
          <pre class="overflow-auto rounded-[18px] liquid-glass-inset p-4 font-mono text-[0.8125rem] leading-relaxed text-zinc-100 max-h-96">{{ xmlOutput }}</pre>
          <button type="button" class="px-4 py-2 rounded-full liquid-glass-inset text-[0.875rem] text-zinc-200 hover:text-white transition" @click="copy(xmlOutput)">{{ copied==='ok' ? '已复制' : copied==='fail' ? '复制失败，请手动复制' : '复制结果' }}</button>
        </template>
        <p class="text-[0.8125rem] text-zinc-500">转换规则：属性 ↔ <span class="font-mono">@属性名</span>，混合文本 ↔ <span class="font-mono">#text</span>，同名元素 ↔ 数组；所有值按字符串处理，不猜数字/布尔。</p>
      </div>

      <!-- JSON → TS -->
      <div v-else-if="tab === 'ts'" class="space-y-4">
        <div class="flex flex-wrap items-center gap-3">
          <label class="flex items-center gap-2 text-[0.875rem] text-zinc-300">根类型名
            <input v-model="tsRoot" spellcheck="false" class="w-32 px-3 py-2 rounded-[14px] liquid-glass-inset text-white outline-none font-mono" />
          </label>
        </div>
        <textarea v-model="tsInput" rows="6" spellcheck="false" placeholder="粘贴接口返回的 JSON，自动推断 TypeScript 类型"
          class="w-full px-4 py-3.5 rounded-[18px] liquid-glass-inset text-zinc-100 placeholder:text-zinc-500 outline-none resize-y font-mono text-[0.8125rem] leading-relaxed"></textarea>
        <p v-if="tsError" class="text-[0.875rem] text-ios-red">{{ tsError }}</p>
        <template v-else-if="tsOutput">
          <pre class="overflow-auto rounded-[18px] liquid-glass-inset p-4 font-mono text-[0.8125rem] leading-relaxed text-zinc-100 max-h-96">{{ tsOutput }}</pre>
          <button type="button" class="px-4 py-2 rounded-full liquid-glass-inset text-[0.875rem] text-zinc-200 hover:text-white transition" @click="copy(tsOutput)">{{ copied==='ok' ? '已复制' : copied==='fail' ? '复制失败，请手动复制' : '复制类型定义' }}</button>
        </template>
        <p class="text-[0.8125rem] text-zinc-500">嵌套对象生成独立 interface；数组元素合并推断，时有时无的字段自动标可选（?），混合类型生成联合类型。</p>
      </div>

      <!-- URL 解析 -->
      <div v-else-if="tab === 'url'" class="space-y-4">
        <input v-model="urlInput" placeholder="粘贴完整 URL（带 https://），中文域名会显示 punycode 形式" spellcheck="false"
          class="w-full px-4 py-3 rounded-[16px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none font-mono text-[0.8125rem]" />
        <p v-if="urlError" class="text-[0.875rem] text-ios-red">{{ urlError }}</p>
        <template v-else-if="urlParts">
          <dl class="grid sm:grid-cols-2 gap-2">
            <div v-for="row in urlRows" :key="row[0]" class="flex items-baseline gap-3 rounded-[14px] liquid-glass-inset px-4 py-2.5">
              <dt class="text-[0.8125rem] text-zinc-400 shrink-0">{{ row[0] }}</dt>
              <dd class="text-[0.875rem] text-zinc-100 break-all font-mono">{{ row[1] || '—' }}</dd>
            </div>
          </dl>
          <div>
            <p class="text-[0.8125rem] font-medium text-zinc-300 mb-1.5">查询参数（可编辑，改完下方 URL 实时重组）</p>
            <ul class="space-y-2">
              <li v-for="(p, i) in urlParts.params" :key="i" class="flex items-center gap-2">
                <input v-model="p.key" placeholder="参数名" spellcheck="false" class="w-32 shrink-0 px-3 py-2 rounded-[12px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none font-mono text-[0.8125rem]" />
                <span class="text-zinc-500">=</span>
                <input v-model="p.value" placeholder="值" spellcheck="false" class="flex-1 min-w-0 px-3 py-2 rounded-[12px] liquid-glass-inset text-white placeholder:text-zinc-500 outline-none font-mono text-[0.8125rem]" />
                <button type="button" class="shrink-0 text-ios-red text-[0.8125rem] px-2 py-1.5" @click="urlParts.params.splice(i, 1)">删</button>
              </li>
            </ul>
            <button type="button" class="mt-2 px-3 py-1.5 rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-300 hover:text-white transition" @click="urlParts.params.push({ key: '', value: '' })">+ 加参数</button>
          </div>
          <div class="flex items-center gap-2 rounded-[14px] liquid-glass-inset px-4 py-2.5">
            <span class="font-mono text-[0.8125rem] text-zinc-100 break-all flex-1">{{ rebuiltUrl }}</span>
            <button type="button" class="shrink-0 text-ios-blue text-[0.8125rem] px-2 py-1.5 -my-1" @click="copy(rebuiltUrl)">复制</button>
          </div>
        </template>
      </div>

      <!-- Git 速查 -->
      <div v-else-if="tab === 'git'" class="space-y-5">
        <div v-for="g in GIT_CHEATSHEET" :key="g.group">
          <p class="text-[0.875rem] font-semibold text-white mb-2">{{ g.group }}</p>
          <ul class="space-y-1.5">
            <li v-for="item in g.items" :key="item.cmd" class="flex items-center gap-3 rounded-[14px] px-4 py-2.5"
              :class="item.danger ? 'bg-ios-red/10 border border-ios-red/25' : 'liquid-glass-inset'">
              <div class="min-w-0 flex-1">
                <p class="font-mono text-[0.8125rem] break-all" :class="item.danger ? 'text-ios-red' : 'text-zinc-100'">{{ item.cmd }}<span v-if="item.danger" class="ml-2 text-[0.75rem] font-sans">⚠ 危险，执行前想清楚</span></p>
                <p class="text-[0.8125rem] text-zinc-500 mt-0.5">{{ item.desc }}</p>
              </div>
              <button type="button" class="shrink-0 text-ios-blue text-[0.8125rem] px-2 py-1.5 -my-1" @click="copy(item.cmd)">复制</button>
            </li>
          </ul>
        </div>
      </div>

      <!-- 信息提取 -->
      <div v-else-if="tab === 'extract'" class="space-y-4">
        <textarea v-model="extractInput" rows="6" spellcheck="false" placeholder="粘贴日志或任意文本，批量提取 IP / 邮箱 / URL / 手机号（自动去重计数）"
          class="w-full px-4 py-3.5 rounded-[18px] liquid-glass-inset text-zinc-100 placeholder:text-zinc-500 outline-none resize-y font-mono text-[0.8125rem] leading-relaxed"></textarea>
        <template v-if="extractInput.trim()">
          <div v-for="(group, key) in extractResult" :key="key">
            <div class="flex items-center gap-2 mb-1.5">
              <p class="text-[0.875rem] font-semibold text-white">{{ group.label }}</p>
              <span class="text-[0.8125rem] text-zinc-500">共 {{ group.total }} 处，去重后 {{ group.items.length }} 个</span>
              <span class="flex-1"></span>
              <template v-if="group.items.length">
                <button type="button" class="text-ios-blue text-[0.8125rem] px-2 py-1.5 -my-1" @click="copy(group.items.map((i) => i.value).join('\n'))">复制全部</button>
                <button type="button" class="text-ios-blue text-[0.8125rem] px-2 py-1.5 -my-1" @click="downloadExtract(key, group)">导出 txt</button>
              </template>
            </div>
            <ul v-if="group.items.length" class="space-y-1.5 max-h-56 overflow-auto pr-1">
              <li v-for="i in group.items" :key="i.value" class="flex items-center justify-between gap-2 rounded-[14px] liquid-glass-inset px-4 py-2 font-mono text-[0.8125rem] text-zinc-100 break-all">
                <span class="break-all">{{ i.value }}</span>
                <span v-if="i.count > 1" class="shrink-0 text-zinc-500">×{{ i.count }}</span>
              </li>
            </ul>
            <p v-else class="text-[0.8125rem] text-zinc-500">未提取到</p>
          </div>
        </template>
      </div>

      <!-- UUID -->
      <div v-else-if="tab === 'uuid'" class="space-y-4">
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
          <button v-if="uuids.length" type="button" class="px-4 py-2 rounded-full liquid-glass-inset text-[0.875rem] text-zinc-200 hover:text-white transition" @click="copy(uuids.join('\n'))">{{ copied==='ok' ? '已复制全部' : copied==='fail' ? '复制失败，请手动复制' : '复制全部' }}</button>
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
import { copyText } from '../../lib/clipboard-copy';
import { saveBlob } from '../../lib/download';
import {
  hmacDigest, xmlToJson, jsonToXml, jsonToTypescript,
  parseUrl, rebuildUrl, extractInfo, GIT_CHEATSHEET,
} from '../../lib/dev-fillers';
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
  { key: 'hmac', label: 'HMAC' },
  { key: 'xml', label: 'XML ↔ JSON' },
  { key: 'ts', label: 'JSON → TS' },
  { key: 'url', label: 'URL 解析' },
  { key: 'git', label: 'Git 速查' },
  { key: 'extract', label: '信息提取' },
];
const tab = ref('regex');
const copied = ref('');
async function copy(t) {
  copied.value = (await copyText(t)) ? 'ok' : 'fail';
   setTimeout(() => { copied.value = ''; }, 1500);
}

// 正则
const pattern = ref('1[3-9]\\d{9}');
const flags = ref('g');
const testText = ref('联系电话 13812345678，备用 19987654321，座机 010-88888888');
const regexPresets = [
  { label: '手机号', pattern: '(?<!\\d)1[3-9]\\d{9}(?!\\d)', flags: 'g' },
  { label: '邮箱', pattern: '[\\w.+-]+@[\\w-]+(?:\\.[\\w-]+)+', flags: 'g' },
  { label: '身份证', pattern: '(?<!\\d)[1-9]\\d{5}(?:18|19|20)\\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\\d|3[01])\\d{3}[\\dXx](?![\\dXx])', flags: 'g' },
  { label: 'IPv4', pattern: '(?<!\\d)(?:(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)(?!\\d)', flags: 'g' },
  { label: 'URL', pattern: 'https?://[^\\s]+', flags: 'g' },
  { label: '中文', pattern: '[\\u4e00-\\u9fa5]+', flags: 'g' },
  { label: '日期', pattern: '\\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\\d|3[01])', flags: 'g' },
];
const regexParsed = computed(() => {
  if (!pattern.value) return { matches: [], error: '' };
  if (testText.value.length > 20000) return { matches: [], error: `测试文本 ${testText.value.length} 字符，超过 20000 上限（防页面卡死），请删减后再测` };
  if (pattern.value.length > 500) return { matches: [], error: '正则超过 500 字符上限，请精简后再测' };
  try {
    const f = flags.value.includes('g') ? flags.value : flags.value + 'g';
    const re = new RegExp(pattern.value, f);
    const matches = [...testText.value.matchAll(re)].filter((m) => m[0] !== '');
    return { matches, error: '' };
  } catch (e) { return { matches: [], error: `正则语法错误：${e.message}` }; }
});
const matches = computed(() => regexParsed.value.matches);
// 嵌套量词（如 (a+)+）在长文本上会灾难回溯冻死页面，提前警告
const regexWarning = computed(() => (/\([^)]*[+*][^)]*\)[+*{]/.test(pattern.value) && testText.value.length > 200)
  ? '警告：正则含嵌套量词（如 (a+)+），长文本可能灾难回溯卡死页面，请先用短文本验证'
  : '');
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
    if (!header || typeof header !== 'object' || !payload || typeof payload !== 'object') throw new Error('JWT 的 header/payload 应为 JSON 对象');
    const warnings = [];
    if (String(header.alg || '').toLowerCase() === 'none') warnings.push('⚠ alg=none：这个 token 没有签名，任何人都能伪造，服务端绝不能接受');
    if (!parts[2]) warnings.push('⚠ 签名段为空，token 未签名');
    // exp/nbf/iat 应为秒级时间戳；量级像毫秒（>1e11）时按毫秒换算并提示
    const normTs = (v, name) => {
      if (typeof v !== 'number') return null;
      if (v > 1e11) { warnings.push(`${name} 看起来是毫秒时间戳（标准应为秒），已按毫秒换算显示`); return v; }
      return v * 1000;
    };
    const fmtTs = (ms) => new Date(ms).toLocaleString('zh-CN', { hour12: false });
    let expText = '', expired = false;
    const expMs = normTs(payload.exp, 'exp');
    if (expMs) {
      expired = Date.now() > expMs;
      expText = expired ? `已过期（${fmtTs(expMs)}）` : `有效，到期 ${fmtTs(expMs)}`;
    }
    const nbfMs = normTs(payload.nbf, 'nbf');
    if (nbfMs && Date.now() < nbfMs) warnings.push(`尚未生效：nbf 为 ${fmtTs(nbfMs)}，在此之前服务端应拒绝`);
    const iatMs = normTs(payload.iat, 'iat');
    const claimsText = iatMs ? `签发时间 iat：${fmtTs(iatMs)}` : '';
    return { jwt: { header: JSON.stringify(header, null, 2), payload: JSON.stringify(payload, null, 2), expText, expired, warnings, claimsText }, error: '' };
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
const totpPeriod = ref(30);
const totpMeta = ref('');
let totpTimer = null;
function parseTotpInput(raw) {
  const input = raw.trim();
  const cfg = { secret: input, digits: 6, period: 30, algorithm: 'SHA-1', label: '' };
  if (/^otpauth:\/\//i.test(input)) {
    let url;
    try { url = new URL(input); } catch { throw new Error('otpauth 链接格式不对'); }
    if (url.host.toLowerCase() === 'hotp') throw new Error('这是 HOTP（计数器型）链接，本工具只支持 TOTP（时间型），请用验证器 App 添加');
    cfg.secret = url.searchParams.get('secret') || '';
    if (!cfg.secret) throw new Error('otpauth 链接里缺少 secret 参数');
    cfg.digits = Math.min(10, Math.max(4, parseInt(url.searchParams.get('digits'), 10) || 6));
    cfg.period = Math.min(300, Math.max(5, parseInt(url.searchParams.get('period'), 10) || 30));
    const alg = (url.searchParams.get('algorithm') || 'SHA1').toUpperCase().replace('-', '');
    cfg.algorithm = { SHA1: 'SHA-1', SHA256: 'SHA-256', SHA512: 'SHA-512' }[alg] || null;
    if (!cfg.algorithm) throw new Error(`不支持的算法 ${alg}（支持 SHA1/SHA256/SHA512）`);
    cfg.label = decodeURIComponent(url.pathname.replace(/^\//, ''));
  }
  return cfg;
}
function base32Decode(s) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const stripped = s.toUpperCase().replace(/[\s-]/g, '').replace(/=+$/, '');
  const invalid = [...new Set([...stripped].filter((c) => !alphabet.includes(c)))];
  if (invalid.length) throw new Error(`密钥含非法字符「${invalid.join('、')}」：Base32 只允许 A-Z 和 2-7（注意 0/O、1/I/L 容易看错）`);
  const clean = stripped;
  if (clean.length < 8) throw new Error('密钥太短，检查是否粘贴完整');
  if ([1, 3, 6].includes(clean.length % 8)) throw new Error('密钥长度不对，检查是否少粘或多粘了字符');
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
  if (!totpSecret.value.trim()) { totpCode.value = ''; totpError.value = ''; totpMeta.value = ''; totpPeriod.value = 30; totpLeft.value = 30 - (Math.floor(Date.now() / 1000) % 30); return; }
  try {
    const cfg = parseTotpInput(totpSecret.value);
    totpPeriod.value = cfg.period;
    totpLeft.value = cfg.period - (Math.floor(Date.now() / 1000) % cfg.period);
    totpMeta.value = [cfg.label, `${cfg.digits} 位`, cfg.period !== 30 ? `${cfg.period} 秒周期` : '', cfg.algorithm !== 'SHA-1' ? cfg.algorithm : ''].filter(Boolean).join(' · ');
    const key = await crypto.subtle.importKey('raw', base32Decode(cfg.secret), { name: 'HMAC', hash: cfg.algorithm }, false, ['sign']);
    const counter = Math.floor(Date.now() / 1000 / cfg.period);
    const buf = new ArrayBuffer(8);
    const view = new DataView(buf);
    view.setUint32(0, Math.floor(counter / 2 ** 32));
    view.setUint32(4, counter >>> 0);
    const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, buf));
    const offset = sig[sig.length - 1] & 0x0f;
    const code = (((sig[offset] & 0x7f) << 24 | sig[offset + 1] << 16 | sig[offset + 2] << 8 | sig[offset + 3]) >>> 0) % 10 ** cfg.digits;
    totpCode.value = String(code).padStart(cfg.digits, '0');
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
  [100,'Continue','继续发送请求体'],[101,'Switching Protocols','协议升级（WebSocket）'],[103,'Early Hints','提前提示预加载'],
  [418,"I'm a teapot",'茶壶梗状态码'],[426,'Upgrade Required','需升级协议'],[451,'Unavailable For Legal Reasons','因法律原因不可用'],
  [511,'Network Authentication Required','需先通过网络认证（Wi-Fi 门户）'],
];
const httpQuery = ref('');
const filteredCodes = computed(() => {
  const q = httpQuery.value.trim().toLowerCase();
  if (!q) return [...HTTP_CODES].sort((a, b) => a[0] - b[0]);
  return HTTP_CODES.filter((c) => String(c[0]).includes(q) || c[1].toLowerCase().includes(q) || c[2].includes(q)).sort((a, b) => a[0] - b[0]);
});
const uaInput = ref('');
const currentUa = navigator.userAgent;
const uaInfo = computed(() => {
  const ua = uaInput.value.trim();
  if (!ua) return null;
  // 国内 App 内置浏览器优先（它们 UA 里也带 Chrome/Safari 字样）
  const appRules = [
    [/wxwork\//i, '企业微信内置', /wxwork\/([\d.]+)/i],
    [/MicroMessenger\//i, '微信内置', /MicroMessenger\/([\d.]+)/i],
    [/AlipayClient\//i, '支付宝内置', /AlipayClient\/([\d.]+)/i],
    [/DingTalk\//i, '钉钉内置', /DingTalk\/([\d.]+)/i],
    [/Lark\/|Feishu\//i, '飞书内置', /(?:Lark|Feishu)\/([\d.]+)/i],
    [/QQBrowser\//i, 'QQ 浏览器', /QQBrowser\/([\d.]+)/i],
    [/MQQBrowser\//i, 'QQ 内置浏览器', /MQQBrowser\/([\d.]+)/i],
    [/\bQQ\//i, 'QQ 内置', /\bQQ\/([\d.]+)/i],
    [/SamsungBrowser\//i, '三星浏览器', /SamsungBrowser\/([\d.]+)/i],
    [/^curl\//i, 'curl 命令行', /^curl\/([\d.]+)/i],
    [/^Wget\//i, 'Wget 命令行', /^Wget\/([\d.]+)/i],
    [/PostmanRuntime\//i, 'Postman', /PostmanRuntime\/([\d.]+)/i],
  ];
  const appHit = appRules.find(([re]) => re.test(ua));
  const browser = appHit ? appHit[1]
    : /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome'
    : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : '未知';
  const ver = appHit ? ua.match(appHit[2]) : ua.match(/(?:Edg|OPR|Chrome|Firefox|Version)\/([\d.]+)/);
  const os = /HarmonyOS|OpenHarmony/i.test(ua) ? '鸿蒙 HarmonyOS'
    : /Windows NT 10/.test(ua) ? 'Windows 10/11' : /Windows/.test(ua) ? 'Windows'
    : /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'macOS'
    : /Linux/.test(ua) ? 'Linux' : '未知';
  const device = /^(curl|Wget|PostmanRuntime)\//i.test(ua) ? '命令行/API 工具'
    : /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android.*Mobile/.test(ua) ? 'Android 手机'
    : /Android/.test(ua) ? 'Android 平板' : /Mobile/.test(ua) ? '移动设备' : '桌面';
  const engine = /AppleWebKit/.test(ua) ? 'WebKit/Blink' : /Gecko\//.test(ua) ? 'Gecko' : '未知';
  return [['浏览器', browser + (ver ? ' ' + ver[1] : '')], ['操作系统', os], ['设备', device], ['渲染引擎', engine]];
});

// HMAC
const hmacAlg = ref('SHA-256');
const hmacKey = ref('');
const hmacMsg = ref('');
const hmacOut = ref(null);
const hmacError = ref('');
let hmacSeq = 0;
watch([hmacAlg, hmacKey, hmacMsg], async () => {
  const seq = ++hmacSeq;
  if (!hmacKey.value && !hmacMsg.value) { hmacOut.value = null; hmacError.value = ''; return; }
  try {
    const out = await hmacDigest(hmacAlg.value, hmacKey.value, hmacMsg.value);
    if (seq === hmacSeq) { hmacOut.value = out; hmacError.value = ''; }
  } catch (e) {
    if (seq === hmacSeq) { hmacOut.value = null; hmacError.value = e.message || '签名计算失败'; }
  }
});

// XML ↔ JSON
const xmlDir = ref('xml2json');
const xmlInput = ref('');
const xmlParsed = computed(() => {
  const s = xmlInput.value.trim();
  if (!s) return { output: '', error: '' };
  try {
    const output = xmlDir.value === 'xml2json'
      ? JSON.stringify(xmlToJson(s), null, 2)
      : jsonToXml(s);
    return { output, error: '' };
  } catch (e) { return { output: '', error: e.message }; }
});
const xmlOutput = computed(() => xmlParsed.value.output);
const xmlError = computed(() => xmlParsed.value.error);

// JSON → TS
const tsRoot = ref('Root');
const tsInput = ref('');
const tsParsed = computed(() => {
  const s = tsInput.value.trim();
  if (!s) return { output: '', error: '' };
  try { return { output: jsonToTypescript(s, tsRoot.value.trim() || 'Root'), error: '' }; }
  catch (e) { return { output: '', error: e.message }; }
});
const tsOutput = computed(() => tsParsed.value.output);
const tsError = computed(() => tsParsed.value.error);

// URL 解析
const urlInput = ref('');
const urlParts = ref(null);
const urlError = ref('');
watch(urlInput, (v) => {
  if (!v.trim()) { urlParts.value = null; urlError.value = ''; return; }
  try { urlParts.value = parseUrl(v); urlError.value = ''; }
  catch (e) { urlParts.value = null; urlError.value = e.message; }
});
const urlRows = computed(() => {
  const p = urlParts.value;
  if (!p) return [];
  return [
    ['协议', p.protocol], ['域名', p.hostname], ['端口', p.port],
    ['路径', p.pathname], ['锚点', p.hash], ['用户名', p.username],
    ...(p.password ? [['密码', '••••••（重组时保留）']] : []),
  ];
});
const rebuiltUrl = computed(() => {
  if (!urlParts.value) return '';
  try { return rebuildUrl(urlParts.value); } catch { return ''; }
});

// 信息提取
const extractInput = ref('');
const extractResult = computed(() => extractInfo(extractInput.value));
async function downloadExtract(key, group) {
  const text = group.items.map((i) => i.value).join('\n') + '\n';
  await saveBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), `提取-${group.label}.txt`);
}
</script>
