# 本地照片档案操作手册

## 友链申请

将[空配置](../examples/link-exchange.json)放在档案根目录，默认路径为 `content/link-exchange.json`，自定义根目录时跟随 `PAGE_ZERO_ARCHIVE`。填入以下任一渠道后重新构建：

- `issuesUrl` 填允许访客提议题的公开仓库的完整 HTTPS Issues 地址，可指向该仓库的 Issues 列表、新建议题或模板选择页。可以专设一个公开仓库接收申请。请用未登录窗口确认能查看仓库，并在 GitHub 登录后确认允许创建议题。
- `email` 填愿意公开的收件邮箱。访客点击后，邮件客户端会带入主题和四项申请模板。

省略文件、字段或使用 `null`、空字符串即可关闭相应渠道。本站网址沿用 `PAGE_ZERO_SITE_URL`，头像沿用同一档案目录下 `public-profile.json` 的 `avatar`。复制本站资料时只包含已填写值。

收到申请后人工核对站点及其公开资料。通过后按既有导入流程将 Friend 记录写入 JSON，设为 `published` 且 `enabled: true`，发布快照并重新构建。提交议题或邮件本身不会改变站内列表。

在项目根目录运行命令。默认私有目录为已被 Git 忽略的 `content/`。也可以用 `$env:PAGE_ZERO_ARCHIVE` 指向独立的私有目录。公开服务只从当前快照读取白名单对象。请把备份、导入清单及原始照片存放在私有目录，位于静态站、public 和同步图床之外。

## 入库与补录

1. 用 `npm run archive -- prepare batch.json A.jpg B.jpg` 生成清单。清单内文件路径相对于清单所在目录。将批量属性写入 defaults，逐张覆盖放在 files 每项的 edit 中。
2. 运行 `npm run archive -- ingest batch.json`，输出每张的新 ID 或重复标记。新照片默认 draft、位置 hidden、首页关闭，精确哈希相同的文件沿用既有记录。已有照片用 edits 按 ID 修改，重复导入原图不会覆盖已有编辑。
3. 私有终端用 `npm run archive -- list` 查看源记录。另一份清单可按下例补充标题、焦点、标签和地点；运行 ingest 后再执行 `npm run archive -- check`。

```json
{
  "schemaVersion": 1,
  "edits": [{
    "id": "替换为入库返回的ID",
    "edit": {
      "title": "示例标题", "alt": "示例描述", "quote": null,
      "tags": ["秋季"], "focus": {"x": 0.6, "y": 0.4},
      "placeId": null, "visitId": null, "status": "published", "showOnHomepage": false,
      "location": {"source": "manual", "coordinates": null, "locationVisibility": "hidden", "publicCoordinates": null}
    }
  }]
}
```

`entities` 可包含 places、visits、articles、projects、friends 的完整记录数组，按 ID 新建或替换，在同一批内可相互引用。可从 examples 的地点和到访数组起步。分享精确位置时设置 exact；近似位置用 approximate 并单独提供人工确认的 publicCoordinates。拍摄时间未知时保留 null，本地时间用 takenAtLocal；禁止按拍摄日期自动推断 Visit。显式发布的标题、笔记、标签及正文仍需作者检查地名。

## 选图与本地图床

`npm run archive -- pick 秋季` 按公开标题、地点或标签查询，返回私有 picker.html 路径。打开文件即可看缩略图、点选并复制 MDX 引用。选图页是生成当时的离线快照，只供作者本地使用。MDX 引入项目的 Photo.astro 组件后粘贴引用。文章元数据的 photoIds 应登记使用的 ID；Phase 06 再接入完整正文引用提取。

`npm run archive -- serve` 在 127.0.0.1:4400 提供 index.json 和当前公开 WebP。构建文章时可通过 PUBLIC_IMAGE_BASE_URL 指定另一地址，对象键与文章 ID 保持稳定。隐藏已发布照片后，本地服务会重新读取当前快照；已导出的静态页面需重新构建，正式 CDN 需另行处理对象及缓存。

## 检查、备份、恢复与删除

- `npm run archive -- check` 对照私有清单校验原图 SHA-256、衍生图内容与尺寸、公开 JSON、对象清单及公开图片字节；orphans 只列出未被当前记录引用的私有文件。
- `npm run archive -- refs photo_ID` 查找结构化引用。清单的 remove 接受 ID 数组，有引用即整批终止。已发布引用会阻止直接隐藏目标；先在同一批修改引用。旧快照可能仍需对象，清理前应备份并由作者确认。
- `npm run archive -- backup D:\PrivateBackup\page-zero-001` 导出当前源记录、原图、衍生图及版本化哈希清单；父目录需存在，目标目录必须是新目录。备份含精确位置与私有内容。
- 恢复到空目录：设置 `$env:PAGE_ZERO_ARCHIVE='D:\PrivateRestore\page-zero'`，运行 `npm run archive -- restore D:\PrivateBackup\page-zero-001`，再运行 check。用 `Remove-Item Env:PAGE_ZERO_ARCHIVE` 恢复默认设置。
- 数据写入由 .writer 目录互斥。失败可重跑同一清单。如果进程被强制终止，先确认所有写入和恢复进程已退出并备份，再手动清除留下的空锁目录。current.json 切换前的版本始终可读。历史版本、未引用对象和中断的备份保留在私有存储，需要人工管理。

## 契约与边界

权威契约为 schemas 中六份 JSON Schema 2020-12。保留原来的三个 v1 文件；新增 Article、Project、Friend 元数据。跨记录验证额外要求 ID 全局唯一（忽略大小写）、外键存在、已发布引用只指向已发布记录、Visit 所属地点一致、日期有序及对象键合法。示例中的虚构原图哈希可用于结构校验；可恢复的本地档案必须具有可读的真实文件和对应哈希。

每个版本按实体写入 records/*.json，原图与衍生图留在私有 vault。新的发布目录仅保存 published 照片的去元数据 WebP 和字段白名单生成的 JSON。隐藏或近似位置的照片剥离 Place/Visit 外键及原始地名；文章涉及受限照片时，去除文章的地点及到访关联。近似位置仅输出确认的公开点。GeoJSON 顺序为经度、纬度。对象键允许可移植的 ASCII 字段；本地新生成键使用随机永久 ID 和衍生图内容摘要。既有候选 Schema 的对象键范围更宽，旧存量需在迁入本地档案前检查。

本地发布每次完整校验并生成一份新的公开快照，便于回退与核验，代价是随图库增长的磁盘与 I/O。当前支持 JPEG、PNG、WebP、TIFF 原图处理。跨主机事务、远程 CDN、HEIC/RAW 和真实相机型号覆盖需独立验证。
