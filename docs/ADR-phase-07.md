# Phase 07 · 公开栏目与后记

状态为 proposed，等待作者验收。沿用静态 Astro 页面、现有图片 resolver、Project / Friend 契约与公开投影，无新增依赖。

## 作品与友链

用现有档案导入命令维护两类记录。作品按开始日期降序、再按 ID 排序；制作初衷可写入 description，阶段使用 stage。公开记录可以展示筹备中或未发布的作品。仓库、体验地址和封面有值时才展示。文章的 relatedProjectIds 同时驱动作品页相关日志和文章返回作品的稳定锚点。

友链先按 order 升序、再按 ID 排序；按该顺序首次遇到分组的位置排组，空组名归入「未分组」。published 且 enabled 的条目才进入前端。外链与头像使用 HTTP(S)，文本由 Astro 转义，头像失效显示首字符。本站名称与副标题沿用现有品牌；网址复用 PAGE_ZERO_SITE_URL，头像取下述可选公开配置。复制内容与屏幕所示字段相同。

## 后记资料

在 PAGE_ZERO_ARCHIVE 指定的档案根目录（默认 content）放置可选的 public-profile.json。此文件用于公开展示，未提供时使用站点已确认的定位和栏目索引。仅在作者确认相应字段后填写：

| 字段 | 内容 |
|---|---|
| intro、interests、origin、closing | 作者介绍、兴趣、本站由来、结语的纯文本 |
| photoId | 已发布照片 ID，使用公开衍生图与 alt；未知或隐藏 ID 令构建报错 |
| avatar | 允许复制给其他站点的公开头像 HTTP(S) 地址 |
| contacts | 数组，元素为 name 和 url，可使用公开 HTTP(S) 页面或 mailto 地址 |

这份可选配置位于档案版本之外，已有 archive backup 仅备份快照与对象。使用后需将该文件纳入作者自己的备份。正式文案、影像授权、域名或备份方式确定后可重新评估配置位置。

页头、页脚、后记栏目索引和站点地图共享七章导航。已配置站点根地址时生成七个主页面的 sitemap.xml。本站的正式发布配置留到 Phase 08。
