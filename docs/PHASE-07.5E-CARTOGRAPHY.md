# 07.5E 寻迹地图选样

状态为三套交互候选待作者选择。正式默认风格未定。打开足迹页并使用查询参数 `?atlas=A`、`?atlas=B` 或 `?atlas=C`。两个预览下拉框可以原位切换制图方案和相机。普通入口沿用本站离线底图。[项目实绘对照](evidence/cartography/index.html) · [手机深色](evidence/cartography/C-390-dark.jpg) · [手机时间轴](evidence/cartography/B-390-selected.jpg)

## 参考图与方案

参考图将静冈、富士山、箱根至关东置于同一张低饱和地图上。三案固定区域中心 138.98°E、35.42°N，缩放 8.1。底图保留真实位置、道路形状与原生地名；样片的测试位置和到访均为虚构。四个样点覆盖山麓、海岸、城区与同坐标聚合。代表照片取公开列表中最新照片，使用已授权风景样片。富士山麓样点放在山峰旁以便查看地形。[样片署名](PHOTO-CREDITS-07.5.md)

| 候选 | 与参考图对照 | 代价 |
|---|---|---|
| A · Paper Atlas | 最少的道路外圈、城市细节及次级文字，灰蓝水面、暖灰陆地与照片留出较清楚的层次 | 山区主要依赖植被色块，不能呈现山谷深度 |
| B · Detailed Cartography | 加回细路、铁路纹理、城市用地和较早出现的山峰名。街道尺度可见平面建筑、交通站点 | 地区视角的次级名称更多，山坡仍为平面 |
| C · Shaded Relief Atlas | 复用 B 的矢量叠印，在植被上、河流与道路下增加二维真实晕渲。富士山放射状山脊和关东平原的反差最接近参考图 | 需要额外的高程瓦片和着色，受外部网络影响更大 |

实际文字使用可验证的无衬线 glyph，山峰、水名、道路与国家各有字号、字距与色阶。海岸、道路、水系和地名按数据及碰撞结果绘制；参考图中的手绘文字摆位、雪帽、等高线未人为补画。缩略图使用暖白边与短尾，聚合数位于右上。地点与照片保留各自点击热区。右栏沿用最近新增与时间轴之间的交互，并补上公开地点名。

## 数据与权利

- 实测 Positron 有 55 层，Liberty 有 111 层。选择 Liberty 的道路分类、桥隧、轨道与地名缩放规则作为起点。仓库保存样式基线和上游许可，候选生成器按图层设置色板、文字、可见缩放和顺序。去除商业 POI、图标和 3D 建筑；交通站点保留文字。候选无需 sprite 请求。[OpenFreeMap](https://openfreemap.org/) · [Liberty](https://tiles.openfreemap.org/styles/liberty) · [Positron](https://tiles.openfreemap.org/styles/positron) · [上游样式许可](../src/lib/footprints/cartography/LICENSE-liberty.md)
- OpenFreeMap 公共实例免注册、免密钥，官方说明不限制地图查看和请求数，不提供 SLA。本次测得 TileJSON 原生最高 z14，街道视角 z16 通过放大原生矢量显示，信息精度仍取决于 OSM 收录。TileJSON 提供 OpenFreeMap、OpenMapTiles 和 OpenStreetMap 署名，保留交互链接。OSM 数据遵循 ODbL，样式与数据的授权分别处理。[TileJSON](https://tiles.openfreemap.org/planet) · [OSM 版权](https://www.openstreetmap.org/copyright)
- C 使用 AWS Open Data 上的 Mapzen Terrarium PNG。以 MapLibre raster-dem 的 terrarium 编码读取真实高程，候选限制源最高 z13，二维 hillshade 强度 0.34，光向 315°。各地区有不同的原始数据提供者、采样密度和许可；地图署名链接至完整的提供者清单。本轮直接请求公共对象，全程无需云账户、密钥或付费 API。公共资源的可用性及长期更新没有在本轮得到保证。[AWS 数据目录](https://registry.opendata.aws/terrain-tiles/) · [DEM 来源与逐项署名](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) · [数据源说明](https://github.com/tilezen/joerd/blob/master/docs/data-sources.md)
- glyph 取自 Liberty 指定的 OpenFreeMap 字形服务。使用 Noto Sans Regular/Bold，关闭浏览器本地 CJK 字形替代。日文汉字、平片假名、繁体中文与拉丁字母进行了 PBF 字形 ID 抽查；同一制图样式渲染过箱根、台北、伦敦，在已渲染的 symbol 图层读到「明星ヶ岳」「臺北市」「City of London」。[实测地名与字形](evidence/cartography/sources.json)

## 首屏请求与耗时

Windows 本机 Chrome、SwiftShader、局域网静态页面、真实公网地图源。每行一次新浏览器上下文，从导航计时到 24 张照片集合与相机首次达到 idle。传输量为 CDP 所报外部响应编码字节之和，包含字形；不含站点自身的照片、HTML 和脚本。表内未列出每次固定的 1 次 TileJSON 请求。[原始读数](evidence/cartography/metrics.json)

| 视口 | 方案 | 矢量 / 字形 / DEM 请求 | 外部传输 MiB | 首次就绪 |
|---|---|---:|---:|---:|
| 1440×900 | A | 6 / 101 / 0 | 13.47 | 7.09 s |
| 1440×900 | B | 6 / 136 / 0 | 17.93 | 14.18 s |
| 1440×900 | C | 6 / 136 / 20 | 19.79 | 8.46 s |
| 1920×1080 | A | 8 / 101 / 0 | 13.47 | 14.47 s |
| 1920×1080 | B | 8 / 136 / 0 | 17.92 | 13.48 s |
| 1920×1080 | C | 8 / 136 / 24 | 20.28 | 25.47 s |

C 相比 B 在这两个视口额外传输约 1.86 与 2.36 MiB。原生地名跨越大量 CJK 字形分段，两档字重也会分别请求字体。候选首开成本较高，单次耗时含网络波动。是否接受此成本、是否减少字重或调整地名密度，待美术选型后再定。手机测试为 Chrome 触屏模拟，真实手机网络耗时尚未测量。

## 回归与复现

- 在 1440×900 与 1920×1080 对三个方案各保存七种项目实际状态，涵盖日本全境、富士山与关东、箱根、箱根汤本街区、聚合展开、到访时间轴及共享照片详情，共 42 张。另存两张手机截图。
- 保留地图对象，用 MapLibre 样式差异更新和 transformStyle 保留业务 GeoJSON 源与图层。回归覆盖样式和深浅色切换、筛选后的时间轴、图层重新显示、同坐标 12 张照片、公开数据过滤与失效深链接。分别阻断 DEM 和 TileJSON 后，验证无晕渲版本或离线地图能继续浏览样点。布局和时间轴沿用现有结构。
- 通过 npm run check（0 错误、0 警告、2 个既有提示）、npm test（15/15）、npm run build（11 页，既有包体积提示）、npm run test:e2e（10/10）、footprints.mjs、footprint-scale.mjs（100、1000、5000 张）、cartography.mjs、cartography-touch.mjs 与 cartography-sources.mjs。
- 使用 `node tests/visual/audit-preview.mjs <已授权样片缓存> <新输出目录> atlas` 构建隔离数据预览，静态服务指向输出目录即可。运行 `node tests/visual/cartography.mjs <预览源地址> <截图目录>` 可复现三案矩阵。正式空库构建与测试库独立。

下一步由作者选择方案，当前停在 07.5E 选样。
