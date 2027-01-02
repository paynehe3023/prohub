# proHub

**免费、开源、无广告的在线工具箱** —— 40 个工具，打开就能用，不用注册、不用下载 App。

🌐 在线使用：<https://prohub.paynehe.me/>

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
![Tools](https://img.shields.io/badge/tools-40-green)
![No Ads](https://img.shields.io/badge/ads-none-brightgreen)

## 为什么做这个

在线工具站大多广告满天飞、动不动要登录开会员，敏感数据（证件照、JWT、证书）还要上传到陌生服务器。proHub 反着来：

- **无广告、无登录、无付费墙**，全部功能免费
- **隐私优先**：多数工具纯前端本地处理，数据不出浏览器；必须上传的（解析、转写、OCR）明确标注且不保留数据
- **运维向深度**：Docker run 转 Compose、Linux 命令逐段解释、SSL 证书解析、子网/MAC 全量厂商库、chmod 计算器——大杂烩工具站不做的，运维日常真用得上的
- **媒体真能力**：抖音/小红书/微博无水印原图解析、视频 BGM 识别与人声分离、Whisper 字幕转写、AI 抠图换底
- **手机友好**：响应式布局，生成文件走系统分享面板保存，不会在手机上打不开下载

## 工具一览

### 协作同步
| 工具 | 说明 |
| --- | --- |
| [网页极速剪贴板](https://prohub.paynehe.me/clipboard) | 免登录房间式剪贴板，支持文本、图片和文件跨端实时同步 |
| [一次性加密密信](https://prohub.paynehe.me/tools/secret-message) | 密码密钥浏览器端加密成阅后即焚链接，服务器只存密文，可设口令/过期 |

### 媒体/去水印
| 工具 | 说明 |
| --- | --- |
| [社交平台无水印解析](https://prohub.paynehe.me/tools/media-downloader) | 支持小红书、微博、抖音链接识别，提取无水印原图/视频与文案 |
| [证件照一键换底](https://prohub.paynehe.me/tools/photo-bg-changer) | AI 智能抠图 + 常用证件底色，快速生成标准证件照 |
| [视频提取工作台](https://prohub.paynehe.me/tools/video-extractor-studio) | 本地预览视频并提取字幕、语音转录稿和背景音乐 |
| [全能极速图片处理工作台](https://prohub.paynehe.me/tools/image-studio) | 纯前端图片压缩、裁剪、水印、格式转换、拼长图与九宫格 |
| [表情包制作](https://prohub.paynehe.me/tools/meme-maker) | 图片加字幕文字，斗图白条模式，本地生成 |
| [音视频转换](https://prohub.paynehe.me/tools/media-convert) | 视频裁剪变速、倒放、画面调整加水印、转 GIF、抽帧拼图、压缩、音频格式互转 |
| [图片文字识别 OCR](https://prohub.paynehe.me/tools/ocr-tool) | 截图拍照提取文字，中英文识别，可粘贴 |
| [二维码识别](https://prohub.paynehe.me/tools/qr-decode) | 上传二维码图片解出链接文字，纯前端 |
| [截图隐私打码](https://prohub.paynehe.me/tools/privacy-mask) | 自动识别手机号/身份证/银行卡/车牌并马赛克遮挡，本地识别不上传（可选服务器识别），也可手动框选涂抹 |
| [照片隐私清理](https://prohub.paynehe.me/tools/photo-privacy) | 查看 EXIF 定位/时间/设备，无损清除元数据或仅清 GPS，批量打包、导出复检，本地处理 |
| [人脸自动打码](https://prohub.paynehe.me/tools/face-blur) | 合影批量自动检测人脸，马赛克/模糊/黑块/表情贴纸打码，漏检手动补框，本地处理不上传 |

### 实用计算
| 工具 | 说明 |
| --- | --- |
| [CIDR 子网划分校验器](https://prohub.paynehe.me/tools/cidr-calculator) | 纯前端 IPv4 子网划分、重叠检测、可视化区间与 ACL 导出 |
| [调色板生成器](https://prohub.paynehe.me/tools/color-palette) | 智能配色方案生成、渐变色预览、Tailwind CSS色板一键复制 |
| [全能单位换算](https://prohub.paynehe.me/tools/unit-converter) | 长度、重量、温度、存储容量、汇率等多种单位在线换算 |
| [时间戳与 Cron](https://prohub.paynehe.me/tools/time-tools) | Unix 时间戳与日期互转、Cron 表达式解析与下次执行时间 |
| [密码与哈希](https://prohub.paynehe.me/tools/password-tools) | 强密码生成器与 MD5/SHA 哈希计算，本地生成不上传 |
| [短链接生成](https://prohub.paynehe.me/tools/short-link) | 长链接一键缩短，永久有效不跳广告，适合分享与印刷 |
| [DNS 与 IP 查询](https://prohub.paynehe.me/tools/net-tools) | DNS 记录查询、IP 归属地与运营商查询 |
| [亲戚关系计算器](https://prohub.paynehe.me/tools/kinship) | 点选关系链，算出该怎么称呼对方 |
| [房贷与个税计算器](https://prohub.paynehe.me/tools/finance-tools) | 等额本息/本金月供、工资个税与税后收入 |
| [Docker run 转 Compose](https://prohub.paynehe.me/tools/docker-compose) | 贴 docker run 命令，生成 docker-compose.yml |
| [chmod 权限计算器](https://prohub.paynehe.me/tools/chmod-calc) | 755/644 八进制与 rwxr-xr-x 符号互转，含 setuid/sticky |
| [网络小工具](https://prohub.paynehe.me/tools/net-toolbox) | 子网计算、IP 转换、范围展开、MAC 查询生成、IPv6 ULA |
| [Linux 命令解释器](https://prohub.paynehe.me/tools/command-explain) | 贴命令逐段解释参数，执行陌生命令前先看懂 |
| [SSL 证书解析](https://prohub.paynehe.me/tools/cert-parser) | 贴 PEM 证书看域名、颁发者、到期还剩多少天 |

### 文本处理
| 工具 | 说明 |
| --- | --- |
| [文本格式化工具](https://prohub.paynehe.me/tools/text-formatter) | JSON 格式化、Base64 与 URL 编解码、大小写和空白处理等文本工具 |
| [PDF 工具](https://prohub.paynehe.me/tools/pdf-studio) | 合并、拆分、旋转、水印、页码、删页、图片转 PDF、隐私打码（真打码）、签名盖章、压缩瘦身，文件不上传本地处理 |
| [Markdown 编辑器](https://prohub.paynehe.me/tools/markdown-studio) | 实时预览（含 Mermaid 图表渲染）、自动保存草稿、复制 HTML 与下载 .md |
| [JSON / CSV / YAML / TOML 数据工坊](https://prohub.paynehe.me/tools/data-studio) | JSON 数组转表格与 CSV、CSV 转 JSON，粘贴即转换 |
| [文本 Diff 对比](https://prohub.paynehe.me/tools/diff-tools) | 两段文本逐行对比，高亮新增与删除 |
| [SQL 格式化](https://prohub.paynehe.me/tools/sql-formatter) | 关键字大写、子句换行美化，或压缩成一行 |
| [开发小工具](https://prohub.paynehe.me/tools/dev-toolbox) | 正则、JWT、UUID、模拟数据、TOTP、状态码/UA、HMAC、XML↔JSON、JSON 转 TS、URL 解析、Git 速查、日志信息提取 |
| [代码转图片](https://prohub.paynehe.me/tools/code-shot) | 代码生成带窗口边框的漂亮截图 |
| [图表绘制](https://prohub.paynehe.me/tools/mermaid) | 拖拽画流程图/架构图/组织架构（形状库、连线、模板、导出 PNG/SVG/工程文件），或 Mermaid 代码画时序图/甘特图/思维导图，本地绘制 |
| [硬件检测套件](https://prohub.paynehe.me/tools/hardware-test) | 键盘连击/冲键、鼠标按键滚轮、屏幕坏点漏光刷新率、摄像头麦克风扬声器一站检测，本地运行不上传 |
| [抽奖转盘 / 随机分组 / 投票](https://prohub.paynehe.me/tools/lottery) | 名单抽奖转盘、随机分组、匿名投票，年会课堂团建直接用 |
| [表格工作台](https://prohub.paynehe.me/tools/spreadsheet) | Excel/CSV 多表合并、按列拆分、去重、互转、两表对比，本地处理不上传 |
| [数据图表生成器](https://prohub.paynehe.me/tools/chart) | 粘贴 Excel 数据出柱状/折线/饼图/雷达图，导出高清 PNG/SVG，本地处理 |

## 技术栈

- 前端：Vue 3 + Vite + Tailwind CSS（`src/`）
- 后端：Node.js + Express（`server/`）
- 图片去背景：rembg 服务（独立容器）
- 视频/音频/OCR：Python worker（faster-whisper、Demucs、tesseract，`video-worker/`）
- 部署：Docker Compose

## 快速开始（Docker）

```bash
git clone https://github.com/paynehe3023/prohub.git
cd prohub
cp .env.example .env   # 按需填写，见下方环境变量
docker compose up -d --build
```

启动后访问 <http://localhost:3000>。

内部服务（rembg、video-worker）默认只绑定 `127.0.0.1`，不直接对外暴露；对外发布时建议在 proHub 前面加一层反向代理（如 Caddy / Nginx / Cloudflare Tunnel）并启用 HTTPS。

## 环境变量

复制 `.env.example` 为 `.env` 后填写，全部可选：

| 变量 | 说明 |
| --- | --- |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` | 反馈邮件的 SMTP 服务器 |
| `SMTP_USER` / `SMTP_PASS` | SMTP 账号与授权码 |
| `FEEDBACK_FROM` | 反馈邮件发件人 |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` | 通知管理后台账号；留空则禁用管理员登录 |

## 本地开发

```bash
# 前端（http://localhost:5173）
cd src && npm install && npm run dev

# 后端
cd server && npm install && npm run dev
```

也可以用开发版 Compose（源码挂载、数据隔离）：

```bash
docker compose -f docker-compose.dev.yml up -d --build
```

## 说明

- 社交平台解析依赖各平台页面结构，平台改版后可能暂时失效。
- 涉及文件的工具，处理方式（本地/上传）以各工具页标注为准；标注「需上传服务器」的工具不保留任何数据。

液体玻璃 UI 的折射数学与材质配方灵感来自 [Kyant0/AndroidLiquidGlass](https://github.com/Kyant0/AndroidLiquidGlass)（Apache-2.0），分档兜底架构灵感来自 [0kzh/glisse](https://github.com/0kzh/glisse)（MIT）；实现为本项目原创代码，未复制其源码。

## License

本项目基于 [MIT License](LICENSE) 开源。
