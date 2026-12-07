# 03 / 数据模型与内容生命周期

**状态：设计候选 v1；具体存储实现未定。** 以 JSON 作为可移植交换格式，既可落到 Git 文件，也可映射至数据库；不要把整个站点塞进一个大 JSON。附带 Schema 可作为开发起点，不代表最终字段契约。

## 1. 实体关系

```mermaid
erDiagram
  PLACE ||--o{ VISIT : contains
  PLACE o|--o{ PHOTO : associated_with
  VISIT o|--o{ PHOTO : documents
  ARTICLE }o--o{ PHOTO : references
  ARTICLE }o--o{ PLACE : relates
  ARTICLE }o--o{ VISIT : relates
  ARTICLE }o--o{ PROJECT : relates
```

Place 可有零至多条 Visit，实际展示的到访地点应有至少一条公开 Visit；一条 Visit 必属一个 Place。Photo 可独立存在，可关联一个 Place 与一个 Visit；关联 Visit 时其 placeId 必须一致。照片拍摄坐标与地点中心坐标可不同。一张图可被多篇文章、首页及摄影/足迹页共用，不复制元数据。Article 及 Project 独立记录。不从拍摄日期自动创造到访记录：批量入库时提示选择已有或新建 Visit，作者确认。

## 2. Photo 字段建议

字段详见 `../schemas/photo.schema.json` 及 `../examples/photos.json`。所有 ID 为不含个人信息的永久字符串，不随文件名/标题/路径变化；新记录可用 UUID/ULID。Schema Version 为正整数；破坏性变更必须提供迁移脚本。

| 字段 | 类型/含义 |
|---|---|
| `id`, `schemaVersion` | 必填永久 ID、结构版本 |
| `title`, `quote`, `alt`, `tags` | 自定义标题、一言、替代描述、标签数组 |
| `status` | draft / published / hidden；默认 draft |
| `showOnHomepage` | 布尔；默认 false；仅 published 可展示 |
| `takenAt` | ISO 8601 带偏移；未知时 null |
| `takenAtLocal` | 无时区的原始本地拍摄时间，可选，不推定 UTC |
| `createdAt`, `updatedAt` | 入库、修改时间，ISO 8601 带偏移 |
| `checksum` | SHA-256 原始字节哈希；重复检测，私有元数据 |
| `image.width`, `image.height` | 纠正 EXIF Orientation 后的展示宽高 |
| `image.variants` | thumbnail / medium / large 的路径、宽高、格式 |
| `image.original` | 原图存档相对路径、宽高、格式；不默认公开 |
| `image.focus` | x/y 归一化 0..1，默认 .5/.5；基于纠正方向后的完整图 |
| `location` | 拍摄地点名、国家/城市、经纬度、来源、隐私、可选公开近似坐标 |
| `placeId`, `visitId` | 可为空的外键，不能指向不存在记录 |
| `exif` | 可空设备、镜头、光圈、曝光时长、ISO、焦距、补偿等 |

EXIF 数值用规范单位：`exposureSeconds` 为秒（如 0.004，展示时格式化 1/250s），`focalLengthMm` 毫米，`aperture` 为 f 数，`iso` 为整数，`exposureCompensationEv` 为 EV。设备名称规范化后生成筛选词条，保留原始提取值在私有档案。没有 EXIF 不写默认值；时区未知保留原始时间，允许作者补录。排序/年月筛选基于拍摄当地日期，有本地时间则使用其日期，而非盲目 UTC 转换。`location.source` = exif/manual/unknown。坐标 WGS84，纬度 [-90,90]，经度 [-180,180]，必须同时存在或同时为空；GeoJSON 输出顺序 `[longitude,latitude]`。

## 3. 其他实体

| 实体 | 核心字段 |
|---|---|
| Place | id, schemaVersion, name, countryCode, city, coordinates, locationVisibility, publicCoordinates, status, createdAt, updatedAt |
| Visit | id, schemaVersion, placeId, visitedOn（当地日期）, endedOn（可选）, note（可选）, status, createdAt, updatedAt |
| Article | id, slug, title, summary, status, publishedAt, updatedAt, category, tags, pinned, coverPhotoId, relatedPlaceIds, relatedVisitIds, relatedProjectIds；正文 Markdown/MDX |
| Project | id, slug, title, summary, description, status, stage, techStack, coverPhotoId（可选）, repositoryUrl, demoUrl, startedOn, updatedAt |

派生字段（不要人工保存重复值）：到访次数、图片数、国家/城市数、聚合数、动态筛选项、首页候选池、阅读时长、文章分类计数。国家建议 ISO 3166-1 alpha-2 代码、城市优先稳定 cityKey 或规范名称；统计按国家+城市键去重，缺失不猜测。到访次数按不同 Visit ID；图片按不同 Photo ID；记录年数建议按存在公开到访的不同年份计数。地图筛选状态下统计标注为筛选结果，另可显示全量统计；具体口径待确认。最近新增按 createdAt，不按拍摄时间。

## 4. URL 与图片存储

配置中的 `imageBaseUrl` 与文件记录中的相对路径分开；相对路径不含协议、域名、开头斜线或 `..`。统一 URL resolver 拼接并进行合法性校验，不把用户任意输入当路径。推荐对象键：`photos/<photoId>/thumb.webp`、`medium.webp`、`large.webp`。如果文件内容可能更换，加入版本或 hash 后缀以避免 CDN 缓存旧文件。默认宽高目标为**长边** 320/1280/2560px，不放大低分辨率原图。统一方向、保留比例、输出 WebP（必要时 JPEG/AVIF 候选），记录实际输出尺寸；公开衍生图剥离敏感 EXIF，原图留私有备份。

各页面：地图和列表用 thumbnail，瀑布流/详情用 medium，首页和全屏用 large；可按屏幕与 DPR 选图，首页优先加载一张，其他按需。原图不默认作为可公开 URL。迁移图床时先复制全部对象键，校验文件大小/哈希、内容类型及跨域配置，再切换 Base URL，保留旧地址回滚窗口。若键名变更则需映射迁移；只换域名并不能自动解决路径变更。删除照片或更改 ID 前检查文章、封面及 Visit 引用。

## 5. 入库工作流

1. 批量选择原图；计算 SHA-256 并检查库内重复，保留原始文件。
2. 提取 EXIF/GPS/时间/方向；标准化字段，未知置 null。GPS 缺失可手动输入或地图选点；未确认位置允许为空。
3. 批量补充地点、到访、标签；逐张修改标题、一言、alt、焦点、首页开关、公开状态及位置隐私。不得把所有 EXIF 日期自动当作访问次数。
4. 生成三个衍生图，校验方向、长边及实际尺寸；单独保留原始照片。
5. 上传衍生图至图床临时或最终对象键；校验对象可读、类型正确。失败可重试，不发布引用未上传资源的记录。
6. 生成/更新 JSON，校验 Schema、唯一性、外键、引用状态、时间及路径；再提交或事务发布。Git 方案可用临时文件后原子 rename、PR/CI gate。
7. 构建只含公开字段的索引：gallery facets、hero candidates、map GeoJSON、recent、文章关联与分享路由。
8. 更新/删除采用引用检查；备份与恢复演练。导入导出包括 Schema 版本、元数据、图片清单及哈希，原图分开备份。发现孤儿对象先标记，人工确认后清理。

## 6. 发布与隐私边界

私有源数据与公开投影严格分离。draft/hidden 不得进入公开静态页面、JS bundle、搜索索引、地图源、RSS、站点地图、候选池或可直接访问的图片对象。若已公开后隐藏，需要清除部署产物并处理图床对象/CDN 缓存，无法保证收回已经被第三方保存的文件。

- `exact`：允许公开精确坐标；作者明确选择。
- `approximate`：使用人工确认的公开近似坐标和适当地点名，不从精确坐标偷偷生成可逆偏移。
- `hidden`：不发布坐标；仍可选择发布粗粒度地点名；地图 marker 仅在存在合法公开坐标时生成。
- 默认建议 hidden，发布前预览公开数据；地图地名搜索、图片 EXIF、文章引用、分享 URL 均不能泄漏精确坐标。若关联 Place 或 Visit 会间接暴露私密 Photo 的精确位置，需要单独检查关联公开策略。私有原图、原始 GPS、hash、内部记录与未发布内容不复制到 public 目录；前端隐藏不算权限控制。Git 私有源仓库或本地私有档案与开源代码分离。

## 7. 文章引用

候选语法（依最终渲染器决定）：

```mdx
<Photo id="photo_example_001" showTitle={false} showExif={false} />
<PhotoGallery ids={["photo_example_001", "photo_example_002"]} />
![外部图片描述](https://example.com/image.jpg)
```

Photo 组件通过 ID 查公开资源，选合适衍生图、alt、详情入口；宽度/对齐/标题/一言/参数等是文章展示选项，不修改资源。外部链接仅允许合法 http(s) 地址；默认不由服务端抓取任意 URL，避免 SSRF；外部图可能失效，显示替代描述。Markdown 方案也可采用自定义短代码，如 `photo:photo_example_001`。若使用 MDX，限作者可信内容；不要执行任意访客输入。

## 8. 校验规则

JSON Schema 负责形状、枚举、数值范围与必填项；跨文件唯一性、引用完整性、公开权限一致、时间先后、规范 URL/path、重复 hash 和文件存在由额外校验器负责。构建失败应输出具体文件/ID/字段。示例是虚构数据，不能部署为真实记录。随附 `schemas/` 和 `examples/` 是可验证初稿；还需在正式实现中补充跨实体验证与迁移测试。
