# 学啥雷达 · JD Skill Radar

一个既能作为网页 PWA，也能作为独立安卓 APK 运行的岗位技能分析工具。没有账号、后端、爬虫或 AI API。截图、岗位、词典和打卡数据均留在本机；只有你主动复制或分享时，所选内容才会交给其他应用。演示岗位为虚构样本，不是实时招聘信息。

## 运行

使用 Node.js 22.12+（推荐 24 LTS）及 npm。在本地项目目录执行：

```powershell
cd E:\code\jd-skill-radar
npm install
npm run dev
```

电脑打开 Vite 打印的 `Local` 地址；安卓手机和电脑连接同一 Wi-Fi，在手机浏览器输入终端中的 `Network` 地址（例如 `http://192.168.1.23:5173/`）。请用实际局域网 IP，不要在手机上输入 `localhost`；无法访问时检查访客网络隔离及 Windows 防火墙的专用网络规则。

```powershell
npm test
npm run build
npm run preview
```

`build` 会用纯 Node 生成 192/512 PNG 图标、执行严格 TypeScript 检查并输出 `dist/`。`preview` 是生产包预览，电脑通常打开 `http://localhost:4173/`。不要直接双击 `index.html`；开发模式不注册 Service Worker。

## GitHub 云端一键生成并安装安卓 APK

1. 在 GitHub 建一个**空仓库**并启用 Actions。把项目源码、`android/`（含 Gradle Wrapper JAR）、锁文件和 `.github/workflows/` 一起推到 `main`。不用安装 Android Studio、JDK 或本地 Android SDK。已配置 `origin` 的仓库跳过 `git remote add`。

   ```powershell
   cd E:\code\jd-skill-radar
   git add .
   git commit -m "Add Android APK build"
   git remote add origin https://github.com/OWNER/REPO.git
   git push -u origin main
   ```

2. 打开 **Actions → Build Android APK**。推送 `main`、推送 `v*` 标签均自动构建；工作流进入默认分支后，也可点 **Run workflow** 手动运行。零配置默认编译可安装的 Debug APK。网页发布仍由独立的 `pages.yml` 负责，不需要先部署网页。
3. 运行成功后，在手机打开 **Releases → latest-apk → Assets → `jd-skill-radar-android.apk`**，直接下载，不用解压。固定路径为 `https://github.com/OWNER/REPO/releases/download/latest-apk/jd-skill-radar-android.apk`。Actions 的 Artifacts 是备用 ZIP；Release 说明中有对应提交、构建类型和 APK 的 SHA-256。
4. 只从自己信任的仓库下载；用浏览器或文件管理器打开 APK，按系统提示为**正在打开文件的应用**允许“安装未知应用”。安装后可关闭该授权。APK 首次启动即可离线，不需要预先打开网页。

**更新时先看签名。** 云端 Debug 使用临时调试证书，不保证两次构建可覆盖安装。要长期保留数据并原地升级，请一直使用同一把 Release 签名密钥。若签名变了，先在旧版“数据备份与设置”中导出整库 JSON **并保存到应用外**，确认文件可读取后再卸载、安装新版并导入。网页/PWA 和 APK 的本地数据库彼此独立，也通过 JSON 迁移。

**可选：固定 Release 签名。** 在 **Settings → Secrets and variables → Actions → Repository secrets** 添加以下四项；四项齐全才会自动切换 `assembleRelease`，只配部分会明确报错，不会发布意外的 Debug 包：

| Secret | 内容 |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | 自己持有的签名 keystore 整个文件的 Base64（不含 `data:` 前缀）。可用 PowerShell 的 `[Convert]::ToBase64String([IO.File]::ReadAllBytes('D:\keys\release.jks')) \| Set-Clipboard`。 |
| `ANDROID_KEYSTORE_PASSWORD` | 密钥库密码 |
| `ANDROID_KEY_ALIAS` | 密钥别名 |
| `ANDROID_KEY_PASSWORD` | 该别名的密码 |

请在仓库外备份 keystore 与密码，勿写入源码或日志。只从可信分支/标签运行签名构建。工作流会先验证 APK 签名，再上传双渠道。若发布步骤报 403，检查仓库/组织是否允许 Actions 写 Releases；若启用了不可变 Releases，固定 `latest-apk` 的附件不能被覆盖，此时仍可从该次运行的 Artifacts 取包。

**本地只验证，不编 APK：** `npm ci` → `npm test` → `npm run build` → `npx cap sync android`。日常同步可运行 `npm run cap:sync`。Capacitor 7 的三个插件分别处理返回键、私有缓存和系统分享：整批拼图、单图、JSON 均通过系统面板导出，能否“保存到相册/文件”取决于手机上提供该操作的应用。未选择目标不等于已保存。APK 不注册网页 Service Worker；系统栏与挖孔边距由原生 WebView 处理。

## 安卓网页版安装与离线

1. 用安卓 Chrome 打开已部署的 **HTTPS** 站点。普通局域网 HTTP 可调试 UI，但通常不能安装 PWA、使用 Service Worker 或分享文件。电脑 `localhost` 属于本地测试例外。
2. 首次联网等到顶栏显示 **离线就绪**。在顶部“数据备份与设置”中点“安装到手机桌面”。浏览器没发安装事件时，可使用 Chrome 菜单的“安装应用 / 添加到主屏幕”；仅有书签不等于缓存成功。
3. 关闭页面或桌面应用，断网后重新打开同一地址，可继续统计、编辑、导入及打卡。外部 AI 对话仍需要其服务本身可用。

## 第一次用

- **采集打包**：选多张截图，可预览、前后移动和删除；默认按顶部 8%、底部 11% 裁竖图，横图不裁。每批 2/4/6 张，双列 JPEG，编号跨批连续。先生成拼图，再通过系统分享；若系统限制多文件下载，可逐张下载。截图和未提交草稿只在本次打开期间保留。
- **交给 AI**：截图模式把编号拼图和提示词一起发送；文本模式用单独一行 `---` 分隔不同岗位，原文会随提示词复制。下一个步骤粘回完整回复，预览字段后确认入库。默认跳过库内或同批中岗位名、公司、薪资原文相同的记录。
- **技能排行 / 薪资对比**：筛选方向或关键词，展开技能看对应岗位并标记掌握。自定义合并会同步历史岗位和已掌握状态，以后导入也会沿用。
- **学习路线**：在“路线提示词”填写目标与时间，复制给任意对话 AI；在“回填路线”预览并保存 JSON。可切换多份路线，知识点与实战项目分别打卡。
- **演示体验**：首页可分别载入前端、Java 后端、AI 应用开发，每套 12 个虚构岗位和一条三阶段路线。可重复点击而不重复导入；编辑演示岗位会另存为真实岗位。设置中“清空演示数据”不会删除真实岗位或真实路线。

## 统计口径

| 项目 | 口径 |
| --- | --- |
| 月薪 | 单位 K/月；`15-25K·14薪` 取 15–25，不把 14 薪摊平；`1.5-2.5万` 取 15–25；日薪按 21.75 天/月换算，仅为估算。面议记作未知，不记作 0。 |
| 薪资统计 | 中位数和包含某技能的岗位均薪均基于已知岗位月薪区间中点，薪资分档含下限、不含上限。 |
| 技能出现率 | 提及该技能的独立岗位数 / 当前方向全部岗位数；同岗同技能只算一次，必备优先。仅看必备/加分时按对应类别显示频次，双色条仍展示完整结构。 |
| 技能分级 | 必备率 ≥50% 为“核心必备”；否则加分率 ≥30% 且加分数高于必备数为“高频加分”；否则总出现率 ≥30% 为“高频重要”；其余为“细分扩展”。 |
| 跃迁 | 最高档出现率减最低档出现率，单位是**百分点**。例如 3/4 减 1/4 为 +50 个百分点。薪资两端缺数据不推断；经验不含“经验不限”，隐藏空组后对比两端。小样本不能证明统计显著性或因果。 |

## 备份与换机

默认使用 IndexedDB，无法打开或事务失败时尝试 localStorage；两者都不可写时页面会警告，请立即导出备份。顶部设置可导出完整 JSON，包括岗位、路线、打卡、已掌握词、合并规则和主题。另一台设备选择此 JSON，检查预览再确认**整库替换**。不做云同步。不同浏览器、地址、端口或部署子路径拥有独立库；清理站点数据、使用无痕模式可能丢失数据。备份是明文，请妥善保存。

## 免费静态部署

- **GitHub Pages**：推送本项目（包括 `package-lock.json`、`.github/workflows/pages.yml`）到启用 Pages 的仓库 `main` 分支。到 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。推送一次提交，或在 Actions 中手动运行 **Deploy radar to GitHub Pages**。成功后使用 Pages 页给出的 HTTPS 地址，包括仓库子路径。其他分支名需同步调整工作流。免费个人账户可使用公开仓库，**不要把岗位备份提交到仓库**。
- **Cloudflare Pages**：在 **Workers & Pages** 选择 **Pages**，连接 Git 仓库，生产分支填 `main`，构建命令 `npm run build`，输出目录 `dist`，Node 版本用 22.12+ 或 24。也可以选择 Direct Upload，上传本地构建后的 `dist` 文件夹。网站内容根层应有 `index.html` 和 `sw.js`。
- **Vercel / 其他静态服务器**：使用 Vite 预设，构建命令 `npm run build`，输出 `dist`。`base: './'`、manifest、图标与缓存均为相对路径，无需改域名。更新时请整体替换 `dist`，不要长期强缓存 `sw.js` 或 `index.html`。应用未集成任何托管账号或分析 SDK。
