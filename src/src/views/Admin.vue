<template>
  <div class="theme-page mx-auto w-full max-w-6xl px-4 pb-16 pt-8 sm:px-6">
    <AdminTopBar :current="currentTabLabel" subtitle="使用统计 · 内容处置 · 通知管理 · 系统健康" :authed="authed" @logout="logout" />

    <p v-if="error" class="mb-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{{ error }}</p>
    <p v-if="notice" class="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">{{ notice }}</p>

    <section v-if="isResetPage" class="liquid-glass mx-auto max-w-md p-5 sm:p-6">
      <h2 class="text-lg font-semibold text-slate-900 dark:text-white">重置管理员密码</h2>
      <p v-if="resetState === 'checking'" class="mt-2 text-sm text-slate-500 dark:text-zinc-400">正在校验重置链接…</p>
      <template v-else-if="resetState === 'invalid'">
        <p class="mt-2 text-sm text-slate-500 dark:text-zinc-400">{{ resetError }}</p>
        <a href="/admin" class="btn-ios btn-ios-primary mt-5 justify-center">返回登录重新发送</a>
      </template>
      <template v-else-if="resetState === 'done'">
        <p class="mt-2 text-sm text-slate-500 dark:text-zinc-400">密码已重置，所有已登录会话已失效，请用新密码登录。</p>
        <a href="/admin" class="btn-ios btn-ios-primary mt-5 justify-center">去登录</a>
      </template>
      <form v-else class="mt-5 grid gap-4" @submit.prevent="resetPassword">
        <p class="text-[0.8125rem] text-slate-500 dark:text-zinc-400">链接有效，设置新密码（至少 10 位、含字母和数字）。重置后所有已登录会话失效。</p>
        <input v-model="resetPw.next" required type="password" placeholder="新密码（至少 10 位，含字母和数字）" class="liquid-glass-inset w-full px-4 py-3 text-sm outline-none" autocomplete="new-password" />
        <input v-model="resetPw.confirm" required type="password" placeholder="再次输入新密码" class="liquid-glass-inset w-full px-4 py-3 text-sm outline-none" autocomplete="new-password" />
        <button type="submit" :disabled="busy" class="btn-ios btn-ios-primary justify-center">{{ busy ? '重置中…' : '确认重置' }}</button>
      </form>
    </section>

    <section v-else-if="!authed" class="liquid-glass mx-auto max-w-md p-5 sm:p-6">
      <h2 class="text-lg font-semibold text-slate-900 dark:text-white">管理员登录</h2>
      <p class="mt-1 text-[0.8125rem] text-slate-500 dark:text-zinc-400">登录一次即可管理统计、内容、通知与系统健康。</p>
      <form v-if="!showForgot" class="mt-5 grid gap-4" @submit.prevent="login">
        <input v-model="cred.username" placeholder="管理员账号" class="liquid-glass-inset w-full px-4 py-3 text-sm outline-none" autocomplete="username" />
        <input v-model="cred.password" required type="password" placeholder="管理员密码" class="liquid-glass-inset w-full px-4 py-3 text-sm outline-none" autocomplete="current-password" />
        <button type="submit" :disabled="busy" class="btn-ios btn-ios-primary justify-center">{{ busy ? '登录中…' : '登录' }}</button>
        <button type="button" class="text-sm text-ios-blue" @click="showForgot = true">忘记密码？用绑定邮箱重置</button>
      </form>
      <form v-else class="mt-5 grid gap-4" @submit.prevent="forgotPassword">
        <p class="text-[0.8125rem] text-slate-500 dark:text-zinc-400">输入管理员绑定邮箱，重置链接会发到该邮箱（30 分钟内有效，只能用一次）。</p>
        <input v-model="forgotEmail" required type="email" placeholder="绑定邮箱" class="liquid-glass-inset w-full px-4 py-3 text-sm outline-none" autocomplete="email" />
        <button type="submit" :disabled="busy" class="btn-ios btn-ios-primary justify-center">{{ busy ? '发送中…' : '发送重置链接' }}</button>
        <button type="button" class="text-sm text-ios-blue" @click="showForgot = false">返回登录</button>
        <p class="text-[0.75rem] text-zinc-400">收不到邮件时，可在服务器上删除数据卷中的 admin-auth.json 并重启容器，恢复为环境变量里配置的密码。</p>
      </form>
    </section>

    <template v-else>
      <div class="mb-5 flex gap-2 overflow-x-auto pb-1">
        <button v-for="t in tabs" :key="t.id" type="button"
          class="shrink-0 rounded-full px-4 py-2 text-sm font-medium"
          :class="tab === t.id ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-slate-600 dark:text-zinc-300'"
          @click="selectTab(t.id)">{{ t.label }}</button>
        <button type="button" class="ml-auto shrink-0 rounded-full px-4 py-2 text-sm liquid-glass-inset text-slate-600 dark:text-zinc-300" @click="loadAll">刷新</button>
      </div>

      <!-- 统计 -->
      <section v-if="tab === 'stats'" class="space-y-4">
        <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div v-for="c in statCards" :key="c.label" class="liquid-glass p-4">
            <p class="text-[0.75rem] text-slate-500 dark:text-zinc-400">{{ c.label }}</p>
            <p class="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{{ c.value }}</p>
          </div>
        </div>
        <div class="liquid-glass p-5">
          <h2 class="font-semibold text-slate-900 dark:text-white">近 30 天打开量</h2>
          <p class="mt-1 text-[0.75rem] text-slate-500 dark:text-zinc-400">按日统计自 {{ stats.since || '—' }} 起积累，此前只有累计数；只记工具打开次数，不记任何个人信息。登录过后台的浏览器已自动排除统计（自测不计数）；其它设备打开任意页面加 ?notrack=1 可排除，?notrack=0 恢复。</p>
          <div class="mt-4 flex h-28 items-end gap-[3px]">
            <div v-for="d in stats.series30" :key="d.date" class="group relative flex h-full flex-1 items-end" :title="`${d.date}：${d.total} 次`">
              <div class="w-full rounded-t bg-ios-blue/80" :style="{ height: barH(d.total) }"></div>
            </div>
          </div>
          <div class="mt-1 flex justify-between text-[0.6875rem] text-zinc-400">
            <span>{{ stats.series30[0]?.date }}</span><span>{{ stats.series30[stats.series30.length - 1]?.date }}</span>
          </div>
        </div>
        <div class="liquid-glass p-5">
          <h2 class="mb-4 font-semibold text-slate-900 dark:text-white">工具打开排行（累计）</h2>
          <div class="space-y-2">
            <div v-for="tool in statRows" :key="tool.id" class="flex items-center gap-3">
              <span class="w-36 shrink-0 truncate text-[0.8125rem] text-slate-700 dark:text-zinc-200">{{ tool.title }}</span>
              <div class="h-4 flex-1 overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                <div class="h-full rounded-full bg-ios-blue" :style="{ width: rankW(tool.count) }"></div>
              </div>
              <span class="w-14 shrink-0 text-right font-mono text-[0.8125rem] text-slate-600 dark:text-zinc-300">{{ tool.count }}</span>
            </div>
            <p v-if="!statRows.length" class="py-6 text-center text-sm text-zinc-500">暂无数据</p>
          </div>
        </div>
        <div class="liquid-glass p-5">
          <h2 class="mb-4 font-semibold text-slate-900 dark:text-white">访客来源（累计）</h2>
          <div class="space-y-2">
            <div v-for="src in (stats.sources || [])" :key="src.name" class="flex items-center gap-3">
              <span class="w-36 shrink-0 truncate text-[0.8125rem] text-slate-700 dark:text-zinc-200">{{ src.name }}</span>
              <div class="h-4 flex-1 overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                <div class="h-full rounded-full bg-ios-green" :style="{ width: srcW(src.count) }"></div>
              </div>
              <span class="w-14 shrink-0 text-right font-mono text-[0.8125rem] text-slate-600 dark:text-zinc-300">{{ src.count }}</span>
            </div>
            <p v-if="!(stats.sources || []).length" class="py-6 text-center text-sm text-zinc-500">暂无来源数据（新访客打开工具后开始积累）</p>
          </div>
        </div>
        <div class="liquid-glass p-5">
          <h2 class="mb-4 font-semibold text-slate-900 dark:text-white">用户反馈（最近 {{ feedback.length }} 条）</h2>
          <div class="space-y-3">
            <div v-for="f in feedback" :key="f.id" class="rounded-xl bg-black/5 p-3 dark:bg-white/5">
              <div class="flex items-start gap-2">
                <p class="flex-1 text-[0.875rem] text-slate-800 dark:text-zinc-100">{{ f.message }}</p>
                <button type="button" class="shrink-0 text-[0.75rem] text-red-500" @click="deleteFeedback(f.id)">删除</button>
              </div>
              <p class="mt-1 text-[0.75rem] text-zinc-400">{{ fmtTime(f.time) }} · {{ f.tool || '未标注工具' }}<span v-if="f.contact"> · 联系：{{ f.contact }}</span></p>
            </div>
            <p v-if="!feedback.length" class="py-6 text-center text-sm text-zinc-500">暂无用户反馈</p>
          </div>
        </div>
        <div class="liquid-glass p-5">
          <h2 class="mb-4 font-semibold text-slate-900 dark:text-white">前端错误（最近 {{ clientErrors.length }} 条）</h2>
          <div class="space-y-3">
            <div v-for="(e, i) in clientErrors" :key="i" class="rounded-xl bg-black/5 p-3 dark:bg-white/5">
              <p class="text-[0.8125rem] font-medium text-red-500">{{ e.message }}</p>
              <p class="mt-1 text-[0.75rem] text-zinc-400">{{ fmtTime(e.time) }} · {{ e.url }}</p>
              <details v-if="e.stack" class="mt-1">
                <summary class="cursor-pointer text-[0.75rem] text-zinc-400">堆栈</summary>
                <pre class="mt-1 max-h-40 overflow-auto whitespace-pre-wrap text-[0.6875rem] text-zinc-500">{{ e.stack }}</pre>
              </details>
            </div>
            <p v-if="!clientErrors.length" class="py-6 text-center text-sm text-zinc-500">暂无前端错误上报</p>
          </div>
        </div>
      </section>

      <!-- 内容 -->
      <section v-else-if="tab === 'content'" class="space-y-4">
        <div class="liquid-glass p-5">
          <h2 class="font-semibold text-slate-900 dark:text-white">短链接（{{ content.totals?.shortLinks ?? content.shortLinks.length }}）</h2>
          <div class="mt-3 space-y-2">
            <div v-for="s in content.shortLinks" :key="s.id" class="flex flex-wrap items-center gap-2 text-[0.8125rem]">
              <span class="font-mono font-semibold text-slate-800 dark:text-zinc-100">/s/{{ s.id }}</span>
              <span class="max-w-[16rem] truncate text-slate-500 dark:text-zinc-400" :title="s.url">{{ s.host }}</span>
              <span class="text-zinc-400">{{ fmtTime(s.createdAt) }} · {{ s.clicks }} 次点击</span>
              <button type="button" class="ml-auto text-red-500" @click="act('删除短链', `/api/admin/short/${s.id}`, 'DELETE')">删除</button>
            </div>
            <p v-if="!content.shortLinks.length" class="text-sm text-zinc-500">暂无短链</p>
          </div>
          <div v-if="content.pagination?.shortLinks" class="mt-3 flex items-center gap-3 text-[0.8125rem] text-slate-500 dark:text-zinc-400">
            <button type="button" class="liquid-glass-inset rounded-full px-3 py-1 disabled:opacity-40" :disabled="content.pagination.shortLinks.page <= 1" @click="changeContentPage('shortLinks', -1)">上一页</button>
            <span>第 {{ content.pagination.shortLinks.page }} / {{ content.pagination.shortLinks.totalPages }} 页 · 共 {{ content.pagination.shortLinks.total }} 条</span>
            <button type="button" class="liquid-glass-inset rounded-full px-3 py-1 disabled:opacity-40" :disabled="content.pagination.shortLinks.page >= content.pagination.shortLinks.totalPages" @click="changeContentPage('shortLinks', 1)">下一页</button>
          </div>
        </div>

        <div class="liquid-glass p-5">
          <h2 class="font-semibold text-slate-900 dark:text-white">投票（{{ content.totals?.polls ?? content.polls.length }}）</h2>
          <div class="mt-3 space-y-2">
            <div v-for="p in content.polls" :key="p.id" class="flex flex-wrap items-center gap-2 text-[0.8125rem]">
              <span class="max-w-[16rem] truncate font-medium text-slate-800 dark:text-zinc-100" :title="p.title">{{ p.title }}</span>
              <span class="text-zinc-400">{{ p.optionCount }} 选项 · {{ p.totalVotes }} 票 · {{ p.closed ? '已关闭' : '进行中' }} · 截止 {{ fmtTime(p.expiresAt) }}</span>
              <span class="ml-auto flex gap-3">
                <button v-if="!p.closed" type="button" class="text-ios-orange" @click="act('关闭投票', `/api/admin/poll/${p.id}/close`, 'POST')">关闭</button>
                <button type="button" class="text-red-500" @click="act('删除投票', `/api/admin/poll/${p.id}`, 'DELETE')">删除</button>
              </span>
            </div>
            <p v-if="!content.polls.length" class="text-sm text-zinc-500">暂无投票</p>
          </div>
          <div v-if="content.pagination?.polls" class="mt-3 flex items-center gap-3 text-[0.8125rem] text-slate-500 dark:text-zinc-400">
            <button type="button" class="liquid-glass-inset rounded-full px-3 py-1 disabled:opacity-40" :disabled="content.pagination.polls.page <= 1" @click="changeContentPage('polls', -1)">上一页</button>
            <span>第 {{ content.pagination.polls.page }} / {{ content.pagination.polls.totalPages }} 页 · 共 {{ content.pagination.polls.total }} 条</span>
            <button type="button" class="liquid-glass-inset rounded-full px-3 py-1 disabled:opacity-40" :disabled="content.pagination.polls.page >= content.pagination.polls.totalPages" @click="changeContentPage('polls', 1)">下一页</button>
          </div>
        </div>

        <div class="liquid-glass p-5">
          <h2 class="font-semibold text-slate-900 dark:text-white">加密密信（{{ content.totals?.secrets ?? content.secrets.length }}）</h2>
          <p class="mt-1 text-[0.75rem] text-slate-500 dark:text-zinc-400">只显示元数据，内容加密存储，后台也看不到。</p>
          <div class="mt-3 space-y-2">
            <div v-for="s in content.secrets" :key="s.id" class="flex flex-wrap items-center gap-2 text-[0.8125rem]">
              <span class="font-mono text-slate-800 dark:text-zinc-100">{{ s.idPrefix }}…</span>
              <span class="text-zinc-400">{{ fmtTime(s.createdAt) }} · 过期 {{ fmtTime(s.expiresAt) }} · {{ fmtBytes(s.size) }} · {{ s.oneTime ? '一次性' : '多次' }}{{ s.hasPassword ? ' · 带口令' : '' }}</span>
              <button type="button" class="ml-auto text-red-500" @click="act('删除密信', `/api/admin/secret/${s.id}`, 'DELETE')">删除</button>
            </div>
            <p v-if="!content.secrets.length" class="text-sm text-zinc-500">暂无密信</p>
          </div>
          <div v-if="content.pagination?.secrets" class="mt-3 flex items-center gap-3 text-[0.8125rem] text-slate-500 dark:text-zinc-400">
            <button type="button" class="liquid-glass-inset rounded-full px-3 py-1 disabled:opacity-40" :disabled="content.pagination.secrets.page <= 1" @click="changeContentPage('secrets', -1)">上一页</button>
            <span>第 {{ content.pagination.secrets.page }} / {{ content.pagination.secrets.totalPages }} 页 · 共 {{ content.pagination.secrets.total }} 条</span>
            <button type="button" class="liquid-glass-inset rounded-full px-3 py-1 disabled:opacity-40" :disabled="content.pagination.secrets.page >= content.pagination.secrets.totalPages" @click="changeContentPage('secrets', 1)">下一页</button>
          </div>
        </div>

        <div class="liquid-glass p-5">
          <h2 class="font-semibold text-slate-900 dark:text-white">剪贴板房间（{{ content.rooms.length }}）</h2>
          <div class="mt-3 space-y-2">
            <div v-for="r in content.rooms" :key="r.roomId" class="flex flex-wrap items-center gap-2 text-[0.8125rem]">
              <span class="font-mono font-semibold text-slate-800 dark:text-zinc-100">{{ r.roomId }}</span>
              <span class="text-zinc-400">{{ r.clientCount }} 设备 · {{ r.clipCount }} 条内容 · 最近活动 {{ fmtTime(r.lastActivityAt) }}</span>
              <button type="button" class="ml-auto text-red-500" @click="act('关闭房间', `/api/admin/room/${encodeURIComponent(r.roomId)}/close`, 'POST')">强制关闭</button>
            </div>
            <p v-if="!content.rooms.length" class="text-sm text-zinc-500">当前无房间</p>
          </div>
        </div>
      </section>

      <!-- 健康 -->
      <section v-else-if="tab === 'health'" class="space-y-4">
        <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div v-for="c in healthCards" :key="c.label" class="liquid-glass p-4">
            <p class="text-[0.75rem] text-slate-500 dark:text-zinc-400">{{ c.label }}</p>
            <p class="mt-1 truncate text-lg font-bold text-slate-900 dark:text-white" :title="String(c.value)">{{ c.value }}</p>
          </div>
        </div>
        <div class="liquid-glass p-5 text-[0.8125rem] text-slate-600 dark:text-zinc-300">
          <h2 class="mb-3 font-semibold text-slate-900 dark:text-white">数据存储</h2>
          <p>短链接：{{ health.counts?.shortLinks ?? '—' }} 条，文件 {{ fmtBytes(health.storage?.shortLinks?.bytes) }}</p>
          <p class="mt-1">密信：{{ health.counts?.secrets ?? '—' }} 封，{{ health.storage?.secrets?.files ?? '—' }} 个文件共 {{ fmtBytes(health.storage?.secrets?.bytes) }}</p>
          <p class="mt-1">投票：{{ health.counts?.polls ?? '—' }} 个，{{ health.storage?.polls?.files ?? '—' }} 个文件共 {{ fmtBytes(health.storage?.polls?.bytes) }}</p>
          <p class="mt-1">剪贴板房间：{{ health.counts?.rooms ?? '—' }} 个（内存中，重启清空）</p>
        </div>
      </section>

      <!-- 修改密码 -->
      <section v-else-if="tab === 'account'" class="liquid-glass mx-auto max-w-md p-5 sm:p-6">
        <h2 class="font-semibold text-slate-900 dark:text-white">修改管理员密码</h2>
        <p class="mt-1 text-[0.8125rem] text-slate-500 dark:text-zinc-400">新密码至少 10 位、含字母和数字；与通知管理共用同一密码，改完同步生效。修改后其它登录会话失效，当前会话保留。</p>
        <form class="mt-5 grid gap-4" @submit.prevent="changePassword">
          <input v-model="pw.current" required type="password" placeholder="当前密码" class="liquid-glass-inset w-full px-4 py-3 text-sm outline-none" autocomplete="current-password" />
          <input v-model="pw.next" required type="password" placeholder="新密码（至少 10 位，含字母和数字）" class="liquid-glass-inset w-full px-4 py-3 text-sm outline-none" autocomplete="new-password" />
          <input v-model="pw.confirm" required type="password" placeholder="再次输入新密码" class="liquid-glass-inset w-full px-4 py-3 text-sm outline-none" autocomplete="new-password" />
          <button type="submit" :disabled="busy" class="btn-ios btn-ios-primary justify-center">{{ busy ? '修改中…' : '确认修改' }}</button>
        </form>
        <p class="mt-4 text-[0.8125rem] text-slate-500 dark:text-zinc-400">
          绑定邮箱：{{ account.boundEmail || '未绑定' }} · 发信通道：{{ account.mailConfigured ? '已配置，忘记密码可邮件重置' : '未配置' }}
        </p>
        <p class="mt-1 text-[0.75rem] text-zinc-400">绑定邮箱由服务器环境变量配置，不能在线修改（防盗号改绑）。忘记密码也可在服务器上删除数据卷中的 admin-auth.json 并重启容器，恢复为环境变量里配置的密码。</p>
      </section>

      <!-- 通知管理 -->
      <AdminNotifications v-else-if="tab === 'notifications'" @unauthorized="authed = false" />

      <!-- 审计 -->
      <section v-else class="liquid-glass p-5">
        <h2 class="mb-3 font-semibold text-slate-900 dark:text-white">操作审计（最近 100 条）</h2>
        <div class="space-y-1.5 text-[0.8125rem]">
          <p v-for="(r, i) in audit" :key="i" class="text-slate-600 dark:text-zinc-300">
            <span class="font-mono text-zinc-400">{{ fmtTime(r.time) }}</span> {{ actionLabel(r.action) }} <span class="font-mono">{{ r.target }}</span>
          </p>
          <p v-if="!audit.length" class="text-sm text-zinc-500">暂无记录</p>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AdminTopBar from '../components/AdminTopBar.vue';
import AdminNotifications from './AdminNotifications.vue';
import { tools } from '../config/tools';

const authed = ref(false);
const busy = ref(false);
const error = ref('');
const notice = ref('');
const cred = ref({ username: '', password: '' });
const pw = ref({ current: '', next: '', confirm: '' });
const account = ref({ boundEmail: '', mailConfigured: false });
const showForgot = ref(false);
const forgotEmail = ref('');
const isResetPage = window.location.pathname === '/admin/reset';
const resetToken = new URLSearchParams(window.location.search).get('token') || '';
if (resetToken) {
  // 读入内存后立即从地址栏清除，避免 token 留在浏览器历史/被分享
  const clean = new URL(window.location.href);
  clean.searchParams.delete('token');
  window.history.replaceState(null, '', clean.pathname + clean.search + clean.hash);
}
const resetState = ref('checking'); // checking | invalid | form | done
const resetError = ref('');
const resetPw = ref({ next: '', confirm: '' });
const route = useRoute();
const router = useRouter();
function tabFromRoute() {
  if (route.path === '/admin/notifications') return 'notifications';
  const q = String(route.query.tab || '');
  return ['stats', 'content', 'notifications', 'health', 'audit', 'account'].includes(q) ? q : 'stats';
}
const tab = ref(tabFromRoute());
const currentTabLabel = computed(() => tabs.find((t) => t.id === tab.value)?.label || '');
function selectTab(id) {
  tab.value = id;
  router.replace({ path: id === 'notifications' ? '/admin/notifications' : '/admin', query: id === 'stats' || id === 'notifications' ? {} : { tab: id } });
}
watch(() => route.fullPath, () => { tab.value = tabFromRoute(); });
const tabs = [
  { id: 'stats', label: '使用统计' },
  { id: 'content', label: '内容管理' },
  { id: 'notifications', label: '通知管理' },
  { id: 'health', label: '系统健康' },
  { id: 'audit', label: '操作审计' },
  { id: 'account', label: '修改密码' },
];
const stats = ref({ total: 0, today: 0, last7: 0, last30: 0, tools: [], series30: [], since: '', sources: [] });
const clientErrors = ref([]);
const feedback = ref([]);
const content = ref({ shortLinks: [], polls: [], secrets: [], rooms: [], totals: {}, pagination: null });
const contentPages = ref({ shortLinks: 1, polls: 1, secrets: 1 });
const CONTENT_PAGE_SIZE = 50;
const health = ref({});
const audit = ref([]);

async function api(path, options = {}) {
  const res = await fetch(path, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-Admin-Request': '1', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/api/admin/login') authed.value = false;
  if (!res.ok) throw new Error(data.error || `请求失败（${res.status}）`);
  return data;
}

async function loadContent() {
  const q = new URLSearchParams({
    pageSize: String(CONTENT_PAGE_SIZE),
    shortLinksPage: String(contentPages.value.shortLinks),
    pollsPage: String(contentPages.value.polls),
    secretsPage: String(contentPages.value.secrets),
  });
  const c = await api(`/api/admin/content?${q}`);
  content.value = c;
  // 后端会把越界页码夹回最后一页，同步本地页码（删空最后一页时自动回退）
  if (c.pagination) {
    for (const key of Object.keys(contentPages.value)) {
      if (c.pagination[key]) contentPages.value[key] = c.pagination[key].page;
    }
  }
  return c;
}

async function changeContentPage(key, delta) {
  contentPages.value[key] = Math.max(1, contentPages.value[key] + delta);
  error.value = '';
  try { await loadContent(); } catch (e) { if (authed.value) error.value = e.message; }
}

async function loadAll() {
  error.value = '';
  try {
    const [s, c, h, a, me, ce, fb] = await Promise.all([
      api('/api/admin/stats'), loadContent(),
      api('/api/admin/health'), api('/api/admin/audit'), api('/api/admin/me'),
      api('/api/client-errors').catch(() => ({ records: [] })),
      api('/api/feedback').catch(() => ({ records: [] })),
    ]);
    clientErrors.value = ce.records || []; feedback.value = fb.records || [];
    stats.value = s; content.value = c; health.value = h; audit.value = a.records || [];
    account.value = { boundEmail: me.boundEmail || '', mailConfigured: Boolean(me.mailConfigured) };
  } catch (e) {
    if (authed.value) error.value = e.message;
  }
}

async function deleteFeedback(id) {
  try { await api(`/api/feedback/${id}`, { method: 'DELETE' }); feedback.value = feedback.value.filter((f) => f.id !== id); }
  catch (e) { error.value = e.message; }
}
async function login() {
  busy.value = true; error.value = '';
  try {
    await api('/api/admin/login', { method: 'POST', body: JSON.stringify(cred.value) });
    authed.value = true;
    try { localStorage.setItem('prohub-notrack', '1'); } catch { /* ignore */ } // 站长浏览器不计入使用统计
    cred.value.password = '';
    await loadAll();
  } catch (e) {
    error.value = e.message;
  } finally { busy.value = false; }
}

async function forgotPassword() {
  busy.value = true; error.value = ''; notice.value = '';
  try {
    const data = await api('/api/admin/forgot-password', {
      method: 'POST', body: JSON.stringify({ email: forgotEmail.value }),
    });
    notice.value = data.message || '如邮箱正确，重置链接已发送，请查收';
  } catch (e) { error.value = e.message; } finally { busy.value = false; }
}

async function resetPassword() {
  error.value = ''; notice.value = '';
  if (resetPw.value.next !== resetPw.value.confirm) { error.value = '两次输入的新密码不一致'; return; }
  busy.value = true;
  try {
    await api('/api/admin/reset-password', {
      method: 'POST', body: JSON.stringify({ token: resetToken, newPassword: resetPw.value.next }),
    });
    resetState.value = 'done';
  } catch (e) { error.value = e.message; } finally { busy.value = false; }
}

async function changePassword() {
  error.value = ''; notice.value = '';
  if (pw.value.next !== pw.value.confirm) { error.value = '两次输入的新密码不一致'; return; }
  busy.value = true;
  try {
    await api('/api/admin/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword: pw.value.current, newPassword: pw.value.next }),
    });
    pw.value = { current: '', next: '', confirm: '' };
    notice.value = '密码已修改，下次登录请用新密码（通知管理同步生效）';
  } catch (e) { error.value = e.message; } finally { busy.value = false; }
}

async function logout() {
  try { await api('/api/admin/logout', { method: 'POST' }); } catch { /* 本地也退出 */ }
  authed.value = false;
}

async function act(label, path, method) {
  if (!window.confirm(`确定要${label}吗？此操作不可恢复。`)) return;
  error.value = ''; notice.value = '';
  try {
    await api(path, { method });
    notice.value = `${label}已完成`;
    await loadAll();
  } catch (e) { error.value = e.message; }
}

const statCards = computed(() => [
  { label: '今日打开', value: stats.value.today },
  { label: '今日独立访客', value: stats.value.uvToday ?? 0 },
  { label: '近 7 天', value: stats.value.last7 },
  { label: '近 30 天', value: stats.value.last30 },
  { label: '累计打开', value: stats.value.total },
]);
const titleOf = (id) => tools.find((t) => t.id === id)?.title || id;
const statRows = computed(() => {
  const seen = new Set((stats.value.tools || []).map((t) => t.id));
  const all = [...(stats.value.tools || [])];
  for (const t of tools) if (!seen.has(t.id)) all.push({ id: t.id, count: 0 });
  return all.map((t) => ({ ...t, title: titleOf(t.id) })).sort((a, b) => b.count - a.count);
});
const maxCount = computed(() => Math.max(1, ...statRows.value.map((r) => r.count)));
const srcW = (c) => `${Math.max(1, Math.round((c / Math.max(1, ...(stats.value.sources || []).map((x) => x.count))) * 100))}%`;
const rankW = (c) => `${Math.max(1, Math.round((c / maxCount.value) * 100))}%`;
const maxDay = computed(() => Math.max(1, ...(stats.value.series30 || []).map((d) => d.total)));
const barH = (v) => `${Math.max(3, Math.round((v / maxDay.value) * 100))}%`;

const healthCards = computed(() => [
  { label: '视频 Worker', value: health.value.worker ? '正常' : '不可用' },
  { label: '进程运行时长', value: fmtUptime(health.value.uptimeSec) },
  { label: '内存占用', value: health.value.memoryMB ? `${health.value.memoryMB} MB` : '—' },
  { label: 'Node / 版本', value: `${health.value.node || '—'} / v${health.value.version || '—'}` },
  { label: '构建 Commit', value: health.value.commit || '—' },
]);

function fmtTime(v) {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('zh-CN', { hour12: false });
}
function fmtBytes(n) {
  if (!Number.isFinite(n)) return '—';
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1048576).toFixed(1)} MB`;
}
function fmtUptime(sec) {
  if (!Number.isFinite(sec)) return '—';
  const d = Math.floor(sec / 86400); const h = Math.floor((sec % 86400) / 3600); const m = Math.floor((sec % 3600) / 60);
  return d ? `${d} 天 ${h} 小时` : h ? `${h} 小时 ${m} 分` : `${m} 分钟`;
}
const actionLabel = (a) => ({
  login: '管理员登录', 'delete-short': '删除短链', 'close-poll': '关闭投票',
  'delete-poll': '删除投票', 'delete-secret': '删除密信', 'close-room': '关闭剪贴板房间', 'change-password': '修改管理员密码',
  'forgot-password-sent': '发送密码重置邮件', 'forgot-password-mail-failed': '重置邮件发送失败',
  'forgot-password-rate-limited': '忘记密码请求限流', 'reset-password': '邮箱重置管理员密码',
}[a] || a);

onMounted(async () => {
  if (isResetPage) {
    try {
      const data = await api(`/api/admin/reset-token?token=${encodeURIComponent(resetToken)}`);
      if (data.valid) resetState.value = 'form';
      else {
        resetState.value = 'invalid';
        resetError.value = data.reason === 'expired' ? '重置链接已过期，请返回登录页重新发送。'
          : data.reason === 'used' ? '重置链接已使用，请返回登录页重新发送。'
          : '重置链接无效，请返回登录页重新发送。';
      }
    } catch {
      resetState.value = 'invalid';
      resetError.value = '校验重置链接失败，请稍后再试。';
    }
    return;
  }
  try {
    const me = await api('/api/admin/me');
    account.value = { boundEmail: me.boundEmail || '', mailConfigured: Boolean(me.mailConfigured) };
    authed.value = true;
    await loadAll();
  } catch { authed.value = false; }
});
</script>
