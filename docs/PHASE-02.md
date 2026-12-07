# Phase 02 验收报告

2026-12-07。设计系统、七个主路由与摄影首页完成，待作者视觉验收。项目位于 D:\GitHubProjects\page-zero。原技术实验入口为 /lab/。

| 验收项 | 结果与证据 |
|---|---|
| H-01、T01 选图与同步 | PASS。候选来自 Phase 01 当前公开快照，并要求 showOnHomepage 严格为 true。单候选测试同时混入禁用、草稿与隐藏记录，均未出现在 HTML。四候选逐张验证浏览器抽选、标题、地点、焦点和网络请求。每次只请求选中的大图。 |
| H-02 至 H-04 参考图还原 | 布局检查通过，视觉待作者确认。全屏照片、透明导航、左侧与顶部遮罩、文案纵轴、方块细线、取景框和博客入口均已实现。空图库使用参考图无文字区域的红叶裁片，保留原色，省略照片标题与地点。临时使用参考图文案。 |
| H-05 响应式 | PASS。1440×900 与 390×844 视口分别检查三横一竖的同版式截图，无横向溢出，入口可见。读取纠正方向后的焦点。候选图请求失败时恢复红叶背景并隐藏署名。 |
| 七章、可访问性和 T18 主题 | PASS。导航包含 05 友链、06 关于。手机原生菜单可键盘展开，Esc 关闭并返回焦点。禁用 JS 仍可打开导航、博客与首张候选。纸张页支持系统及手动主题，手动选择跨路由和刷新保持。无自动播放或位移动画。 |
| 构建与回归 | D 盘 Windows x64、Node 24.11.1、Chrome。npm run check 为 0 错误、0 警告。npm test 为 10/10。npm run build 产出 10 个页面（7 个主页面、3 个实验页面）。npm run test:e2e 为 10/10。node tests/visual/covers.mjs 通过。地图实验已有的包大小提示仍在。 |

## 对照截图

| 内容 | 桌面 1440×900 | 手机 390×844 |
|---|---|---|
| 当前首页，红叶备用背景 | [桌面](evidence/phase02/desktop-home.jpg) | [手机](evidence/phase02/touch-home.jpg) |
| 较暗横图，火箭 | [桌面](evidence/phase02/desktop-rocket.jpg) | [手机](evidence/phase02/touch-rocket.jpg) |
| 暖色横图，咖啡 | [桌面](evidence/phase02/desktop-coffee.jpg) | [手机](evidence/phase02/touch-coffee.jpg) |
| 明亮天空横图，持相机的人 | [桌面](evidence/phase02/desktop-camera.jpg) | [手机](evidence/phase02/touch-camera.jpg) |
| 竖图，宇航员肖像 | [桌面](evidence/phase02/desktop-astronaut.jpg) | [手机](evidence/phase02/touch-astronaut.jpg) |
| 纸张浅色 | [桌面](evidence/phase02/desktop-paper-light.jpg) | [手机](evidence/phase02/touch-paper-light.jpg) |
| 纸张深色 | [桌面](evidence/phase02/desktop-paper-dark.jpg) | [手机](evidence/phase02/touch-paper-dark.jpg) |

## 实现与复现

- src/layouts 下的 CoverLayout 和 PaperLayout 共用 Header 与七章路由配置。样式与纸纹资源在 src/styles 和 public。src/lib/content/covers.mjs 从当前公开快照挑取公开标题、地名、焦点和图片地址。归档缺失时使用备用背景；已存在版本损坏时构建报告错误。
- 首页只发送候选摘要。启用 JS 时由浏览器抽取，禁用时显示第一张稳定候选。PUBLIC_IMAGE_BASE_URL 使用 Phase 01 的存储地址规则；本机默认配合 npm run archive -- serve。候选池或公开范围变化后需重新构建静态站。
- tests/visual/covers.mjs 通过真实入库流程创建临时图库，生成截图后清理。四张样图的来源、授权和裁切在 tests/fixtures/covers/README.md；样图不进入正式候选池。
- 入库回归修复：exifr 无法直接识别 WebP 容器，改为从 Sharp 返回的 EXIF 段提取；有标签及无标签的 WebP 均有测试。截图脚本在项目同盘创建临时目录，避免 Windows 跨盘移动构建产物失败。
- 复现命令依次为 npm run check、npm test、npm run build、npm run test:e2e、node tests/visual/covers.mjs。用 npm run dev 在本机打开首页。阶段采用独立本地提交。

六个内页当前显示章节标题及筹备状态。真实手机浏览器、最终文案、作者原片在不同设备的裁切和遮罩强度待验收。下一阶段为 Phase 03 摄影页与共享照片详情。
