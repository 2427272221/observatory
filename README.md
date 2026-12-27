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

## 添加内容

在 `src/content/` 下按星座目录添加 Markdown 文件。文件需要填写 `title`、`constellation`、`type`、`date`、`brightness`、`tags`、`summary`、`cover` 与 `visibility`。`visibility` 设为 `public` 才会出现在站点中。

## 部署

推送到 `main` 后，GitHub Actions 会执行检查与 Astro 静态构建，并把 `dist/` 发布到 GitHub Pages。站点使用 `/observatory` 作为 base path。

署名：pub.kk
