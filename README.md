# 归家 · 下班后的生活教练

一个单文件的手机端生活应用。打开先看到今天要做的几件家务，勾选完成；四个模块记录目标和最新状态；每天写一句话，原样留存并在之后回看；教练按当前记录，用 DeepSeek 生成一段不催促的报告。

这一版按本次对话里的回答固定：**储蓄 8,000 / 月、运动 3 次 / 周、睡眠 7.5 小时、7 项家务**。不再包含应用内访谈，也不会根据勾选临时生成任务。

- 单文件 HTML，零依赖，打开即用
- 四个页面：今日、模块、感悟、教练
- AI 报告：`deepseek-flash`，手动点击才生成
- 没有 Key 时可以回退到本地规则报告
- 数据存在当前设备浏览器，可用同步码加密同步到云端
- 支持 JSON 备份 / 恢复、深色模式
- 内置示例模式，可以先看再填自己的数据

## 手机随时随地使用（已部署）

公网地址：**https://guijia-life-coach.netlify.app/**

手机用 4G/5G 打开这个地址即可，不依赖家庭 Wi‑Fi，电脑也可以关机。建议在 Safari / Chrome 里「添加到主屏幕」。

- 首次使用先在「设置 → AI 报告」填写 DeepSeek Key；Key 只保存在这台手机上，不进入 JSON 备份。
- 免费版 Netlify 会在页面底部显示一个 “Powered by Netlify” 徽标；我已经用 CSS 把它抬到导航栏上方，不挡底部按钮。若想去掉徽标，需要升级 Netlify 或改用 Cloudflare Pages。
- 数据默认只存在当前浏览器的 localStorage；打开「设置 → 云端同步」后，两台设备可用同一串同步码互通。换设备、换网址、清理浏览器前，先导出 JSON 或开启同步。

### 之后如何重新部署

项目已包含 `netlify.toml`、`netlify/functions/health.js`、`netlify/functions/report.js`、`netlify/functions/sync.js`，静态文件在 `dist/`。`netlify.toml` 的构建命令是 `node build.mjs`，所以接上 GitHub 后 Netlify 也能直接构建。

在电脑上双击运行或在项目目录执行：

```powershell
powershell -ExecutionPolicy Bypass -File .\deploy.ps1
```

它会自动做四件事：检查 `src/*.js` 与 Netlify 函数语法 → `python build.py` 生成单文件 → 用 esbuild 把同步函数打成自包含文件 → 发布到 Netlify 生产环境。部署完成后手机刷新同一网址即可看到新版本，不需要重新添加主屏幕。

也可以手动执行：

```bash
npx netlify-cli deploy --prod --dir=dist --functions=netlify/functions
```

如果要让 AI 使用服务端 Key，在 Netlify 项目 Settings → Environment Variables 添加 `DEEPSEEK_API_KEY`，再重新部署；否则在手机设置里填 Key 即可。

### GitHub 自动构建

`netlify.toml` 已经配置了 `command = "node build.mjs"`，所以 GitHub 仓库接到 Netlify 后，每次 push 都会自动构建并发布。当前代码已经在一个本地 git 仓库里提交；还差一次 GitHub 账号授权来创建远端仓库：

1. 在 GitHub 新建一个空仓库（不要勾选 README）。
2. 在项目目录执行：
   ```bash
   git remote add origin https://github.com/<你的用户名>/<仓库名>.git
   git push -u origin main
   ```
3. 在 Netlify 项目 Settings → Build & deploy → Link repository，选择这个仓库；构建命令保持 `node build.mjs`，发布目录 `dist`。

之后电脑上改完代码，`git add . && git commit -m "..." && git push`，Netlify 会自动发布到同一网址。

> **代码更新 ≠ 数据同步**：部署只替换网页文件，浏览器里的 localStorage 记录会保留。手机和电脑仍是两份本地数据；需要两端一致时，用「设置 → 云端同步」连同一串同步码。

## 云端同步

在「设置 → 云端同步」里生成一串同步码，另一台设备输入同一串码即可：

- 同步码是唯一钥匙，不进入 JSON 备份；忘记后无法找回云端记录。
- 记录在浏览器里先用同步码派生的密钥加密（PBKDF2 + AES-GCM），服务器只保存密文。
- 两台设备都开启后，改动会在约 1.6 秒后自动上传；冲突采用 last-write-wins，以最后保存的一份为准。
- 云端记录存在 Netlify Blobs，需要联网；读取/写入通过 `/api/sync`。

> 同步码本身不会上传；但如果你在公共网络里打开应用，请只在自己的设备上保存同步码。

> **换网址后数据不会自动跟过去**：浏览器的 localStorage 按域名隔离。先在旧地址「设置 → 导出备份」，再到新地址「设置 → 导入备份」。AI Key 也要在新地址重新填写（除非使用服务端环境变量）。

## 直接使用

### 方式一：电脑起一个局域网服务

电脑和手机连同一个 Wi‑Fi，在项目目录运行：

```bash
python serve.py 8765
```

终端会打印类似：

```text
归家已启动  http://127.0.0.1:8765/
手机同 Wi-Fi 打开  http://192.168.18.223:8765/
```

手机浏览器打开第二个地址。电脑需要保持开机，按 `Ctrl+C` 停止服务。

> 如果手机打不开：检查是否同一 Wi‑Fi；Windows 防火墙是否允许 Python 访问专用网络；公司/酒店 Wi‑Fi 可能禁止设备互访。

### AI 报告配置

AI 报告需要通过网络请求 DeepSeek，所以必须用 `serve.py` 或带有 `/api/report` 后端的地址打开；直接双击 `dist/index.html` 时只能使用本地规则报告。

**方式 A：在应用里填 Key（推荐给个人手机）**

1. 用 `python serve.py 8765` 打开应用
2. 右上角齿轮 →「AI 报告」
3. 模型保持 `deepseek-flash`，填入你的 DeepSeek API Key，保存
4. 回到教练页，点「生成今日报告」

Key 存在手机浏览器的 `localStorage`，不会进入导出的 JSON 备份。生成时由本地 `serve.py` 转发给 DeepSeek，不写进本地服务日志。

> 手机通过局域网 HTTP 打开时，Key 会经同一 Wi‑Fi 从手机传到电脑。请只在自己信任的网络填写；更稳妥的做法是改用方式 B，把 Key 放在电脑环境变量里，手机端留空。

**方式 B：用电脑环境变量（Key 不进浏览器）**

PowerShell：

```powershell
$env:DEEPSEEK_API_KEY="sk-..."
python serve.py 8765
```

macOS / Linux：

```bash
DEEPSEEK_API_KEY=sk-... python serve.py 8765
```

可选环境变量：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `DEEPSEEK_MODEL` | `deepseek-flash` | 模型名必须在你使用的接口中存在 |
| `DEEPSEEK_API_URL` | `https://api.deepseek.com/chat/completions` | 兼容 OpenAI Chat Completions 的地址 |

每次点击生成会调用一次模型，费用由你的 DeepSeek 账号承担。报告生成失败时会保留原来的报告，不会把旧报告清空。

> 局域网提示：`/api/report` 没有额外的登录验证，同一 Wi‑Fi 下能打开这个页面的人都能触发报告请求。请只在信任的网络里运行 `serve.py`，不用时关掉它；如果使用环境变量 Key，尤其要注意。

DeepSeek 当前接口支持 `deepseek-flash` 和 `deepseek-v4-pro`，默认用 `deepseek-flash`（更快、更省）。如果账号接口支持别的模型名，可以在「设置 → AI 报告」里改；模型名不会被悄悄替换。

### 方式二：直接打开文件

把 `dist/index.html` 发到手机（AirDrop、微信文件传输、USB 等），用浏览器打开。

- Android 的 Chrome / Edge 通常可以直接打开本地 HTML。
- iPhone「文件」预览对本地 HTML 的脚本支持不稳定。更可靠的是方式一，或把文件放到静态网址（GitHub Pages、Netlify Drop、Vercel 等）后再打开。

### 添加到主屏幕

- iPhone Safari：打开页面 → 分享 → 「添加到主屏幕」
- Android Chrome：打开页面 → 右上角菜单 → 「安装应用」/「添加到主屏幕」

当前版本没有 Service Worker，离线重开是否可用取决于浏览器缓存；重要数据请定期导出备份。

## 四个页面

### 今日

- 顶部是今天的家务进度，下面是当天到期的全部家务
- 点一下圆圈即可完成 / 取消完成，进度立即更新
- 三个快捷入口：记睡眠、写感悟、找教练 / 看今日报告
- 先看到家务，再看到记录入口；没有浮动按钮遮挡

### 模块

只保留四个模块，没有「玩乐」：

| 模块 | 目标 | 最新记录怎么来 |
| --- | --- | --- |
| 储蓄 | 本月 8,000 | 手动更新「本月已存」总额，不记流水 |
| 体魄 | 每周 3 次 | 手动记一次运动：日期、类型、分钟 |
| 家务 | 完成当天清单 | 自动读取今日勾选进度，不重复填写 |
| 睡眠 | 7.5 小时 | 手动填昨晚入睡、今早起床，自动算时长和近 7 天平均 |

睡眠按手环上的时间手动填，不连接小米手环。跨午夜会自动计算，例如 00:20 入睡、07:20 起床是 7 小时。

### 感悟

- 每天一条，可以修改当天已写的内容
- 保存时原样保留你写的文字，不生成、不改写、不提炼成行动建议
- 按回看间隔 1 / 3 / 7 / 14 / 30 / 60 天安排下一次
- 列表按记忆优先级排序：已经逾期越久、越接近忘记的排在前面
- 点「记住了」推进到下一阶段；忘了也没关系，下次还会出现

### 教练

- 只有手动点「生成今日报告」才生成，不自动打扰
- 默认用 `deepseek-flash` 生成，报告 150–500 字，语气尽量温和
- 会综合：今天完成的家务、本周运动、本月储蓄、近 7 天睡眠、今天的感悟、待回看的感悟
- 报告包含：当前观察、明天可以尝试的一个建议、按当前状态描述五年后的生活、一句收尾
- 当天生成后会保存；可以重新生成
- 没配置 Key、或 AI 请求失败时，可以点「先用本地规则生成」；报告底部会标明是 AI 还是本地规则

### 设置

右上角齿轮打开：

- AI 报告：模型和 DeepSeek API Key
- 夜间模式
- 导出备份（JSON，不包含 AI Key）
- 导入备份（覆盖当前记录）
- 清空本机数据（同时清除这台设备的 AI Key；环境变量里的 Key 不受影响）

## 家务清单

按本次对话固定的 7 项：

| 家务 | 频率 | 每次 |
| --- | --- | --- |
| 丢垃圾 | 每周 1 次（周一） | 5 分钟 |
| 卫生间清洁 | 每周 1 次（周六） | 20 分钟 |
| 换洗床单 | 每 2 周 1 次 | 15 分钟 |
| 扫地拖地 | 每周 2 次（周三、周日） | 20 分钟 |
| 洗内裤袜子 | 每天 | 5 分钟 |
| 洗衣服 | 每周 2 次（周三、周日） | 15 分钟 |
| 物件归位 | 每天 | 10 分钟 |

今天（2026-11-29，周日）会显示：扫地拖地、洗内裤袜子、洗衣服、物件归位，共 4 件。

## 数据与隐私

- 所有生活记录存在浏览器 `localStorage`，键名 `guijia.life.v2`
- 同步码和 AI Key 分别存在 `guijia.sync.v1`、`guijia.ai.v1`，都不进入 JSON 备份
- 只有你点「生成今日报告」时，才会把当天摘要通过 Netlify 函数发给 DeepSeek；函数不记录请求正文
- 云端同步只上传加密后的记录密文，服务器不保存明文
- 不做账号，不接银行、不接手环
- 换设备、清理浏览器数据、使用无痕模式前，请在「设置 → 导出备份」保存 JSON，或先开启云端同步
- 恢复时用「设置 → 导入备份」，会覆盖当前设备上的记录
- 示例模式（URL 带 `?demo=1`）只使用内存数据，不写入本地存储

## 开发

```bash
# 修改 src/ 后重新构建
python build.py

# 本地预览
python serve.py 8765
```

源码结构：

```text
src/
  index.html    页面骨架和占位符
  styles.css    设计系统、移动端布局、亮/暗主题
  core.js       数据模型、家务排期、睡眠计算、感悟记忆、教练报告
  views.js      今日 / 模块 / 感悟 / 教练四个页面
  sheets.js     储蓄、运动、睡眠、设置表单
  app.js        路由、渲染、事件委托、导入导出、主题、AI 与同步
build.py        把 CSS/JS 内联进 dist/index.html（本地）
build.mjs       同一构建逻辑的 Node 版，供 Netlify 使用
netlify/functions/  AI 代理与云端同步函数
netlify/sync-source.js  同步函数源码；发布前由 deploy.ps1 重新打包
deploy.ps1      构建 + 打包同步函数 + 发布 Netlify
serve.py        局域网预览服务
dist/index.html 最终交付文件
```

手机视口验收脚本在 `tools/`，截图在 `shots/`。`cdp-v2-test.mjs` 覆盖 25 项主流程（日序、勾选、持久化、储蓄/运动/睡眠、感悟原样保存与回看、本地报告、暗色、360 宽度、导出/导入/清空）；`cdp-ai-test.mjs` 覆盖 14 项 AI 路径（AI 报告、错误态保留旧报告、无 Key 兜底、Key 不进备份）；`cdp-v2-shot.mjs` 生成 390 / 360 / 暗色截图。

## 已知边界

- 不是原生 App，没有系统级推送；所有记录和回看都在打开应用后手动查看
- AI 报告需要网络；直接打开静态文件只能本地规则生成，公网部署由 Netlify 函数转发
- 模型名必须在你使用的接口中存在；`deepseek-flash` 不可用时会返回错误，不会静默换成别的模型
- 云端同步是 last-write-wins，没有逐条合并；两端同时改同一条记录时，后保存的覆盖先保存的
- 同步码丢失后无法恢复云端密文；请把它和 JSON 备份分开保存
- 睡眠、储蓄、运动都是手动记录，不自动同步手环或账户
- 教练报告是 AI 生成的文字，不构成医疗、心理或财务建议
- 家务清单和目标按本次对话固定在代码里，应用内暂不提供增删改；需要调整可以直接告诉我重新生成
- iPhone 本地文件打开体验受系统限制，优先用局域网地址或静态托管
- 没有导出 JSON 且未开启同步时，设备丢失 / 浏览器清理后无法找回记录

## 版本

2.1.0 — 教练报告接入 DeepSeek `deepseek-flash`：BYOK / 环境变量两种配置、异步生成、加载与错误态、本地规则兜底；报告会标注 AI 或本地来源。新增云端同步：同步码 + AES-GCM 加密、Netlify Blobs、last-write-wins。
