<template>
  <div class="theme-page max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
    <BreadcrumbNav label="硬件检测套件" />
    <div class="liquid-glass p-5 sm:p-6 space-y-5">
      <div>
        <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full liquid-glass-inset text-[0.75rem] text-zinc-300 text-glass-sm mb-3">
          <IconKeyboard class="w-4 h-4 text-ios-blue" /> 纯前端本地检测 · 不上传任何数据 · 摄像头/麦克风点按钮才申请
        </div>
        <h1 class="text-2xl font-bold text-white tracking-[-0.03em] text-glass">硬件检测套件</h1>
        <p class="mt-2 text-[0.875rem] text-zinc-400 leading-relaxed text-glass-sm">
          键盘、鼠标、屏幕、摄像头、麦克风、扬声器一站检测：验新键盘连击、查显示器坏点漏光、开会前测摄像头。全部在你的浏览器本地运行，不上传任何数据。
        </p>
      </div>

      <div class="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1" role="tablist">
        <button v-for="t in tabs" :key="t.id" type="button" role="tab" :aria-selected="tab === t.id"
          class="shrink-0 px-4 min-h-[40px] rounded-full text-[0.875rem] font-medium transition flex items-center gap-1.5"
          :class="tab === t.id ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300'"
          @click="switchTab(t.id)">
          <component :is="t.icon" class="w-4 h-4" /> {{ t.label }}
        </button>
      </div>

      <!-- 键盘 -->
      <section v-if="tab === 'keyboard'" class="space-y-4">
        <div class="flex flex-wrap items-center gap-2">
          <button v-for="(l, id) in KEYBOARD_LAYOUTS" :key="id" type="button"
            class="px-3 min-h-[36px] rounded-full text-[0.8125rem] font-medium"
            :class="layoutId === id ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300'"
            @click="layoutId = id">{{ l.label }}</button>
          <label class="flex items-center gap-2 text-[0.8125rem] text-zinc-300 ml-1 cursor-pointer select-none">
            <input v-model="intercept" type="checkbox" class="w-4 h-4 accent-[#0a84ff]" /> 拦截热键（Ctrl+A 全选等不触发，只点亮键位；F12 放行）
          </label>
          <button type="button" class="ml-auto px-3 min-h-[36px] rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-200" @click="resetKeyboard">重置</button>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div class="liquid-glass-inset rounded-[14px] p-3">
            <p class="text-xl font-bold text-white">{{ testedInLayout }}<span class="text-zinc-500 text-sm"> / {{ layoutCodes.length }}</span></p>
            <p class="text-[0.75rem] text-zinc-400">已测按键</p>
          </div>
          <div class="liquid-glass-inset rounded-[14px] p-3">
            <p class="text-xl font-bold text-white">{{ pressed.size }}</p>
            <p class="text-[0.75rem] text-zinc-400">当前同时按下（峰值 {{ peakPressed }}）</p>
          </div>
          <div class="liquid-glass-inset rounded-[14px] p-3">
            <p class="text-xl font-bold" :class="chatter.size ? 'text-ios-red' : 'text-white'">{{ chatter.size }}</p>
            <p class="text-[0.75rem] text-zinc-400">疑似连击键</p>
          </div>
          <div class="liquid-glass-inset rounded-[14px] p-3">
            <p class="text-sm font-mono font-bold text-white truncate">{{ lastKey ? `${lastKey.key} · ${lastKey.code}` : '—' }}</p>
            <p class="text-[0.75rem] text-zinc-400">最近按键 key · code</p>
          </div>
        </div>

        <div class="overflow-x-auto -mx-1 px-1">
          <div class="min-w-[760px] space-y-1.5 select-none" aria-label="键盘布局图">
            <div v-for="(row, ri) in KEYBOARD_LAYOUTS[layoutId].rows" :key="ri" class="flex gap-1.5">
              <div v-for="(key, ki) in row" :key="ki"
                class="h-11 rounded-[8px] flex items-center justify-center text-[0.6875rem] font-medium transition-colors"
                :class="keyClass(key.code)" :style="{ flexGrow: key.w, flexBasis: 0, ...(key.code && keyCounts[key.code] && !pressed.has(key.code) && !chatter.has(key.code) ? { backgroundColor: `rgba(48,209,88,${Math.min(0.9, 0.35 + keyCounts[key.code] * 0.08)})` } : {}) }">
                <span class="flex flex-col items-center leading-tight"><span>{{ key.label }}</span><span v-if="key.code && keyCounts[key.code]" class="text-[0.5625rem] opacity-80">{{ keyCounts[key.code] }}</span></span>
              </div>
            </div>
          </div>
        </div>

        <div class="space-y-1.5">
          <div class="flex justify-between text-[0.8125rem] text-zinc-300"><span>测试进度 {{ testedInLayout }} / {{ layoutCodes.length }}</span><span>{{ layoutCodes.length ? Math.round(testedInLayout / layoutCodes.length * 100) : 0 }}%</span></div>
          <div class="h-2 rounded-full bg-white/10 overflow-hidden"><div class="h-full bg-ios-green transition-all" :style="{ width: (layoutCodes.length ? testedInLayout / layoutCodes.length * 100 : 0) + '%' }"></div></div>
          <p v-if="untestedLabels.length && testedInLayout" class="text-[0.75rem] text-zinc-500">未测：{{ untestedLabels.slice(0, 24).join(' ') }}{{ untestedLabels.length > 24 ? ` 等 ${untestedLabels.length} 个` : '' }}</p>
          <p v-if="layoutCodes.length && testedInLayout === layoutCodes.length" class="text-[0.8125rem] text-ios-green">全部按键已测完{{ chatter.size ? `，但有 ${chatter.size} 个疑似连击` : '，无连击' }}。</p>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div class="liquid-glass-inset rounded-[14px] p-3"><p class="text-lg font-bold text-white">{{ holdStats.avg }}<span class="text-xs text-zinc-500"> ms</span></p><p class="text-[0.75rem] text-zinc-400">平均按住时长</p></div>
          <div class="liquid-glass-inset rounded-[14px] p-3"><p class="text-lg font-bold text-white">{{ holdStats.min }} / {{ holdStats.max }}<span class="text-xs text-zinc-500"> ms</span></p><p class="text-[0.75rem] text-zinc-400">最短 / 最长按住</p></div>
          <div class="liquid-glass-inset rounded-[14px] p-3"><p class="text-lg font-bold text-white">{{ repeatDelay ?? '—' }}<span class="text-xs text-zinc-500"> ms</span></p><p class="text-[0.75rem] text-zinc-400">长按重复延迟（长按一键测）</p></div>
          <div class="liquid-glass-inset rounded-[14px] p-3"><p class="text-lg font-bold text-white">{{ repeatRate ?? '—' }}<span class="text-xs text-zinc-500"> 次/秒</span></p><p class="text-[0.75rem] text-zinc-400">长按重复率</p></div>
        </div>
        <div v-if="eventLog.length" class="liquid-glass-inset rounded-[14px] p-3">
          <p class="text-[0.8125rem] font-semibold text-zinc-200 mb-1.5">事件日志（最近 {{ eventLog.length }} 条）</p>
          <div class="max-h-40 overflow-y-auto font-mono text-[0.75rem] text-zinc-400 space-y-0.5">
            <p v-for="(ev, i) in eventLog" :key="i">{{ ev.type === 'down' ? '↓' : '↑' }} {{ ev.code }} · {{ ev.key }}<span v-if="ev.gap != null"> · +{{ ev.gap }}ms</span></p>
          </div>
        </div>
        <div class="text-[0.8125rem] text-zinc-400 leading-relaxed space-y-1">
          <p>按下点亮蓝色，松开变绿表示已测；<span class="text-ios-red">标红</span>表示松开后 25ms 内再次触发且复现 2 次以上，判定轴体连击（chatter）；只出现 1 次不判定，可能是手速快。</p>
          <p>冲键观察：同时按住多个键看「当前同时按下」能到几；普通键盘常见 6 键无冲，全键无冲键盘可更高。</p>
          <p>浏览器收不到的键测不了：Fn 键、部分多媒体键、Win 键可能被系统拦截。手机上需外接键盘，触屏点按不算按键。</p>
          <p v-if="chatter.size" class="text-ios-red">连击判定：{{ [...chatter].map((c) => `${c}（${chatterHits[c]?.count}次，最短间隔${chatterHits[c]?.minGap}ms）`).join('、') }}</p>
          <p v-else-if="Object.keys(chatterHits).length" class="text-ios-orange">有 {{ Object.keys(chatterHits).length }} 个键出现过 1 次极短间隔（未达判定标准，多半是手速），再按几次复现才算连击。</p>
        </div>
      </section>

      <!-- 鼠标 -->
      <section v-if="tab === 'mouse'" class="space-y-4">
        <div ref="mouseArea" data-testid="mouse-area"
          class="relative h-64 rounded-[16px] liquid-glass-inset overflow-hidden cursor-crosshair touch-none select-none"
          @mousedown.prevent="onMouseDown" @mouseup.prevent @auxclick.prevent @contextmenu.prevent @wheel.prevent="onWheel" @mousemove="onMouseMove">
          <canvas ref="trailCanvas" class="absolute inset-0 w-full h-full"></canvas>
          <p class="absolute inset-0 flex items-center justify-center text-zinc-500 text-[0.875rem] pointer-events-none px-4 text-center">
            在此区域点击、滚动、移动鼠标（右键菜单已阻止）
          </p>
          <p class="absolute bottom-2 left-3 text-[0.75rem] text-zinc-400 font-mono pointer-events-none">
            位置 {{ mousePos.x }},{{ mousePos.y }} · 速度 {{ mouseSpeed }} px/s · 累计移动 {{ Math.round(mouseDistance) }} px
          </p>
        </div>
        <div class="grid grid-cols-3 sm:grid-cols-6 gap-3 text-center">
          <div v-for="b in mouseButtons" :key="b.id" class="liquid-glass-inset rounded-[14px] p-3">
            <p class="text-xl font-bold text-white">{{ b.count }}</p>
            <p class="text-[0.75rem] text-zinc-400">{{ b.label }}</p>
          </div>
          <div class="liquid-glass-inset rounded-[14px] p-3">
            <p class="text-xl font-bold text-white">{{ wheelUp }} / {{ wheelDown }}</p>
            <p class="text-[0.75rem] text-zinc-400">滚轮上 / 下格</p>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-3">
          <p class="text-[0.8125rem] text-zinc-400">双击间隔：<span class="text-zinc-100 font-mono">{{ lastDblGap === null ? '—（快速连点两次试试）' : `${lastDblGap} ms` }}</span>
            <span v-if="lastDblGap !== null && lastDblGap < 80" class="text-ios-red"> 异常短，疑似微动双击</span></p>
          <button type="button" class="px-3 min-h-[36px] rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-200" @click="resetMouse">重置计数</button>
        </div>

        <div class="liquid-glass-inset rounded-[16px] p-4 space-y-3">
          <p class="text-white font-semibold text-[0.9375rem]">点击速度 CPS 小测（5 秒）</p>
          <button type="button" data-testid="cps-pad"
            class="w-full h-28 rounded-[14px] text-[0.9375rem] font-semibold transition active:scale-[0.99]"
            :class="cpsState === 'running' ? 'bg-ios-blue text-white' : 'bg-white/10 text-zinc-100'"
            @mousedown.prevent="onCpsClick" @contextmenu.prevent>
            <template v-if="cpsState === 'idle'">点击开始，然后在 5 秒内狂点这里</template>
            <template v-else-if="cpsState === 'running'">{{ cpsClicks }} 次 · 剩余 {{ cpsRemain.toFixed(1) }} 秒</template>
            <template v-else>{{ cpsClicks }} 次 / 5 秒 = {{ cpsResult(cpsClicks, 5) }} CPS</template>
          </button>
          <button v-if="cpsState === 'done'" type="button" class="px-5 min-h-[44px] rounded-full bg-ios-blue text-white text-[0.875rem] font-medium" @click="resetCps">再测一次</button>
        </div>
      </section>

      <!-- 屏幕 -->
      <section v-if="tab === 'screen'" class="space-y-4">
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div class="liquid-glass-inset rounded-[14px] p-3">
            <p class="text-lg font-bold text-white">{{ screenInfo.resolution }}</p>
            <p class="text-[0.75rem] text-zinc-400">屏幕分辨率（CSS 像素）</p>
          </div>
          <div class="liquid-glass-inset rounded-[14px] p-3">
            <p class="text-lg font-bold text-white">{{ screenInfo.dpr }}</p>
            <p class="text-[0.75rem] text-zinc-400">设备像素比 DPR</p>
          </div>
          <div class="liquid-glass-inset rounded-[14px] p-3">
            <p class="text-lg font-bold text-white">{{ screenInfo.colorDepth }} 位</p>
            <p class="text-[0.75rem] text-zinc-400">色深</p>
          </div>
          <div class="liquid-glass-inset rounded-[14px] p-3">
            <p class="text-lg font-bold text-white">{{ refresh ? `${refresh.hz} Hz` : '未测' }}</p>
            <p class="text-[0.75rem] text-zinc-400">刷新率实测</p>
          </div>
        </div>

        <div>
          <p class="text-white font-semibold text-[0.9375rem] mb-2">坏点 / 漏光 / 色带（全屏纯色）</p>
          <div class="flex flex-wrap gap-2">
            <button v-for="(c, i) in SCREEN_COLORS" :key="c.id" type="button"
              class="px-3 min-h-[40px] rounded-full liquid-glass-inset text-[0.8125rem] text-zinc-200 flex items-center gap-2"
              @click="openScreenTest(i)">
              <span class="w-4 h-4 rounded-full border border-white/30" :style="{ background: c.css }"></span>{{ c.label }}
            </button>
          </div>
          <p class="mt-2 text-[0.8125rem] text-zinc-400 leading-relaxed">点任意颜色进入全屏，点击或按方向键切换，Esc 退出。测前先擦净屏幕，灰尘很像坏点；漏光请关灯、黑屏看四角。</p>
          <p v-if="screenError" class="mt-1 text-[0.8125rem] text-ios-red">{{ screenError }}</p>
        </div>

        <div class="liquid-glass-inset rounded-[16px] p-4 space-y-2">
          <p class="text-white font-semibold text-[0.9375rem]">刷新率实测</p>
          <p class="text-[0.8125rem] text-zinc-400 leading-relaxed">采样浏览器动画帧间隔估算，浏览器测量为近似值；页面切后台或省电模式会偏低，请保持本页在前台。</p>
          <button type="button" :disabled="refreshBusy" class="px-5 min-h-[44px] rounded-full bg-ios-blue text-white text-[0.875rem] font-medium disabled:opacity-40" @click="measureRefresh">
            {{ refreshBusy ? '采样中…' : '开始测量（约 2 秒）' }}
          </button>
          <p v-if="refresh" class="text-[0.875rem] text-zinc-200">
            约 <span class="font-bold text-white">{{ refresh.hz }} Hz</span> · 中位帧时间 {{ refresh.medianFrameMs }} ms · 抖动 ±{{ refresh.jitterMs }} ms（{{ refresh.samples }} 帧采样）
          </p>
        </div>
      </section>

      <!-- 摄像头/麦克风 -->
      <section v-if="tab === 'av'" class="space-y-4">
        <div class="grid md:grid-cols-2 gap-4">
          <div class="liquid-glass-inset rounded-[16px] p-4 space-y-3">
            <p class="text-white font-semibold text-[0.9375rem] flex items-center gap-2"><IconVideo class="w-5 h-5 text-ios-blue" /> 摄像头</p>
            <div class="relative aspect-video rounded-[12px] bg-black/50 overflow-hidden flex items-center justify-center">
              <video ref="videoEl" class="absolute inset-0 w-full h-full object-contain" autoplay muted playsinline></video>
              <p v-if="!camOn" class="text-zinc-500 text-[0.8125rem] px-4 text-center">未开启。点下方按钮才申请权限，画面只在本机显示不上传。</p>
            </div>
            <p v-if="camOn" class="text-[0.8125rem] text-zinc-300 font-mono">{{ camInfo }}</p>
            <div class="flex flex-wrap gap-2 items-center">
              <select v-if="camDevices.length > 1" v-model="selectedCamId" class="px-3 py-2 rounded-full liquid-glass-inset text-white text-[0.8125rem] outline-none max-w-full">
                <option value="">默认摄像头</option>
                <option v-for="(d, i) in camDevices" :key="d.deviceId" :value="d.deviceId">{{ d.label || `摄像头 ${i + 1}` }}</option>
              </select>
              <div class="flex rounded-full liquid-glass-inset p-1">
                <button type="button" class="px-3 min-h-[32px] rounded-full text-[0.8125rem]" :class="facing === 'user' ? 'bg-ios-blue text-white' : 'text-zinc-300'" @click="facing = 'user'">前置</button>
                <button type="button" class="px-3 min-h-[32px] rounded-full text-[0.8125rem]" :class="facing === 'environment' ? 'bg-ios-blue text-white' : 'text-zinc-300'" @click="facing = 'environment'">后置</button>
              </div>
            </div>
            <div class="flex gap-2">
              <button v-if="!camOn" type="button" :disabled="camBusy" class="px-5 min-h-[44px] rounded-full bg-ios-blue text-white text-[0.875rem] font-medium disabled:opacity-40" @click="startCamera">
                {{ camBusy ? '申请中…' : '开启摄像头测试' }}
              </button>
              <button v-else type="button" class="px-5 min-h-[44px] rounded-full bg-ios-red text-white text-[0.875rem] font-medium" @click="stopCamera">停止</button>
            </div>
            <p v-if="camError" class="text-[0.8125rem] text-ios-red leading-relaxed">{{ camError }}</p>
          </div>

          <div class="liquid-glass-inset rounded-[16px] p-4 space-y-3">
            <p class="text-white font-semibold text-[0.9375rem] flex items-center gap-2"><IconMicrophone class="w-5 h-5 text-ios-blue" /> 麦克风</p>
            <div class="space-y-2">
              <div class="h-5 rounded-full bg-black/40 overflow-hidden">
                <div class="h-full rounded-full transition-[width] duration-75" data-testid="mic-level"
                  :style="{ width: `${micLevel}%`, background: micLevel > 85 ? '#ff453a' : micLevel > 60 ? '#ffd60a' : '#30d158' }"></div>
              </div>
              <canvas ref="waveCanvas" width="640" height="120" class="w-full h-[72px] rounded-[12px] bg-black/50"></canvas>
              <p class="text-[0.8125rem] text-zinc-400">{{ micOn ? '对着麦克风说话，电平条和波形应随声音起伏；一直满格说明增益过高或环境太吵。' : '未开启。点下方按钮才申请权限，声音只在本机分析不上传、不录制。' }}</p>
            </div>
            <div class="flex gap-2">
              <button v-if="!micOn" type="button" :disabled="micBusy" class="px-5 min-h-[44px] rounded-full bg-ios-blue text-white text-[0.875rem] font-medium disabled:opacity-40" @click="startMic">
                {{ micBusy ? '申请中…' : '开启麦克风测试' }}
              </button>
              <button v-else type="button" class="px-5 min-h-[44px] rounded-full bg-ios-red text-white text-[0.875rem] font-medium" @click="stopMic">停止</button>
            </div>
            <select v-if="micDevices.length > 1" v-model="selectedMicId" class="px-3 py-2 rounded-full liquid-glass-inset text-white text-[0.8125rem] outline-none max-w-full">
              <option value="">默认麦克风</option>
              <option v-for="(d, i) in micDevices" :key="d.deviceId" :value="d.deviceId">{{ d.label || `麦克风 ${i + 1}` }}</option>
            </select>
            <p v-if="micError" class="text-[0.8125rem] text-ios-red leading-relaxed">{{ micError }}</p>
          </div>
        </div>

        <div v-if="devices.length" class="liquid-glass-inset rounded-[16px] p-4 space-y-1.5">
          <p class="text-white font-semibold text-[0.9375rem]">检测到的设备（授权后可见名称）</p>
          <p v-for="d in devices" :key="d.deviceId + d.kind" class="text-[0.8125rem] text-zinc-300">
            {{ deviceKindLabel(d.kind) }}：{{ d.label || '（名称未提供）' }}
          </p>
        </div>
        <p class="text-[0.8125rem] text-zinc-500">切换页签或离开本页会自动停止摄像头与麦克风。权限被拒后需在浏览器地址栏的权限设置里重新允许，再回来点开启。</p>
      </section>

      <!-- 扬声器 -->
      <section v-if="tab === 'speaker'" class="space-y-4">
        <div class="rounded-[16px] bg-ios-orange/10 border border-ios-orange/25 p-4 text-[0.8125rem] text-zinc-300 leading-relaxed">
          ⚠️ 戴耳机先把音量调小。默认音量很低，扫频到高频时不要贴耳听；听不到高频（如 16kHz 以上）对成年人很常见，不一定是设备坏了。
        </div>
        <div class="flex flex-wrap items-center gap-3">
          <label class="flex items-center gap-2 text-[0.8125rem] text-zinc-300">
            频率
            <select v-model.number="toneFreq" class="px-3 py-2 rounded-full liquid-glass-inset text-white outline-none">
              <option v-for="f in [100, 250, 440, 1000, 4000, 8000, 12000, 16000]" :key="f" :value="f">{{ f >= 1000 ? `${f / 1000} kHz` : `${f} Hz` }}</option>
            </select>
          </label>
          <div class="flex items-center gap-2 text-[0.8125rem] text-zinc-300">
            音量
            <button type="button" class="liquid-glass-inset h-7 w-7 rounded-full text-zinc-200" @click="toneVolume = Math.max(0, toneVolume - 2)">−</button>
            <span class="relative inline-block h-6 w-32 cursor-pointer touch-none select-none" role="slider" tabindex="0" aria-label="音量"
              :aria-valuenow="toneVolume" aria-valuemin="0" aria-valuemax="30"
              @pointerdown="startVolumeSlider"
              @keydown.left.prevent="toneVolume = Math.max(0, toneVolume - 2)" @keydown.right.prevent="toneVolume = Math.min(30, toneVolume + 2)">
              <span class="absolute left-0 right-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-white/20"></span>
              <span class="absolute left-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-[#0a84ff]" :style="{ width: (toneVolume / 30 * 100) + '%' }"></span>
              <span class="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-md border border-slate-300" :style="{ left: (toneVolume / 30 * 100) + '%' }"></span>
            </span>
            <button type="button" class="liquid-glass-inset h-7 w-7 rounded-full text-zinc-200" @click="toneVolume = Math.min(30, toneVolume + 2)">+</button>
            <span class="font-mono">{{ toneVolume }}%</span>
          </div>
        </div>
        <div class="grid grid-cols-3 gap-3">
          <button type="button" class="min-h-[56px] rounded-[14px] liquid-glass-inset text-zinc-100 font-medium" @click="playTone(-1)">左声道</button>
          <button type="button" class="min-h-[56px] rounded-[14px] liquid-glass-inset text-zinc-100 font-medium" @click="playTone(0)">双声道</button>
          <button type="button" class="min-h-[56px] rounded-[14px] liquid-glass-inset text-zinc-100 font-medium" @click="playTone(1)">右声道</button>
        </div>
        <div class="flex flex-wrap gap-2 items-center">
          <button type="button" :disabled="sweeping" class="px-5 min-h-[44px] rounded-full bg-ios-blue text-white text-[0.875rem] font-medium disabled:opacity-40" @click="playSweep">
            {{ sweeping ? `扫频中 ${sweepFreq} Hz…` : '扫频测试 100Hz → 16kHz（6 秒）' }}
          </button>
          <button v-if="tonePlaying || sweeping" type="button" class="px-5 min-h-[44px] rounded-full bg-ios-red text-white text-[0.875rem] font-medium" @click="stopTone">停止发声</button>
        </div>
        <p class="text-[0.8125rem] text-zinc-400 leading-relaxed">左右声道分别发声可查耳机/音箱哪边没声、线有没有接反；扫频可听有没有明显破音、共振杂音。声音由浏览器本地生成。</p>
      </section>

      <!-- 系统信息 -->
      <section v-if="tab === 'system'" class="space-y-4">
        <div class="liquid-glass-inset rounded-[16px] p-4">
          <dl class="grid sm:grid-cols-2 gap-x-6 gap-y-2.5 text-[0.875rem]">
            <div v-for="row in systemRows" :key="row.label" class="flex justify-between gap-4 border-b border-white/5 pb-2">
              <dt class="text-zinc-400 shrink-0">{{ row.label }}</dt>
              <dd class="text-zinc-100 text-right break-all">{{ row.value ?? '浏览器未提供' }}</dd>
            </div>
          </dl>
        </div>
        <div class="flex flex-wrap gap-2 items-center">
          <button type="button" class="px-5 min-h-[44px] rounded-full bg-ios-blue text-white text-[0.875rem] font-medium" @click="copyReport">
            {{ copyState === 'ok' ? '已复制报告' : '复制报告文本（发给 IT 报修）' }}
          </button>
          <button type="button" class="px-5 min-h-[44px] rounded-full liquid-glass-inset text-zinc-200 text-[0.875rem]" @click="refreshSystem">重新读取</button>
          <p v-if="copyState === 'fail'" class="text-[0.8125rem] text-ios-red">复制失败，请手动选中上方信息复制。</p>
        </div>
        <p class="text-[0.8125rem] text-zinc-500 leading-relaxed">报告包含本页已测的键盘结果与刷新率（如测过）。所有信息只在本地读取，复制与否由你决定，不会自动发送。</p>
      </section>
    </div>

    <!-- 全屏纯色覆盖层 -->
    <div v-if="screenTestIndex !== null" ref="screenOverlay" data-testid="screen-overlay"
      class="fixed inset-0 z-[100] cursor-pointer"
      :style="{ background: SCREEN_COLORS[screenTestIndex].css }"
      @click="cycleScreen(1)">
      <div class="absolute bottom-6 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full bg-black/60 text-white text-[0.8125rem] whitespace-nowrap">
        {{ SCREEN_COLORS[screenTestIndex].label }} · 点击/→ 下一个 · ← 上一个 · Esc 退出
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, reactive, onMounted, onBeforeUnmount, nextTick } from 'vue';
import {
  IconKeyboard, IconMouse, IconDeviceDesktop, IconVideo, IconMicrophone, IconVolume, IconInfoCircle,
} from '@tabler/icons-vue';
import BreadcrumbNav from '../../components/BreadcrumbNav.vue';
import { copyText } from '../../lib/clipboard-copy';
import {
  KEYBOARD_LAYOUTS, layoutKeyCodes, isChatter, refreshStats, cpsResult, buildSystemReport, SCREEN_COLORS,
} from '../../lib/hardware-test';

const tabs = [
  { id: 'keyboard', label: '键盘', icon: IconKeyboard },
  { id: 'mouse', label: '鼠标', icon: IconMouse },
  { id: 'screen', label: '屏幕', icon: IconDeviceDesktop },
  { id: 'av', label: '摄像头/麦克风', icon: IconVideo },
  { id: 'speaker', label: '扬声器', icon: IconVolume },
  { id: 'system', label: '系统信息', icon: IconInfoCircle },
];
const tab = ref('keyboard');

function switchTab(id) {
  if (tab.value === 'av' && id !== 'av') { stopCamera(); stopMic(); }
  if (tab.value === 'speaker' && id !== 'speaker') stopTone();
  tab.value = id;
  if (id === 'system') refreshSystem();
}

/* ---------- 键盘 ---------- */
const layoutId = ref('full');
const intercept = ref(true);
const pressed = reactive(new Set());
const tested = reactive(new Set());
const chatter = reactive(new Set());
const chatterHits = reactive({}); // code -> {count, minGap}，>=2次才判定连击
const lastRelease = new Map();
const lastKey = ref(null);
const peakPressed = ref(0);
const keyCounts = reactive({});
const eventLog = ref([]);
const holdTimes = ref([]);
const repeatDelay = ref(null);
const repeatRate = ref(null);
const downAt = new Map();
const repeatState = new Map();
let lastEventAt = null;
const holdStats = computed(() => holdTimes.value.length ? {
  avg: Math.round(holdTimes.value.reduce((a, b) => a + b, 0) / holdTimes.value.length),
  min: Math.min(...holdTimes.value), max: Math.max(...holdTimes.value),
} : { avg: '—', min: '—', max: '—' });
const untestedLabels = computed(() => {
  const labels = [];
  for (const row of KEYBOARD_LAYOUTS[layoutId.value].rows) for (const k of row) {
    if (k.code && !tested.has(k.code)) labels.push(k.label);
  }
  return labels;
});
function logEvent(type, e) {
  const now = performance.now();
  eventLog.value.unshift({ type, code: e.code, key: e.key === ' ' ? 'Space' : e.key, gap: lastEventAt == null ? null : Math.round(now - lastEventAt) });
  if (eventLog.value.length > 30) eventLog.value.length = 30;
  lastEventAt = now;
}
function shouldIntercept(e) {
  if (!intercept.value) return false;
  if (e.code === 'F12') return false;
  if (e.ctrlKey && e.shiftKey && e.code === 'KeyI') return false;
  return true;
}
const layoutCodes = computed(() => layoutKeyCodes(layoutId.value));
const testedInLayout = computed(() => layoutCodes.value.filter((c) => tested.has(c)).length);

function keyClass(code) {
  if (!code) return 'bg-transparent';
  if (chatter.has(code)) return 'bg-ios-red text-white';
  if (pressed.has(code)) return 'bg-ios-blue text-white';
  if (tested.has(code)) return 'bg-ios-green/70 text-white';
  return 'bg-white/10 text-zinc-300';
}
function onKeyDown(e) {
  if (tab.value !== 'keyboard' || screenTestIndex.value !== null) return;
  if (shouldIntercept(e)) e.preventDefault();
  lastKey.value = { key: e.key === ' ' ? 'Space' : e.key, code: e.code };
  if (e.repeat) {
    const st = repeatState.get(e.code);
    if (st) {
      const now = performance.now();
      if (!st.firstRepeatAt) { st.firstRepeatAt = now; repeatDelay.value = Math.round(now - st.downAt); }
      st.count += 1; st.lastAt = now;
      if (st.count >= 5 && now > st.firstRepeatAt) repeatRate.value = Math.round(st.count / ((now - st.firstRepeatAt) / 1000));
    }
    return;
  }
  logEvent('down', e);
  keyCounts[e.code] = (keyCounts[e.code] || 0) + 1;
  downAt.set(e.code, performance.now());
  repeatState.set(e.code, { downAt: performance.now(), firstRepeatAt: null, count: 0, lastAt: null });
  const gap = lastRelease.has(e.code) ? performance.now() - lastRelease.get(e.code) : null;
  if (gap !== null && isChatter(lastRelease.get(e.code), performance.now())) {
    const hit = chatterHits[e.code] || { count: 0, minGap: 999 };
    hit.count += 1; hit.minGap = Math.min(hit.minGap, Math.round(gap));
    chatterHits[e.code] = hit;
    if (hit.count >= 2) chatter.add(e.code);
  }
  pressed.add(e.code);
  tested.add(e.code);
  peakPressed.value = Math.max(peakPressed.value, pressed.size);
}
function onKeyUp(e) {
  if (tab.value !== 'keyboard') return;
  if (shouldIntercept(e)) e.preventDefault();
  logEvent('up', e);
  if (downAt.has(e.code)) { holdTimes.value.push(Math.round(performance.now() - downAt.get(e.code))); if (holdTimes.value.length > 500) holdTimes.value.shift(); downAt.delete(e.code); }
  repeatState.delete(e.code);
  pressed.delete(e.code);
  lastRelease.set(e.code, performance.now());
}
function onWindowBlur() { pressed.clear(); downAt.clear(); repeatState.clear(); }
function resetKeyboard() {
  pressed.clear(); tested.clear(); chatter.clear(); lastRelease.clear(); Object.keys(chatterHits).forEach((k) => delete chatterHits[k]);
  Object.keys(keyCounts).forEach((k) => delete keyCounts[k]);
  eventLog.value = []; holdTimes.value = []; repeatDelay.value = null; repeatRate.value = null;
  downAt.clear(); repeatState.clear(); lastEventAt = null;
  lastKey.value = null; peakPressed.value = 0;
}

/* ---------- 鼠标 ---------- */
const mouseArea = ref(null);
const trailCanvas = ref(null);
const mouseButtons = reactive([
  { id: 0, label: '左键', count: 0 },
  { id: 1, label: '中键', count: 0 },
  { id: 2, label: '右键', count: 0 },
  { id: 3, label: '侧键后退', count: 0 },
  { id: 4, label: '侧键前进', count: 0 },
]);
const wheelUp = ref(0);
const wheelDown = ref(0);
const lastDblGap = ref(null);
const mousePos = reactive({ x: 0, y: 0 });
const mouseSpeed = ref(0);
const mouseDistance = ref(0);
let lastClickAt = {};
let lastMove = null;

function onMouseDown(e) {
  if (e.button === 3 || e.button === 4) e.preventDefault(); // 侧键不触发浏览器前进/后退
  const btn = mouseButtons.find((b) => b.id === e.button);
  if (btn) btn.count += 1;
  const now = performance.now();
  const prev = lastClickAt[e.button];
  if (prev && now - prev < 600) lastDblGap.value = Math.round(now - prev);
  lastClickAt[e.button] = now;
}
function onWheel(e) {
  if (e.deltaY < 0) wheelUp.value += 1;
  else if (e.deltaY > 0) wheelDown.value += 1;
}
function onMouseMove(e) {
  const rect = mouseArea.value.getBoundingClientRect();
  const x = Math.round(e.clientX - rect.left);
  const y = Math.round(e.clientY - rect.top);
  mousePos.x = x; mousePos.y = y;
  const now = performance.now();
  if (lastMove) {
    const dist = Math.hypot(x - lastMove.x, y - lastMove.y);
    const dt = (now - lastMove.t) / 1000;
    mouseDistance.value += dist;
    if (dt > 0) mouseSpeed.value = Math.round(dist / dt);
    const canvas = trailCanvas.value;
    if (canvas) {
      if (canvas.width !== rect.width) { canvas.width = rect.width; canvas.height = rect.height; }
      const ctx = canvas.getContext('2d');
      ctx.strokeStyle = 'rgba(10,132,255,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(lastMove.x, lastMove.y); ctx.lineTo(x, y); ctx.stroke();
    }
  }
  lastMove = { x, y, t: now };
}
function resetMouse() {
  mouseButtons.forEach((b) => { b.count = 0; });
  wheelUp.value = 0; wheelDown.value = 0; lastDblGap.value = null;
  mouseDistance.value = 0; mouseSpeed.value = 0; lastClickAt = {};
  const canvas = trailCanvas.value;
  if (canvas) canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
}

/* CPS */
const cpsState = ref('idle');
const cpsClicks = ref(0);
const cpsRemain = ref(5);
let cpsTimer = null;
function resetCps() { cpsState.value = 'idle'; cpsClicks.value = 0; cpsRemain.value = 5; }
function onCpsClick() {
  if (cpsState.value === 'done') return; // 完成态点击不立即重开，防误触清掉成绩
  if (cpsState.value !== 'running') {
    cpsState.value = 'running';
    cpsClicks.value = 1;
    const start = performance.now();
    clearInterval(cpsTimer);
    cpsTimer = setInterval(() => {
      const left = 5 - (performance.now() - start) / 1000;
      cpsRemain.value = Math.max(0, left);
      if (left <= 0) { clearInterval(cpsTimer); cpsState.value = 'done'; }
    }, 50);
    return;
  }
  cpsClicks.value += 1;
}

/* ---------- 屏幕 ---------- */
const screenInfo = reactive({ resolution: '', dpr: '', colorDepth: '' });
const screenTestIndex = ref(null);
const screenOverlay = ref(null);
const screenError = ref('');
const refresh = ref(null);
const refreshBusy = ref(false);

function readScreenInfo() {
  screenInfo.resolution = `${window.screen.width}×${window.screen.height}`;
  screenInfo.dpr = String(window.devicePixelRatio || 1);
  screenInfo.colorDepth = String(window.screen.colorDepth || '');
}
async function openScreenTest(index) {
  screenError.value = '';
  screenTestIndex.value = index;
  await nextTick();
  if (!screenOverlay.value?.requestFullscreen) {
    screenError.value = '当前浏览器不支持全屏（如 iPhone Safari），已用整页覆盖代替，边缘可能有浏览器栏。';
    return;
  }
  try {
    await screenOverlay.value.requestFullscreen();
  } catch {
    screenError.value = '浏览器拒绝了全屏，已用整页覆盖代替（效果接近，边缘可能有浏览器栏）。';
  }
}
function cycleScreen(dir) {
  if (screenTestIndex.value === null) return;
  screenTestIndex.value = (screenTestIndex.value + dir + SCREEN_COLORS.length) % SCREEN_COLORS.length;
}
function onScreenKey(e) {
  if (screenTestIndex.value === null) return;
  if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); cycleScreen(1); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); cycleScreen(-1); }
  else if (e.key === 'Escape') {
    screenTestIndex.value = null;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }
}
function onFullscreenChange() {
  if (!document.fullscreenElement && screenTestIndex.value !== null && !screenError.value) {
    screenTestIndex.value = null;
  }
}
function measureRefresh() {
  refreshBusy.value = true;
  refresh.value = null;
  const stamps = [];
  const start = performance.now();
  const step = (t) => {
    stamps.push(t);
    if (t - start < 2000) requestAnimationFrame(step);
    else { refresh.value = refreshStats(stamps); refreshBusy.value = false; }
  };
  requestAnimationFrame(step);
}

/* ---------- 摄像头 / 麦克风 ---------- */
const videoEl = ref(null);
const waveCanvas = ref(null);
const camOn = ref(false);
const camBusy = ref(false);
const camError = ref('');
const camInfo = ref('');
const micOn = ref(false);
const micBusy = ref(false);
const micError = ref('');
const micLevel = ref(0);
const devices = ref([]);
const selectedCamId = ref('');
const selectedMicId = ref('');
const facing = ref('user');
const camDevices = computed(() => devices.value.filter((d) => d.kind === 'videoinput'));
const micDevices = computed(() => devices.value.filter((d) => d.kind === 'audioinput'));
let camStream = null;
let micStream = null;
let audioCtx = null;
let micRaf = null;
let fpsRaf = null;
let camGen = 0;
let micGen = 0;

function mediaErrorText(err, kind) {
  const name = err && err.name;
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return `${kind}权限被拒绝。请点浏览器地址栏左侧的权限/锁形图标，把${kind}改为「允许」后刷新页面再试；也检查系统设置里浏览器是否有${kind}权限。`;
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return `没有检测到${kind}设备，请确认设备已连接且未被禁用。`;
  if (name === 'NotReadableError') return `${kind}被其他应用占用（如会议软件），请先关闭占用它的应用再试。`;
  return `${kind}开启失败：${(err && err.message) || err}`;
}
async function refreshDevices() {
  try {
    const list = await navigator.mediaDevices.enumerateDevices();
    devices.value = list.filter((d) => d.kind === 'videoinput' || d.kind === 'audioinput');
  } catch { /* 设备列表取不到不阻断测试 */ }
}
function deviceKindLabel(kind) {
  return kind === 'videoinput' ? '摄像头' : '麦克风';
}
async function startCamera() {
  const gen = ++camGen;
  camBusy.value = true; camError.value = '';
  try {
    const video = selectedCamId.value
      ? { deviceId: { exact: selectedCamId.value } }
      : { facingMode: facing.value };
    const stream = await navigator.mediaDevices.getUserMedia({ video, audio: false });
    if (gen !== camGen) { stream.getTracks().forEach((t) => t.stop()); return; } // 已停止/切换，立即释放防泄漏
    camStream = stream;
    const track = camStream.getVideoTracks()[0];
    videoEl.value.srcObject = camStream;
    await videoEl.value.play().catch(() => {});
    camOn.value = true;
    const s = track.getSettings ? track.getSettings() : {};
    camInfo.value = `${s.width || videoEl.value.videoWidth || '?'}×${s.height || videoEl.value.videoHeight || '?'}${s.frameRate ? ` · ${Math.round(s.frameRate)} fps` : ''}${track.label ? ` · ${track.label}` : ''}`;
    measureCamFps();
    refreshDevices();
  } catch (err) {
    camError.value = mediaErrorText(err, '摄像头');
  } finally { camBusy.value = false; }
}
function measureCamFps() {
  const video = videoEl.value;
  if (!video || typeof video.requestVideoFrameCallback !== 'function') return;
  let frames = 0;
  const start = performance.now();
  const cb = () => {
    if (!camOn.value) return;
    frames += 1;
    const elapsed = (performance.now() - start) / 1000;
    if (elapsed >= 2) {
      const fps = Math.round(frames / elapsed);
      camInfo.value = camInfo.value.replace(/ · 实测约 \d+ fps$/, '') + ` · 实测约 ${fps} fps`;
      return;
    }
    fpsRaf = video.requestVideoFrameCallback(cb);
  };
  fpsRaf = video.requestVideoFrameCallback(cb);
}
function stopCamera() {
  camGen += 1;
  if (camStream) camStream.getTracks().forEach((t) => t.stop());
  camStream = null;
  camOn.value = false;
  if (videoEl.value) videoEl.value.srcObject = null;
}
async function startMic() {
  const gen = ++micGen;
  micBusy.value = true; micError.value = '';
  try {
    const audio = selectedMicId.value ? { deviceId: { exact: selectedMicId.value } } : true;
    const stream = await navigator.mediaDevices.getUserMedia({ audio, video: false });
    if (gen !== micGen) { stream.getTracks().forEach((t) => t.stop()); return; }
    micStream = stream;
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const source = audioCtx.createMediaStreamSource(micStream);
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 2048;
    source.connect(analyser);
    micOn.value = true;
    const data = new Uint8Array(analyser.fftSize);
    const draw = () => {
      if (!micOn.value) return;
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) { const v = (data[i] - 128) / 128; sum += v * v; }
      const rms = Math.sqrt(sum / data.length);
      micLevel.value = Math.min(100, Math.round(rms * 300));
      const canvas = waveCanvas.value;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = 'rgba(0,0,0,0.85)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = '#30d158';
        ctx.lineWidth = 2;
        ctx.beginPath();
        const stepX = canvas.width / data.length;
        for (let i = 0; i < data.length; i++) {
          const y = (data[i] / 255) * canvas.height;
          if (i === 0) ctx.moveTo(0, y); else ctx.lineTo(i * stepX, y);
        }
        ctx.stroke();
      }
      micRaf = requestAnimationFrame(draw);
    };
    draw();
    refreshDevices();
  } catch (err) {
    micError.value = mediaErrorText(err, '麦克风');
  } finally { micBusy.value = false; }
}
function stopMic() {
  micGen += 1;
  if (micStream) micStream.getTracks().forEach((t) => t.stop());
  micStream = null;
  micOn.value = false;
  micLevel.value = 0;
  if (micRaf) cancelAnimationFrame(micRaf);
  if (audioCtx) { audioCtx.close().catch(() => {}); audioCtx = null; }
}

/* ---------- 扬声器 ---------- */
const toneFreq = ref(440);
const toneVolume = ref(8);
const tonePlaying = ref(false);
const sweeping = ref(false);
const sweepFreq = ref(0);
let toneCtx = null;
let toneNodes = null;
let sweepTimer = null;

function startVolumeSlider(event) {
  const el = event.currentTarget;
  el.setPointerCapture?.(event.pointerId);
  const update = (e) => {
    const rect = el.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    toneVolume.value = Math.round(ratio * 30);
  };
  update(event);
  const move = (e) => update(e);
  const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
}
function ensureToneCtx() {
  if (!toneCtx) toneCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (toneCtx.state === 'suspended') toneCtx.resume();
  return toneCtx;
}
function playTone(pan) {
  stopTone();
  const ctx = ensureToneCtx();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.value = toneFreq.value;
  gain.gain.value = toneVolume.value / 100;
  let tail = gain;
  if (typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    gain.connect(panner);
    tail = panner;
  }
  osc.connect(gain);
  tail.connect(ctx.destination);
  osc.start();
  toneNodes = { osc, gain };
  tonePlaying.value = true;
  // 3 秒自动停，避免忘记关
  sweepTimer = setTimeout(stopTone, 3000);
}
function playSweep() {
  stopTone();
  const ctx = ensureToneCtx();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  gain.gain.value = toneVolume.value / 100;
  osc.frequency.setValueAtTime(100, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(16000, ctx.currentTime + 6);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 6.1);
  toneNodes = { osc, gain };
  sweeping.value = true;
  const start = performance.now();
  const tick = () => {
    if (!sweeping.value) return;
    const p = (performance.now() - start) / 6000;
    if (p >= 1) { stopTone(); return; }
    sweepFreq.value = Math.round(100 * Math.pow(160, p));
    sweepTimer = setTimeout(tick, 100);
  };
  tick();
}
function stopTone() {
  clearTimeout(sweepTimer);
  if (toneNodes) {
    try { toneNodes.osc.stop(); } catch { /* 已停止 */ }
    try { toneNodes.osc.disconnect(); toneNodes.gain.disconnect(); } catch { /* 忽略 */ }
    toneNodes = null;
  }
  tonePlaying.value = false;
  sweeping.value = false;
}

/* ---------- 系统信息 ---------- */
const systemRows = ref([]);
const copyState = ref('');
let systemInfo = {};
function refreshSystem() {
  const nav = navigator;
  const conn = nav.connection || {};
  systemInfo = {
    platform: (nav.userAgentData && nav.userAgentData.platform) || nav.platform || null,
    userAgent: nav.userAgent || null,
    language: nav.language || null,
    screen: `${window.screen.width}×${window.screen.height}`,
    availScreen: `${window.screen.availWidth}×${window.screen.availHeight}`,
    viewport: `${window.innerWidth}×${window.innerHeight}`,
    dpr: window.devicePixelRatio || null,
    colorDepth: window.screen.colorDepth || null,
    maxTouchPoints: nav.maxTouchPoints ?? null,
    hardwareConcurrency: nav.hardwareConcurrency || null,
    deviceMemory: nav.deviceMemory || null,
    networkType: conn.effectiveType ? `${conn.effectiveType}${conn.type ? `（${conn.type}）` : ''}` : null,
    downlink: conn.downlink || null,
    online: nav.onLine,
  };
  systemRows.value = [
    { label: '操作系统/平台', value: systemInfo.platform },
    { label: '浏览器', value: systemInfo.userAgent },
    { label: '语言', value: systemInfo.language },
    { label: '屏幕分辨率', value: systemInfo.screen },
    { label: '可用区域', value: systemInfo.availScreen },
    { label: '窗口大小', value: systemInfo.viewport },
    { label: '设备像素比 DPR', value: systemInfo.dpr },
    { label: '色深', value: systemInfo.colorDepth ? `${systemInfo.colorDepth} 位` : null },
    { label: '触控点数', value: systemInfo.maxTouchPoints },
    { label: 'CPU 逻辑核心', value: systemInfo.hardwareConcurrency },
    { label: '设备内存', value: systemInfo.deviceMemory ? `约 ${systemInfo.deviceMemory} GB（粗略值）` : null },
    { label: '网络类型', value: systemInfo.networkType },
    { label: '网络下行估算', value: systemInfo.downlink ? `${systemInfo.downlink} Mbps（估算）` : null },
    { label: '在线状态', value: systemInfo.online ? '在线' : '离线' },
  ];
}
async function copyReport() {
  refreshSystem();
  const info = { ...systemInfo };
  if (tested.size) {
    info.keyboard = `已测 ${testedInLayout.value}/${layoutCodes.value.length} 键（${KEYBOARD_LAYOUTS[layoutId.value].label}），疑似连击 ${chatter.size} 个${chatter.size ? `：${[...chatter].join('、')}` : ''}`;
  }
  if (refresh.value) info.refreshHz = refresh.value.hz;
  const ok = await copyText(buildSystemReport(info));
  copyState.value = ok ? 'ok' : 'fail';
  setTimeout(() => { copyState.value = ''; }, 2500);
}

onMounted(() => {
  readScreenInfo();
  refreshDevices();
  refreshSystem();
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keydown', onScreenKey);
  window.addEventListener('keyup', onKeyUp);
  document.addEventListener('fullscreenchange', onFullscreenChange);
  window.addEventListener('resize', readScreenInfo);
  window.addEventListener('blur', onWindowBlur);
  document.addEventListener('visibilitychange', onWindowBlur);
});
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown);
  window.removeEventListener('keydown', onScreenKey);
  window.removeEventListener('keyup', onKeyUp);
  document.removeEventListener('fullscreenchange', onFullscreenChange);
  window.removeEventListener('resize', readScreenInfo);
  window.removeEventListener('blur', onWindowBlur);
  document.removeEventListener('visibilitychange', onWindowBlur);
  stopCamera();
  stopMic();
  stopTone();
  clearInterval(cpsTimer);
});
</script>
