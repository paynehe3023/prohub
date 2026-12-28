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
  heroSub2: ['一站解决，无需安装，即开即用', 'No install, no sign-up, ready to use'],
  about: ['关于', 'About'],
  hot: ['热门', 'Hot'],
  recent: ['最近使用', 'Recent'],
  newTool: ['新工具', 'NEW'],
  comingSoon: ['即将上线', 'Coming soon'],
  serverMode: ['需上传服务器 · 不保留任何数据', 'Server-side · Nothing retained'],
  encryptedMode: ['浏览器加密 · 服务器只存密文', 'Browser-encrypted · Ciphertext only'],
  emptyCat: ['该分类下暂无工具', 'No tools in this category'],
  fav: ['收藏', 'Favorite'],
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
  'video-extractor-studio': 'Video Extractor', 'image-compress': 'Image Studio', 'color-palette': 'Color Palette',
  'unit-converter': 'Unit Converter', 'pdf-studio': 'PDF Tools', 'time-tools': 'Timestamp & Cron',
  'password-tools': 'Password & Hash', 'short-link': 'Short Link', 'markdown-studio': 'Markdown Editor',
  'data-studio': 'JSON/CSV/YAML Studio', 'net-tools': 'DNS & IP Lookup', 'diff-tools': 'Text Diff',
  'kinship': 'Kinship Calculator', 'finance-tools': 'Mortgage & Tax', 'meme-maker': 'Meme Maker',
  'media-convert': 'Media Converter', 'docker-compose': 'Docker Run to Compose', 'chmod-calc': 'chmod Calculator',
  'sql-formatter': 'SQL Formatter', 'net-toolbox': 'Network Toolbox', 'command-explain': 'Linux Command Explainer',
  'cert-parser': 'SSL Certificate Parser', 'dev-toolbox': 'Dev Toolbox', 'ocr-tool': 'Image OCR',
  'qr-decode': 'QR Decoder', 'code-shot': 'Code to Image', 'privacy-mask': 'Screenshot Privacy Mask',
  'photo-privacy': 'Photo Privacy Cleaner', 'mermaid': 'Diagram Studio', 'hardware-test': 'Hardware Tester',
  'lottery': 'Lottery / Groups / Polls', 'face-blur': 'Face Auto Mask',
};
export function toolTitle(tool) { return lang.value === 'zh' ? tool.title : (TOOL_EN[tool.id] || tool.title); }
