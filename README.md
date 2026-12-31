# Zcode Prism 0.4.3

面向 Windows ZCode 的独立 Prism 移植版。此版本直接移植 **Codex Prism 0.4.8 的 Dock、光学运行时、壁纸画廊和完整像素伙伴系统**，补充 ZCode 页面结构与颜色变量适配，并加入签名界面热更新。无需 npm 依赖，不修改 ZCode 安装包。

源码与发布页：<https://github.com/xiaoqit5-design/zode-prism>（GPL-3.0-only）。

## 本版功能

- 原版 Prism Dock：右侧分类栏、可调整宽度、固定面板、深浅主题、强调色、玻璃材质和键盘操作。
- 四种 Prism 配色：黑曜、暖炭、冷晶、暖白；支持跟随 ZCode 深浅模式及原生配色。
- 原版壁纸画廊：精选、本地、收藏、最近；六种内置风景和 12 秒极光流光视频。
- 图片/视频导入：PNG、JPEG、WebP、GIF、AVIF（最大 25 MiB），MP4、WebM（最大 50 MiB）；图库最多 16 个本地项目，支持收藏、切换和单项删除。
- 完整光学调节：底色遮罩、景深模糊、面板浓度、气泡浓度、对话蒙版、填充方式和五方向对齐。壁纸取色联动边光、输入框和面板。
- 十一种桌面伙伴：原有的猫、螃蟹、龙、鲸保留像素风格；**哆啦A梦、皮卡丘、龙猫**改用平滑动漫线稿与赛璐璐配色，重新绘制脸型、五官和身体比例；**小虎**是按维护者自家猫咪片绘制的狸花小猫——灰棕虎斑、白色嘴周和胸口、环纹尾巴绕到身前，戴粉色荷叶边项圈。**小满**根据主人提供的橘猫照片绘制，保留橘色虎斑、M 字额纹、粉鼻子、浅色口鼻和环纹尾巴，拥有独立的蜷睡动作。支持单只、双宠、四宠或自由编队，最多四只同时出场；支持冬装、打字落雪、摆件、互动和空闲打盹。
- 本地 Wallpaper Engine 兼容图库检测和播放接入，沿用上游的场景/视频兼容限制。它是可选项，没有兼容壁纸时不显示。
- 配置与图库持久保存、窗口刷新后恢复、最小化休眠、视频暂停与节能设置。
- 界面热更新：在「系统 → 界面热更新」手动检查本项目的 GitHub 正式版，确认后下载签名界面包，用随安装包分发的公钥验证 ECDSA P-256 发布签名，再在所有窗口一次性切换；保留上一代，可离线回退一次。签名包只能包含界面文件，守护进程、编译器和配置结构始终来自本机安装。

- 独立侧栏透明度：清除窗口外层叠加底色，侧栏默认浓度 24%，可在「外观 → 界面透明度」或「壁纸 → 光学调节」调整，不再随面板浓度一起变化。
- 对话用量：胶囊紧邻模型选择器左侧，在同一工具栏显示「缓存 → TPS → 上下文」。三项独立开关，支持隐藏原生上下文圆环，缓存可切换「会话累计 / 本次请求」并悬停查看计数。窄窗口会收紧标签或显示可悬停查看的“用量”按钮。

任务动作联动仍保持关闭。此版本不提供 Codex 主题导出或 Codex 图标修复；在线更新只查询本项目的 GitHub 仓库，不使用 Codex Prism 的发布渠道，也不信任它的发布者密钥。

### 用量数据与限制

上下文与缓存来自当前可见会话的 ZCode 原生数据。缓存命中率使用缓存读取 token / 总输入 token；累计值按 token 加权计算。TPS 优先使用 ZCode 自带的本机请求统计，有连续输出 token 样本时可显示带「≈」标记的增量估算。估算包含等待时间，与模型生成阶段的原生 TPS 定义不同。

缺少计数或速度记录时显示 `—`，不会把缺失数据当作 0，也不会根据文本长度猜 token。旧会话可能只有上下文、缓存计数，没有历史 TPS。切换会话时清空旧读数，忽略旧会话延迟返回的统计。仅提取数值，不读取聊天正文，不额外调用模型，不持久保存用量；三个开关全关时停止读取统计。

当前适配依赖 ZCode 4.2.x 的可见组件和只读会话 projection。结构变化后会退回原生上下文标签，缺失指标保持 `—`。升级到 0.3.0 时会将旧版禁用的三项用量指标启用一次；之后保留用户的开关选择，旧配置备份为 `config.before-usage-v1.json`。

## 安装与启动

需要 Windows 和 Node.js 22+。将整个目录放在固定位置，在本目录运行：

```powershell
node bin/zcode-prism.mjs install
```

保存工作后，从系统托盘**完全退出 ZCode**，再从开始菜单打开 **ZCode (Prism)**。也可双击 `Start-Zcode-Prism.cmd`，或运行：

```powershell
node bin/zcode-prism.mjs launch
```

点击标题栏的棱镜图标或按 **Alt + Shift + P** 打开面板，右侧选择「壁纸」。按 1–5 切换分类，Esc 收起。视频默认静音循环；在「动效」和「壁纸」中调整失焦、打字、滚动时暂停。

ZCode 已普通启动时显示 `restart-required`，不会强制退出。若已经通过 Prism 启动，重复打开入口会唤起现有窗口，不重启应用。

运行时只连接当前 Windows 会话中经过路径与监听进程核对的 ZCode。调试端口为仅本机访问的随机端口。本机其他进程也可能使用该调试端口；停止 Prism 后，完全退出 ZCode 再从官方入口启动，可以关闭端口。

本机已在 **ZCode 4.2.4 / Electron 44.7.0** 中验证注入、原版画廊和极光视频；其他版本若修改页面结构，可能需要更新适配层。Wallpaper Engine 是否可播放取决于本机 Steam 库、项目格式及运行状态，不代表所有创意工坊项目均兼容。

## 从 0.1 升级

```powershell
node bin/zcode-prism.mjs stop
node bin/zcode-prism.mjs launch
```

已有调试连接时会直接替换当前界面，不需要重启 ZCode。旧配置先备份到 `config.v0.1.backup.json`；旧单张壁纸会迁入新图库，原有图片数据保留。恢复初始设置会暂停壁纸，但保留图库和收藏；删除图库项目需要单独确认。

使用时请暂停 zcode-beautify 的自动恢复并还原其外观，避免两个工具同时覆盖主题。Prism 不自动修改其他插件的配置。

## 管理与验证

```powershell
node bin/zcode-prism.mjs status
node bin/zcode-prism.mjs stop
node bin/zcode-prism.mjs reset-ui
node bin/zcode-prism.mjs uninstall
npm.cmd test
npm.cmd run test:gates
```

`reset-ui` 是热更新的离线逃生口：停止后台，把已验证的界面缓存改名为 `.bak` 备份，再按原状态重启后台，下次启动使用安装包内的界面。`test:gates` 检查本地用户名、家目录路径、密钥模式、多余二进制和上游署名，发布前必须通过。

卸载会停止后台、移除自己的开始菜单入口，保留配置与壁纸。此版本不注册 Windows 登录自启动；通过 Prism 入口启动时会拉起后台。

数据目录为 `%USERPROFILE%\.zcode-prism`，其中 `config.json` 保存设置，`wallpapers` 保存图库，`wallpaper-engine.json` 保存可选 Wallpaper Engine 偏好，`ui-update.json` 保存已验证的热更新界面（当前代与上一代），`daemon.log` 记录运行错误。移动项目或 Node.js 后重新安装入口。支持 `ZCODE_PRISM_EXE` 和 `ZCODE_PRISM_DATA_DIR` 指定程序和数据目录。

测试会启动独立临时 Chromium，通过真实后台验证主题、图库、图片和视频导入、极光视频解码、收藏、删除、重置保留图库、刷新恢复、桌宠和清理。它不连接日常浏览器、不读取真实聊天。成功后生成 `zcode-prism-preview.png` 模拟页面预览。

## 源码

```text
src/host.mjs             Windows 安装、启动、窗口唤起与状态
src/daemon.mjs           原版图库协议、分块传输、持久化和后台恢复
src/bundle.mjs           原版 Prism 运行时装配与独立命名空间
src/zcode-adapter.js     可撤销的 ZCode 页面结构锚点
src/zcode-surfaces.css   ZCode 颜色变量和壁纸透明层适配
src/zcode-views.js       原版控件风格下的 ZCode 功能视图
src/zcode-usage.js       可见会话订阅、本机请求统计、用量胶囊及悬停明细
src/usage-metrics.mjs    数值校验、缓存比率和 TPS 采样
src/zcode-usage.css      用量行与明细样式
src/task-stubs.js        暂不接入的任务和热力图接口
src/anime-pets.js        三个动漫角色的原生 Canvas 矢量线稿、配色和表情
src/updates/             GitHub 正式版查询、签名验证与两代原子切换（含回退）
src/update-compiler.mjs  可签名界面文件清单：上游运行时 + zcode/* 适配层
tools/                   维护者工具：发布者密钥、签名打包、隐私与署名门禁
prism/                  随项目分发的上游源文件与视频资源
test/                   核心、更新与真实后台浏览器测试
```

运行不依赖父目录，可以单独复制整个 `zcode-prism` 文件夹。`prism/` 已包含所需源文件和资源。

## 在线更新与发布（维护者）

更新只查询 `project.json` 中 `repository` 指向的 GitHub 仓库，请求不带任何凭据，因此仓库必须公开。未登录的 GitHub API 每个 IP 每小时只有 60 次配额，公司网络共享出口 IP 时很容易被用尽；更新器在 API 被限流时会改用 GitHub 的公开发布页获取版本和附件，拿到的包仍必须通过公钥验签，安全门槛不变。GitHub 不生成密钥，也不参与签名：发布者密钥由维护者在本机 Windows 账户的 CNG 存储中生成，私钥不可导出，仓库只保存公钥 `src/updates/publisher.pub`。完整规则见 `UPDATES.md`，基本步骤：

```powershell
npm.cmd run update:key     # 仅首次：在本机创建不可导出的 P-256 密钥并写入公钥
npm.cmd test
npm.cmd run test:gates     # 隐私、署名与发布身份门禁，不通过则拒绝签名
npm.cmd run update:pack    # 本地签名 → dist/v<版本>/zcode-prism-ui.json，不上传
```

随后在 GitHub 创建标签为 `v<版本>` 的正式 Release（非草稿、非预发布），把 `zcode-prism-ui.json` 原名作为附件。只推送分支不会触发更新。签名包只包含 `UI_PARTS` 列出的 38 个界面文件；守护进程、`src/bundle.mjs`、配置结构或依赖有变化时必须发布完整包，不要附带界面包；版本号严格递增，同一版本号不得重发。

非官方移植，与 ZCode、OpenAI 及上游作者无官方隶属关系。许可证为 **GPL-3.0-only**；原始 Obsidian Prism 作者 RMvdesi 和 Codex Prism 的署名、贡献说明保留在源码、`LICENSE`、`NOTICE`、`THIRD_PARTY_NOTICES.md` 和 `NOTICE-ZCODE-PRISM.md` 中。

新增角色为本项目绘制的非官方动漫风格演绎，未使用外部精灵图或官方美术素材。0.2.2 使用原生 Canvas 路径绘制，缩放保持平滑，保留站立、眨眼、开心、睡觉及冬装表情，不依赖图像服务或外部下载。可在「伙伴」页选择，开启「自由编队」后能与其他桌宠混合出场。`zcode-prism-pets-preview.png` 是隔离环境截图，`zcode-prism-anime-review.png` 展示放大造型与表情。小虎的原型是维护者自己的猫，同为原生 Canvas 路径绘制，不涉及任何第三方角色。

### 0.4.3 小满、小葵和小新

在「伙伴」中选择「小满」「小葵」或「小新」。小葵是黑橘分脸、白胸白爪的三花猫；小新保留蓝眼、白色倒 V 脸纹和蓬松长毛。这一版增加了宠物配置枚举，需要下载完整 ZIP 覆盖安装；旧版热更新检查会提示需要完整安装包。设置和壁纸保存在用户目录中，覆盖项目文件后重新启动 Prism 即可保留。主人提供的参考照片只在本机查看，没有随项目上传。

0.4.3 重新绘制小新：独立布偶体型、圆润面颊、宽白倒 V、亮蓝杏仁眼、层叠长毛围脖和蓬松羽状尾巴。
