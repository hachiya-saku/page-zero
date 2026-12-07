# Phase 00 验收报告

2026-12-07 · 工程验证完成，等待作者验收。项目位于 `D:\GitHubProjects\page-zero`。本阶段交付本地实验页、复测代码与五项 ADR 草案。

| 任务 | 结果 | 可复核证据 |
|---|---|---|
| 00.1 工程初始化 | PASS | Windows x64，Node 24.11.1、npm 11.6.2、Git 2.50.0.windows.1。目标目录从锁文件干净安装成功，dev 首页返回 HTTP 200。 |
| 00.2 静态页面和 React | PASS | 构建产出首页、MDX 文章、地图页共 3 份 HTML 和 1 张 WebP。禁用 JS 后可从首页进入文章并加载 160px 宽照片。开启 JS 后文章脚本请求数为 0。 |
| 00.3 地图生命周期 | PASS | React 独立挂载 MapLibre，使用内置纯色 style 与合成坐标。在地图中定位并缩放到 16 级；卸载后 marker、canvas 被移除，原 WebGL 上下文报告丢失。重新挂载后恢复初始视野。 |
| 00.4 独立热区 · F-02 / T11 | PASS | 同一点上的地点按钮与照片按钮各有独立 44px 热区。鼠标点击及触屏 tap 先选地点、再选照片 P01，地点点击计数均保持为 1。 |
| 00.5 聚合 · F-03、F-05 / T10 | PASS | 初始显示 1、3、12，共 16 张。地点不计入总数。临近的 3 张依次展开为 2+1、1+1+1。返回全览恢复 16 张。另 12 张完全同坐标，在最大缩放点聚合后，可从滚动列表逐张选中 P05 至 P16。 |
| 00.6 图像 · T02、T03、T04 | PASS | 实际编码的 JPEG 包含横图、竖图、无 EXIF、无 GPS 和 Orientation 6。3000×1500 旋转图输出 160×320、640×1280、1280×2560；小图不放大。校验北/东、南/西和零经度、1/250 秒快门、显式偏移、未知时区。读回 WebP 后 EXIF、XMP、IPTC、Orientation 均为空。 |
| 00.7 图床 · T06 | PASS | 两个不同端口的本地 HTTP 服务用同一对象键返回 HTTP 200、image/webp 和相同字节。resolver 拒绝绝对 URL、非法协议、目录穿越、反斜杠、带查询串及编码路径。文章和气泡共用 resolver。 |
| 00.8 技术决策 | PASS | 框架、内容管理、Schema、底图与图床的选项、证据和复议条件已登记。详见 [ADR](ADR-phase-00.md)。 |

## 复验

在项目根目录运行下列命令。E2E 默认调用本机安装的 Chrome，可用 `PW_CHANNEL=msedge` 指向已安装的 Edge；本次结果来自 Chrome 158.0.8127.108。

```powershell
npm ci
npm run check
npm test
npm run build
npm run test:e2e
npm run dev -- --host 127.0.0.1
```

目标目录实测：`npm ci` 安装 309 个包，安装审计为 0 项告警；`check` 0 错误、0 警告；Node 测试 6/6；静态构建成功；Playwright 6/6，22.4 秒。项目的静态检查使用 Astro check；未配置独立 lint。Playwright 使用构建后的站点、软件 WebGL 和两种输入环境。桌面为 1440×900，触屏模拟为 390×844。真机、Safari、Firefox 和移动 GPU 性能未测。

打开 `/lab/map/`，点左边的地点圆点，再点其上方的照片。观察地点计数与照片 ID。点中间的 3 和随后的 2，返回全览。点右侧的 12 两次，从列表选择最后一张。点卸载和载入可重置实验。两张截图均为地点点击一次并已选 P01 的状态。[桌面截图](evidence/desktop.png) · [模拟触屏截图](evidence/touch.png)

## 变更与限制

- `src/pages/`、`src/components/`、`src/layouts/` 实现静态入口、MDX Photo 和 React 地图实验；`src/lib/` 保存实验数据、图像处理与 URL 解析。`tests/` 包含二进制图像、HTTP 和浏览器测试。构建产物在 `dist/`，所有图片、地点和时间均属实验数据。
- 依赖初始化曾产生安全告警；升级 Astro 集成和 Sharp 后重新执行安装与全套验证。首次跨目录干净安装还发现缺失可选依赖，已在最终项目重新解析锁文件，并通过 `npm ci`。首次聚合测试预期一步分成三张，实测 MapLibre 分两次展开，最终断言覆盖两次计数和全部 ID。
- 地图模块构建后为 1,032,997 字节（压缩传输前）。Vite 给出超过 500 kB 的提示。普通文章的网络测试验证了隔离。正式底图的区域覆盖、许可、费用，以及实际手机的加载时间仍待测。
- EXIF 测试验证合成 JPEG 上的提取及衍生图清理。真实相机的时间标签、HEIC/RAW 兼容性、私有源及公开投影的全链路校验不在本次证据中。本地双源实验仅覆盖取图和地址切换，实际存储的权限、缓存失效和恢复待验证。
- Git 为本地 `main` 初始工作区，无提交和远程地址。建议首次提交信息为 `feat(lab): verify Phase 00 architecture and photo pipeline`。GitHub 协作者未变更。

作者验收后建议先进行 Phase 01A，审定私有字段、公开投影和跨实体引用。当前状态见 [开发进度](PROGRESS.md)。
