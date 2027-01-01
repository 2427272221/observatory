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
