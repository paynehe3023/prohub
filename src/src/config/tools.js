/**
 * 动态工具配置文件
 * 所有工具卡片在此集中管理
 * status: 'online' | 'coming_soon'
 * icon: Tabler Icons 组件名（kebab-case）
 */
export const tools = [
  {
    id: 'realtime-clipboard',
    mode: 'server',
    title: '网页极速剪贴板',
    desc: '免登录房间式剪贴板，支持文本、图片和文件跨端实时同步',
    category: '协作同步',
    icon: 'IconClipboardText',
    route: '/clipboard',
    status: 'online',
    isNew: true,
    keywords: ['剪贴板', '同步', '二维码', '图片', '文件', 'Socket.io'],
  },
  {
    id: 'media-downloader',
    mode: 'server',
    title: '社交平台无水印解析',
    desc: '支持小红书、微博、抖音链接识别，提取无水印原图/视频与文案',
    category: '媒体/去水印',
    icon: 'IconDownload',
    route: '/tools/media-downloader',
    status: 'online',
    keywords: ['无水印', '小红书', '微博', '抖音', '解析', '下载', '视频'],
  },
  {
    id: 'photo-bg-changer',
    mode: 'server',
    title: '证件照一键换底',
    desc: 'AI 智能抠图 + 常用证件底色，快速生成标准证件照',
    category: '媒体/去水印',
    icon: 'IconCamera',
    route: '/tools/photo-bg-changer',
    status: 'online',
    keywords: ['证件照', '换底', '抠图', '背景', '照片', 'AI'],
  },
  {
    id: 'cidr-calculator',
    mode: 'local',
    title: 'CIDR 子网划分校验器',
    desc: '纯前端 IPv4 子网划分、重叠检测、可视化区间与 ACL 导出',
    category: '实用计算',
    icon: 'IconNetwork',
    route: '/tools/cidr-calculator',
    status: 'online',
    isNew: true,
    keywords: ['CIDR', '子网划分', 'IP', '重叠检测', 'ACL', '网络'],
  },
  {
    id: 'text-formatter',
    mode: 'local',
    title: '文本格式化工具',
    desc: 'JSON 格式化、Base64 与 URL 编解码、大小写和空白处理等文本工具',
    category: '文本处理',
    icon: 'IconFileText',
    route: '/tools/text-formatter',
    status: 'online',
    isNew: true,
    keywords: ['JSON', '格式化', '压缩', '校验', 'Base64', 'URL', '大小写', '空白处理'],
  },
  {
    id: 'media-studio',
    mode: 'local',
    title: '自媒体创作安全工作台',
    desc: '灵感收集 + 违禁词清洗 + 防折叠预览 + 多平台分发',
    category: '媒体/去水印',
    icon: 'IconSparkles',
    route: '/tools/media-studio',
    status: 'online',
    isNew: true,
    keywords: ['自媒体', '小红书', '抖音', '公众号', '违禁词', '排版预览'],
  },
  {
    id: 'video-extractor-studio',
    mode: 'server',
    title: '视频提取工作台',
    desc: '本地预览视频并提取字幕、语音转录稿和背景音乐',
    category: '媒体/去水印',
    icon: 'IconVideo',
    route: '/tools/video-extractor-studio',
    status: 'online',
    isNew: true,
    keywords: ['视频提取', '字幕提取', '语音转录', 'BGM提取', '视频工具'],
  },
  {
    id: 'image-compress',
    mode: 'local',
    title: '全能极速图片处理工作台',
    desc: '纯前端图片压缩、裁剪、水印、格式转换、拼长图与九宫格',
    category: '媒体/去水印',
    icon: 'IconPhoto',
    route: '/tools/image-studio',
    status: 'online',
    isNew: true,
    keywords: ['图片压缩', '格式转换', 'WebP', 'PNG', 'JPEG', '裁剪', '水印', '九宫格'],
  },
  {
    id: 'color-palette',
    mode: 'local',
    title: '调色板生成器',
    desc: '智能配色方案生成、渐变色预览、Tailwind CSS色板一键复制',
    category: '实用计算',
    icon: 'IconPalette',
    route: '/tools/color-palette',
    status: 'online',
    isNew: true,
    keywords: ['配色', '调色板', '渐变色', 'Tailwind', '颜色'],
  },
  {
    id: 'unit-converter',
    mode: 'local',
    title: '全能单位换算',
    desc: '长度、重量、温度、存储容量、汇率等多种单位在线换算',
    category: '实用计算',
    icon: 'IconArrowsExchange',
    route: '/tools/unit-converter',
    status: 'online',
    isNew: true,
    keywords: ['换算', '单位', '汇率', '长度', '重量', '温度', '面积', '体积', '速度', '时间', '数据存储'],
  },
  {
    id: 'pdf-studio',
    mode: 'local',
    title: 'PDF 工具',
    desc: '合并 PDF、拆分提取页、图片转 PDF，文件不上传本地处理',
    category: '文本处理',
    icon: 'IconFileTypePdf',
    route: '/tools/pdf-studio',
    status: 'online',
    isNew: true,
    keywords: ['PDF', '合并', '拆分', '图片转PDF', '提取页'],
  },
  {
    id: 'time-tools',
    mode: 'local',
    title: '时间戳与 Cron',
    desc: 'Unix 时间戳与日期互转、Cron 表达式解析与下次执行时间',
    category: '实用计算',
    icon: 'IconClock',
    route: '/tools/time-tools',
    status: 'online',
    isNew: true,
    keywords: ['时间戳', 'timestamp', 'Cron', '定时任务', '日期换算'],
  },
  {
    id: 'password-tools',
    mode: 'local',
    title: '密码与哈希',
    desc: '强密码生成器与 MD5/SHA 哈希计算，本地生成不上传',
    category: '实用计算',
    icon: 'IconKey',
    route: '/tools/password-tools',
    status: 'online',
    isNew: true,
    keywords: ['密码生成', '强密码', 'MD5', 'SHA256', '哈希'],
  },
  {
    id: 'short-link',
    mode: 'server',
    title: '短链接生成',
    desc: '长链接一键缩短，永久有效不跳广告，适合分享与印刷',
    category: '实用计算',
    icon: 'IconLink',
    route: '/tools/short-link',
    status: 'online',
    isNew: true,
    keywords: ['短链接', '短网址', 'URL缩短', '分享'],
  },
  {
    id: 'markdown-studio',
    mode: 'local',
    title: 'Markdown 编辑器',
    desc: '实时预览、自动保存草稿、复制 HTML 与下载 .md',
    category: '文本处理',
    icon: 'IconMarkdown',
    route: '/tools/markdown-studio',
    status: 'online',
    isNew: true,
    keywords: ['Markdown', '编辑器', '预览', '写作'],
  },
  {
    id: 'data-studio',
    mode: 'local',
    title: 'JSON / CSV 数据工坊',
    desc: 'JSON 数组转表格与 CSV、CSV 转 JSON，粘贴即转换',
    category: '文本处理',
    icon: 'IconTable',
    route: '/tools/data-studio',
    status: 'online',
    isNew: true,
    keywords: ['JSON转CSV', 'CSV转JSON', '表格', 'Excel', '数据转换'],
  },
];

/**
 * 工具分类（用于首页导航）
 */
export const categories = [
  { id: 'all',       label: '全部' },
  { id: '协作同步',   label: '协作同步' },
  { id: '媒体/去水印', label: '媒体/去水印' },
  { id: '文本处理',   label: '文本处理' },
  { id: '实用计算',   label: '实用计算' },
];

/**
 * 按分类过滤工具
 */
export function getToolsByCategory(category) {
  if (!category || category === 'all') return tools;
  return tools.filter(t => t.category === category);
}

/**
 * 根据 id 获取工具详情
 */
export function getToolById(id) {
  return tools.find(t => t.id === id);
}

