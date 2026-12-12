# Art Pomodoro for Obsidian

**English** | [简体中文](./README.zh-CN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Obsidian](https://img.shields.io/badge/Obsidian-1.4.0%2B-7c3aed.svg)](https://obsidian.md)
[![Dependencies](https://img.shields.io/badge/Runtime%20Dependencies-0-16a34a.svg)](#development)

**Art Pomodoro** is a zero-dependency Obsidian Pomodoro focus timer featuring **synthesized Web Audio chimes**, an **always-on-top floating pop-out window**, **per-device Markdown logs & merged visual charts**, and **automatic visual adaptation** for all 6 skins of **[Skin Switcher](https://github.com/riliqueli/obsidian-skin-switcher)** (while also looking great standalone on any Obsidian theme).

![Art Pomodoro Auto-Adapting Across All Six Light Skins](https://raw.githubusercontent.com/riliqueli/obsidian-art-pomodoro/main/docs/demos/05-art-pomodoro-light-sync.gif)

---

## Key Features

- **Skin-Adaptive Geometry & Sound:**
  - Automatically detects active **Skin Switcher** skins and switches both its progress graphic (`Ring` / `Astrolabe Dial` / `Enso Brush Circle` / `Graphic Bar` / `Pixel Blocks`) and its synthesized Web Audio completion chime (sine bell, 8-bit chiptune, resonant temple bowl, harmonic chord).
  - Works completely standalone with any Obsidian theme — no external audio files required.
- **Always-On-Top Floating Window (Desktop):**
  - Open a compact, draggable, collapsible floating timer window that stays visible above drawing apps, browsers, or IDEs even when Obsidian is minimized.
  - Project prompts and break completion notices render directly inside the floating window so they never get hidden behind other apps.
- **Per-Device Multi-Device Markdown Logs:**
  - Active countdown state stays local per device (`localStorage`) so syncing doesn't fight over live timer state.
  - Completed sessions are appended to plain Markdown files (`<folder>/Pomodoro-<device>.md`), one file per device label to minimize sync conflicts; the built-in 7-day and 30-day stacked bar chart merges logs from all your synced devices automatically.
- **Quick Project Tagging & History Chips:**
  - Prompts for your current task on start with one-click recent project chips and instant filtering.
- **Bilingual UI (English & 简体中文):**
  - Automatically follows your Obsidian language setting, with a manual selector in **Settings -> Art Pomodoro**. Seamlessly parses both English (`min`) and Chinese (`分钟`) log lines.

---

## Installation

### Option 1: Obsidian Community Directory *(Live)*
1. Open **[Art Pomodoro on Obsidian Community](https://community.obsidian.md/plugins/art-pomodoro)** and click **Add to Obsidian** (or install inside Obsidian once your client directory syncs).
2. Enable **Art Pomodoro** in **Settings -> Community plugins**.

### Option 2: BRAT (Beta Reviewers Auto-update Tester)
1. Install the [BRAT](https://github.com/TfTHacker/obsidian42-brat) community plugin.
2. Open **Settings -> BRAT -> Add Beta plugin** and paste:
   `https://github.com/riliqueli/obsidian-art-pomodoro`
3. Enable **Art Pomodoro** in **Settings -> Community plugins**.

### Option 3: Manual Installation
1. Download `main.js`, `manifest.json`, and `styles.css` from the latest [GitHub Release](https://github.com/riliqueli/obsidian-art-pomodoro/releases).
2. Place them in `<your-vault>/.obsidian/plugins/art-pomodoro/`.
3. Reload Obsidian and enable **Art Pomodoro** in **Settings -> Community plugins**.

---

## Markdown Log Format

Each completed focus session appends a clean human-readable line to `<Log Folder>/Pomodoro-<DeviceName>.md`:

```markdown
- 2026-12-09 14:30 | 25 min | Sketching
- 2026-12-09 15:05 | 25 min | Writing
```

You can freely edit project names or delete lines in Obsidian — the statistics chart updates automatically when log files change.

---

## Compatibility & Implementation Notes

- **Mobile & Desktop Support (`isDesktopOnly: false`):** Uses zero Node.js builtins. Per-device log filenames use a locally generated device ID stored in `localStorage` (customizable in **Settings -> Art Pomodoro -> Device label**) rather than exposing your OS hostname.
- **Desktop Floating Window:** Always-on-top pinning, drag-to-move, and collapse behavior in the pop-out floating window use Obsidian desktop's internal `window.electronWindow` handle with feature guards and graceful fallback when unavailable (hidden automatically on mobile).

## Development

Zero third-party runtime or build dependencies — only Node.js 18+ is required:

```bash
# Bundle src/i18n.js + src/main.js -> main.js and verify syntax
npm run build

# Run i18n parity, log parser, manifest, and Obsidian compliance checks
npm test
```

## More Open-Source Tools by riliqueli

- **[Skin Switcher](https://github.com/riliqueli/obsidian-skin-switcher)** — 6 graphic-designer-crafted Obsidian UI skins with 53 palettes, View Transitions, weather FX, and interactive widgets.
- **[RefBoard](https://github.com/riliqueli/refboard)** — Open-source visual reference board (PureRef alternative) with native desktop drag-out and free self-hosted Cloudflare cloud sync for tablet S Pen sketching.
- **[DailyPress](https://github.com/riliqueli/dailypress)** — Self-hosted editorial PWA reader with SM-2 spaced repetition and byte-faithful Obsidian writeback.
- **[AI Workspace Switcher](https://github.com/riliqueli/ai-workspace-switcher)** — Zero-dependency local AI CLI workspace switcher & Cloudflare Free-Tier quota monitor.

## License

[MIT](./LICENSE) © 2026 [riliqueli](https://github.com/riliqueli)
