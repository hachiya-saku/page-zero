# Phase 04 寻迹核心验收

2026-12-07，等待作者验收。项目为 D:\GitHubProjects\page-zero，足迹入口为 /footprints/。上一阶段提交为 0ffa25d。

| 范围 | 验证结果 |
|---|---|
| 04A 地图与隐私，F-01 至 F-05 | PASS。正式页面直接读取当前公开快照，地点以公开 Visit 为依据，照片按自身公开坐标生成独立点。虚构档案中 16 张可定位照片、2 个地点和 4 条到访；不公开位置和隐藏记录的 ID 与原坐标未进入足迹 HTML。 |
| 聚合与计数，T10 | PASS。总览照片数为 16；3 张邻近照片展开后总数为 3。完全同坐标的 12 张在最大缩放可展开全部缩略图并打开指定照片。缩略图取聚合内最新入库照片，特征中只聚合照片。 |
| 04B 侧栏与弹窗，F-06 至 F-08、T09/T11 | PASS。最近新增含 20 条可定位记录，按 createdAt 排序。主地点 3 次到访、15 张关联照片；时间轴保留同日多次和其中一次无图的到访。另一地点 1 次到访、0 张照片。独立照片可定位。地点点击、照片气泡、时间轴和弹窗的查看到访记录已验证。拖动视野保留选中地点，返回最近新增保持中心和缩放。 |
| 兼容、回退，T16 | PASS。保留 /footprints/#photo-ID；同时识别 ?place=ID 与 ?photo=ID。隐藏、未知或矛盾目标提示不可用。已有摄影专项从分享页实际进入公开位置锚点。地图加载错误时提供记录浏览；真实设备 WebGL 故障恢复尚未专项测量。 |

## 视觉对照

| 场景 | 1440×900 桌面 | 390×844 模拟触屏 |
|---|---|---|
| 地图与最近新增 | [桌面](evidence/phase04/desktop-recent.jpg) | [手机](evidence/phase04/touch-recent.jpg) |
| 地点到访时间轴 | [桌面](evidence/phase04/desktop-timeline.jpg) | [手机](evidence/phase04/touch-timeline.jpg) |
| 同坐标照片列表 | [桌面](evidence/phase04/desktop-cluster.jpg) | [手机](evidence/phase04/touch-cluster.jpg) |

## 复现与限制

在项目根目录运行 npm run check、npm test、npm run build、npm run test:e2e、node tests/visual/gallery.mjs、node tests/visual/footprints.mjs。Windows、Node 24.11.1、Chrome。类型检查 0 错误和 0 警告，Node 12/12，浏览器回归 10/10，两个专项均通过。Vite 仍提示地图 JS 包超过 500 kB。

新增的正式页面位于 src/components/footprints，投影和查询位于 src/lib/content/footprints.mjs 与 src/lib/footprints。共享照片详情通过回调进入所属地点。MapLibre 在浏览器挂载；静态 HTML 保留公开位置锚点和无脚本照片链接。样图和坐标仅用于独立验收档案。

正式瓦片商、街道及地名细节、真实手机 GPU 和大档案性能仍待验证。本地底图为公共领域 Natural Earth 5.1.2 陆地轮廓，来源和处理方式见 public/maps/SOURCE.txt。当前手机为上下布局。图层开关、日期筛选、统计、移动抽屉和地图深浅主题属于 Phase 05。
