import { createRouter, createWebHistory } from 'vue-router';
import Home from '../views/Home.vue';
import Notifications from '../views/Notifications.vue';
import { localizedTitle } from '../lib/i18n';
import { planPreload } from '../lib/preloadPolicy';
import { afterLoadIdle, scheduleIdle } from '../lib/idle';
import { tools } from '../config/tools';
import { readStoredToolIds, trackedToolIdForPath } from '../lib/toolIds';

const routes = [
  {
    path: '/',
    name: 'Home',
    component: Home,
    meta: {
      title: 'proHub - 全能在线工具箱',
      description: 'proHub 全能工具箱 - 无水印解析、证件照、剪贴板同步、开发运维、文本处理与实用计算，免费免登录在线工具集合',
      keywords: 'proHub,工具箱,在线工具,无水印下载,证件照换底,剪贴板同步,开发运维工具,文本处理,在线计算',
    },
  },
  {
    path: '/notifications',
    name: 'Notifications',
    component: Notifications,
    meta: {
      title: '网页通知 - proHub',
      description: '查看 proHub 项目维护者发布的网页通知。',
      keywords: '通知,公告,proHub',
    },
  },
  {
    path: '/notifications/:id',
    name: 'NotificationDetail',
    component: Notifications,
    meta: {
      title: '通知详情 - proHub',
      description: 'proHub 通知详情。',
      keywords: '通知详情,proHub',
    },
  },
  {
    path: '/admin',
    name: 'Admin',
    component: () => import('../views/Admin.vue'),
    meta: {
      title: '管理后台 - proHub',
      description: 'proHub 管理后台。',
      noindex: true,
      noPreload: true,
    },
  },
  {
    path: '/admin/reset',
    name: 'AdminReset',
    component: () => import('../views/Admin.vue'),
    meta: {
      title: '重置管理员密码 - proHub',
      description: 'proHub 管理后台密码重置。',
      noindex: true,
      noPreload: true,
    },
  },
  {
    path: '/admin/notifications',
    name: 'AdminNotifications',
    component: () => import('../views/Admin.vue'),
    meta: {
      title: '通知管理 - proHub',
      description: 'proHub 通知管理页面。',
      noindex: true,
      noPreload: true,
    },
  },
  {
    path: '/clipboard/:roomId?',
    name: 'RealtimeClipboard',
    component: () => import('../views/tools/RealtimeClipboard.vue'),
    meta: {
      title: '网页极速剪贴板 - proHub',
      description: '免登录房间式剪贴板，支持文本、图片、文件跨端实时同步，二维码直达与阅后即焚自动清空。',
      keywords: '剪贴板,实时同步,跨端同步,二维码,图片同步,文件同步,Socket.io',
    },
  },
  {
    path: '/tools/media-downloader',
    name: 'MediaDownloader',
    component: () => import('../views/tools/MediaDownloader.vue'),
    meta: {
      title: '社交平台无水印解析下载 - proHub',
      description: '免费在线社交媒体无水印解析下载工具，支持小红书、微博链接解析，提取无水印原图/视频与文案',
      keywords: '无水印下载,小红书去水印,微博去水印,视频解析,图片下载,免费工具',
    },
  },
  {
    path: '/tools/photo-bg-changer',
    name: 'PhotoBgChanger',
    component: () => import('../views/tools/IdPhoto.vue'),
    meta: {
      title: '证件照一键换底 - proHub',
      description: 'AI 智能抠图换底，支持常用证件照底色，一键生成标准证件照',
      keywords: '证件照,换底,抠图,背景,照片,AI',
    },
  },
  {
    path: '/tools/cidr-calculator',
    name: 'CidrCalculator',
    component: () => import('../views/tools/CidrCalculator.vue'),
    meta: {
      title: '多网段重叠校验与 ACL 生成 - proHub',
      description: '纯前端多网段重叠校验工具，支持 CIDR/掩码/反掩码输入、重叠检测、可视化区间条和华为/Cisco ACL 导出。',
      keywords: 'CIDR,子网划分,重叠检测,IPv4,ACL,华为,Cisco,网络工具',
    },
  },
  {
    path: '/tools/color-palette',
    name: 'ColorPalette',
    component: () => import('../views/tools/ColorPalette.vue'),
    meta: {
      title: '调色板生成器 - proHub',
      description: '在线调色板生成器，支持多种配色方案、渐变预览和 CSS、JSON、Tailwind 导出。',
      keywords: '调色板,配色,渐变色,CSS,Tailwind,颜色工具',
    },
  },
  {
    path: '/tools/unit-converter',
    name: 'UnitConverter',
    component: () => import('../views/tools/UnitConverter.vue'),
    meta: {
      title: '全能单位换算 - proHub',
      description: '支持长度、重量、温度、面积、体积、速度、时间、数据存储和实时汇率的在线单位换算工具。',
      keywords: '单位换算,汇率,长度,重量,温度,面积,体积,速度,时间,数据存储',
    },
  },
  {
    path: '/tools/text-formatter',
    name: 'TextFormatter',
    component: () => import('../views/tools/TextFormatter.vue'),
    meta: {
      title: '文本格式化工具 - proHub',
      description: '支持 JSON 格式化、压缩、校验，Base64 与 URL 编解码，以及大小写和空白处理。',
      keywords: 'JSON格式化,Base64,URL编解码,大小写,空白处理,文本工具',
    },
  },
  {
    path: '/tools/image-studio',
    name: 'ImageStudio',
    component: () => import('../views/tools/ImageStudio.vue'),
    meta: {
      title: '全能极速图片处理工作台 - proHub',
      description: '纯前端图片压缩、尺寸裁剪、隐私水印、格式转换、长图拼接和九宫格工具。',
      keywords: '图片压缩,图片裁剪,水印,打码,格式转换,长图,九宫格,HEIC,WebP',
    },
  },
  {
    path: '/tools/video-extractor-studio',
    name: 'VideoExtractorStudio',
    component: () => import('../views/tools/VideoExtractorStudio.vue'),
    meta: {
      title: '视频提取工作台 - proHub',
      description: '本地预览视频并提取字幕、语音转录稿和背景音乐。',
      keywords: '视频提取,字幕提取,语音转录,BGM提取,视频工具',
    },
  },
  {
    path: '/pay-merge',
    name: 'PayMerge',
    component: () => import('../views/PayMerge.vue'),
    meta: {
      title: '聚合收款码 - proHub',
      description: '微信支付宝二合一聚合收款码，扫码自动识别付款环境',
      keywords: '聚合收款码,二维码合并,微信,支付宝',
    },
  },
  // 预留路由
  {
    path: '/tools/coming-soon',
    name: 'ComingSoon',
    component: () => import('../views/tools/ComingSoon.vue'),
    meta: {
      title: '即将上线 - proHub',
      description: '该工具正在开发中，敬请期待',
      keywords: '即将上线,proHub,工具箱',
    },
  },
  {
    path: '/tools/pdf-studio',
    name: 'PdfStudio',
    component: () => import('../views/tools/PdfStudio.vue'),
    meta: {
      title: 'PDF 工具 - 合并拆分图片转PDF - proHub',
      description: '免费在线 PDF 工具：合并多个 PDF、按页拆分提取、图片转 PDF，纯前端本地处理，文件不上传。',
      keywords: 'PDF合并,PDF拆分,图片转PDF,PDF提取页,免费PDF工具',
    },
  },
  {
    path: '/tools/time-tools',
    name: 'TimeTools',
    component: () => import('../views/tools/TimeTools.vue'),
    meta: {
      title: '时间戳换算与 Cron 解析 - proHub',
      description: 'Unix 时间戳与日期时间互转，Cron 表达式解析并计算接下来 5 次执行时间。',
      keywords: '时间戳,timestamp,Cron表达式,定时任务,日期换算',
    },
  },
  {
    path: '/tools/password-tools',
    name: 'PasswordTools',
    component: () => import('../views/tools/PasswordTools.vue'),
    meta: {
      title: '强密码生成器与哈希计算 - proHub',
      description: '本地生成高强度随机密码，计算 MD5、SHA-1、SHA-256、SHA-512 哈希，数据不上传。',
      keywords: '密码生成器,强密码,MD5,SHA256,哈希计算',
    },
  },
  {
    path: '/tools/short-link',
    name: 'ShortLink',
    component: () => import('../views/tools/ShortLink.vue'),
    meta: {
      title: '短链接生成 - proHub',
      description: '免费短链接生成，长网址一键缩短，长期有效不跳广告。',
      keywords: '短链接,短网址,URL缩短',
    },
  },
  {
    path: '/tools/markdown-studio',
    name: 'MarkdownStudio',
    component: () => import('../views/tools/MarkdownStudio.vue'),
    meta: {
      title: 'Markdown 在线编辑器 - proHub',
      description: '在线 Markdown 编辑器，实时预览、自动保存草稿、复制 HTML、下载 .md 文件。',
      keywords: 'Markdown编辑器,在线预览,写作',
    },
  },
  {
    path: '/tools/data-studio',
    name: 'DataStudio',
    component: () => import('../views/tools/DataStudio.vue'),
    meta: {
      title: 'JSON 转 CSV / CSV 转 JSON - proHub',
      description: 'JSON 数组转表格与 CSV、CSV 转 JSON，纯前端本地转换，数据不上传。',
      keywords: 'JSON转CSV,CSV转JSON,JSON转表格,数据转换',
    },
  },
  {
    path: '/tools/net-tools',
    name: 'NetTools',
    component: () => import('../views/tools/NetTools.vue'),
    meta: {
      title: 'DNS 查询与 IP 归属地查询 - proHub',
      description: '在线 DNS 记录查询（A/AAAA/CNAME/MX/TXT/NS）与 IP 地址归属地、运营商查询。',
      keywords: 'DNS查询,IP查询,归属地',
    },
  },
  {
    path: '/tools/diff-tools',
    name: 'DiffTools',
    component: () => import('../views/tools/DiffTools.vue'),
    meta: {
      title: '文本 Diff 对比工具 - proHub',
      description: '两段文本逐行对比，高亮新增与删除行，纯前端本地处理。',
      keywords: '文本对比,Diff,差异对比',
    },
  },
  {
    path: '/tools/kinship',
    name: 'Kinship',
    component: () => import('../views/tools/Kinship.vue'),
    meta: {
      title: '亲戚关系计算器 - proHub',
      description: '点选关系链算出亲戚称呼，过年走亲戚不叫错人。',
      keywords: '亲戚称呼,关系计算器',
    },
  },
  {
    path: '/tools/finance-tools',
    name: 'FinanceTools',
    component: () => import('../views/tools/FinanceTools.vue'),
    meta: {
      title: '房贷计算器与个税计算器 - proHub',
      description: '房贷等额本息/等额本金月供计算，工资个税与税后收入计算。',
      keywords: '房贷计算器,个税计算器,税后工资',
    },
  },
  {
    path: '/tools/meme-maker',
    name: 'MemeMaker',
    component: () => import('../views/tools/MemeMaker.vue'),
    meta: {
      title: '表情包制作工具 - proHub',
      description: '在线表情包制作：图片加顶部/底部文字、斗图白条字幕，本地生成不上传。',
      keywords: '表情包制作,斗图',
    },
  },
  {
    path: '/tools/media-convert',
    name: 'MediaConvert',
    component: () => import('../views/tools/MediaConvert.vue'),
    meta: {
      title: '音视频转换 - 视频转GIF/压缩/音频转换 - proHub',
      description: '视频转 GIF、视频压缩、MP3/WAV/M4A/OGG/FLAC 音频格式互转。',
      keywords: '视频转GIF,视频压缩,音频转换',
    },
  },
  {
    path: '/tools/docker-compose',
    name: 'DockerCompose',
    component: () => import('../views/tools/DockerCompose.vue'),
    meta: { title: 'Docker run 转 Compose - proHub', description: '把 docker run 命令转换成 docker-compose.yml，纯前端本地处理。', keywords: 'docker,compose,docker-compose,容器部署' },
  },
  {
    path: '/tools/chmod-calc',
    name: 'ChmodCalc',
    component: () => import('../views/tools/ChmodCalc.vue'),
    meta: { title: 'chmod 权限计算器 - proHub', description: 'Linux 文件权限八进制与符号表示互转，含 setuid/setgid/sticky。', keywords: 'chmod,权限,755,644,linux' },
  },
  {
    path: '/tools/sql-formatter',
    name: 'SqlFormatter',
    component: () => import('../views/tools/SqlFormatter.vue'),
    meta: { title: 'SQL 格式化 - proHub', description: 'SQL 美化格式化与压缩，关键字大写、子句换行，纯前端处理。', keywords: 'sql,格式化,美化,mysql' },
  },
  {
    path: '/tools/net-toolbox',
    name: 'NetToolbox',
    component: () => import('../views/tools/NetToolbox.vue'),
    meta: { title: '网络小工具 - proHub', description: 'IPv4 子网计算、地址转换、范围展开、MAC 地址查询与生成、IPv6 ULA 生成器。', keywords: '子网计算,ip转换,mac地址,ipv6 ula' },
  },
  {
    path: '/tools/command-explain',
    name: 'CommandExplain',
    component: () => import('../views/tools/CommandExplain.vue'),
    meta: { title: 'Linux 命令解释器 - proHub', description: '逐段解释 Linux 命令参数，tar/docker/ssh/kubectl 等常用命令拆解，危险命令提醒。', keywords: 'linux命令解释,tar参数,shell命令,explainshell' },
  },
  {
    path: '/tools/cert-parser',
    name: 'CertParser',
    component: () => import('../views/tools/CertParser.vue'),
    meta: { title: 'SSL 证书解析 - proHub', description: '在线解析 PEM 证书：域名、颁发者、有效期剩余天数、SAN、指纹，纯前端不上传。', keywords: 'ssl证书解析,x509,pem证书,证书到期查询' },
  },
  {
    path: '/tools/dev-toolbox',
    name: 'DevToolbox',
    component: () => import('../views/tools/DevToolbox.vue'),
    meta: { title: '开发小工具 - proHub', description: '正则表达式测试与高亮、JWT 解码看过期、UUID 批量生成，纯前端处理。', keywords: '正则测试,jwt解析,uuid生成' },
  },
  {
    path: '/tools/ocr-tool',
    name: 'OcrTool',
    component: () => import('../views/tools/OcrTool.vue'),
    meta: { title: '图片文字识别 OCR - proHub', description: '在线 OCR：截图、拍照、扫描件提取文字，中英文识别，支持粘贴图片。', keywords: 'ocr,图片转文字,文字识别,截图提取文字' },
  },
  {
    path: '/tools/qr-decode',
    name: 'QrDecode',
    component: () => import('../views/tools/QrDecode.vue'),
    meta: { title: '二维码识别 - proHub', description: '上传或粘贴二维码图片，纯前端解码出链接和文字，图片不上传。', keywords: '二维码识别,二维码解码' },
  },
  {
    path: '/tools/code-shot',
    name: 'CodeShot',
    component: () => import('../views/tools/CodeShot.vue'),
    meta: { title: '代码转图片 - proHub', description: '把代码生成带 macOS 窗口边框的截图，深色/浅色/渐变主题，语法着色。', keywords: '代码转图片,代码截图' },
  },
  {
    path: '/tools/privacy-mask',
    name: 'PrivacyMask',
    component: () => import('../views/tools/PrivacyMask.vue'),
    meta: { title: '截图隐私打码 - proHub', description: '截图隐私打码工具：自动识别手机号、身份证、银行卡、邮箱、车牌并马赛克遮挡，手动框选涂抹，本地识别不上传图片。', keywords: '截图打码,隐私打码,马赛克,遮挡手机号,图片打码,信息遮盖' },
  },
  {
    path: '/tools/photo-privacy',
    name: 'PhotoPrivacy',
    component: () => import('../views/tools/PhotoPrivacy.vue'),
    meta: { title: '照片隐私清理 - EXIF 定位清除 - proHub', description: '查看照片 EXIF 里的 GPS 定位、拍摄时间与设备信息，无损清除元数据或仅清定位，批量打包导出并自动复检，纯前端本地处理不上传。', keywords: 'exif清除,照片定位清除,gps清除,exif查看,照片隐私,去除定位信息' },
  },
  {
    path: '/tools/face-blur',
    name: 'FaceBlur',
    component: () => import('../views/tools/FaceBlur.vue'),
    meta: { title: '人脸自动打码 - 合影批量马赛克 - proHub', description: '人脸自动打码工具：批量上传合影，浏览器本地检测人脸并马赛克/模糊/黑块/表情贴纸遮挡，漏检可手动补框，照片不上传，导出不带 EXIF 定位。', keywords: '人脸打码,人脸马赛克,合影打码,照片打码,人脸模糊,隐私打码' },
  },
  {
    path: '/tools/mermaid',
    name: 'MermaidStudio',
    component: () => import('../views/tools/MermaidStudio.vue'),
    meta: { title: '图表绘制 - 拖拽画流程图/架构图 + Mermaid 代码画图 - proHub', description: '在线流程图工具：拖拽形状连线画流程图、架构图、组织架构，中文模板、导出 PNG/SVG；也可切 Mermaid 代码模式画时序图、甘特图、思维导图，分享链接还原。纯前端本地绘制不上传。', keywords: '流程图在线,拖拽画图,架构图,组织架构图,mermaid在线编辑器,时序图,甘特图,思维导图' },
  },
  {
    path: '/tools/secret-message',
    name: 'SecretMessage',
    component: () => import('../views/tools/SecretMessage.vue'),
    meta: { title: '一次性加密密信 - 阅后即焚发密码 - proHub', description: '把密码、密钥加密成阅后即焚链接：浏览器端 AES-GCM 加密，解密钥匙只在链接 # 后不经过服务器，服务器只存密文，对方查看后即销毁，可设口令与过期时间。', keywords: '加密密信,阅后即焚,一次性链接,发密码,秘密分享,端到端加密' },
  },
  {
    path: '/tools/hardware-test',
    name: 'HardwareTest',
    component: () => import('../views/tools/HardwareTest.vue'),
    meta: { title: '硬件检测套件 - 键盘/鼠标/屏幕/摄像头在线测试 - proHub', description: '在线硬件检测：键盘连击与冲键、鼠标按键滚轮与点击速度、屏幕坏点漏光与刷新率实测、摄像头麦克风扬声器测试、系统信息报告，纯前端本地运行不上传。', keywords: '键盘测试,鼠标测试,屏幕坏点检测,漏光测试,刷新率测试,摄像头测试,麦克风测试,硬件检测' },
  },
  {
    path: '/tools/lottery',
    name: 'Lottery',
    component: () => import('../views/tools/Lottery.vue'),
    meta: { title: '抽奖转盘 / 随机分组 / 投票 - 年会抽奖在线工具 - proHub', description: '免费抽奖转盘：选项可设权重、全屏投屏、抽中移除、分享链接；名单随机分组复制导出；在线投票生成链接和二维码，实时看结果。', keywords: '抽奖转盘,随机抽奖,年会抽奖,随机分组,在线投票,今天吃什么' },
  },
  {
    path: '/tools/spreadsheet',
    name: 'Spreadsheet',
    component: () => import('../views/tools/Spreadsheet.vue'),
    meta: { title: '表格工作台 - Excel 合并拆分去重对比 - proHub', description: 'Excel/CSV 表格工作台：多表按表头合并、按列拆分打包、去重、xlsx 与 CSV 互转、两表对比找新增删除修改，全程浏览器本地处理不上传，工资表客户名单放心用。', keywords: 'excel合并,表格合并,excel拆分,表格去重,xlsx转csv,excel对比,合并多个excel' },
  },
  {
    path: '/tools/chart',
    name: 'ChartStudio',
    component: () => import('../views/tools/ChartStudio.vue'),
    meta: { title: '数据图表生成器 - 粘贴 Excel 数据出图 - proHub', description: '数据图表生成器：粘贴 Excel/CSV 数据一键生成柱状图、折线图、饼图、雷达图、散点图、漏斗图，导出高清 PNG/SVG 放进 PPT 和周报，本地处理不上传。', keywords: '图表生成器,柱状图,折线图,饼图,数据可视化,excel做图,在线图表' },
  },
  {
    path: '/stats',
    name: 'Stats',
    component: () => import('../views/Stats.vue'),
    meta: { title: '工具使用统计 - proHub' },
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: () => import('../views/NotFound.vue'),
    meta: {
      title: '页面不存在 - proHub',
      description: '你访问的页面不存在，回到 proHub 首页查看全部工具。',
      keywords: '404,proHub,工具箱',
    },
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  // 返回上一页时恢复离开时的滚动位置（如从二级页返回主页时回到功能入口位置），
  // 进入新页面时回到顶部
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition;
    return { top: 0 };
  },
});

// 分级预加载（性能审计 P0-2）：等 load 完成后空闲才启动，不与首屏/LCP 抢带宽和主线程；
// 按 effectiveType 分级（见 preloadPolicy）：saveData/2G 不预载、3G 只热门、
// 4G 热门+轻量且限并发。重型工具（大库 chunk）任何档都不空闲预载，只靠触摸/悬停意图预载。
const HEAVY_PATHS = new Set(['/tools/image-studio', '/tools/pdf-studio', '/tools/mermaid', '/tools/face-blur', '/tools/ocr-tool', '/tools/video-extractor-studio', '/tools/media-convert', '/tools/markdown-studio', '/tools/privacy-mask', '/tools/photo-bg-changer', '/tools/spreadsheet', '/tools/chart']);
const HOT_PATHS = ['/clipboard', '/tools/secret-message', '/tools/media-downloader', '/tools/privacy-mask', '/tools/hardware-test', '/tools/lottery'];
function priorityPaths() {
  const paths = [...HOT_PATHS];
  try {
    for (const key of ['prohub-recent-tools', 'prohub-favorite-tools']) {
      for (const id of readStoredToolIds(key)) {
        const tool = tools.find((t) => t.id === id);
        if (tool) paths.push(tool.route);
      }
    }
  } catch { /* ignore */ }
  return [...new Set(paths)];
}
function loadRecord(record) {
  const comp = record.components && record.components.default;
  if (typeof comp !== 'function') return Promise.resolve();
  return Promise.resolve(comp()).catch(() => {});
}
// 限并发队列：同时最多 concurrency 个 chunk 在下载+解析，
// 每个空闲帧才启动下一批，避免解析执行堵主线程（空闲回调只保证启动时机空闲）。
function preloadQueue(records, concurrency) {
  let i = 0;
  let inflight = 0;
  const pump = () => {
    while (i < records.length && inflight < concurrency) {
      const record = records[i];
      i += 1;
      inflight += 1;
      loadRecord(record).finally(() => {
        inflight -= 1;
        if (i < records.length) scheduleIdle(pump, { timeout: 3000 });
      });
    }
  };
  scheduleIdle(pump, { timeout: 3000 });
}
function preloadLazyRoutes() {
  const plan = planPreload(navigator.connection);
  if (!plan.hot) return; // saveData/2G：只保留触摸/悬停意图预载
  const byPath = new Map(router.getRoutes().map((r) => [r.path, r]));
  const done = new Set();
  const hot = [];
  for (const path of priorityPaths()) {
    const rec = byPath.get(path) || byPath.get(`${path}/:roomId?`);
    if (rec && !done.has(rec.path)) { done.add(rec.path); hot.push(rec); }
  }
  if (!plan.rest) { // 3G：只热门批
    preloadQueue(hot, plan.concurrency);
    return;
  }
  const rest = router.getRoutes().filter((r) => !done.has(r.path) && !r.meta?.noPreload && !HEAVY_PATHS.has(r.path) && !r.path.includes(':'));
  preloadQueue([...hot, ...rest], plan.concurrency);
}

if (typeof window !== 'undefined') {
  // load 后空闲再启动（maxWait 兜底慢网 load 迟迟不触发）；意图预载不受此限
  afterLoadIdle(preloadLazyRoutes, { timeout: 3000 });
}

// 全局路由守卫：自动更新 Head meta
router.afterEach((to) => {
  // 轻量使用统计：工具页打开计数（只发工具 id，不带任何个人信息）。
  // 只认 registry 里真实存在的工具路由，不存在的 slug 不发 hit（服务端另有白名单兜底）。
  const trackedToolId = trackedToolIdForPath(to.path, tools);
  const toolMatch = trackedToolId ? [null, trackedToolId] : null;
  // 站长自测排除：?notrack=1 开启 / ?notrack=0 关闭，存 localStorage；登录过后台的浏览器自动开启
  try {
    const nt = new URLSearchParams(window.location.search).get('notrack');
    if (nt === '1') localStorage.setItem('prohub-notrack', '1');
    if (nt === '0') localStorage.removeItem('prohub-notrack');
  } catch { /* ignore */ }
  const notrack = (() => { try { return localStorage.getItem('prohub-notrack') === '1'; } catch { return false; } })();
  if (toolMatch && !notrack && typeof navigator !== 'undefined') {
    try {
      const body = JSON.stringify({ tool: toolMatch[1], referrer: document.referrer || '' });
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/stats/hit', new Blob([body], { type: 'application/json' }));
      } else {
        fetch('/api/stats/hit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
      }
    } catch { /* 统计失败不影响使用 */ }
  }
  // SEO meta 由 useHead 在各组件内动态更新
  // 此处做 fallback 设置
  if (to.meta.title) {
    document.title = localizedTitle(to.meta.title, toolMatch ? toolMatch[1] : null);
  }
  const descTag = document.querySelector('meta[name="description"]');
  if (descTag && to.meta.description) {
    descTag.setAttribute('content', to.meta.description);
  }
  let robotsTag = document.querySelector('meta[name="robots"]');
  if (to.meta.noindex) {
    if (!robotsTag) {
      robotsTag = document.createElement('meta');
      robotsTag.setAttribute('name', 'robots');
      document.head.appendChild(robotsTag);
    }
    robotsTag.setAttribute('content', 'noindex, nofollow');
  } else if (robotsTag) {
    robotsTag.remove();
  }
  const kwTag = document.querySelector('meta[name="keywords"]');
  if (kwTag && to.meta.keywords) {
    kwTag.setAttribute('content', to.meta.keywords);
  }
  // 分享卡片 meta 同步：微信/QQ 内置浏览器是真用户，不能走服务端预渲染，
  // 靠这里把 og/canonical 更新成当前工具页的，微信内打开后转发才拿到对的卡片。
  // （外部把链接粘贴进微信时由微信服务端抓取，仍是首页通用卡，属平台限制。）
  const SITE = 'https://prohub.paynehe.me';
  const setMeta = (attr, key, value) => {
    if (!value) return;
    let tag = document.querySelector(`meta[${attr}="${key}"]`);
    if (!tag) {
      tag = document.createElement('meta');
      tag.setAttribute(attr, key);
      document.head.appendChild(tag);
    }
    tag.setAttribute('content', value);
  };
  const shareTitle = to.meta.title ? localizedTitle(to.meta.title, toolMatch ? toolMatch[1] : null) : null;
  const shareDesc = to.meta.description || null;
  // 剪贴板房间页 canonical/分享地址统一指回 /clipboard，不带房间号
  const canonicalPath = to.path.startsWith('/clipboard') ? '/clipboard' : to.path;
  const ogSlug = to.path === '/clipboard' || to.path.startsWith('/clipboard/')
    ? 'clipboard'
    : (toolMatch && toolMatch[1] !== 'coming-soon' ? toolMatch[1] : null);
  const ogImage = ogSlug ? `${SITE}/og/${ogSlug}.png` : `${SITE}/wallpaper-v2-1920.jpg`;
  setMeta('property', 'og:title', shareTitle);
  setMeta('property', 'og:description', shareDesc);
  setMeta('property', 'og:url', SITE + canonicalPath);
  setMeta('property', 'og:image', ogImage);
  setMeta('name', 'twitter:title', shareTitle);
  setMeta('name', 'twitter:description', shareDesc);
  setMeta('name', 'twitter:image', ogImage);
  let canonicalTag = document.querySelector('link[rel="canonical"]');
  if (!canonicalTag) {
    canonicalTag = document.createElement('link');
    canonicalTag.setAttribute('rel', 'canonical');
    document.head.appendChild(canonicalTag);
  }
  canonicalTag.setAttribute('href', SITE + canonicalPath);
});


// 卡片触摸/悬停时预加载对应路由chunk
const preloaded = new Set();
export function preloadRoute(path) {
  if (!path || preloaded.has(path)) return;
  preloaded.add(path);
  try {
    const resolved = router.resolve(path);
    for (const record of resolved.matched) {
      const comp = record.components && record.components.default;
      if (typeof comp === 'function') Promise.resolve(comp()).catch(() => preloaded.delete(path));
    }
  } catch { preloaded.delete(path); }
}
router.beforeEach((to, from, next) => {
  if (to.path !== from.path) window.dispatchEvent(new Event('prohub:route-loading'));
  next();
});
router.afterEach(() => window.dispatchEvent(new Event('prohub:route-loaded')));
router.onError(() => window.dispatchEvent(new Event('prohub:route-loaded')));
export default router;
