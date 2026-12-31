# Zcode Prism 签名界面包发布指南

## 更新模型

Zcode Prism 的在线更新沿用 Codex Prism 的"签名界面包"设计，只替换界面代码：

- 守护进程（`src/daemon.mjs`、`src/host.mjs`）、运行时编译器（`src/bundle.mjs`、`src/update-compiler.mjs`）、配置结构和 `tools/` 始终来自用户本机的完整安装，热更新永远不会改写它们。
- 可以被热更新的只有 `src/update-compiler.mjs` 中 `UI_PARTS` 列出的 38 个文件：30 个上游运行时界面文件（`prism/src/runtime/`）加 8 个 `zcode/*` 适配层文件（`src/`）。
- 用户在「系统 → 界面热更新」手动检查 → 确认 → 守护进程下载 → 用安装包内的 `src/updates/publisher.pub` 验签 → 在所有窗口一次性切换 → 保留上一代，可离线回退一次。检查与下载都不带任何凭据。
- 未登录的 GitHub API 按 IP 限流（每小时 60 次）。API 返回限流时，更新器改用 GitHub 公开发布页：从 `releases/latest` 的重定向读取最新正式版标签，从固定的 `releases/download/v<版本>/zcode-prism-ui.json` 链接下载，只允许一次指向 GitHub 发布存储主机的重定向。这条路径拿到的包同样必须通过公钥验签，任何其他错误（超时、拒绝访问、404）都不会触发回退。

## 界面包还是完整包

仅当新界面能在**已发布的守护进程和原配置格式**上独立运行时才提供界面包。以下任一情况必须发布完整包（用户重新下载整个目录），**不要**附带 `zcode-prism-ui.json`：

- 改动了 `src/daemon.mjs`、`src/host.mjs`、`src/bundle.mjs`、`src/update-compiler.mjs`、`src/cdp.mjs`、`src/config.mjs` 或 `tools/`。
- 改动了 `prism/src/config/`、`prism/src/daemon/`，或 `bundle.mjs` 用来定位替换锚点的字符串。
- 新增或删除了 `UI_PARTS` 中的文件名。
- 更换了 `project.json` 的仓库地址或 `src/updates/publisher.pub`。

发布前把本版与上一版完整包做一次对比，确认界面包里只有界面文件。

## 发布步骤

1. **版本号**。`package.json` 的 `version` 必须是严格的 `主.次.修订`（无预发布后缀），并且高于用户已安装的任何版本；建议同步更新 `prism/package.json`、`src/zcode-views.js`「关于」卡片和 `src/host.mjs`、`src/daemon.mjs`、`src/bundle.mjs` 里的版本字串。同一版本号不得重发或替换。
2. **发布者密钥（仅首次）**。GitHub 不生成密钥，也不参与签名。在发布用的那台电脑、那个 Windows 账户下运行：

   ```powershell
   npm.cmd run update:key
   ```

   它在当前用户的 CNG 存储中创建一把不可导出的 P-256 密钥（名称见 `tools/publisher-key.ps1`），只把公钥写到 `src/updates/publisher.pub`，并打印公钥指纹。把公钥文件提交到仓库，私钥永远留在本机。此命令拒绝覆盖已有的公钥。
3. **测试与门禁**。

   ```powershell
   npm.cmd test
   npm.cmd run test:gates
   ```

   门禁检查：法律文件齐全、`project.json` 不是占位符、上游署名与 GPL 声明、随包二进制与摘要一致、没有本地用户名或家目录路径、没有密钥或令牌模式。任一失败都不会允许签名。
4. **本地签名打包**。

   ```powershell
   npm.cmd run update:pack          # 默认使用 package.json 的版本
   npm.cmd run update:pack -- 0.4.1 # 或显式指定
   ```

   工具读取 `UI_PARTS` 清单、运行门禁、用本机密钥签名、再次验签并解析，输出 `dist/v<版本>/zcode-prism-ui.json`。同名文件已存在时拒绝覆盖。它不上传、不推送、不创建 Release。
5. **GitHub Release**。在 <https://github.com/xiaoqit5-design/zode-prism/releases> 新建版本：标签必须精确为 `v<版本>`（带 `v`，与包内版本一致）；**不要**保存为草稿，**不要**勾选预发布；把 `zcode-prism-ui.json` 原名拖入附件。完整包发布时再附上整个目录的 ZIP。只推送分支不会触发用户更新。
6. **验收**。在一个安装了旧版的测试环境里手动检查：检查更新 → 显示发现新版本 → 确认 → 所有 ZCode 窗口同时切换 → 面板显示「后台仍为 v旧版，热更新只替换界面」→ 重启后台后仍是新界面 → 「回退到 v旧版」可用。再断网检查一次，应显示网络错误且保留原版本。

## 密钥与恢复

- 私钥不可导出，绑定发布电脑上的当前 Windows 账户。更换电脑、重装系统或更换账户都会丢失签名能力，此时必须发布一个附带新公钥的完整包，老用户需要完整安装一次。
- 若已发布的界面在个别机器上有问题：暂停分发有问题的附件，发布更高版本的修复包，并提醒用户在面板中回退，或运行：

  ```powershell
  npm.cmd run update:reset
  ```

  它停止后台、把 `ui-update.json` 改名为带时间戳的 `.bak`、再按原状态重启后台。旧缓存保留以便诊断。
- 传输上限 3 MiB。缓存以原子方式写入，保留上一代。更新器只接受严格递增的正式版本号、相同协议版本、完全匹配的文件清单和有效签名；GitHub 草稿与预发布版本会被忽略。
