# proHub

免费、开源的在线工具箱：把常用的小工具收进一个页面，打开就能用，不用注册。

线上演示：<https://prohub.paynehe.me/>

## 工具一览

| 工具 | 说明 |
| --- | --- |
| 网页极速剪贴板 | 跨设备实时同步文本，房间号加入，支持二维码分享 |
| 社交平台无水印解析 | 小红书 / 微博 / 抖音链接识别，提取无水印原图、视频与文案 |
| 证件照一键换底 | AI 抠图换底色，支持常见证件照规格裁剪 |
| 全能极速图片处理工作台 | 压缩、转换、裁剪、去背景等图片处理 |
| 视频提取工作台 | 提取音频 / 字幕（Whisper 转写）、去背景等视频处理 |
| 自媒体创作安全工作台 | 灵感收集、AI 润色（需自备 DeepSeek Key）、违禁词清洗、多平台预览 |
| CIDR 子网划分校验器 | 子网计算、划分与冲突校验 |
| 文本格式化工具 | JSON 格式化、Base64、URL 编解码等 |
| 调色板生成器 | 按主色生成配色方案与 CSS 变量 |
| 全能单位换算 | 长度、重量、温度、数据等常用单位互转 |

## 技术栈

- 前端：Vue 3 + Vite + Tailwind CSS（`src/`）
- 后端：Node.js + Express（`server/`）
- 图片去背景：rembg 服务（独立容器）
- 视频处理：Python worker + faster-whisper（`video-worker/`）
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

## 目录结构

```
prohub/
├── src/            # Vue 3 前端
├── server/         # Express 后端 API
├── video-worker/   # 视频处理 / Whisper 转写 worker
├── models/         # faster-whisper 模型文件
├── docs/           # 项目文档
├── Dockerfile
├── docker-compose.yml       # 生产部署
└── docker-compose.dev.yml   # 开发部署
```

## 说明

- 社交平台解析依赖各平台页面结构，平台改版后可能暂时失效。
- AI 润色功能需要用户自备 DeepSeek API Key，Key 只保存在浏览器本地。
- 证件照、图片处理等涉及文件的工具，处理方式以各工具页说明为准。

## License

尚未添加开源许可证文件。在许可证明确之前，默认保留所有权利；如需使用请先联系作者。
