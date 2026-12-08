# Phase 06 · 文章写作与发布

状态为 proposed，等待作者验收。沿用 Astro 静态页面、既有公开投影、照片衍生图 resolver 与 PhotoDialog；不需要新增服务。

## 写作

新建 UTF-8 Markdown 文件，头部示例如下。修改已入库文章时使用同一个 id 和 slug。draft、hidden 均不进入博客页面，published 需要带时区的 publishedAt。

```markdown
---
id: post_sample
slug: river-notes
title: 河口观察手记
summary: 一次沿岸的观察。
status: draft
publishedAt: null
category: 游记
tags: [海岸]
pinned: false
---
## 到达河口

正文。
```

1. 运行 `npm run archive -- pick`，打开命令给出的本地 HTML，在搜索框输入标题、公开地点或标签。勾选照片，点正文引用框选中，复制到稿件独立的一行。
2. 单图语法为 `<Photo id="photo_id" showTitle={true} showQuote={false} showExif={false} width="70%" align="center" />`；多图用 `<PhotoGallery ids="photo_a photo_b" />`，开关相同。图片按声明顺序打开。宽度支持 1% 至 100%，对齐可选 left、center、right。
3. 外图可用普通 Markdown 图片或 `<ExternalImage src="https://example.org/image.webp" alt="河岸" width="70%" align="right" />`。公式用单/双美元符号，代码用标明语言的围栏。
4. 运行 `npm run archive -- article 稿件.md` 完成校验与导入。可选的 coverPhotoId、relatedPlaceIds、relatedVisitIds、relatedProjectIds 仍由原 Schema 管理。正文中用到的照片自动登记。构建时沿用 PUBLIC_IMAGE_BASE_URL；设置 PAGE_ZERO_SITE_URL 为实际站点根地址后生成 /rss.xml。

## 选择与代价

Phase 00 验证的 Astro MDX 页面继续可用。档案正文使用 Markdown 和固定的媒体组件语法，以便在提交快照前提取引用，并将正文与元数据一起备份、恢复与投影。导入不执行作者写入的 JavaScript。可选 body 扩展现有 V1 Article Schema；旧快照没有 body 时显示现有摘要与元数据。

使用 markdown-it 解析标记、yaml 解析 frontmatter，复用依赖树中的 Shiki 做构建时高亮，markdown-it-texmath 和 KaTeX 生成公式 HTML/MathML。公式字体随站点提供。静态列表保留文章内容，交互筛选在浏览器处理公开纯文本。大规模文章库仍需另测索引体积。普通外图由访客浏览器加载，受外部站点可用性影响。作者选图器留在本地档案，测试只在专用预览公开虚构样本。

重新评估条件为作者需要在线写作、正文需要新型可执行组件、文章搜索数据量明显影响移动端，或正式域名与部署方式确定。
