# 04 / 技术方案与工程架构

**建议方案，不是已确认技术决策。** 先做以内容为中心、以 Git/JSON 为可迁移事实来源的静态站点。后端和后台保持可选，先验证数据模型和寻迹的交互，避免从第一天就维护登录、API、数据库、对象存储鉴权等全套服务。

## 1. 候选技术栈

| 层 | 首选建议 | 理由 |
|---|---|---|
| 网站框架 | Astro + TypeScript | 静态内容、SEO、内容集合；交互区域可使用 React |
| UI | Astro + React islands + CSS variables | 已有 React/TS 经验，复杂地图及弹窗用 React，静态文章不必全量 hydration |
| 文章 | Markdown/MDX + 内容集合 | 可嵌入站内 Photo 组件；版本化与构建校验 |
| 数据 | 版本化 JSON + JSON Schema / Zod 映射 | 清晰契约，便于 Git 与数据库迁移；只维护一个权威 Schema 或生成另一份 |
| 地图渲染 | MapLibre GL JS | GeoJSON、聚合、地图相机及自定义 marker；地图底图另外选 |
| 图片工具 | Node.js/TS CLI + Sharp；EXIF 提取器待试验 | 批量生成尺寸、自动方向、哈希；EXIF 可测试 ExifTool 等候选 |
| 内容管理 | Git + 本地入库工具（建议初始） | 无服务器写操作，不锁定未来后台 |
| 部署 | 静态托管/CDN + 独立图片存储 | 网站与大图分开；使用 CI 校验、构建、原子部署 |
| 测试 | 单元/组件 + Playwright 候选 | 验证筛选、隐私投影、引用、地图交互和跨屏幕布局 |

为什么不直接上 NestJS + PostgreSQL：现阶段单人写入、读取多且不要求实时，后台的收益未必大于安全/维护成本；如果以后需要随时手机上传、多人维护、在线草稿或丰富的查询写入，再增加后台。Next.js 也是可行候选，尤其希望统一 SSR 与 API 时；当前不必先锁死。版本号由项目初始化时选择稳定兼容版本并锁定 lockfile。

官方资料（已核对相关能力，不代表完成兼容性测试）：
- Astro 内容集合：https://docs.astro.build/en/guides/content-collections/
- Astro Islands：https://docs.astro.build/en/concepts/islands/
- Astro MDX：https://docs.astro.build/en/guides/integrations-guide/mdx/
- MapLibre GeoJSONSource：https://maplibre.org/maplibre-gl-js/docs/API/classes/GeoJSONSource/
- MapLibre 聚合示例：https://maplibre.org/maplibre-gl-js/docs/examples/create-and-style-clusters/
- Sharp 尺寸/方向与输出：https://sharp.pixelplumbing.com/api-resize/ 、https://sharp.pixelplumbing.com/api-operation/ 、https://sharp.pixelplumbing.com/api-output/

## 2. 内容管理选择（仍待定）

| 方案 | 优势 | 代价/注意 |
|---|---|---|
| Git + CLI | 低运维、文本 diff、可回滚、快速起步 | 选图需本地工具；发布要构建；私有数据不进公开仓库 |
| Git + 本地可视化工具 | 兼顾相册选择、批量入库和 Git | 多一个工具；文件一致性和发布流程需保证 |
| 独立后台 + API/DB | 手机操作、即时预览、编辑器体验更好 | 鉴权、权限、上传、备份、DB 迁移、安全、监控等成本 |
| 混合 | Git 管理文章、后台管理照片等 | 两套数据源更容易产生一致性问题，应有明确单一权威源 |

初步建议 Git-first + 独立内容服务接口；用户之前明确保留后台或 Git 选择，不将该建议视为最终选型。后台若上线，鉴权仅作者、私有桶、签名上传、服务端校验、日志和备份等必须单独设计；数据库作为权威源后，JSON 导出是交换快照，不再双向手工维护。

## 3. 建议目录

```text
page-zero/
  docs/                      # PRD / UI / data / architecture / roadmap
  apps/site/
    src/
      pages/                 # 6 主页面 + 文章/分享详情路由
      layouts/               # CoverLayout / PaperLayout
      components/
        common/              # Header, Footer, SectionHeading, Theme
        photo/               # PhotoDialog, PhotoReference, Masonry, Filters
        footprints/          # Map, PlaceDot, PhotoPin, Timeline, Legend
        blog/                # ArticleList, TOC, Search
      lib/                   # image URL / public indexes / date formatting
      styles/                # tokens / paper / typography
  packages/
    content-schema/          # schema & types / cross-record validation
    content-core/            # load/query/filter/references/public projection
    footprints-core/         # domain logic, GeoJSON, clustering adapter
    photo-pipeline/          # EXIF adapter / processing / upload abstraction
  tools/                     # ingest / migrate / validate / export
  content/                   # 私有数据目录或独立私有仓库，具体方式待定
    photos/                  # photoId.json
    places/                  # placeId.json
    visits/                  # visitId.json
    posts/                   # slug.mdx
    projects/                # projectId.json
  config/                    # site / image base URL / map style references
  tests/                     # fixtures / integration / e2e
```

单仓库优先，但初期不必真正搭 monorepo 工具链；可先在 `src/lib` 做清晰模块，扩展后提取 packages。寻迹未来开源时只分离通用数据契约、地图渲染/时间轴、导入导出接口及示例数据，不发布私人真实足迹或照片。命名、许可协议、独立包边界待定。

## 4. 构建与运行

```mermaid
flowchart LR
  A[原图/私有源数据] --> B[入库工具]
  B --> C[私有 JSON 或数据库]
  B --> D[图床公开衍生图]
  C --> E[Schema + 关联/隐私校验]
  E --> F[公开投影与索引]
  F --> G[Astro 静态构建]
  G --> H[静态站/CDN]
  D --> H
  H --> I[访客浏览器]
  J[合规底图提供方] --> I
```

静态构建阶段生成公开文章、照片详情页、RSS、站点地图、公开索引，排除草稿与敏感字段。React 在地图/筛选/弹窗内负责浏览器交互。首页随机候选池只发送公开 ID、large URL、焦点及标题地点；浏览器选一张或从预渲染首图渐进切换，避免预加载所有大图。SEO/无 JS 降级需有稳定首图与入口。所有交互共享统一查询和格式化模块。图片 URL 解析不直接暴露私有桶信息。

## 5. 地图专项技术决策

MapLibre 是渲染器，不附赠可无限使用的生产地图底图。正式部署前比较底图许可、费用、署名、访问额度、日中等目标地区的地图覆盖、风格与坐标体系、API key 限制；未选择具体提供商。使用公开 WGS84 数据；如某地区底图采用其他坐标系，需合规适配并测试，不能盲目混用。

照片点层与地点层分离；初期 GeoJSON 每张公开照片一条 Feature，聚合计数自然对应照片数量。若改为每地点一 Feature 则使用 photoCount 累加而非 point_count。MapLibre 的扩展 zoom 和 leaves 接口支持聚合点击及最大缩放的列表退化。圆形缩略图+尾巴可由 DOM marker 原型验证，数据量变大后使用视口裁剪、可见 marker 池或图层 sprite，不能渲染全库 DOM。照片气泡和地点圆点的点击区分是 P0 技术验证。地图视野状态、侧栏状态、照片弹窗状态独立；根据 URL 定位时处理不存在/未公开 ID。

## 6. 部署、安全、维护

Git 提交 → CI schema/外键/隐私测试 → 静态构建 → 预览 → 发布。凭据放环境变量或 secret，不写进客户端/公开 Git；可公开的地图 token 也应限制域名、额度和用途。图床 CORS 仅配置必要来源；使用 CDN 缓存和版本化资源键。私有源备份与图床备份独立，定期恢复演练。依赖升级走测试。外部图片失效或底图失败保留可浏览内容；404 支持返回。部署平台、图床服务、域名、地图 provider、分析/评论方案暂未确定，也没有估算具体费用。

## 7. 关键未决事项（ADR backlog）

| 决策 | 建议下一步 |
|---|---|
| ADR-001 Astro/Next 等 | 用首页 + 一篇 MDX + React 地图最小试验验证 |
| ADR-002 Git / 后台 / 混合 | 比较作者实际批量入库/写作流程，再决定 |
| ADR-003 Schema 与隐私模型 | 审核示例与边界，冻结 v1 字段，编写关联校验 |
| ADR-004 地图底图 | 样式、授权、地区、成本试验 |
| ADR-005 图床与原图备份 | 测试对象键、上传、CDN、恢复及迁移 |
| ADR-006 UI 细节 | 真机验证字体、焦点、动态遮罩、移动抽屉 |
| ADR-007 开源边界 | 寻迹通用包、许可证、去隐私示例 |
