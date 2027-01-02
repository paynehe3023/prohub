import { ref } from 'vue';
// 轻量语言切换：界面框架 + 首页工具名/分类中英切换，工具内页保持中文
export const lang = ref((() => { try { return localStorage.getItem('prohub-lang') || 'zh'; } catch { return 'zh'; } })());
export function toggleLang() {
  lang.value = lang.value === 'zh' ? 'en' : 'zh';
  try { localStorage.setItem('prohub-lang', lang.value); } catch {}
  // 不刷新页面：main.js watch lang 后启停 DOM 翻译，工具页状态保留
  document.documentElement.lang = lang.value === 'zh' ? 'zh-CN' : 'en';
}
const UI = {
  searchPlaceholder: ['找不到？点击搜一搜', 'Search tools (Ctrl+K)'],
  searchMobile: ['搜工具，如：二维码', 'Search tools'],
  noResults: ['未找到相关功能', 'No matching tools'],
  heroBadge: ['免费 · 开源 · 安全', 'Free · Open source · Private'],
  heroTitleA: ['你的', 'Your '],
  heroTitleB: ['全能工具箱', 'All-in-One Toolbox'],
  heroSub: ['社交媒体无水印解析 · 开发运维 · 图片工具 · 文本与实用计算', 'Watermark-free downloads · Dev & ops · Image tools · Text & calculators'],
  heroSub2: ['一站解决，即开即用，也可安装到主屏幕', 'Ready to use, or install it to your home screen'],
  installApp: ['安装应用', 'Install app'],
  iosGuideTitle: ['把 proHub 添加到主屏幕', 'Add proHub to Home Screen'],
  iosGuideStep1: ['点 Safari 底部工具栏的「分享」按钮', 'Tap the Share button in the Safari toolbar'],
  iosGuideStep2: ['在菜单里选「添加到主屏幕」', 'Choose “Add to Home Screen”'],
  iosGuideStep3: ['点右上角「添加」，桌面上就有了 proHub 图标，点开全屏使用', 'Tap “Add” — proHub appears on your home screen and opens full-screen'],
  iosGuideDone: ['知道了', 'Got it'],
  iosGuideNever: ['不再提示', 'Don’t show again'],
  updateAvailable: ['proHub 有新版本', 'A new version of proHub is available'],
  updateRefresh: ['刷新', 'Refresh'],
  updateLater: ['稍后', 'Later'],
  about: ['关于', 'About'],
  hot: ['热门', 'Hot'],
  recent: ['最近使用', 'Recent'],
  newTool: ['新工具', 'NEW'],
  comingSoon: ['即将上线', 'Coming soon'],
  serverMode: ['需上传服务器 · 不保留任何数据', 'Server-side · Nothing retained'],
  encryptedMode: ['浏览器加密 · 服务器只存密文', 'Browser-encrypted · Ciphertext only'],
  emptyCat: ['该分类下暂无工具', 'No tools in this category'],
  fav: ['收藏', 'Favorite'],
  themeSystem: ['跟随', 'System'],
  themeLight: ['浅色', 'Light'],
  themeDark: ['深色', 'Dark'],
  themeTitleSystem: ['当前：跟随系统，点击切换', 'Current: System, click to switch'],
  themeTitleLight: ['当前：浅色，点击切换', 'Current: Light, click to switch'],
  themeTitleDark: ['当前：深色，点击切换', 'Current: Dark, click to switch'],
  glass: ['玻璃', 'Glass'],
  glassTierTitle: ['液体玻璃性能档位', 'Liquid glass performance tier'],
  glassAuto: ['自动', 'Auto'],
  glassEco: ['省电', 'Eco'],
  glassStandard: ['标准', 'Standard'],
  glassEnhanced: ['增强', 'Enhanced'],
  glassCurrent: ['当前', 'Current'],
  glassTierHint: ['自动按设备性能选档；\n滚动掉帧时会自动降档。', 'Auto-picks a tier for your device;\ndrops a tier if scrolling stutters'],
};
export function t(key) { const v = UI[key]; return v ? v[lang.value === 'zh' ? 0 : 1] : key; }
export const CATEGORY_EN = {
  '协作同步': 'Sync & Share', '图片': 'Images', '视频音频': 'Video & Audio',
  '开发工具': 'Dev Tools', '网络运维': 'Network & Ops', '文本处理': 'Text', '实用计算': 'Calculators', '全部': 'All',
};
export function categoryLabel(cat) { return lang.value === 'zh' ? cat.label : (CATEGORY_EN[cat.id] || cat.label); }
export function categoryName(name) { return lang.value === 'zh' ? name : (CATEGORY_EN[name] || name); }
export const TOOL_EN = {
  'realtime-clipboard': 'Web Clipboard', 'secret-message': 'One-Time Secret', 'media-downloader': 'Watermark-Free Downloader',
  'photo-bg-changer': 'ID Photo Maker', 'cidr-calculator': 'Subnet Overlap & ACL', 'text-formatter': 'Text Formatter',
  'video-extractor-studio': 'Video Extractor', 'color-palette': 'Color Palette',
  'unit-converter': 'Unit Converter', 'pdf-studio': 'PDF Tools', 'time-tools': 'Timestamp & Cron',
  'password-tools': 'Password & Hash', 'short-link': 'Short Link', 'markdown-studio': 'Markdown Editor',
  'data-studio': 'JSON/CSV/YAML Studio', 'net-tools': 'DNS & IP Lookup', 'diff-tools': 'Text Diff',
  'kinship': 'Kinship Calculator', 'finance-tools': 'Mortgage & Tax', 'meme-maker': 'Meme Maker',
  'media-convert': 'Media Converter', 'docker-compose': 'Docker Run to Compose', 'chmod-calc': 'chmod Calculator',
  'sql-formatter': 'SQL Formatter', 'net-toolbox': 'Network Toolbox', 'command-explain': 'Linux Command Explainer',
  'cert-parser': 'SSL Certificate Parser', 'dev-toolbox': 'Dev Toolbox', 'ocr-tool': 'Image OCR',
  'qr-decode': 'QR Decoder', 'code-shot': 'Code to Image', 'privacy-mask': 'Screenshot Privacy Mask',
  'photo-privacy': 'Photo Privacy Cleaner', 'mermaid': 'Diagram Studio', 'hardware-test': 'Hardware Tester',
  'lottery': 'Lottery / Groups / Polls', 'face-blur': 'Face Auto Mask', 'image-studio': 'Image Studio',
  'pay-merge': 'Payment QR Merger', 'coming-soon': 'Coming Soon',
};
export function toolTitle(tool) { return lang.value === 'zh' ? tool.title : (TOOL_EN[tool.id] || tool.title); }

// 浏览器标签标题英译：meta.title 原文 -> 英文，工具页也可由 TOOL_EN 兜底
export const TITLE_EN = {
  'proHub - 全能在线工具箱': 'proHub - All-in-One Online Toolbox',
  '网页通知 - proHub': 'Notifications - proHub',
  '通知详情 - proHub': 'Notification - proHub',
  '管理后台 - proHub': 'Admin - proHub',
  '重置管理员密码 - proHub': 'Reset Admin Password - proHub',
  '通知管理 - proHub': 'Notification Manager - proHub',
  '网页极速剪贴板 - proHub': 'Web Clipboard - proHub',
  '社交平台无水印解析下载 - proHub': 'Watermark-Free Downloader - proHub',
  '证件照一键换底 - proHub': 'ID Photo Maker - proHub',
  '多网段重叠校验与 ACL 生成 - proHub': 'Subnet Overlap & ACL - proHub',
  '调色板生成器 - proHub': 'Color Palette - proHub',
  '全能单位换算 - proHub': 'Unit Converter - proHub',
  '文本格式化工具 - proHub': 'Text Formatter - proHub',
  '全能极速图片处理工作台 - proHub': 'Image Studio - proHub',
  '视频提取工作台 - proHub': 'Video Extractor - proHub',
  '聚合收款码 - proHub': 'Payment QR Merger - proHub',
  '即将上线 - proHub': 'Coming Soon - proHub',
  'PDF 工具 - 合并拆分图片转PDF - proHub': 'PDF Tools - Merge, Split & Convert - proHub',
  '时间戳换算与 Cron 解析 - proHub': 'Timestamp & Cron - proHub',
  '强密码生成器与哈希计算 - proHub': 'Password & Hash - proHub',
  '短链接生成 - proHub': 'Short Link - proHub',
  'Markdown 在线编辑器 - proHub': 'Markdown Editor - proHub',
  'JSON 转 CSV / CSV 转 JSON - proHub': 'JSON/CSV/YAML Studio - proHub',
  'DNS 查询与 IP 归属地查询 - proHub': 'DNS & IP Lookup - proHub',
  '文本 Diff 对比工具 - proHub': 'Text Diff - proHub',
  '亲戚关系计算器 - proHub': 'Kinship Calculator - proHub',
  '房贷计算器与个税计算器 - proHub': 'Mortgage & Tax - proHub',
  '表情包制作工具 - proHub': 'Meme Maker - proHub',
  '音视频转换 - 视频转GIF/压缩/音频转换 - proHub': 'Media Converter - proHub',
  'Docker run 转 Compose - proHub': 'Docker Run to Compose - proHub',
  'chmod 权限计算器 - proHub': 'chmod Calculator - proHub',
  'SQL 格式化 - proHub': 'SQL Formatter - proHub',
  '网络小工具 - proHub': 'Network Toolbox - proHub',
  'Linux 命令解释器 - proHub': 'Linux Command Explainer - proHub',
  'SSL 证书解析 - proHub': 'SSL Certificate Parser - proHub',
  '开发小工具 - proHub': 'Dev Toolbox - proHub',
  '图片文字识别 OCR - proHub': 'Image OCR - proHub',
  '二维码识别 - proHub': 'QR Decoder - proHub',
  '代码转图片 - proHub': 'Code to Image - proHub',
  '截图隐私打码 - proHub': 'Screenshot Privacy Mask - proHub',
  '照片隐私清理 - EXIF 定位清除 - proHub': 'Photo Privacy Cleaner - proHub',
  '人脸自动打码 - 合影批量马赛克 - proHub': 'Face Auto Mask - proHub',
  '图表绘制 - 拖拽画流程图/架构图 + Mermaid 代码画图 - proHub': 'Diagram Studio - proHub',
  '一次性加密密信 - 阅后即焚发密码 - proHub': 'One-Time Secret - proHub',
  '硬件检测套件 - 键盘/鼠标/屏幕/摄像头在线测试 - proHub': 'Hardware Tester - proHub',
  '抽奖转盘 / 随机分组 / 投票 - 年会抽奖在线工具 - proHub': 'Lottery / Groups / Polls - proHub',
  '表格工作台 - Excel 合并拆分去重对比 - proHub': 'Spreadsheet Studio - proHub',
  '数据图表生成器 - 粘贴 Excel 数据出图 - proHub': 'Chart Maker - proHub',
  '表格工作台': 'Spreadsheet Studio',
  '数据图表生成器': 'Chart Maker',
  'Excel/CSV 多表合并、按列拆分、去重、互转、两表对比找差异，本地处理不上传，工资表名单放心用': 'Merge, split, dedupe, convert and compare Excel/CSV locally, nothing uploaded',
  '粘贴 Excel 数据一键出柱状/折线/饼图/雷达图，导出高清 PNG 放进 PPT 周报，本地处理不上传': 'Paste Excel data to make bar/line/pie/radar charts, export HD PNG, all local',
  '工具使用统计 - proHub': 'Usage Stats - proHub',
  '页面不存在 - proHub': 'Page Not Found - proHub',
};
export function localizedTitle(zhTitle, toolId) {
  if (!zhTitle || lang.value === 'zh') return zhTitle;
  if (TITLE_EN[zhTitle]) return TITLE_EN[zhTitle];
  if (toolId && TOOL_EN[toolId]) return `${TOOL_EN[toolId]} - proHub`;
  return zhTitle;
}
