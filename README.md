# 观星台 · pub.kk 的个人星图

一个以东方观星台为视觉语言的个人星图网站。八个侧面化作八个星座，沿着二十八宿与节气环，从星图进入各自的微型世界。

## 本地开发

需要 Node.js 22 或更高版本。

```bash
npm ci
npm run dev
```

常用命令如下。

- `npm run check` 检查 Astro 类型与模板
- `npm run build` 构建静态站点到 `dist/`
- `npm run verify` 运行交互与内容验收
- `npm run new -- <constellation> <title>` 新建一条内容

## 批六 · 静夜与电台巡游

- 首次可选「带声入园」或「静默入园」。回访时主动点星才按上次选择恢复声音。直接访问、跳过与自动开场保持静音，声景键可随时改变偏好。电台旁菱形按钮切换轻盈、均衡、精细，调整绘制分辨率、星尘和雨雪粒子。默认均衡。连续两个四秒前台窗口低于 43 FPS 时仅建议调低画质。
- 在浑天仪上按住约半秒，等星尘聚拢后松开。也可长按归位键或聚焦后按住空格。移动、双指或取消会打断蓄势。进境后原有长按点灯保留。
- 星名、入境题字和星表标签会由二十八宿逐字定形，悬停可重看。星图或小镇停手三秒，待流星、猫、灯笼与守夜人都出现，打开「图鉴 → 集星册」可见静夜印。首次日期与偏好保存在本机。
- 点电台旁的罗盘，沿八境自动巡游约 48 秒。按键、触碰、移动鼠标或滚轮都能退出。原本正在播放的电台继续播放，巡游开启的电台随退出关闭。减弱动态或暂停时只播放音频，星名直显，长按仅显示结果。
- 小镇与视觉境各绘一处边景。按本地月份，二至四月赏梅，五至八月赏荷，九至十一月赏桂，十二月与一月看松雪。枝叶、花朵和雪均在画布上生成。

### 批六本地复验

使用 Node.js 24、本机 Chrome、FFmpeg 与 FFprobe。每轮使用新目录名，串行执行，结果在 `artifacts/batch6/<目录名>/`。

```bash
npm run batch:six -- sample01 check build verify:sixth verify whole record:sixth review:sixth
```

`whole` 连续运行原有三组采样、批五与批六。三份成绩分别见 `performance.md`、`fifth/fps.md`、`sixth/fps.md`。整轮索引 `round.md` 核对同一构建、两端样本、时间顺序和原始帧。原有 48 场不含 4 项空白对照，批五 12 项、批六 12 项各自列出，每项仍须达到 59 FPS，未过线返回非零。录屏与帧率分开。打开 `sixth/index.html` 可按章节查看两端实录和截图，播放器默认静音。脚本只替换本地日历展示四季，按 Chrome 合成时间戳编码，实收立体声 PCM 转 48 kHz AAC。

## 批五 · 长卷与提灯

星图底部新增「巡游」和「夜游」。也可以在命令面板查找巡游、提灯夜游和缎带画廊。

- 巡游从星图俯入小镇，经生活、造物、研究、视觉、影像、声音、文字和远方抵达驿站，再回望星图。滚轮、上下或横向滑动控制镜头，反向可折返。点选星轨、方向键、Page Up / Down、Home / End 均可选章。Esc 或「退出」回到星图。沿途只看景，进入普通八境才记访问章。
- 打开图鉴，用「缎带」和「九宫格」切换。拖行、滚轮或方向键循环翻阅公开篇目。点卡片或聚焦后按回车进入文章。两篇无配图的诗采用对应的星座小图。内容和占位标识随公开集合更新。
- 在星图或小镇点「夜游」，移动指针或触摸照亮守夜人、猫、灯笼和题字。也可以用方向键移灯或按下方名字定位。切换场景后收灯会返回出发位置。
- 试试在星图连叩月亮五次。月食后打开「图鉴 → 集星册」查看吞星印，首次日期只存在当前浏览器。存储不可写时仅当前页有效。
- 八境题字与当季题诗逐字入场。普通文档层的纵向滚轮使用加权缓动，原有星图缩放、触屏原生滚动和锚点不变。阅读配图可点开看原幅。系统减弱动态时巡游改为选章直达，题字、题诗和印章直显，取消滚轮缓动、磁吸和图片视差。声音仍须主动开启。

## 批五 · 本地复验

使用新的目录名，从本地构建开始串行执行。Chrome 手机端为触屏模拟。录屏需本机 FFmpeg、FFprobe。

```bash
npm run batch:five -- sample01 check build templates verify:fifth verify:layout verify:fourth verify:third verify:daylight verify:garden verify:wall verify verify:radio measure measure:fifth record:fifth review:fifth
```

输出在 `artifacts/batch5/sample01/`。检查 `run.log` 各项退出状态。原三组 48 个非对照场景与四项空白对照见 `performance.md`，单场 5 秒、至少 59 FPS，保留原有独立 3B 三秒断言。批五附加的 12 个交互窗口见 `fifth/fps.md`，巡游连续 9.5 秒穿过全程，其余各 5 秒。采样期间不得录屏或并行跑另一组浏览器测试。保留整轮原始数据，不跨轮拼场次。

打开 `fifth/index.html` 查看双端各 18 章和对应合成帧。播放器初始静音，取消静音可听到页面的报幕与曲目。原始音频为立体声 PCM，MP4 使用 AAC。编码帧率不参与原生性能判断。

### 批五性能复核

用未使用过的目录名串行执行。下列命令在原批次工具外增加主机采样，每 5 秒记录 CPU 忙碌率和可用内存到 `artifacts/batch5/perf01-host.jsonl`。各场原始时间戳、窗口内负载、59 FPS 断言和两组分母沿用上面的规则。

```bash
npm run perf:five -- perf01 check build verify:motion verify:fifth verify measure measure:fifth record:motion profile:fifth
```

在 `artifacts/batch5/perf01/` 下查阅 `run.log`、`performance.md` 和 `fifth/fps.md`。完整保留原 48 场和批五 12 项的每次测量。批五目标为至少 10 项达标，原脚本对任一未过线项仍返回非零。

- `verify:motion` 额外检查巡游移动时的 WebGL 提交、停靠恢复、旋屏与中断回收，覆盖缎带、提灯和吞星。
- `record:motion` 分端实录巡游和缎带，生成无声双章预览 `fifth/motion/index.html`。实收帧间隔、视频哈希和解码画面与合成帧的差异见 `review.json`。
- `profile:fifth` 在录屏结束后单独记录 `fifth/profile/cost.json`。含开发者工具探针的 14 个诊断窗口包括两次生活境题字，均不进入正式分母。各项耗时以毫秒每帧计，布局次数为窗口总数，栅格任务可跨线程重叠。

## 批四 · 访客指南

- 进入星图索引，按「中 / EN」切换题字，也可用 Alt+L。八境名称、题诗和索引跟随切换，保留本机选择。题诗按 24 节气换景，正文保留原文。方向键和 Home、End 可在索引中选境。Enter 进入，Esc 返回，Tab 从返回键依次走到文章和观测手记。连星可用方向键选择、Enter 或空格落点、Tab 到命名键。页首 Tab 提供跳到小镇或正文的链接。
- 放大镜或 Ctrl+K / ⌘K 打开命令面板。可搜公开篇名、标签、摘要、正文及附页，也可用空格并列找词，例如「单细胞 相遇」。小镇驿站的图谱站指向 [lung-immune-atlas](https://2427272221.github.io/lung-immune-atlas/)，需二次确认。
- 订阅入口位于小镇驿站下方，两个源分别为 `/observatory/rss.xml` 与 `/observatory/atom.xml`。各含 24 篇公开示例及 Now。修改 Now 时同步修改 `src/content/pages/now.md` 的 updated 日期，RSS 使用修订日期区分更新，Atom 保留稳定地址与 updated 时间。
- 静态构建在 HTTPS 或回环地址下支持安装。首次联网等星图载入并完成缓存，即可离线重开。已访公开文章和配图随访问保存，未访页提示联网后重试。更新时在星图守夜人处点「更新星图」，也可稍后再换。清理浏览器站点数据会清掉离线内容和本机收藏。离线缓存并不主动下载音轨和四象大图。图标源稿见 `public/icons/armillary.svg`，用 `npm run assets:icons` 生成 96、180、192、512 四种 PNG。
- 研究境「星表小图」直接在构建时解包 `public/sky/hyg4.bin` 和 `names.bin`。HYG v4.0 样本先保留主星官成员，再按视星等补足 3,000 星。按整数左闭右开分箱，每宿按星表下标去重。数据改编依照 [授权说明](public/sky/NOTICE.txt)，图中没有园主项目数据。
- 远方境「观测日历」依据 [AMS 2026/27](https://www.amsmeteors.org/calendar/) 页面所示的 12 组 2027 峰夜。跨年象限仪座从 2026 年 12 月开始。时刻以历表说明为准。Now 继续采用典型活动期，不外推峰夜。
- 过境表使用 [CelesTrak ISS 25544 TLE](https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE) 和 satellite.js 的 SGP4 推算。参考上海 31.23°N、121.47°E，海拔零米，UTC+8。只显示历元后七天中仰角至少 10°、太阳低于 −6° 且通过圆柱地影判定的连续受光段，采样间隔 10 秒，最短显示 30 秒。实际可见性还受大气、地形、机动影响。过期时请看 [NASA 最新过境](https://spotthestation.nasa.gov/)。更新时将新的三行轨道根数保存为 `scripts/iss.tle`，运行 `npm run assets:iss` 并重新构建，页面不访问定位接口。

## 批四 · 本地复验

Node.js 22.18+ 或 24、Chrome、FFmpeg 和 FFprobe。安装锁定依赖后，给每轮使用独立目录名。以下命令只构建本地静态站并使用回环地址。

```bash
npm run batch:four -- sample01 check build templates verify:layout verify:fourth verify:third verify:daylight verify:garden verify:wall verify verify:radio profile measure record:fourth review:fourth
```

结果在 `artifacts/batch4/sample01/`。检查 run.log 各项退出状态。profile 通过 CDP 观察合成层、可见透明面、样式改写和主线程开销，含探针与截图，单独留存。measure 顺序执行原三组五秒采样，一轮 48 个非对照场景，四个空白对照单列，三组原有的单场 59 FPS 断言均保留。只要一场低于门槛，相应命令仍然失败。整轮目标至少 44 项达标。单独运行旧工具时不要与采样或录屏并行。verify 的 3B 三秒门槛另计。

批四专项用独立 dist 副本模拟版本更换，在独立浏览器上下文断网，验证查询直达、已访图文和新标签隔离。在录制时跨站请求仅于本机核对地址。两个标签共用一个临时浏览器上下文，首个标签继续收录页面真实音频。成片入口为 `fourth/index.html`，默认静音。台式与触屏模拟各保留八幅合成帧，使用音视频轨、章节、截图时间、像素差与哈希核验。编码帧率不计入原生性能。

## 批三 · 访客指南

- 在星图工具栏点「连星」，依次选择星点，双击最后一颗或点「命名」。至少选两颗不同的星，名字一至八个字。在「图鉴 → 集星册 → 我的星座」中显示、隐藏、下载卡片或确认删除。线条和星灯一样仅在本机保存，清除网站数据会丢失。
- 点顶栏电台开始循环播放。守夜人每曲报幕一次，声音境共用同一唱针。切换八境时曲子继续，进入独立文章页会离开星图。声景键可一键静音。三个报幕文件在 public/radio/，源台词和离线生成命令在 scripts/announcer.ps1。只有重制报幕时才需要 Windows 简体中文 SAPI 和 FFmpeg。npm run assets:radio 使用本机 Chrome 和 FFmpeg 将 music.ts 的合成结果预渲染为 16 位 FLAC，核对声道采样和时长。访客点播后才读取音频，解码失败时回退到原合成器。
- Ctrl+K、⌘K 或放大镜可查八境、公开文章及常用功能。小镇驿站外跳需确认，未通的门不可用。阅读页可选宣纸和三档字号，设置保存在浏览器。打印时自动显示卷轴边框。
- 顶栏流星雨是模拟景观，可在八境长按点灯。当地节气日 19 时至次日 5 时或少数普通夜晚可遇流星。Now 中的天象独立计算，行星使用与天象盘相同的参考位置和仰角门槛。流星雨以 [AMS 2026/27 年历](https://www.amsmeteors.org/calendar/) 的十二群活动日期为参考，按月日求交，不能当作逐年峰值预报。
- 八篇新增示例图文署名 pub.kk，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。scripts/new-plates.mjs 保存制版源稿，运行会重制这八份 Markdown 和 WebP，园主替换内容后请勿覆盖。

## 批三 · 本地验收

每轮使用未用过的 GARDEN_CAPTURE、DAYLIGHT_CAPTURE、THIRD_CAPTURE 等输出目录，保留失败记录。命令按以下顺序串行执行。

1. 运行 npm run check 和 npm run build。npm run verify:third 覆盖双端交互、卡片像素尺寸、404 实际状态码与发布文本隐私扫描。星门在测试中拦截外网请求，只核对新标签目标、确认与隔离。
2. npm run verify:radio 使用音频时钟跑两端完整三曲和下一次曲首。再运行 npm run verify:garden、npm run verify:wall、npm run verify:daylight 和 npm run verify。
3. 依次运行 npm run measure:garden、npm run measure:daylight 和 npm run measure:third。原生 rAF 每场连续采样五秒，每场至少 59 FPS。三组分别覆盖双端 14、26、8 个非对照场景，整轮判定。原版 verify 的 3B 独立三秒门槛也保留。
4. 确认采样程序已经退出，再运行 npm run record:third 和 npm run review:third。两端各八章和八张原始合成帧，真实 PCM 总线转 AAC。阅读与迷路页用同一浏览器的第二标签展示，原标签继续收音。预览页默认为静音。成片编码帧率不计作性能结果。

## 观星台批二验收

先执行 `npm run check` 和 `npm run build`。浏览器验收使用本机 Chrome 和回环地址，手机端在独立的触屏上下文中运行。按顺序执行下列命令，避免录屏、编码或另一个测试窗口干扰帧率采样。

1. `npm run verify:garden` 检查默认静音、三曲实时输出和环境音恢复、灯会、星宿、星灯、十档布局与减弱动态，保存双端截图。
2. `npm run verify:wall` 检查星灯私藏、分享图与链接、旧数据、跨标签撤回和写入失败。
3. `npm run verify:daylight` 检查分享首帧、日晷与八境触点，含 Canvas 降级路径。
4. `npm run verify` 串行运行原有完整回归。
5. 依次运行 `npm run measure:garden` 和 `npm run measure:daylight`。每个场景用原生 requestAnimationFrame 连续采样 5 秒，单场景门槛为 59 FPS。空白页只作对照。
6. `npm run record:garden` 需要支持录制 WebM PCM 的 Chrome、本机 FFmpeg 和 FFprobe。脚本从页面实时总线录制立体声，核验 `capture/` 下的原始 PCM 后转为 48 kHz AAC。按浏览器合成时间戳编码双端 13 章视频，每章保留一张原始画面到 `screenshots/`。脚本解码成片，检查三曲双声道电平、首尾静音、署名、章节和声画时长。视频编码帧率不能代替第 5 步。

批二文件默认保存到 `artifacts/batch2/`。重测前将 `GARDEN_CAPTURE` 和 `DAYLIGHT_CAPTURE` 设为新的输出目录以保留上轮记录。测试只写临时浏览器上下文，星语墙仅显示在当前浏览器明确勾选的星灯。

## 添加内容

在 `src/content/` 下按星座目录添加 Markdown 文件。文件需要填写 `title`、`constellation`、`type`、`date`、`brightness`、`tags`、`summary`、`cover` 与 `visibility`。`visibility` 设为 `public` 才会出现在站点中。

## 部署

推送到 `main` 后，GitHub Actions 会执行检查与 Astro 静态构建，并把 `dist/` 发布到 GitHub Pages。站点使用 `/observatory` 作为 base path。

署名：pub.kk
