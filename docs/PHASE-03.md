# Phase 03 摄影与共享照片详情验收

2026-12-07。实现完成，待作者验收。上一阶段提交为 20780d7。正式摄影入口为 /photography/；没有公开档案时显示空状态。

| 需求 | 验证结果 |
|---|---|
| P-01、P-07 排列与载入 | PASS。按当地拍摄时间倒序，未知时间排末，同时间以 ID 排序。最短列排版保留 DOM 顺序和宽高比，图片预留尺寸，首批之后使用浏览器懒加载。 |
| P-02、P-03 / T07 筛选 | PASS。五类选项来自公开数据，月、地点、设备、镜头、标签的可用数随其余条件变化。同维 OR、跨维 AND，已选零计数仍可取消。单测覆盖新机型、组合空结果、同月排序。浏览器验证筛选、重置与结果集合。 |
| P-04、P-05 / T08 详情 | PASS。纸张弹窗横图 70:30、方图 60:40、竖图 50:50，手机上图下文。图片 contain，缺失字段省略。桌面与模拟触屏均验证方向键、Esc、关闭恢复原焦点/滚动/筛选、全屏切换。 |
| P-06、T16 足迹与分享 | PASS。只有公开合法坐标生成足迹入口，包含零经纬度；锚点定位公开说明。独立静态分享页按公开 ID 构建，隐藏和未知 ID 均实测 HTTP 404。 |
| 共享上下文 | PASS。图库传入当前筛选集合，MDX 文章仅传入当前图。两者调用相同 PhotoDialog 和详情组件；分享页共用元数据格式化。普通照片链接在 JS 启动前仍指向静态页面。 |

## 视觉验收

| 内容 | 桌面 1440×900 | 模拟触屏 390×844 |
|---|---|---|
| 摄影瀑布流 | [桌面](evidence/phase03/desktop-gallery.jpg) | [手机](evidence/phase03/touch-gallery.jpg) |
| 横图 | [桌面](evidence/phase03/desktop-wide.jpg) | [手机](evidence/phase03/touch-wide.jpg) |
| 方图 | [桌面](evidence/phase03/desktop-square.jpg) | [手机](evidence/phase03/touch-square.jpg) |
| 竖图 | [桌面](evidence/phase03/desktop-tall.jpg) | [手机](evidence/phase03/touch-tall.jpg) |

## 复验与限制

在项目根目录依次运行 npm run check、npm test、npm run build、npm run test:e2e、node tests/visual/gallery.mjs。专项测试从 Phase 02 已署名素材生成临时图库，含 5 张公开照片和 1 张隐藏照片；在实际静态预览中从图库进入弹窗，从 MDX 进入详情、分享页及公开位置。测试清理临时私有档案，可通过 PAGE_ZERO_REVIEW_OUT 指向新目录保留仅含公开样图的验收站点。

Windows、Node 24.11.1、本机 Chrome。类型检查 0 错误，Node 测试 11/11，静态构建成功；浏览器回归与上述专项分开运行。Vite 仍提示原有实验地图包体积偏大。图库数据目前按整批公开照片输出，大图库传输体积和真机 Safari 全屏行为待测。生产静态主机需配置缺页返回 404.html 和正确的状态码。隐藏已发布照片后须重建静态站并处理已发布缓存。

主要变更位于 src/components/photo、src/lib/photo、src/lib/content/gallery.mjs 和 src/pages/photography。当前足迹页仅接收公开位置链接。完整地图、时间轴及侧栏属于 Phase 04。
