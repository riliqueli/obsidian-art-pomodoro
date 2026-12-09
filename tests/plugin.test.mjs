import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { STRINGS, detectLocale, createTranslator } = require(path.join(root, 'src', 'i18n.js'));

test('i18n dictionaries have matching keys across en and zh & respect non-Chinese Obsidian locale', () => {
  const enKeys = Object.keys(STRINGS.en).sort();
  const zhKeys = Object.keys(STRINGS.zh).sort();
  assert.deepEqual(zhKeys, enKeys);
  const tEn = createTranslator(() => 'en');
  const tZh = createTranslator(() => 'zh');
  assert.equal(tEn('todaySummary', { count: 3, min: 45 }), 'Today: 3 · 45 min');
  assert.equal(tZh('todaySummary', { count: 3, min: 45 }), '今天 3 个番茄 · 45 分钟');
  assert.equal(detectLocale('en'), 'en');
  assert.equal(detectLocale('zh'), 'zh');

  // When Obsidian is explicitly set to French, auto must fall back to English even on a zh system
  const origWin = global.window;
  global.window = { localStorage: { getItem: (k) => (k === 'language' ? 'fr' : null) } };
  try {
    assert.equal(detectLocale('auto'), 'en');
  } finally {
    global.window = origWin;
  }
});

test('manifest.json and versions.json follow Obsidian community plugin rules', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
  const versions = JSON.parse(fs.readFileSync(path.join(root, 'versions.json'), 'utf8'));
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.match(manifest.id, /^[a-z0-9-]+$/);
  assert.ok(!manifest.id.includes('obsidian'));
  assert.ok(!manifest.id.endsWith('plugin'));
  assert.match(manifest.name, /^[\x20-\x7E]+$/);
  assert.ok(manifest.description.length <= 250);
  assert.ok(manifest.description.endsWith('.'));
  assert.equal(manifest.version, pkg.version);
  assert.equal(versions[manifest.version], manifest.minAppVersion);
});

test('source code passes Obsidian security, mobile safety, and privacy compliance checks', () => {
  const files = ['src/i18n.js', 'src/main.js', 'styles.css', 'main.js'].map((rel) => ({
    rel,
    content: fs.readFileSync(path.join(root, rel), 'utf8'),
  }));
  for (const { rel, content } of files) {
    assert.ok(!/\b(innerHTML|outerHTML|insertAdjacentHTML)\b/.test(content), `Forbidden raw HTML injection in ${rel}`);
    assert.ok(!/require\(['"]os['"]\)/.test(content), `Forbidden Node os module in cross-platform plugin (${rel})`);
    assert.ok(!/[A-Za-z]:\\Users\\|\/Users\/|\.backup-/.test(content), `Hardcoded local path or debug dir in ${rel}`);
  }
  const mainSrc = files.find((f) => f.rel === 'src/main.js').content;
  assert.ok(!/createEl\(['"]h[1-6]['"]/.test(mainSrc), 'Use Setting.setHeading() instead of raw headings');
});

test('log parser supports both English and Chinese Markdown entries', () => {
  const mainSrc = fs.readFileSync(path.join(root, 'src', 'main.js'), 'utf8');
  const match = mainSrc.match(/const LINE_RE = (\/.*\/);/);
  assert.ok(match, 'LINE_RE should be defined');
  const re = new RegExp(match[1].slice(1, -1));
  const enRow = re.exec('- 2026-12-09 14:30 | 25 min | UI Design');
  assert.ok(enRow);
  assert.equal(enRow[1], '2026-12-09');
  assert.equal(enRow[3], '25');
  assert.equal(enRow[4], 'UI Design');

  const zhRow = re.exec('- 2026-12-09 15:00 | 15分钟 | 线稿练习');
  assert.ok(zhRow);
  assert.equal(zhRow[3], '15');
  assert.equal(zhRow[4], '线稿练习');
});

test('built main.js handles write failure retry queue, immutable focusMin, root folder, and symmetric logPath', async () => {
  const Module = require('node:module');
  const origLoad = Module._load;
  const notices = [];
  const obsidianMock = {
    Plugin: class Plugin { constructor(app, manifest) { this.app = app; this.manifest = manifest; } },
    ItemView: class ItemView {},
    Modal: class Modal {},
    Notice: class Notice { constructor(msg) { notices.push(msg); } },
    Platform: { isDesktopApp: false, isIosApp: false, isAndroidApp: false, isMobile: false },
    PluginSettingTab: class PluginSettingTab {},
    Setting: class Setting {},
    normalizePath: (p) => String(p).replace(/\\/g, '/').replace(/^\/+|\/+$/g, '').replace(/\/+/g, '/'),
    TFile: class TFile { constructor(p, name, ext) { this.path = p; this.name = name; this.extension = ext; } },
  };
  Module._load = function (req) {
    if (req === 'obsidian') return obsidianMock;
    return origLoad.apply(this, arguments);
  };
  const origWin = global.window;
  const origDoc = global.document;
  global.window = {
    localStorage: { getItem: () => null, setItem: () => {} },
    setTimeout: () => 0,
    clearTimeout: () => {},
  };
  global.document = { body: { classList: { contains: () => false } } };

  try {
    const bundlePath = path.join(root, 'main.js');
    delete require.cache[bundlePath];
    const ArtPomodoro = require(bundlePath);
    const existingFiles = new Map();
    let failWrites = true;
    const written = [];
    const mockApp = {
      vault: {
        getName: () => 'TestVault',
        getAbstractFileByPath: (p) => existingFiles.get(p) || null,
        createFolder: async () => {},
        create: async (p, content) => {
          if (failWrites) throw new Error('Disk read-only');
          written.push({ p, content });
          const f = new obsidianMock.TFile(p, path.basename(p), 'md');
          existingFiles.set(p, f);
        },
        process: async (f, fn) => {
          if (failWrites) throw new Error('Disk read-only');
          written.push({ p: f.path, content: fn('') });
        },
        getFiles: () => [...existingFiles.values()],
      },
      workspace: { getLeavesOfType: () => [] },
    };

    const plugin = new ArtPomodoro(mockApp, { version: '1.0.0' });
    plugin.settings = { folder: '/', focusMin: 15, breakMin: 5, sound: false, volume: 0.5, systemNotify: false, language: 'en' };
    plugin.t = createTranslator(() => plugin.settings.language);
    plugin.device = 'desktop-test';
    plugin.records = [];
    plugin.chime = { unlock: () => {}, play: () => {}, close: () => {} };
    plugin.state = { phase: 'idle', endAt: 0, remain: 0, paused: false, project: 'Sketch', duration: 0, startedAt: 0, focusMin: 0, pendingRecords: [] };
    plugin.statusEl = null;

    // Root folder "/" must match root-level logs and ignore nested logs
    assert.equal(plugin.isLog(new obsidianMock.TFile('Pomodoro-desktop-test.md', 'Pomodoro-desktop-test.md', 'md')), true);
    assert.equal(plugin.isLog(new obsidianMock.TFile('sub/Pomodoro-desktop-test.md', 'Pomodoro-desktop-test.md', 'md')), false);

    // Start a 15-min focus session, then change settings.focusMin to 30 mid-session
    plugin.startFocus();
    plugin.settings.focusMin = 30;
    plugin.state.endAt = Date.now() - 1000;

    // P0: Write fails -> must queue pendingRecord with original 15 min, NOT claim logged
    let announced = null;
    plugin.announce = (ev, ok) => { announced = { ev, ok }; };
    await plugin.catchUp(false);
    assert.equal(announced.ev, 'focusDone');
    assert.equal(announced.ok, false);
    assert.equal(plugin.state.pendingRecords.length, 1);
    assert.equal(plugin.state.pendingRecords[0].min, 15);
    const failOpts = plugin.buildNoticeOpts('focusDone', false);
    assert.match(failOpts.body, /failed/i);

    // Retry once disk is writable -> pending record flushes cleanly
    failWrites = false;
    const flushed = await plugin.flushPendingRecords(true);
    assert.equal(flushed, true);
    assert.equal(plugin.state.pendingRecords.length, 0);
    assert.equal(written.length, 1);
    assert.match(written[0].content, /\| 15 min \| Sketch/);

    // Symmetric logPath: switching to zh must reuse existing Pomodoro-desktop-test.md instead of splitting logs
    plugin.settings.language = 'zh';
    assert.equal(plugin.logPath(), 'Pomodoro-desktop-test.md');
  } finally {
    Module._load = origLoad;
    global.window = origWin;
    global.document = origDoc;
  }
});
