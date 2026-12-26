<template>
  <div ref="rootEl" class="drag-root space-y-2.5 md:space-y-3">
    <!-- 工具栏：形状库 -->
    <div class="shape-bar flex flex-nowrap md:flex-wrap items-center gap-1.5 overflow-x-auto md:overflow-visible">
      <span class="text-[0.8125rem] text-zinc-400 mr-1 hidden md:inline">形状</span>
      <button v-for="s in SHAPE_TYPES" :key="s.type" type="button" :data-shape-type="s.type"
        draggable="true" :title="`点击添加到画布中心，或拖到画布上：${s.label}`"
        class="shape-btn shrink-0 px-2 py-1.5 md:px-2.5 rounded-2xl md:rounded-full text-[0.8125rem] font-medium transition-all inline-flex flex-col md:flex-row items-center justify-center gap-0.5 md:gap-1.5 cursor-grab active:cursor-grabbing min-w-[54px] min-h-[48px] md:min-w-0 md:min-h-0"
        :class="activeTool === 'freehand' && s.type === 'freehand' ? 'bg-ios-blue text-white' : 'liquid-glass-inset'"
        @click="onShapeButton(s.type)" @dragstart="onPaletteDragStart($event, s.type)">
        <svg width="18" height="14" viewBox="0 0 36 28" class="shrink-0" aria-hidden="true">
          <rect v-if="s.type === 'rect'" x="3" y="5" width="30" height="18" fill="none" stroke="currentColor" stroke-width="2" />
          <rect v-else-if="s.type === 'roundRect'" x="3" y="5" width="30" height="18" rx="7" fill="none" stroke="currentColor" stroke-width="2" />
          <polygon v-else-if="s.type === 'diamond'" points="18,2 34,14 18,26 2,14" fill="none" stroke="currentColor" stroke-width="2" />
          <ellipse v-else-if="s.type === 'ellipse'" cx="18" cy="14" rx="15" ry="10" fill="none" stroke="currentColor" stroke-width="2" />
          <polygon v-else-if="s.type === 'parallelogram'" points="10,5 33,5 26,23 3,23" fill="none" stroke="currentColor" stroke-width="2" />
          <path v-else-if="s.type === 'cylinder'" d="M6,7 a12,4 0 0 0 24,0 a12,4 0 0 0 -24,0 M6,7 v14 a12,4 0 0 0 24,0 V7" fill="none" stroke="currentColor" stroke-width="2" />
          <path v-else-if="s.type === 'document'" d="M6,3 h24 v18 q-6,-4 -12,0 q-6,4 -12,0 z" fill="none" stroke="currentColor" stroke-width="2" />
          <path v-else-if="s.type === 'cloud'" d="M10,22 a6,6 0 0 1 1,-12 a8,8 0 0 1 15,-2 a6,6 0 0 1 2,14 z" fill="none" stroke="currentColor" stroke-width="2" />
          <text v-else-if="s.type === 'text'" x="18" y="19" text-anchor="middle" font-size="15" fill="currentColor" font-weight="600">T</text>
          <path v-else d="M4,22 C10,6 16,24 22,10 S30,16 33,8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        </svg>
        <span class="text-[0.625rem] leading-none md:text-[0.8125rem]">{{ s.label }}</span>
      </button>
      <button type="button" data-action="more" class="md:hidden shrink-0 ml-auto px-3 min-h-[48px] rounded-2xl bg-ios-blue text-white text-[0.8125rem] font-semibold inline-flex flex-col items-center justify-center gap-0.5" @click="showMore = true">
        <IconDots class="w-5 h-5" /><span class="text-[0.625rem] leading-none">更多</span>
      </button>
    </div>

    <!-- 工具栏：操作（桌面） -->
    <div class="hidden md:flex flex-wrap items-center gap-1.5">
      <button type="button" data-action="undo" :disabled="!undoStack.length" title="撤销 (Ctrl+Z)" class="tool-btn" @click="undo"><IconArrowBackUp class="w-4 h-4" /> 撤销</button>
      <button type="button" data-action="redo" :disabled="!redoStack.length" title="重做 (Ctrl+Shift+Z)" class="tool-btn" @click="redo"><IconArrowForwardUp class="w-4 h-4" /> 重做</button>
      <button type="button" data-action="copy" :disabled="!selectedIds.length" title="复制 (Ctrl+C)" class="tool-btn" @click="copySelection"><IconCopy class="w-4 h-4" /> 复制</button>
      <button type="button" data-action="paste" :disabled="!clipboard" title="粘贴 (Ctrl+V)" class="tool-btn" @click="pasteClipboard"><IconClipboard class="w-4 h-4" /> 粘贴</button>
      <button type="button" data-action="delete" :disabled="!selectedIds.length && !selectedConnectorId" title="删除 (Delete)" class="tool-btn" @click="deleteSelection"><IconTrash class="w-4 h-4" /> 删除</button>
      <span class="w-px h-5 bg-white/15 mx-1 hidden sm:block"></span>
      <button type="button" :class="activeTool === 'pan' ? 'tool-btn-active' : 'tool-btn'" title="平移画布（或按住空格拖动）" @click="activeTool = activeTool === 'pan' ? 'select' : 'pan'"><IconHandMove class="w-4 h-4" /> 平移</button>
      <button type="button" title="缩小" class="tool-btn" @click="zoomBy(0.8)"><IconZoomOut class="w-4 h-4" /></button>
      <span class="text-[0.8125rem] text-zinc-400 w-11 text-center">{{ Math.round(view.k * 100) }}%</span>
      <button type="button" title="放大" class="tool-btn" @click="zoomBy(1.25)"><IconZoomIn class="w-4 h-4" /></button>
      <button type="button" class="tool-btn" @click="fitContent">适配内容</button>
      <button type="button" class="tool-btn" @click="resetView">100%</button>
      <span class="w-px h-5 bg-white/15 mx-1 hidden sm:block"></span>
      <label class="flex items-center gap-1.5 text-[0.8125rem] text-zinc-300 cursor-pointer select-none">
        <input type="checkbox" class="w-4 h-4 accent-[#007AFF]" v-model="showGrid" /> 网格
      </label>
      <label class="flex items-center gap-1.5 text-[0.8125rem] text-zinc-300 cursor-pointer select-none">
        <input type="checkbox" class="w-4 h-4 accent-[#007AFF]" v-model="snapGrid" /> 吸附网格
      </label>
      <button type="button" class="tool-btn ml-auto" @click="showShortcuts = !showShortcuts"><IconKeyboard class="w-4 h-4" /> 快捷键</button>
    </div>

    <div v-if="showShortcuts" class="px-4 py-3 rounded-[14px] liquid-glass-inset text-[0.8125rem] text-zinc-300 leading-relaxed">
      双击形状/连线改文字 · 从形状边缘圆点拖到另一个形状连线 · 拖空白处框选，Shift 点选加选 · 空格+拖动或滚轮平移，Ctrl+滚轮缩放，双指捏合缩放 · Ctrl+C/V 复制粘贴，Ctrl+D 快速复制 · Delete 删除 · Ctrl+Z 撤销，Ctrl+Shift+Z 重做 · 方向键微调位置 · Esc 取消选择
    </div>

    <!-- 模板 + 工程文件（桌面） -->
    <div class="hidden md:flex flex-wrap items-center gap-1.5">
      <span class="text-[0.8125rem] text-zinc-400 inline-flex items-center gap-1 mr-1"><IconTemplate class="w-4 h-4" /> 模板</span>
      <button v-for="t in DRAG_TEMPLATES" :key="t.key" type="button" data-drag-template class="tool-btn" @click="loadTemplate(t)">{{ t.label }}</button>
      <span class="w-px h-5 bg-white/15 mx-1 hidden sm:block"></span>
      <button type="button" class="tool-btn" @click="exportJson"><IconFileExport class="w-4 h-4" /> 导出工程</button>
      <button type="button" class="tool-btn" @click="jsonInput?.click()"><IconFileImport class="w-4 h-4" /> 导入工程</button>
      <input ref="jsonInput" type="file" accept=".json,application/json" class="hidden" @change="onImportJson" />
      <button type="button" class="tool-btn text-red-300" @click="clearCanvas"><IconEraser class="w-4 h-4" /> 清空</button>
    </div>

    <!-- 画布 -->
    <div ref="container" data-testid="drag-canvas-wrap" class="canvas-wrap relative rounded-[18px] border border-white/10 overflow-hidden select-none"
      style="background: #f7f7f8;">
      <svg ref="svgEl" data-testid="drag-canvas" class="w-full h-full block touch-none"
        :style="{ cursor: activeTool === 'pan' || spaceDown ? 'grab' : activeTool === 'freehand' ? 'crosshair' : 'default' }"
        @pointerdown="onCanvasPointerDown" @pointermove="onPointerMove" @pointerup="onPointerUp" @pointercancel="onPointerUp"
        @wheel.prevent="onWheel" @dragover.prevent @drop.prevent="onDrop">
        <defs>
          <pattern id="drag-grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M20,0 H0 V20" fill="none" stroke="#e4e4e7" stroke-width="1" />
          </pattern>
          <marker v-for="c in connectors" :key="`m-${c.id}`" :id="`arrow-${c.id}`" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto" markerUnits="strokeWidth">
            <path d="M0,0 L8,3 L0,6 z" :fill="c.color" />
          </marker>
          <marker v-for="c in connectors" :key="`ms-${c.id}`" :id="`arrow-start-${c.id}`" markerWidth="10" markerHeight="10" refX="1" refY="3" orient="auto" markerUnits="strokeWidth">
            <path d="M8,0 L0,3 L8,6 z" :fill="c.color" />
          </marker>
        </defs>
        <g ref="viewport" :transform="`translate(${view.x},${view.y}) scale(${view.k})`">
          <rect v-if="showGrid" data-ui="1" :x="gridRect.x" :y="gridRect.y" :width="gridRect.w" :height="gridRect.h" fill="url(#drag-grid)" pointer-events="none" />

          <!-- 连线 -->
          <g v-for="c in connectors" :key="c.id">
            <path :d="connectorPath(c)" fill="none" stroke="transparent" :stroke-width="Math.max(14, c.width + 10)"
              class="cursor-pointer" data-connector-hit :data-connector-id="c.id"
              @pointerdown.stop="onConnectorPointerDown($event, c)" @dblclick.stop="startEditConnector(c)" />
            <path :d="connectorPath(c)" fill="none" :stroke="selectedConnectorId === c.id ? '#0a84ff' : c.color"
              :stroke-width="c.width" :stroke-dasharray="c.dash === 'dashed' ? '7,5' : undefined" stroke-linejoin="round"
              :marker-end="c.arrow !== 'none' ? `url(#arrow-${c.id})` : undefined"
              :marker-start="c.arrow === 'both' ? `url(#arrow-start-${c.id})` : undefined" pointer-events="none" />
            <text v-if="c.label" :x="connectorLabelPos(c).x" :y="connectorLabelPos(c).y" text-anchor="middle" dominant-baseline="central"
              font-size="13" fill="#3f3f46" stroke="#f7f7f8" stroke-width="4" paint-order="stroke" pointer-events="none"
              style="font-family: -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif;">{{ c.label }}</text>
          </g>

          <!-- 临时连线 -->
          <path v-if="tempConnector" data-ui="1" :d="tempConnectorPath" fill="none" stroke="#0a84ff" stroke-width="2" stroke-dasharray="6,4" pointer-events="none" />
          <polyline v-if="freehandDraft.length > 1" data-ui="1" :points="freehandDraft.map(p => `${p.x},${p.y}`).join(' ')"
            fill="none" stroke="#27272a" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" pointer-events="none" />

          <!-- 形状 -->
          <g v-for="s in shapes" :key="s.id" :data-shape-id="s.id" :data-shape-type="s.type"
            class="cursor-move" @pointerdown.stop="onShapePointerDown($event, s)" @dblclick.stop="startEditShape(s)"
            @pointerenter="hoverId = s.id" @pointerleave="hoverId = null">
            <rect v-if="s.type === 'rect'" :x="s.x" :y="s.y" :width="s.w" :height="s.h" :fill="s.fill" :stroke="s.stroke" :stroke-width="s.strokeWidth" />
            <rect v-else-if="s.type === 'roundRect'" :x="s.x" :y="s.y" :width="s.w" :height="s.h" rx="14" :fill="s.fill" :stroke="s.stroke" :stroke-width="s.strokeWidth" />
            <polygon v-else-if="s.type === 'diamond'" :points="`${s.x + s.w / 2},${s.y} ${s.x + s.w},${s.y + s.h / 2} ${s.x + s.w / 2},${s.y + s.h} ${s.x},${s.y + s.h / 2}`"
              :fill="s.fill" :stroke="s.stroke" :stroke-width="s.strokeWidth" stroke-linejoin="round" />
            <ellipse v-else-if="s.type === 'ellipse'" :cx="s.x + s.w / 2" :cy="s.y + s.h / 2" :rx="s.w / 2" :ry="s.h / 2" :fill="s.fill" :stroke="s.stroke" :stroke-width="s.strokeWidth" />
            <polygon v-else-if="s.type === 'parallelogram'" :points="parallelogramPoints(s)" :fill="s.fill" :stroke="s.stroke" :stroke-width="s.strokeWidth" stroke-linejoin="round" />
            <path v-else-if="s.type === 'cylinder'" :d="cylinderPath(s)" :fill="s.fill" :stroke="s.stroke" :stroke-width="s.strokeWidth" />
            <path v-else-if="s.type === 'document'" :d="documentPath(s)" :fill="s.fill" :stroke="s.stroke" :stroke-width="s.strokeWidth" stroke-linejoin="round" />
            <path v-else-if="s.type === 'cloud'" :d="CLOUD_PATH" :transform="`translate(${s.x},${s.y}) scale(${s.w / 100},${s.h / 62})`"
              :fill="s.fill" :stroke="s.stroke" :stroke-width="s.strokeWidth / Math.max(0.4, (s.w / 100 + s.h / 62) / 2)" stroke-linejoin="round" />
            <rect v-else-if="s.type === 'text'" :x="s.x" :y="s.y" :width="s.w" :height="s.h" fill="transparent" stroke="none" />
            <polyline v-else-if="s.type === 'freehand'" :points="(s.points || []).map(p => `${p.x},${p.y}`).join(' ')"
              fill="none" :stroke="s.stroke" :stroke-width="s.strokeWidth + 1" stroke-linecap="round" stroke-linejoin="round" />
            <text v-if="s.type !== 'freehand' && s.text" :x="s.x + s.w / 2" :y="s.y + s.h / 2" text-anchor="middle"
              :font-size="s.fontSize" :fill="s.textColor" pointer-events="none"
              style="font-family: -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif;">
              <tspan v-for="(line, i) in shapeTextLines(s)" :key="i" :x="s.x + s.w / 2"
                :dy="i === 0 ? `${-(shapeTextLines(s).length - 1) * 0.62}em` : '1.24em'" dominant-baseline="central">{{ line }}</tspan>
            </text>
          </g>

          <!-- 对齐参考线 -->
          <g data-ui="1" pointer-events="none">
            <line v-for="(g, i) in guides" :key="i"
              :x1="g.axis === 'x' ? g.v : gridRect.x" :x2="g.axis === 'x' ? g.v : gridRect.x + gridRect.w"
              :y1="g.axis === 'y' ? g.v : gridRect.y" :y2="g.axis === 'y' ? g.v : gridRect.y + gridRect.h"
              stroke="#ff453a" stroke-width="1" stroke-dasharray="5,4" />
          </g>

          <!-- 选中框与手柄 -->
          <g data-ui="1">
            <rect v-for="s in selectedShapes" :key="`sel-${s.id}`" :x="s.x - 3" :y="s.y - 3" :width="s.w + 6" :height="s.h + 6"
              fill="none" stroke="#0a84ff" stroke-width="1.6" stroke-dasharray="6,4" pointer-events="none" />
            <template v-if="selectedShapes.length === 1">
              <rect v-for="hd in resizeHandles(selectedShapes[0])" :key="hd.key" :data-handle="hd.key"
                :x="hd.x - handleSize / 2" :y="hd.y - handleSize / 2" :width="handleSize" :height="handleSize"
                fill="#ffffff" stroke="#0a84ff" stroke-width="1.6" :style="{ cursor: hd.cursor }"
                @pointerdown.stop="onHandlePointerDown($event, selectedShapes[0], hd.key)" />
            </template>
            <template v-if="anchorShape">
              <circle v-for="a in ANCHORS" :key="a" :data-anchor="a" :data-anchor-shape="anchorShape.id"
                :cx="anchorPoint(anchorShape, a).x" :cy="anchorPoint(anchorShape, a).y" :r="7 / Math.max(view.k, 0.5)"
                fill="#ffffff" stroke="#0a84ff" stroke-width="2" class="cursor-crosshair"
                @pointerdown.stop="onAnchorPointerDown($event, anchorShape, a)" />
            </template>
            <rect v-if="marquee" :x="marquee.x" :y="marquee.y" :width="marquee.w" :height="marquee.h"
              fill="rgba(10,132,255,0.12)" stroke="#0a84ff" stroke-width="1" pointer-events="none" />
          </g>
        </g>
      </svg>

      <div v-if="!shapes.length" class="absolute inset-0 flex items-center justify-center pointer-events-none px-6 text-center">
        <p class="text-[0.875rem] text-zinc-500">点上方形状添加到画布，或选一个模板开始；双击形状改文字，从形状边缘圆点拖出连线</p>
      </div>

      <textarea v-if="editing" ref="editBox" v-model="editing.value" data-testid="shape-editor"
        class="absolute z-10 px-2 py-1 rounded-lg border-2 border-[#0a84ff] bg-white text-zinc-800 text-center outline-none resize-none shadow-lg"
        :style="editing.style" @blur="commitEdit" @keydown.esc.stop="cancelEdit" @keydown.enter.ctrl.prevent="commitEdit" @pointerdown.stop></textarea>
    </div>

    <!-- 样式面板 -->
    <Teleport to="body" :disabled="!isMobile">
    <div v-if="props.active && selectedShapes.length" data-testid="style-panel" class="style-panel flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 rounded-[14px] liquid-glass-inset"
      @pointerdown="captureStyleBefore" @focusin="captureStyleBefore">
      <span class="text-[0.8125rem] text-zinc-300 font-medium">已选 {{ selectedShapes.length }} 个形状</span>
      <button type="button" class="md:hidden ml-auto tool-btn" @click="selectOnly(null)">收起</button>
      <div class="flex items-center gap-1.5">
        <span class="text-[0.8125rem] text-zinc-400">填充</span>
        <button v-for="c in FILL_PRESETS" :key="c" type="button" :title="c" class="w-6 h-6 rounded-full border border-white/30"
          :style="{ background: c }" @click="applyShapeStyle({ fill: c })"></button>
        <input type="color" class="w-7 h-7 rounded cursor-pointer bg-transparent" :value="colorInputValue(selectedShapes[0].fill)"
          @input="applyShapeStyle({ fill: $event.target.value }, true)" @change="finalizeStyle" />
      </div>
      <div class="flex items-center gap-1.5">
        <span class="text-[0.8125rem] text-zinc-400">边框</span>
        <button v-for="c in STROKE_PRESETS" :key="c" type="button" :title="c" class="w-6 h-6 rounded-full border border-white/30"
          :style="{ background: c }" @click="applyShapeStyle({ stroke: c })"></button>
        <input type="color" class="w-7 h-7 rounded cursor-pointer bg-transparent" :value="colorInputValue(selectedShapes[0].stroke)"
          @input="applyShapeStyle({ stroke: $event.target.value }, true)" @change="finalizeStyle" />
      </div>
      <div class="flex items-center gap-1.5">
        <span class="text-[0.8125rem] text-zinc-400">文字</span>
        <input type="color" class="w-7 h-7 rounded cursor-pointer bg-transparent" :value="colorInputValue(selectedShapes[0].textColor)"
          @input="applyShapeStyle({ textColor: $event.target.value }, true)" @change="finalizeStyle" />
      </div>
      <label class="flex items-center gap-2 text-[0.8125rem] text-zinc-400">线宽
        <input type="range" min="0.5" max="8" step="0.5" class="w-24 accent-[#007AFF]" :value="selectedShapes[0].strokeWidth"
          @input="applyShapeStyle({ strokeWidth: Number($event.target.value) }, true)" @change="finalizeStyle" />
      </label>
      <label class="flex items-center gap-2 text-[0.8125rem] text-zinc-400">字号
        <input type="range" min="10" max="40" step="1" class="w-24 accent-[#007AFF]" :value="selectedShapes[0].fontSize"
          @input="applyShapeStyle({ fontSize: Number($event.target.value) }, true)" @change="finalizeStyle" />
        <span class="text-zinc-300 w-8">{{ selectedShapes[0].fontSize }}</span>
      </label>
      <div class="flex items-center gap-1.5">
        <span class="text-[0.8125rem] text-zinc-400">图层</span>
        <button type="button" class="tool-btn" @click="layerOp('top')">置顶</button>
        <button type="button" class="tool-btn" @click="layerOp('up')">上移</button>
        <button type="button" class="tool-btn" @click="layerOp('down')">下移</button>
        <button type="button" class="tool-btn" @click="layerOp('bottom')">置底</button>
      </div>
    </div>

    </Teleport>
    <Teleport to="body" :disabled="!isMobile">
    <div v-if="props.active && !selectedShapes.length && selectedConnector" data-testid="style-panel" class="style-panel flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 rounded-[14px] liquid-glass-inset"
      @pointerdown="captureStyleBefore" @focusin="captureStyleBefore">
      <span class="text-[0.8125rem] text-zinc-300 font-medium">已选连线{{ selectedConnector.label ? `「${selectedConnector.label}」` : '' }}</span>
      <button type="button" class="md:hidden ml-auto tool-btn" @click="selectedConnectorId = null">收起</button>
      <div class="flex items-center gap-1.5">
        <span class="text-[0.8125rem] text-zinc-400">箭头</span>
        <button v-for="a in ARROW_OPTIONS" :key="a.key" type="button" class="px-3 py-1.5 rounded-full text-[0.8125rem] font-medium transition-all"
          :class="selectedConnector.arrow === a.key ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300 hover:text-white'"
          @click="applyConnectorStyle({ arrow: a.key })">{{ a.label }}</button>
      </div>
      <div class="flex items-center gap-1.5">
        <span class="text-[0.8125rem] text-zinc-400">走向</span>
        <button v-for="r in ROUTE_OPTIONS" :key="r.key" type="button" class="px-3 py-1.5 rounded-full text-[0.8125rem] font-medium transition-all"
          :class="selectedConnector.route === r.key ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300 hover:text-white'"
          @click="applyConnectorStyle({ route: r.key })">{{ r.label }}</button>
      </div>
      <div class="flex items-center gap-1.5">
        <span class="text-[0.8125rem] text-zinc-400">线型</span>
        <button v-for="d in DASH_OPTIONS" :key="d.key" type="button" class="px-3 py-1.5 rounded-full text-[0.8125rem] font-medium transition-all"
          :class="selectedConnector.dash === d.key ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300 hover:text-white'"
          @click="applyConnectorStyle({ dash: d.key })">{{ d.label }}</button>
      </div>
      <div class="flex items-center gap-1.5">
        <span class="text-[0.8125rem] text-zinc-400">颜色</span>
        <button v-for="c in STROKE_PRESETS" :key="c" type="button" :title="c" class="w-6 h-6 rounded-full border border-white/30"
          :style="{ background: c }" @click="applyConnectorStyle({ color: c })"></button>
        <input type="color" class="w-7 h-7 rounded cursor-pointer bg-transparent" :value="colorInputValue(selectedConnector.color)"
          @input="applyConnectorStyle({ color: $event.target.value }, true)" @change="finalizeStyle" />
      </div>
      <label class="flex items-center gap-2 text-[0.8125rem] text-zinc-400">线宽
        <input type="range" min="0.5" max="8" step="0.5" class="w-24 accent-[#007AFF]" :value="selectedConnector.width"
          @input="applyConnectorStyle({ width: Number($event.target.value) }, true)" @change="finalizeStyle" />
      </label>
      <button type="button" class="tool-btn" @click="startEditConnector(selectedConnector)">改标签</button>
    </div>

    </Teleport>

    <!-- 导出（桌面） -->
    <div class="hidden md:flex flex-wrap items-center gap-3">
      <div class="flex items-center gap-1.5">
        <span class="text-[0.8125rem] text-zinc-400">PNG 倍率</span>
        <button v-for="s in [1, 2, 3]" :key="s" type="button" @click="pngScale = s"
          class="px-2.5 min-h-[36px] rounded-full text-[0.8125rem] font-medium transition-all"
          :class="pngScale === s ? 'bg-ios-blue text-white' : 'liquid-glass-inset text-zinc-300 hover:text-white'">{{ s }}x</button>
      </div>
      <label class="flex items-center gap-2 text-[0.8125rem] text-zinc-300 cursor-pointer select-none">
        <input type="checkbox" class="w-4 h-4 accent-[#007AFF]" v-model="transparentBg" /> 透明底
      </label>
      <button type="button" data-action="export-png" :disabled="!shapes.length" @click="exportPng"
        class="px-5 py-2.5 rounded-full bg-ios-green text-white text-[0.875rem] font-semibold disabled:opacity-40 active:scale-[0.97] transition-all inline-flex items-center gap-1.5">
        <IconPhoto class="w-4 h-4" /> 导出 PNG
      </button>
      <button type="button" data-action="export-svg" :disabled="!shapes.length" @click="exportSvg"
        class="px-4 py-2.5 rounded-full liquid-glass-inset text-[0.875rem] text-zinc-200 hover:text-white transition disabled:opacity-40 inline-flex items-center gap-1.5">
        <IconDownload class="w-4 h-4" /> 导出 SVG
      </button>
      <span class="text-[0.8125rem] text-zinc-500">草稿自动保存在本浏览器；导出按内容裁边。文字用系统字体，换设备打开 SVG 字体可能略有差异。</span>
    </div>
    <Teleport to="body">
    <!-- 移动端底部操作栏 -->
    <div v-show="props.active && barVisible" class="mobile-bottom-bar md:hidden" data-testid="mobile-bottom-bar">
      <button type="button" data-m-action="undo" :disabled="!undoStack.length" aria-label="撤销" @click="undo"><IconArrowBackUp class="w-5 h-5" /><span>撤销</span></button>
      <button type="button" data-m-action="redo" :disabled="!redoStack.length" aria-label="重做" @click="redo"><IconArrowForwardUp class="w-5 h-5" /><span>重做</span></button>
      <button type="button" data-m-action="copy" :disabled="!selectedIds.length" aria-label="复制" @click="copySelection"><IconCopy class="w-5 h-5" /><span>复制</span></button>
      <button type="button" data-m-action="delete" :disabled="!selectedIds.length && !selectedConnectorId" aria-label="删除" @click="deleteSelection"><IconTrash class="w-5 h-5" /><span>删除</span></button>
      <button type="button" data-m-action="zoom-out" aria-label="缩小" @click="zoomBy(0.8)"><IconZoomOut class="w-5 h-5" /><span>缩小</span></button>
      <span class="mobile-zoom-pct">{{ Math.round(view.k * 100) }}%</span>
      <button type="button" data-m-action="zoom-in" aria-label="放大" @click="zoomBy(1.25)"><IconZoomIn class="w-5 h-5" /><span>放大</span></button>
      <button type="button" data-m-action="fit" aria-label="适配内容" @click="fitContent"><IconMaximize class="w-5 h-5" /><span>适配</span></button>
      <button type="button" data-m-action="export" :disabled="!shapes.length" aria-label="导出" class="mobile-export-btn" @click="showExport = true"><IconDownload class="w-5 h-5" /><span>导出</span></button>
    </div>

    <!-- 移动端「更多」弹层 -->
    <div v-if="showMore" class="md:hidden fixed inset-0 z-[90]" data-testid="more-sheet">
      <div class="absolute inset-0 bg-black/40" @click="showMore = false"></div>
      <div class="mobile-sheet">
        <div class="flex items-center justify-between mb-3">
          <span class="font-semibold text-[0.9375rem]">模板与设置</span>
          <button type="button" class="tool-btn" @click="showMore = false">关闭</button>
        </div>
        <div class="flex flex-wrap gap-2">
          <button v-for="t in DRAG_TEMPLATES" :key="t.key" type="button" data-m-template class="tool-btn sheet-btn" @click="showMore = false; loadTemplate(t)">{{ t.label }}</button>
        </div>
        <div class="flex flex-wrap gap-2 mt-3">
          <button type="button" class="tool-btn sheet-btn" :disabled="!clipboard" @click="showMore = false; pasteClipboard()"><IconClipboard class="w-4 h-4" /> 粘贴</button>
          <button type="button" class="tool-btn sheet-btn" :class="activeTool === 'pan' ? 'tool-btn-active' : ''" @click="activeTool = activeTool === 'pan' ? 'select' : 'pan'; showMore = false"><IconHandMove class="w-4 h-4" /> 平移画布</button>
          <button type="button" class="tool-btn sheet-btn" @click="showMore = false; resetView()">100% 复位</button>
          <button type="button" class="tool-btn sheet-btn" @click="showMore = false; exportJson()"><IconFileExport class="w-4 h-4" /> 导出工程</button>
          <button type="button" class="tool-btn sheet-btn" @click="showMore = false; jsonInput?.click()"><IconFileImport class="w-4 h-4" /> 导入工程</button>
          <button type="button" class="tool-btn sheet-btn text-red-500" @click="showMore = false; clearCanvas()"><IconEraser class="w-4 h-4" /> 清空画布</button>
        </div>
        <div class="flex items-center gap-5 mt-4">
          <label class="flex items-center gap-2 text-[0.875rem] cursor-pointer select-none min-h-[40px]">
            <input type="checkbox" class="w-5 h-5 accent-[#007AFF]" v-model="showGrid" /> 网格
          </label>
          <label class="flex items-center gap-2 text-[0.875rem] cursor-pointer select-none min-h-[40px]">
            <input type="checkbox" class="w-5 h-5 accent-[#007AFF]" v-model="snapGrid" /> 吸附网格
          </label>
        </div>
        <p class="mt-3 text-[0.8125rem] leading-relaxed opacity-80">双击形状/连线改文字；选中形状后从边缘圆点拖到另一个形状连线；双指捏合缩放，拖空白处框选。</p>
      </div>
    </div>

    <!-- 移动端导出弹层 -->
    <div v-if="showExport" class="md:hidden fixed inset-0 z-[90]" data-testid="export-sheet">
      <div class="absolute inset-0 bg-black/40" @click="showExport = false"></div>
      <div class="mobile-sheet">
        <div class="flex items-center justify-between mb-3">
          <span class="font-semibold text-[0.9375rem]">导出图片</span>
          <button type="button" class="tool-btn" @click="showExport = false">关闭</button>
        </div>
        <div class="flex items-center gap-2">
          <span class="text-[0.875rem] opacity-80">PNG 倍率</span>
          <button v-for="sc in [1, 2, 3]" :key="sc" type="button" @click="pngScale = sc"
            class="px-4 min-h-[44px] rounded-full text-[0.875rem] font-semibold transition-all"
            :class="pngScale === sc ? 'bg-ios-blue text-white' : 'liquid-glass-inset'">{{ sc }}x</button>
          <label class="flex items-center gap-2 text-[0.875rem] cursor-pointer select-none min-h-[44px] ml-1">
            <input type="checkbox" class="w-5 h-5 accent-[#007AFF]" v-model="transparentBg" /> 透明底
          </label>
        </div>
        <div class="flex gap-2 mt-4">
          <button type="button" data-m-action="export-png" class="flex-1 min-h-[48px] rounded-full bg-ios-green text-white font-semibold inline-flex items-center justify-center gap-1.5" @click="showExport = false; exportPng()"><IconPhoto class="w-5 h-5" /> 导出 PNG</button>
          <button type="button" data-m-action="export-svg" class="flex-1 min-h-[48px] rounded-full liquid-glass-inset font-semibold inline-flex items-center justify-center gap-1.5" @click="showExport = false; exportSvg()"><IconDownload class="w-5 h-5" /> 导出 SVG</button>
        </div>
      </div>
    </div>

    </Teleport>

    <p v-if="status" class="text-[0.8125rem]" :class="statusError ? 'text-red-300' : 'text-zinc-400'">{{ status }}</p>
  </div>
</template>

<script setup>
const props = defineProps({ active: { type: Boolean, default: true } });
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue';
import {
  IconArrowBackUp, IconArrowForwardUp, IconCopy, IconClipboard, IconTrash, IconHandMove,
  IconZoomIn, IconZoomOut, IconKeyboard, IconTemplate, IconFileExport, IconFileImport,
  IconEraser, IconPhoto, IconDownload, IconDots, IconMaximize,
} from '@tabler/icons-vue';
import { saveBlob } from '../../lib/download';
import {
  SHAPE_TYPES, ANCHORS, FILL_PRESETS, STROKE_PRESETS, DRAG_TEMPLATES,
  createShape, anchorPoint, nearestAnchor, connectorPoints, pointsToPath, pathMidpoint,
  shapesBBox, computeSnap, wrapText, textMaxWidth, cloneModel, serializeDiagram, parseDiagram, uid,
} from '../../lib/drag-diagram';

const DRAFT_KEY = 'prohub-drag-diagram-draft';
const CLOUD_PATH = 'M25,52 a14,14 0 0 1 -2,-27 a18,18 0 0 1 34,-6 a15,15 0 0 1 20,10 a13,13 0 0 1 -6,23 z';
const ARROW_OPTIONS = [{ key: 'end', label: '单向' }, { key: 'both', label: '双向' }, { key: 'none', label: '无箭头' }];
const ROUTE_OPTIONS = [{ key: 'ortho', label: '折线' }, { key: 'straight', label: '直线' }];
const DASH_OPTIONS = [{ key: 'solid', label: '实线' }, { key: 'dashed', label: '虚线' }];

const shapes = ref([]);
const connectors = ref([]);
const selectedIds = ref([]);
const selectedConnectorId = ref(null);
const hoverId = ref(null);
const view = ref({ x: 40, y: 30, k: 1 });
const activeTool = ref('select');
const showGrid = ref(true);
const snapGrid = ref(false);
const showShortcuts = ref(false);
const showMore = ref(false);
const showExport = ref(false);
const rootEl = ref(null);
const barVisible = ref(true);
let barObserver = null;
const isMobile = ref(false);
let mobileMq = null;
function onMobileMq(e) { isMobile.value = e.matches; }
const guides = ref([]);
const marquee = ref(null);
const tempConnector = ref(null);
const freehandDraft = ref([]);
const editing = ref(null);
const clipboard = ref(null);
const undoStack = ref([]);
const redoStack = ref([]);
const pngScale = ref(2);
const transparentBg = ref(false);
const status = ref('');
const statusError = ref(false);
const container = ref(null);
const svgEl = ref(null);
const viewport = ref(null);
const jsonInput = ref(null);
const editBox = ref(null);
const spaceDown = ref(false);

let statusTimer = null;
let saveTimer = null;
let drag = null;
let lastTap = { key: '', time: 0 };
function isDoubleTap(key) {
  const now = Date.now();
  const hit = lastTap.key === key && now - lastTap.time < 400;
  lastTap = { key, time: hit ? 0 : now };
  return hit;
}
let styleBefore = null;
const pointers = new Map();
let pinch = null;

const shapeById = (id) => shapes.value.find((s) => s.id === id);
const selectedShapes = computed(() => shapes.value.filter((s) => selectedIds.value.includes(s.id)));
const selectedConnector = computed(() => connectors.value.find((c) => c.id === selectedConnectorId.value) || null);
const anchorShape = computed(() => {
  if (tempConnector.value) return null;
  if (selectedShapes.value.length === 1) return selectedShapes.value[0];
  return hoverId.value ? shapeById(hoverId.value) : null;
});
const handleSize = computed(() => 11 / Math.max(view.value.k, 0.4));
const gridRect = computed(() => {
  const el = container.value;
  const w = el ? el.clientWidth : 1200;
  const h = el ? el.clientHeight : 700;
  const { x, y, k } = view.value;
  return { x: -x / k - 100, y: -y / k - 100, w: w / k + 200, h: h / k + 200 };
});
const tempConnectorPath = computed(() => {
  const t = tempConnector.value;
  if (!t) return '';
  const from = shapeById(t.fromId);
  if (!from) return '';
  const p1 = anchorPoint(from, t.fromAnchor);
  return pointsToPath([p1, t.current]);
});

function setStatus(msg, isError = false) {
  status.value = msg;
  statusError.value = isError;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => { status.value = ''; }, 4500);
}

// ---------- 历史 ----------
function snapshot() {
  return JSON.stringify({ shapes: shapes.value, connectors: connectors.value });
}
function applySnapshot(json) {
  const model = JSON.parse(json);
  shapes.value = model.shapes;
  connectors.value = model.connectors;
  selectedIds.value = selectedIds.value.filter((id) => shapeById(id));
  if (selectedConnectorId.value && !connectors.value.some((c) => c.id === selectedConnectorId.value)) {
    selectedConnectorId.value = null;
  }
}
function finalizeHistory(before) {
  if (!before || before === snapshot()) return;
  undoStack.value.push(before);
  if (undoStack.value.length > 60) undoStack.value.shift();
  redoStack.value = [];
}
function undo() {
  if (!undoStack.value.length) return;
  redoStack.value.push(snapshot());
  applySnapshot(undoStack.value.pop());
}
function redo() {
  if (!redoStack.value.length) return;
  undoStack.value.push(snapshot());
  applySnapshot(redoStack.value.pop());
}

// ---------- 草稿 ----------
watch([shapes, connectors], () => {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(DRAFT_KEY, serializeDiagram({ shapes: shapes.value, connectors: connectors.value })); } catch {}
  }, 300);
}, { deep: true });

// ---------- 坐标 ----------
function toModel(event) {
  const rect = container.value.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left - view.value.x) / view.value.k,
    y: (event.clientY - rect.top - view.value.y) / view.value.k,
  };
}
function viewportCenterModel() {
  const el = container.value;
  const w = el ? el.clientWidth : 1000;
  const h = el ? el.clientHeight : 600;
  return { x: (w / 2 - view.value.x) / view.value.k, y: (h / 2 - view.value.y) / view.value.k };
}

// ---------- 形状几何渲染 ----------
function parallelogramPoints(s) {
  const off = Math.min(26, s.w * 0.18);
  return `${s.x + off},${s.y} ${s.x + s.w},${s.y} ${s.x + s.w - off},${s.y + s.h} ${s.x},${s.y + s.h}`;
}
function cylinderPath(s) {
  const ry = Math.min(15, s.h * 0.18);
  return `M${s.x},${s.y + ry} a${s.w / 2},${ry} 0 0 0 ${s.w},0 a${s.w / 2},${ry} 0 0 0 ${-s.w},0 M${s.x},${s.y + ry} V${s.y + s.h - ry} a${s.w / 2},${ry} 0 0 0 ${s.w},0 V${s.y + ry}`;
}
function documentPath(s) {
  const wave = Math.min(14, s.h * 0.16);
  return `M${s.x},${s.y} H${s.x + s.w} V${s.y + s.h - wave} q${-s.w / 4},${-wave} ${-s.w / 2},0 q${-s.w / 4},${wave} ${-s.w / 2},0 Z`;
}
function shapeTextLines(s) {
  return wrapText(s.text, textMaxWidth(s), s.fontSize);
}
function connectorPath(c) {
  const a = shapeById(c.fromId);
  const b = shapeById(c.toId);
  if (!a || !b) return '';
  return pointsToPath(connectorPoints(a, c.fromAnchor, b, c.toAnchor, c.route));
}
function connectorLabelPos(c) {
  const a = shapeById(c.fromId);
  const b = shapeById(c.toId);
  if (!a || !b) return { x: 0, y: 0 };
  const mid = pathMidpoint(connectorPoints(a, c.fromAnchor, b, c.toAnchor, c.route));
  return { x: mid.x, y: mid.y - 10 };
}
function resizeHandles(s) {
  return [
    { key: 'nw', x: s.x, y: s.y, cursor: 'nwse-resize' },
    { key: 'ne', x: s.x + s.w, y: s.y, cursor: 'nesw-resize' },
    { key: 'sw', x: s.x, y: s.y + s.h, cursor: 'nesw-resize' },
    { key: 'se', x: s.x + s.w, y: s.y + s.h, cursor: 'nwse-resize' },
  ];
}
function colorInputValue(c) {
  return /^#[0-9a-fA-F]{6}$/.test(c || '') ? c : '#ffffff';
}

// ---------- 添加形状 ----------
function addShape(type, at) {
  const before = snapshot();
  const center = at || viewportCenterModel();
  const offset = at ? 0 : (shapes.value.length % 5) * 18;
  const shape = createShape(type, center.x + offset, center.y + offset);
  shapes.value.push(shape);
  selectedIds.value = [shape.id];
  selectedConnectorId.value = null;
  finalizeHistory(before);
  return shape;
}
function onShapeButton(type) {
  if (type === 'freehand') {
    activeTool.value = activeTool.value === 'freehand' ? 'select' : 'freehand';
    setStatus(activeTool.value === 'freehand' ? '自由画笔已开启，在画布上按住拖动绘画' : '自由画笔已关闭');
    return;
  }
  activeTool.value = 'select';
  addShape(type);
}
function onPaletteDragStart(event, type) {
  event.dataTransfer.setData('text/plain', type);
  event.dataTransfer.effectAllowed = 'copy';
}
function onDrop(event) {
  const type = event.dataTransfer.getData('text/plain');
  if (!type || type === 'freehand') return;
  activeTool.value = 'select';
  addShape(type, toModel(event));
}

// ---------- 指针交互 ----------
function selectOnly(id) {
  selectedIds.value = id ? [id] : [];
  selectedConnectorId.value = null;
}

function onShapePointerDown(event, shape) {
  if (event.button !== undefined && event.button !== 0) return;
  if (activeTool.value === 'select' && !spaceDown.value && isDoubleTap(`shape:${shape.id}`)) {
    selectOnly(shape.id);
    startEditShape(shape);
    return;
  }
  if (activeTool.value === 'pan' || spaceDown.value) { startPan(event); return; }
  if (activeTool.value === 'freehand') { startFreehand(event); return; }
  if (event.shiftKey) {
    selectedIds.value = selectedIds.value.includes(shape.id)
      ? selectedIds.value.filter((id) => id !== shape.id)
      : [...selectedIds.value, shape.id];
    selectedConnectorId.value = null;
    return;
  }
  if (!selectedIds.value.includes(shape.id)) selectOnly(shape.id);
  const start = toModel(event);
  drag = {
    kind: 'move',
    before: snapshot(),
    start,
    orig: selectedShapes.value.map((s) => ({ id: s.id, x: s.x, y: s.y, points: s.points ? s.points.map((p) => ({ ...p })) : null })),
    moved: false,
  };
  capturePointer(event);
}

function onHandlePointerDown(event, shape, key) {
  drag = {
    kind: 'resize', before: snapshot(), key,
    start: toModel(event),
    orig: { x: shape.x, y: shape.y, w: shape.w, h: shape.h, points: shape.points ? shape.points.map((p) => ({ ...p })) : null },
    id: shape.id,
  };
  capturePointer(event);
}

function onAnchorPointerDown(event, shape, anchor) {
  const p = toModel(event);
  tempConnector.value = { fromId: shape.id, fromAnchor: anchor, current: p };
  drag = { kind: 'connect', before: snapshot() };
  capturePointer(event);
}

function onConnectorPointerDown(event, c) {
  if (activeTool.value === 'pan' || spaceDown.value) { startPan(event); return; }
  if (isDoubleTap(`conn:${c.id}`)) {
    selectedConnectorId.value = c.id;
    selectedIds.value = [];
    startEditConnector(c);
    return;
  }
  selectedConnectorId.value = c.id;
  selectedIds.value = [];
}

function onCanvasPointerDown(event) {
  if (event.button === 1 || activeTool.value === 'pan' || spaceDown.value) { startPan(event); return; }
  if (event.button !== undefined && event.button !== 0) return;
  if (activeTool.value === 'freehand') { startFreehand(event); return; }
  const start = toModel(event);
  drag = { kind: 'marquee', start, additive: event.shiftKey };
  marquee.value = { x: start.x, y: start.y, w: 0, h: 0 };
  capturePointer(event);
}

function startPan(event) {
  drag = { kind: 'pan', startClient: { x: event.clientX, y: event.clientY }, origView: { ...view.value } };
  capturePointer(event);
}
function startFreehand(event) {
  freehandDraft.value = [toModel(event)];
  drag = { kind: 'freehand', before: snapshot() };
  capturePointer(event);
}
function capturePointer(event) {
  try { svgEl.value.setPointerCapture(event.pointerId); } catch {}
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
}

function onPointerMove(event) {
  if (pointers.has(event.pointerId)) pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (pointers.size === 2) {
    handlePinch();
    return;
  }
  if (!drag) return;
  const p = toModel(event);
  if (drag.kind === 'pan') {
    view.value = {
      ...view.value,
      x: drag.origView.x + (event.clientX - drag.startClient.x),
      y: drag.origView.y + (event.clientY - drag.startClient.y),
    };
  } else if (drag.kind === 'move') {
    let dx = p.x - drag.start.x;
    let dy = p.y - drag.start.y;
    if (Math.abs(dx) + Math.abs(dy) > 0.5) drag.moved = true;
    const movingShapes = drag.orig.map((o) => shapeById(o.id)).filter(Boolean);
    const bbox = shapesBBox(drag.orig.map((o) => {
      const s = shapeById(o.id);
      return { x: o.x + dx, y: o.y + dy, w: s.w, h: s.h };
    }));
    if (snapGrid.value) {
      dx += Math.round(bbox.x / 10) * 10 - bbox.x;
      dy += Math.round(bbox.y / 10) * 10 - bbox.y;
      guides.value = [];
    } else {
      const others = shapes.value.filter((s) => !selectedIds.value.includes(s.id));
      const snap = computeSnap(bbox, others, 7 / view.value.k);
      dx += snap.dx;
      dy += snap.dy;
      guides.value = snap.guides;
    }
    for (const o of drag.orig) {
      const s = shapeById(o.id);
      if (!s) continue;
      s.x = Math.round(o.x + dx);
      s.y = Math.round(o.y + dy);
      if (o.points) s.points = o.points.map((pt) => ({ x: pt.x + dx, y: pt.y + dy }));
    }
    void movingShapes;
  } else if (drag.kind === 'resize') {
    const s = shapeById(drag.id);
    if (!s) return;
    const o = drag.orig;
    let { x, y, w, h } = o;
    const dx = p.x - drag.start.x;
    const dy = p.y - drag.start.y;
    if (drag.key.includes('e')) w = o.w + dx;
    if (drag.key.includes('s')) h = o.h + dy;
    if (drag.key.includes('w')) { x = o.x + dx; w = o.w - dx; }
    if (drag.key.includes('n')) { y = o.y + dy; h = o.h - dy; }
    if (snapGrid.value) {
      w = Math.round(w / 10) * 10;
      h = Math.round(h / 10) * 10;
      if (drag.key.includes('w')) x = o.x + o.w - w;
      if (drag.key.includes('n')) y = o.y + o.h - h;
    }
    const MIN_W = 36;
    const MIN_H = 28;
    if (w < MIN_W) { if (drag.key.includes('w')) x -= MIN_W - w; w = MIN_W; }
    if (h < MIN_H) { if (drag.key.includes('n')) y -= MIN_H - h; h = MIN_H; }
    s.x = Math.round(x); s.y = Math.round(y); s.w = Math.round(w); s.h = Math.round(h);
    if (o.points && o.w > 0 && o.h > 0) {
      s.points = o.points.map((pt) => ({
        x: s.x + ((pt.x - o.x) / o.w) * s.w,
        y: s.y + ((pt.y - o.y) / o.h) * s.h,
      }));
    }
  } else if (drag.kind === 'connect') {
    tempConnector.value = { ...tempConnector.value, current: p };
    const target = shapeAt(p, tempConnector.value.fromId);
    hoverId.value = target ? target.id : null;
  } else if (drag.kind === 'marquee') {
    marquee.value = {
      x: Math.min(drag.start.x, p.x), y: Math.min(drag.start.y, p.y),
      w: Math.abs(p.x - drag.start.x), h: Math.abs(p.y - drag.start.y),
    };
  } else if (drag.kind === 'freehand') {
    const last = freehandDraft.value[freehandDraft.value.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 2 / view.value.k) {
      freehandDraft.value = [...freehandDraft.value, p];
    }
  }
}

function shapeAt(p, excludeId) {
  for (let i = shapes.value.length - 1; i >= 0; i--) {
    const s = shapes.value[i];
    if (s.id === excludeId) continue;
    if (p.x >= s.x - 6 && p.x <= s.x + s.w + 6 && p.y >= s.y - 6 && p.y <= s.y + s.h + 6) return s;
  }
  return null;
}

function onPointerUp(event) {
  pointers.delete(event.pointerId);
  if (pointers.size < 2) pinch = null;
  if (!drag) return;
  const finished = drag;
  drag = null;
  guides.value = [];
  if (finished.kind === 'move' || finished.kind === 'resize') {
    finalizeHistory(finished.before);
  } else if (finished.kind === 'connect') {
    const p = toModel(event);
    const target = shapeAt(p, tempConnector.value?.fromId);
    if (target && tempConnector.value) {
      const exists = connectors.value.some((c) =>
        c.fromId === tempConnector.value.fromId && c.toId === target.id
        && c.fromAnchor === tempConnector.value.fromAnchor);
      if (!exists) {
        connectors.value.push({
          id: uid('c'),
          fromId: tempConnector.value.fromId,
          fromAnchor: tempConnector.value.fromAnchor,
          toId: target.id,
          toAnchor: nearestAnchor(target, p),
          label: '', arrow: 'end', route: 'ortho', color: '#52525b', width: 1.8, dash: 'solid',
        });
        selectedConnectorId.value = connectors.value[connectors.value.length - 1].id;
        selectedIds.value = [];
        finalizeHistory(finished.before);
        setStatus('连线已建立，双击连线可加标签，右侧面板可改箭头/走向/线型');
      } else {
        setStatus('这两个形状之间已经有这条连线了');
      }
    }
    tempConnector.value = null;
    hoverId.value = null;
  } else if (finished.kind === 'marquee') {
    const m = marquee.value;
    marquee.value = null;
    if (m && (m.w > 4 || m.h > 4)) {
      const hit = shapes.value
        .filter((s) => s.x < m.x + m.w && s.x + s.w > m.x && s.y < m.y + m.h && s.y + s.h > m.y)
        .map((s) => s.id);
      selectedIds.value = finished.additive ? [...new Set([...selectedIds.value, ...hit])] : hit;
      selectedConnectorId.value = null;
    } else if (!finished.additive) {
      selectOnly(null);
    }
  } else if (finished.kind === 'freehand') {
    const pts = freehandDraft.value;
    freehandDraft.value = [];
    if (pts.length > 2) {
      const xs = pts.map((p) => p.x);
      const ys = pts.map((p) => p.y);
      const shape = createShape('freehand', 0, 0, {
        text: '', fill: 'transparent', stroke: '#27272a', strokeWidth: 1.6,
      });
      shape.x = Math.min(...xs); shape.y = Math.min(...ys);
      shape.w = Math.max(8, Math.max(...xs) - shape.x);
      shape.h = Math.max(8, Math.max(...ys) - shape.y);
      shape.points = pts;
      shapes.value.push(shape);
      selectOnly(shape.id);
      finalizeHistory(finished.before);
    }
  }
}

function handlePinch() {
  const pts = [...pointers.values()];
  if (pts.length !== 2) return;
  const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
  if (!pinch) {
    pinch = { dist, mid, view: { ...view.value } };
    drag = null;
    marquee.value = null;
    tempConnector.value = null;
    return;
  }
  const rect = container.value.getBoundingClientRect();
  const k = Math.min(3, Math.max(0.15, pinch.view.k * (dist / pinch.dist)));
  const modelX = (pinch.mid.x - rect.left - pinch.view.x) / pinch.view.k;
  const modelY = (pinch.mid.y - rect.top - pinch.view.y) / pinch.view.k;
  view.value = {
    k,
    x: mid.x - rect.left - modelX * k,
    y: mid.y - rect.top - modelY * k,
  };
}

function onWheel(event) {
  if (event.ctrlKey || event.metaKey) {
    const rect = container.value.getBoundingClientRect();
    const cx = event.clientX - rect.left;
    const cy = event.clientY - rect.top;
    const k = Math.min(3, Math.max(0.15, view.value.k * (event.deltaY < 0 ? 1.12 : 0.89)));
    const modelX = (cx - view.value.x) / view.value.k;
    const modelY = (cy - view.value.y) / view.value.k;
    view.value = { k, x: cx - modelX * k, y: cy - modelY * k };
  } else {
    view.value = { ...view.value, x: view.value.x - event.deltaX, y: view.value.y - event.deltaY };
  }
}

function zoomBy(factor) {
  const el = container.value;
  const cx = el ? el.clientWidth / 2 : 500;
  const cy = el ? el.clientHeight / 2 : 300;
  const k = Math.min(3, Math.max(0.15, view.value.k * factor));
  const modelX = (cx - view.value.x) / view.value.k;
  const modelY = (cy - view.value.y) / view.value.k;
  view.value = { k, x: cx - modelX * k, y: cy - modelY * k };
}
function resetView() {
  view.value = { x: 40, y: 30, k: 1 };
}
function fitContent() {
  const bbox = shapesBBox(shapes.value, connectors.value, shapeById);
  const el = container.value;
  if (!bbox || !el) { resetView(); return; }
  const pad = 40;
  const k = Math.min(2, Math.max(0.1, Math.min((el.clientWidth - pad * 2) / bbox.w, (el.clientHeight - pad * 2) / bbox.h)));
  view.value = {
    k,
    x: (el.clientWidth - bbox.w * k) / 2 - bbox.x * k,
    y: (el.clientHeight - bbox.h * k) / 2 - bbox.y * k,
  };
}

// ---------- 文字编辑 ----------
function editorStyle(modelX, modelY, modelW, modelH, fontSize) {
  const { x, y, k } = view.value;
  return {
    left: `${modelX * k + x}px`,
    top: `${modelY * k + y}px`,
    width: `${Math.max(120, modelW * k)}px`,
    height: `${Math.max(44, modelH * k)}px`,
    fontSize: `${Math.max(13, fontSize * k)}px`,
    lineHeight: '1.3',
  };
}
async function startEditShape(shape) {
  if (shape.type === 'freehand') return;
  editing.value = {
    kind: 'shape', id: shape.id, value: shape.text, before: snapshot(),
    style: editorStyle(shape.x, shape.y, shape.w, shape.h, shape.fontSize),
  };
  await nextTick();
  editBox.value?.focus();
  editBox.value?.select();
}
async function startEditConnector(c) {
  const pos = connectorLabelPos(c);
  editing.value = {
    kind: 'connector', id: c.id, value: c.label, before: snapshot(),
    style: editorStyle(pos.x - 70, pos.y - 22, 140, 44, 14),
  };
  await nextTick();
  editBox.value?.focus();
  editBox.value?.select();
}
function commitEdit() {
  if (!editing.value) return;
  const { kind, id, value, before } = editing.value;
  editing.value = null;
  if (kind === 'shape') {
    const s = shapeById(id);
    if (s) s.text = value;
  } else {
    const c = connectors.value.find((x) => x.id === id);
    if (c) c.label = value.trim();
  }
  finalizeHistory(before);
}
function cancelEdit() {
  editing.value = null;
}

// ---------- 复制 / 删除 / 图层 ----------
function copySelection() {
  if (!selectedShapes.value.length) return;
  const ids = new Set(selectedIds.value);
  clipboard.value = cloneModel({
    shapes: selectedShapes.value,
    connectors: connectors.value.filter((c) => ids.has(c.fromId) && ids.has(c.toId)),
  });
  setStatus(`已复制 ${clipboard.value.shapes.length} 个形状，Ctrl+V 粘贴`);
}
function pasteClipboard() {
  if (!clipboard.value) return;
  const before = snapshot();
  const idMap = new Map();
  const pasted = clipboard.value.shapes.map((s) => {
    const copy = JSON.parse(JSON.stringify(s));
    copy.id = uid('s');
    idMap.set(s.id, copy.id);
    copy.x += 28;
    copy.y += 28;
    if (copy.points) copy.points = copy.points.map((p) => ({ x: p.x + 28, y: p.y + 28 }));
    return copy;
  });
  const pastedConnectors = clipboard.value.connectors.map((c) => ({
    ...JSON.parse(JSON.stringify(c)),
    id: uid('c'),
    fromId: idMap.get(c.fromId),
    toId: idMap.get(c.toId),
  }));
  shapes.value.push(...pasted);
  connectors.value.push(...pastedConnectors);
  selectedIds.value = pasted.map((s) => s.id);
  selectedConnectorId.value = null;
  finalizeHistory(before);
}
function deleteSelection() {
  if (selectedConnectorId.value) {
    const before = snapshot();
    connectors.value = connectors.value.filter((c) => c.id !== selectedConnectorId.value);
    selectedConnectorId.value = null;
    finalizeHistory(before);
    return;
  }
  if (!selectedIds.value.length) return;
  const before = snapshot();
  const ids = new Set(selectedIds.value);
  shapes.value = shapes.value.filter((s) => !ids.has(s.id));
  connectors.value = connectors.value.filter((c) => !ids.has(c.fromId) && !ids.has(c.toId));
  selectedIds.value = [];
  finalizeHistory(before);
}
function layerOp(op) {
  if (!selectedIds.value.length) return;
  const before = snapshot();
  const ids = new Set(selectedIds.value);
  const arr = [...shapes.value];
  if (op === 'top') {
    shapes.value = [...arr.filter((s) => !ids.has(s.id)), ...arr.filter((s) => ids.has(s.id))];
  } else if (op === 'bottom') {
    shapes.value = [...arr.filter((s) => ids.has(s.id)), ...arr.filter((s) => !ids.has(s.id))];
  } else if (op === 'up') {
    for (let i = arr.length - 2; i >= 0; i--) {
      if (ids.has(arr[i].id) && !ids.has(arr[i + 1].id)) [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]];
    }
    shapes.value = arr;
  } else if (op === 'down') {
    for (let i = 1; i < arr.length; i++) {
      if (ids.has(arr[i].id) && !ids.has(arr[i - 1].id)) [arr[i], arr[i - 1]] = [arr[i - 1], arr[i]];
    }
    shapes.value = arr;
  }
  finalizeHistory(before);
}

// ---------- 样式 ----------
function captureStyleBefore() {
  if (!styleBefore) styleBefore = snapshot();
}
function finalizeStyle() {
  if (styleBefore) finalizeHistory(styleBefore);
  styleBefore = null;
}
function applyShapeStyle(patch, live = false) {
  if (!live) captureStyleBefore();
  for (const s of selectedShapes.value) Object.assign(s, patch);
  if (!live) finalizeStyle();
}
function applyConnectorStyle(patch, live = false) {
  if (!selectedConnector.value) return;
  if (!live) captureStyleBefore();
  Object.assign(selectedConnector.value, patch);
  if (!live) finalizeStyle();
}

// ---------- 模板 / 工程 / 清空 ----------
function loadTemplate(t) {
  if (shapes.value.length && !window.confirm(`载入「${t.label}」模板会覆盖当前画布，确定吗？`)) return;
  const before = snapshot();
  const model = t.build();
  shapes.value = model.shapes;
  connectors.value = model.connectors;
  selectOnly(null);
  finalizeHistory(before);
  nextTick(fitContent);
  setStatus(`已载入「${t.label}」模板，拖动形状、双击改字即可调整`);
}
async function exportJson() {
  await saveBlob(
    new Blob([serializeDiagram({ shapes: shapes.value, connectors: connectors.value })], { type: 'application/json' }),
    'prohub-diagram.json',
  );
  setStatus('工程文件已导出，换设备导入即可继续编辑');
}
async function onImportJson(event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) {
    setStatus('工程文件超过 5MB，已拒绝导入', true);
    return;
  }
  let model;
  try {
    model = parseDiagram(await file.text());
  } catch (err) {
    setStatus(err.message || '导入失败', true);
    return;
  }
  if (shapes.value.length && !window.confirm('导入工程会覆盖当前画布，确定吗？')) return;
  const before = snapshot();
  shapes.value = model.shapes;
  connectors.value = model.connectors;
  selectOnly(null);
  finalizeHistory(before);
  nextTick(fitContent);
  setStatus(`已导入工程：${model.shapes.length} 个形状、${model.connectors.length} 条连线`);
}
function clearCanvas() {
  if (!shapes.value.length) return;
  if (!window.confirm('清空画布？草稿也会被清掉（可用撤销恢复一次）')) return;
  const before = snapshot();
  shapes.value = [];
  connectors.value = [];
  selectOnly(null);
  finalizeHistory(before);
  setStatus('画布已清空');
}

// ---------- 导出图片 ----------
function buildExportSvg() {
  const bbox = shapesBBox(shapes.value, connectors.value, shapeById);
  if (!bbox || !svgEl.value) return null;
  const pad = 28;
  const box = { x: bbox.x - pad, y: bbox.y - pad, w: bbox.w + pad * 2, h: bbox.h + pad * 2 };
  const clone = svgEl.value.cloneNode(true);
  clone.querySelectorAll('[data-ui]').forEach((el) => el.remove());
  clone.querySelectorAll('[data-connector-hit]').forEach((el) => el.remove());
  const g = clone.querySelector('g');
  if (g) g.removeAttribute('transform');
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('viewBox', `${box.x} ${box.y} ${box.w} ${box.h}`);
  clone.setAttribute('width', String(Math.round(box.w)));
  clone.setAttribute('height', String(Math.round(box.h)));
  clone.removeAttribute('class');
  clone.removeAttribute('style');
  if (!transparentBg.value) {
    const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bg.setAttribute('x', String(box.x));
    bg.setAttribute('y', String(box.y));
    bg.setAttribute('width', String(box.w));
    bg.setAttribute('height', String(box.h));
    bg.setAttribute('fill', '#ffffff');
    clone.insertBefore(bg, clone.firstChild);
  }
  return { text: new XMLSerializer().serializeToString(clone), box };
}
async function exportSvg() {
  const out = buildExportSvg();
  if (!out) return;
  await saveBlob(new Blob([out.text], { type: 'image/svg+xml' }), 'prohub-flowchart.svg');
  setStatus('SVG 已导出');
}
async function exportPng() {
  const out = buildExportSvg();
  if (!out) return;
  let scale = pngScale.value;
  const MAX_EDGE = 12000;
  if (Math.max(out.box.w, out.box.h) * scale > MAX_EDGE) {
    scale = Math.max(0.5, MAX_EDGE / Math.max(out.box.w, out.box.h));
  }
  const url = URL.createObjectURL(new Blob([out.text], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error('svg load failed'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(out.box.w * scale));
    canvas.height = Math.max(1, Math.round(out.box.h * scale));
    const ctx = canvas.getContext('2d');
    if (!transparentBg.value) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('png encode failed');
    await saveBlob(blob, 'prohub-flowchart.png');
    setStatus(`PNG 已导出（${canvas.width}×${canvas.height}${scale !== pngScale.value ? '，图太大已自动降低倍率' : `，${scale}x`}${transparentBg.value ? '，透明底' : ''}）`);
  } catch {
    setStatus('PNG 导出失败，可改用导出 SVG', true);
  } finally {
    URL.revokeObjectURL(url);
  }
}

// ---------- 快捷键 ----------
function isTypingTarget(event) {
  const t = event.target;
  return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
}
function onKeyDown(event) {
  // 代码模式时本组件被 v-show 隐藏，快捷键不能劫持那边的 Delete/空格/撤销
  if (rootEl.value && rootEl.value.offsetParent === null) return;
  if (event.code === 'Space' && !isTypingTarget(event)) {
    spaceDown.value = true;
    event.preventDefault();
    return;
  }
  if (isTypingTarget(event)) return;
  const mod = event.ctrlKey || event.metaKey;
  const key = event.key.toLowerCase();
  if (mod && key === 'z' && !event.shiftKey) { event.preventDefault(); undo(); }
  else if (mod && (key === 'y' || (key === 'z' && event.shiftKey))) { event.preventDefault(); redo(); }
  else if (mod && key === 'c') { if (!window.getSelection()?.toString()) copySelection(); }
  else if (mod && key === 'v') { pasteClipboard(); }
  else if (mod && key === 'd') { event.preventDefault(); copySelection(); pasteClipboard(); }
  else if (mod && key === 'a') {
    event.preventDefault();
    selectedIds.value = shapes.value.map((s) => s.id);
    selectedConnectorId.value = null;
  } else if (key === 'delete' || key === 'backspace') {
    event.preventDefault();
    deleteSelection();
  } else if (key === 'escape') {
    selectOnly(null);
    activeTool.value = 'select';
  } else if (key.startsWith('arrow') && selectedShapes.value.length) {
    event.preventDefault();
    const before = snapshot();
    const step = event.shiftKey ? 10 : 1;
    const dx = key === 'arrowleft' ? -step : key === 'arrowright' ? step : 0;
    const dy = key === 'arrowup' ? -step : key === 'arrowdown' ? step : 0;
    for (const s of selectedShapes.value) {
      s.x += dx; s.y += dy;
      if (s.points) s.points = s.points.map((p) => ({ x: p.x + dx, y: p.y + dy }));
    }
    finalizeHistory(before);
  }
}
function onKeyUp(event) {
  if (event.code === 'Space') spaceDown.value = false;
}

onMounted(() => {
  mobileMq = window.matchMedia('(max-width: 767px)');
  isMobile.value = mobileMq.matches;
  mobileMq.addEventListener?.('change', onMobileMq);
  if (rootEl.value && 'IntersectionObserver' in window) {
    barObserver = new IntersectionObserver(
      (entries) => { barVisible.value = entries.some((e) => e.isIntersecting); },
      { rootMargin: '-80px 0px -40px 0px' },
    );
    barObserver.observe(rootEl.value);
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  let restored = false;
  try {
    const draft = localStorage.getItem(DRAFT_KEY);
    if (draft) {
      const model = parseDiagram(draft);
      // 草稿存在即恢复（哪怕是清空后的空画布），否则用户清空后刷新模板又回来
      shapes.value = model.shapes;
      connectors.value = model.connectors;
      restored = true;
    }
  } catch {}
  if (!restored) {
    const model = DRAG_TEMPLATES[0].build();
    shapes.value = model.shapes;
    connectors.value = model.connectors;
    setStatus('已载入「故障处理流程」模板示范，拖动形状、双击改字，或点上方形状自己画');
  }
  nextTick(() => requestAnimationFrame(fitContent));
});
onBeforeUnmount(() => {
  barObserver?.disconnect();
  mobileMq?.removeEventListener?.('change', onMobileMq);
  window.removeEventListener('keydown', onKeyDown);
  window.removeEventListener('keyup', onKeyUp);
  clearTimeout(statusTimer);
  clearTimeout(saveTimer);
});
</script>

<style scoped>
.tool-btn, .tool-btn-active {
  padding: 0.375rem 0.75rem;
  border-radius: 9999px;
  font-size: 0.8125rem;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  transition: all 0.15s ease;
  white-space: nowrap;
}
.tool-btn {
  background: var(--prohub-surface-inset);
  border: 1px solid var(--prohub-border);
  color: var(--prohub-page-text);
}
.tool-btn:hover { border-color: var(--prohub-border-strong); }
.tool-btn:disabled { opacity: 0.35; pointer-events: none; }
.shape-btn { color: var(--prohub-page-text); }
.canvas-wrap { height: min(66vh, 720px); min-height: 420px; }
.sheet-btn { min-height: 44px; padding: 0.5rem 1rem; font-size: 0.875rem; }
.mobile-sheet {
  position: absolute; left: 0.75rem; right: 0.75rem;
  bottom: calc(0.75rem + env(safe-area-inset-bottom));
  max-height: 70dvh; overflow-y: auto;
  padding: 1rem; border-radius: 20px;
  background: var(--prohub-surface-strong);
  border: 1px solid var(--prohub-border);
  color: var(--prohub-page-text);
  box-shadow: 0 16px 40px rgba(15, 23, 42, 0.25);
  backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
}
.mobile-bottom-bar {
  position: fixed;
  left: 0.75rem; right: 0.75rem;
  bottom: calc(0.5rem + env(safe-area-inset-bottom));
  z-index: 85;
  display: flex; align-items: stretch; justify-content: space-between; gap: 2px;
  padding: 6px 8px; border-radius: 20px;
  background: var(--prohub-surface-strong);
  border: 1px solid var(--prohub-border);
  box-shadow: 0 10px 28px rgba(15, 23, 42, 0.18);
  backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
}
.mobile-bottom-bar > button {
  flex: 1 1 0; min-width: 0; min-height: 48px; padding: 0 1px;
  display: inline-flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px;
  border-radius: 14px; color: var(--prohub-page-text);
  font-size: 0.625rem; font-weight: 600; line-height: 1.1;
}
.mobile-bottom-bar > button:active { background: var(--prohub-surface-inset); }
.mobile-bottom-bar > button:disabled { opacity: 0.32; }
.mobile-bottom-bar > button.mobile-export-btn { background: #0a84ff; color: #fff; }
.mobile-bottom-bar > button.mobile-export-btn:disabled { opacity: 0.4; }
.mobile-zoom-pct {
  align-self: center; min-width: 34px; text-align: center;
  font-size: 0.75rem; font-weight: 600; color: var(--prohub-page-muted);
}
@media (min-width: 768px) {
  .mobile-bottom-bar { display: none !important; }
}
@media (max-width: 767px) {
  .shape-bar {
    position: sticky; top: 4.5rem; z-index: 40;
    padding: 6px; margin: 0 -4px;
    border-radius: 18px;
    background: var(--prohub-surface-strong);
    border: 1px solid var(--prohub-border);
    box-shadow: 0 8px 22px rgba(15, 23, 42, 0.14);
    backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
    scrollbar-width: none;
  }
  .shape-bar::-webkit-scrollbar { display: none; }
  .canvas-wrap { height: clamp(400px, calc(100dvh - 318px), 600px); min-height: 400px; }
  .style-panel {
    position: fixed; left: 0.75rem; right: 0.75rem;
    bottom: calc(4.9rem + env(safe-area-inset-bottom));
    z-index: 86; max-height: 42dvh; overflow-y: auto;
    background: var(--prohub-surface-strong);
    box-shadow: 0 16px 40px rgba(15, 23, 42, 0.25);
    color: var(--prohub-page-text);
  }
  .style-panel { padding: 0.625rem 0.875rem; row-gap: 0.375rem; column-gap: 0.75rem; }
  .style-panel .tool-btn { min-height: 36px; padding: 0.25rem 0.625rem; }
  .style-panel button[title] { width: 30px; height: 30px; }
  .style-panel input[type="range"] { width: 72px; }
  .style-panel input[type="color"] { width: 24px; height: 24px; }
  .style-panel span { white-space: nowrap; }
  .shape-bar > button[data-action="more"] {
    position: sticky; right: 0; z-index: 2;
    box-shadow: -8px 0 14px rgba(15, 23, 42, 0.18);
  }
}
.tool-btn-active {
  background: #0a84ff;
  border: 1px solid transparent;
  color: #ffffff;
}
</style>
