# Obsidian 艺术番茄钟（Art Pomodoro）

[English](./README.md) | **简体中文**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Obsidian](https://img.shields.io/badge/Obsidian-1.4.0%2B-7c3aed.svg)](https://obsidian.md)
[![Dependencies](https://img.shields.io/badge/Runtime%20Dependencies-0-16a34a.svg)](#本地开发与构建)

**Art Pomodoro** 是一款零依赖的 Obsidian 番茄专注计时插件，内置 **Web Audio 实时合成提示音**、**桌面端总在最前悬浮窗**、**按设备分文件的 Markdown 日志与汇总统计图表**，并可与 **[Skin Switcher（皮肤切换）](https://github.com/riliqueli/obsidian-skin-switcher)** 的全部 6 套皮肤无缝联动（不装皮肤插件也可在任意主题下独立使用）。

![Art Pomodoro 随 6 套浅色皮肤自动联动演示](https://raw.githubusercontent.com/riliqueli/obsidian-art-pomodoro/main/docs/demos/05-art-pomodoro-light-sync.gif)

---

## 核心特性

- **视觉图形与合成音色随皮肤联动**：
  - 自动感知 **Skin Switcher** 当前皮肤，同步切换进度图形（圆环 / 星盘表盘 / 侘寂圆相 / 粗色条 / 街机像素块）以及 Web Audio 实时合成的专属提示音（泛音钟声、8-bit 音效、圣所和弦等），零外部音频依赖。
- **桌面端总在最前迷你悬浮窗**：
  - 支持将番茄钟以无边框迷你悬浮窗置顶在任意软件上方，可拖拽、一键折叠为单行细条、记住位置，Obsidian 最小化后依然稳定计时与提醒。
  - 开始前的项目选择与结束提醒直接内嵌在悬浮窗内，不会被其他软件挡住。
- **按设备分文件的多设备同步设计**：
  - 进行中的计时状态保存在本机 `localStorage`，避免同步工具争抢运行中状态；
  - 已完成的番茄按设备标识分别追加至 `<记录文件夹>/番茄记录-<设备名>.md`（或英文模式下的 `Pomodoro-<设备名>.md`），减少多设备同步冲突；同步到同一库后，统计图会自动合并所有设备的记录（并同时兼容中英文日志格式）。
- **项目快速标注与可视化统计**：
  - 开始前一键点选近期项目标签或直接键入筛选；内置 7 天 / 30 天分项目堆叠柱状图与今日汇总。
- **中英双语自适应**：
  - 默认自动跟随 Obsidian 界面语言，也可在「设置 → Art Pomodoro」中手动切换。

---

## 安装方式

### 方式一：Obsidian 官方社区插件目录（已上线）
1. 打开 **[Obsidian Community · Art Pomodoro](https://community.obsidian.md/plugins/art-pomodoro)**，点击 **Add to Obsidian**（客户端兼容目录同步后也可在「第三方插件 → 浏览」直接搜索）。
2. 在 **设置 → 第三方插件** 中启用 **Art Pomodoro**。

### 方式二：通过 BRAT 安装测试
1. 安装社区插件 [BRAT](https://github.com/TfTHacker/obsidian42-brat)。
2. 在 **BRAT 设置 → Add Beta plugin** 中填入：
   `https://github.com/riliqueli/obsidian-art-pomodoro`
3. 启用 **Art Pomodoro**。

### 方式三：手动下载 Release 安装
1. 前往 [GitHub Releases](https://github.com/riliqueli/obsidian-art-pomodoro/releases) 下载最新版的 `main.js`、`manifest.json` 和 `styles.css`。
2. 放入你的笔记库目录：`<你的库>/.obsidian/plugins/art-pomodoro/`。
3. 重载 Obsidian 并在第三方插件中启用。

---

## 日志文件格式

每个完成的番茄自动追加一行纯文本 Markdown：

```markdown
- 2026-12-09 14:30 | 15分钟 | 画草图
- 2026-12-09 15:00 | 15分钟 | 写方案
```

你可以随时在 Obsidian 里手动修改项目名或删行，统计图会在文件变更后自动刷新。

---

## 兼容性与实现说明

- **桌面端与移动端兼容（`isDesktopOnly: false`）**：零 Node.js 原生模块依赖。每台设备的日志文件名采用仅存本机 `localStorage` 的随机设备标识（可在「设置 → Art Pomodoro → 本机设备标识」中自定义），避免泄漏操作系统主机名。
- **桌面端置顶悬浮窗**：悬浮窗的置顶、无边框拖拽与折叠功能依赖 Obsidian 桌面端内部 `window.electronWindow` 接口（已做完整运行时存在性守卫与降级提示，移动端自动隐藏）。

## 本地开发与构建

零第三方运行/构建依赖，仅需 Node.js 18+：

```bash
# 构建 main.js 并执行语法检查
npm run build

# 运行双语键完整性、日志解析、manifest 与 Obsidian 审核合规测试
npm test
```

## 更多开源工具（riliqueli）

- **[Skin Switcher（皮肤切换）](https://github.com/riliqueli/obsidian-skin-switcher)** — 6 套平面设计师打造的 Obsidian 艺术皮肤，内置 53 套配色、笔记转场、动态天气与互动小装置。
- **[RefBoard](https://github.com/riliqueli/refboard)** — 开源视觉参考图画板（PureRef 开源替代），支持桌面原图直接外拖进 PS/Blender 与基于 Cloudflare 免费层的平板 S Pen 云同步。
- **[DailyPress](https://github.com/riliqueli/dailypress)** — 自托管杂志感离线 PWA 阅读器，支持 SM-2 间隔重复与 Obsidian 字节级无损回写。
- **[AI Workspace Switcher](https://github.com/riliqueli/ai-workspace-switcher)** — 零依赖本地 AI 工作区切换器与 Cloudflare 免费层用量看板。

## 开源协议

[MIT](./LICENSE) © 2026 [riliqueli](https://github.com/riliqueli)
