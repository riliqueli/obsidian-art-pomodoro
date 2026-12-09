'use strict';
/*
 * Art Pomodoro (art-pomodoro)
 * Focus timer with Web Audio synthesized chimes, floating always-on-top pop-out
 * window, multi-device Markdown logs, and adaptive styling for Skin Switcher.
 *
 * Multi-device design:
 *   - Active timer state stays in localStorage per device (avoids cloud sync conflicts).
 *   - Completed sessions append to `<folder>/Pomodoro-<device>.md` (or `番茄记录-<device>.md`),
 *     one file per device; statistics merge all device log files automatically.
 */
const {
  Plugin,
  ItemView,
  Modal,
  Notice,
  Platform,
  PluginSettingTab,
  Setting,
  normalizePath,
  TFile,
} = require('obsidian');
const { detectLocale, createTranslator } = require('./i18n');

const VIEW_TYPE = 'art-pomodoro-view';
const FLOAT_TYPE = 'art-pomodoro-float';
const BAR_H = 34;

const SKINS = ['glass', 'hype', 'swiss', 'kanso', 'noise', 'aether'];
const SKIN_KEY = {
  glass: 'skinGlass',
  hype: 'skinHype',
  swiss: 'skinSwiss',
  kanso: 'skinKanso',
  noise: 'skinNoise',
  aether: 'skinAether',
  none: 'skinNone',
};

/* Progress visualization style matched to each skin */
const SHAPE = {
  glass: 'ring',
  aether: 'dial',
  kanso: 'enso',
  hype: 'bar',
  swiss: 'bar',
  noise: 'blocks',
  none: 'ring',
};

const DEFAULTS = {
  folder: 'Pomodoro',
  focusMin: 15,
  breakMin: 5,
  sound: true,
  volume: 0.6,
  systemNotify: true,
  openIn: 'window',
  language: 'auto',
};

/* Supports both English ("min") and Chinese ("分钟") log formats seamlessly */
const LINE_RE = /^- (\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}) \| (\d+)\s*(?:min|分钟) \| (.*)$/;

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const fmt = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
};
const cleanProject = (p) => (p || '').replace(/[|\r\n]+/g, ' ').trim();
const cleanDevice = (d) => (d || '').replace(/[\\/:*?"<>|\s]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32);

function currentSkin() {
  const b = document.body;
  return SKINS.find((s) => b.classList.contains('skin-' + s)) || 'none';
}

function defaultDeviceId() {
  const prefix = Platform.isIosApp ? 'ios' : Platform.isAndroidApp ? 'android' : 'desktop';
  const rand = Math.random().toString(36).slice(2, 6);
  return `${prefix}-${rand}`;
}

function loadDeviceId(storageKey) {
  try {
    const saved = window.localStorage.getItem(storageKey);
    const clean = cleanDevice(saved);
    if (clean) return clean;
  } catch (e) { /* ignore */ }
  const id = defaultDeviceId();
  try { window.localStorage.setItem(storageKey, id); } catch (e) { /* ignore */ }
  return id;
}

/* ====================== Web Audio Chime Synthesizer ====================== */
const TONES = {
  glass: { wave: 'sine', done: [880, 1318.5, 1760], next: [1318.5, 880], gap: 0.16, len: 0.9, gain: 0.5 },
  hype: { wave: 'square', done: [659.3, 880, 1046.5, 1318.5], next: [1046.5, 784], gap: 0.09, len: 0.22, gain: 0.16 },
  swiss: { wave: 'triangle', done: [1046.5, 1046.5, 1568], next: [1568, 1046.5], gap: 0.2, len: 0.18, gain: 0.45 },
  kanso: { wave: 'sine', done: [523.3, 784], next: [392], gap: 0.55, len: 2.4, gain: 0.5, bell: true },
  noise: { wave: 'square', done: [523.3, 659.3, 784, 1046.5, 784, 1046.5], next: [784, 659.3, 523.3], gap: 0.075, len: 0.1, gain: 0.14 },
  aether: { wave: 'triangle', done: [523.3, 659.3, 784, 1046.5], next: [784, 523.3], gap: 0.12, len: 1.8, gain: 0.32, chord: true },
  none: { wave: 'sine', done: [880, 1174.7], next: [1174.7, 880], gap: 0.18, len: 0.6, gain: 0.45 },
};

class Chime {
  constructor() {
    this.ctx = null;
  }
  close() {
    if (this.ctx) {
      try { this.ctx.close(); } catch (e) { /* ignore */ }
      this.ctx = null;
    }
  }
  unlock() {
    try {
      if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch (e) { /* Audio device unavailable */ }
  }
  play(skin, kind, volume) {
    this.unlock();
    const ctx = this.ctx;
    if (!ctx) return;
    const t = TONES[skin] || TONES.none;
    const notes = t[kind] || t.done;
    const master = ctx.createGain();
    master.gain.value = Math.max(0, Math.min(1, volume)) * t.gain;
    master.connect(ctx.destination);
    const t0 = ctx.currentTime + 0.03;
    notes.forEach((f, i) => {
      const start = t.chord ? t0 + i * t.gap * 0.5 : t0 + i * t.gap;
      const partials = t.bell ? [[1, 1], [2.76, 0.35], [5.4, 0.12]] : [[1, 1]];
      partials.forEach(([mult, amp]) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = t.wave;
        o.frequency.value = f * mult;
        g.gain.setValueAtTime(0.0001, start);
        g.gain.exponentialRampToValueAtTime(amp, start + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, start + t.len / (t.bell ? mult : 1));
        o.connect(g);
        g.connect(master);
        o.start(start);
        o.stop(start + t.len + 0.05);
      });
    });
  }
}

/* ====================== Completion Modal ====================== */
class PomoModal extends Modal {
  constructor(app, opts) {
    super(app);
    this.opts = opts;
  }
  onOpen() {
    const { title, body, buttons, kind } = this.opts;
    const skin = currentSkin();
    this.modalEl.addClass('apomo-modal', 'apomo-skin-' + skin, 'apomo-kind-' + kind);
    const c = this.contentEl;
    c.empty();
    c.createDiv({ cls: 'apomo-modal-mark', text: kind === 'done' ? '✓' : '→' });
    c.createDiv({ cls: 'apomo-modal-title', text: title });
    if (body) c.createDiv({ cls: 'apomo-modal-body', text: body });
    const row = c.createDiv({ cls: 'apomo-modal-buttons' });
    buttons.forEach((b, i) => {
      const el = row.createEl('button', {
        text: b.text,
        cls: i === 0 ? 'mod-cta apomo-btn apomo-btn-main' : 'apomo-btn',
      });
      el.addEventListener('click', () => {
        this.close();
        if (b.run) b.run();
      });
    });
  }
  onClose() {
    this.contentEl.empty();
  }
}

/* ====================== Project Picker Modal ====================== */
class ProjectModal extends Modal {
  constructor(app, plugin, start) {
    super(app);
    this.plugin = plugin;
    this.start = start;
  }
  onOpen() {
    const p = this.plugin;
    const t = p.t;
    const skin = currentSkin();
    this.modalEl.addClass('apomo-modal', 'apomo-ask', 'apomo-skin-' + skin, 'apomo-kind-ask');
    const c = this.contentEl;
    c.empty();
    c.createDiv({ cls: 'apomo-modal-title', text: this.start ? t('askTitleStart') : t('askTitleEdit') });
    if (this.start) {
      c.createDiv({ cls: 'apomo-modal-body', text: t('askBodyStart', { min: p.settings.focusMin }) });
    }
    const input = c.createEl('input', {
      cls: 'apomo-input apomo-ask-input',
      attr: { type: 'text', placeholder: t('askPlaceholder'), spellcheck: 'false' },
    });
    input.value = p.state.project || '';
    const go = (name) => {
      this.done = true;
      p.setProject(name);
      this.close();
      if (this.start) p.startFocus();
      else p.changed();
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        go(input.value);
      }
    });
    const recent = p.recentProjects();
    if (recent.length) {
      const chips = c.createDiv({ cls: 'apomo-chips' });
      recent.slice(0, 8).forEach((name) => {
        const chip = chips.createEl('button', {
          cls: 'apomo-chip' + (name === p.state.project ? ' is-last' : ''),
          text: name,
        });
        chip.addEventListener('click', () => go(name));
      });
      input.addEventListener('input', () => {
        const q = input.value.trim().toLowerCase();
        chips.querySelectorAll('.apomo-chip').forEach((el) => {
          el.toggleClass('is-hidden', !!q && !el.textContent.toLowerCase().includes(q));
        });
      });
    }
    const row = c.createDiv({ cls: 'apomo-modal-buttons' });
    const ok = row.createEl('button', {
      cls: 'mod-cta apomo-btn apomo-btn-main',
      text: this.start ? t('btnStart') : t('btnSave'),
    });
    ok.addEventListener('click', () => go(input.value));
    const cancel = row.createEl('button', { cls: 'apomo-btn', text: t('btnCancel') });
    cancel.addEventListener('click', () => this.close());
    window.setTimeout(() => {
      input.focus();
      input.select();
    }, 30);
  }
  onClose() {
    this.contentEl.empty();
  }
}

/* ====================== Main Timer View ====================== */
class PomoView extends ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.range = 7;
  }
  getViewType() { return VIEW_TYPE; }
  getDisplayText() { return this.plugin.t('pluginName'); }
  getIcon() { return 'timer'; }

  async onOpen() {
    this.contentEl.addClass('apomo-view');
    this.render();
    await this.plugin.loadStats();
    this.renderStats();
  }

  render() {
    const p = this.plugin;
    const t = p.t;
    const st = p.state;
    const skin = currentSkin();
    this.skin = skin;
    const root = this.contentEl;
    root.empty();
    root.className = 'view-content apomo-view apomo-skin-' + skin + ' apomo-phase-' + st.phase + (st.paused ? ' is-paused' : '');

    const layout = root.createDiv({ cls: 'apomo-layout' });
    const main = layout.createDiv({ cls: 'apomo-main' });
    const top = main.createDiv({ cls: 'apomo-top' });
    top.createDiv({ cls: 'apomo-label', text: p.phaseLabel() });
    top.createDiv({ cls: 'apomo-skin-name', text: t(SKIN_KEY[skin] || 'skinNone') });

    const face = main.createDiv({ cls: 'apomo-face apomo-shape-' + SHAPE[skin] });
    this.buildProgress(face, SHAPE[skin]);
    this.timeEl = face.createDiv({ cls: 'apomo-time', text: fmt(p.remaining()) });

    const proj = main.createDiv({ cls: 'apomo-project' });
    proj.createDiv({
      cls: 'apomo-project-label',
      text: st.phase === 'idle' ? t('labelPrevProject') : t('labelCurrentProject'),
    });
    const nameBtn = proj.createEl('button', {
      cls: 'apomo-project-name' + (st.project ? '' : ' is-empty'),
      text: st.project || (st.phase === 'idle' ? t('placeholderBeforeStart') : t('noProject')),
      attr: { 'aria-label': t('ariaEditProject') },
    });
    nameBtn.addEventListener('click', () => p.askProject(false));

    const btns = main.createDiv({ cls: 'apomo-buttons' });
    const add = (text, run, isMain) => {
      const b = btns.createEl('button', { text, cls: 'apomo-btn' + (isMain ? ' apomo-btn-main mod-cta' : '') });
      b.addEventListener('click', () => {
        p.chime.unlock();
        run();
      });
    };
    if (st.phase === 'idle') {
      add(t('btnStartFocus'), () => p.askProject(true), true);
    } else if (st.phase === 'focus') {
      if (st.paused) add(t('btnResume'), () => p.resume(), true);
      else add(t('btnPause'), () => p.pause(), true);
      add(t('btnAbandon'), () => p.abandon());
    } else if (st.phase === 'break') {
      if (st.paused) add(t('btnResume'), () => p.resume(), true);
      else add(t('btnPause'), () => p.pause(), true);
      add(t('btnSkipBreak'), () => p.skipBreak());
    }

    this.statsEl = layout.createDiv({ cls: 'apomo-stats' });
    this.renderStats();
    this.tick();
  }

  buildProgress(face, shape) {
    const NS = 'http://www.w3.org/2000/svg';
    const doc = face.ownerDocument;
    this.progress = null;
    if (shape === 'ring' || shape === 'dial' || shape === 'enso') {
      const svg = doc.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 200 200');
      svg.setAttribute('class', 'apomo-svg');
      const R = 84;
      const C = 2 * Math.PI * R;
      if (shape === 'dial') {
        for (let i = 0; i < 60; i++) {
          const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
          const big = i % 5 === 0;
          const r1 = big ? 70 : 74;
          const l = doc.createElementNS(NS, 'line');
          l.setAttribute('x1', 100 + Math.cos(a) * r1);
          l.setAttribute('y1', 100 + Math.sin(a) * r1);
          l.setAttribute('x2', 100 + Math.cos(a) * 78);
          l.setAttribute('y2', 100 + Math.sin(a) * 78);
          l.setAttribute('class', big ? 'apomo-tick is-big' : 'apomo-tick');
          svg.appendChild(l);
        }
        const inner = doc.createElementNS(NS, 'circle');
        inner.setAttribute('cx', 100);
        inner.setAttribute('cy', 100);
        inner.setAttribute('r', 62);
        inner.setAttribute('class', 'apomo-inner');
        svg.appendChild(inner);
      }
      const track = doc.createElementNS(NS, 'circle');
      track.setAttribute('cx', 100);
      track.setAttribute('cy', 100);
      track.setAttribute('r', R);
      track.setAttribute('class', 'apomo-track');
      svg.appendChild(track);
      const arc = doc.createElementNS(NS, 'circle');
      arc.setAttribute('cx', 100);
      arc.setAttribute('cy', 100);
      arc.setAttribute('r', R);
      arc.setAttribute('class', 'apomo-arc');
      arc.setAttribute('stroke-dasharray', String(C));
      arc.setAttribute('transform', shape === 'enso' ? 'rotate(-70 100 100)' : 'rotate(-90 100 100)');
      svg.appendChild(arc);
      let hand = null;
      if (shape === 'dial') {
        hand = doc.createElementNS(NS, 'line');
        hand.setAttribute('x1', 100);
        hand.setAttribute('y1', 100);
        hand.setAttribute('x2', 100);
        hand.setAttribute('y2', 40);
        hand.setAttribute('class', 'apomo-hand');
        svg.appendChild(hand);
      }
      face.appendChild(svg);
      this.progress = (f) => {
        const left = shape === 'enso' ? 0.92 * (1 - f) + 0.0001 : 1 - f;
        arc.setAttribute('stroke-dashoffset', String(C * (1 - left)));
        if (hand) hand.setAttribute('transform', `rotate(${f * 360} 100 100)`);
      };
    } else if (shape === 'bar') {
      const bar = face.createDiv({ cls: 'apomo-bar' });
      const fill = bar.createDiv({ cls: 'apomo-bar-fill' });
      this.progress = (f) => {
        fill.style.transform = `scaleX(${1 - f})`;
      };
    } else if (shape === 'blocks') {
      const wrap = face.createDiv({ cls: 'apomo-blocks' });
      const n = 15;
      const cells = [];
      for (let i = 0; i < n; i++) cells.push(wrap.createDiv({ cls: 'apomo-block' }));
      this.progress = (f) => {
        const on = Math.ceil((1 - f) * n - 1e-6);
        cells.forEach((c, i) => c.toggleClass('is-on', i < on));
      };
    }
  }

  tick() {
    const p = this.plugin;
    if (currentSkin() !== this.skin) return this.render();
    if (this.timeEl) this.timeEl.setText(fmt(p.remaining()));
    if (this.progress) this.progress(p.fraction());
  }

  renderStats() {
    const el = this.statsEl;
    if (!el) return;
    el.empty();
    const p = this.plugin;
    const t = p.t;
    const recs = p.records || [];
    const today = ymd(new Date());
    const todays = recs.filter((r) => r.date === today);
    const head = el.createDiv({ cls: 'apomo-stats-head' });
    head.createDiv({
      cls: 'apomo-today',
      text: t('todaySummary', { count: todays.length, min: todays.reduce((s, r) => s + r.min, 0) }),
    });
    const tabs = head.createDiv({ cls: 'apomo-tabs' });
    [7, 30].forEach((n) => {
      const tab = tabs.createEl('button', {
        text: t('rangeDays', { days: n }),
        cls: 'apomo-tab' + (this.range === n ? ' is-active' : ''),
      });
      tab.addEventListener('click', () => {
        this.range = n;
        this.renderStats();
      });
    });

    const days = [];
    const d0 = new Date();
    d0.setHours(12, 0, 0, 0);
    for (let i = this.range - 1; i >= 0; i--) {
      const d = new Date(d0.getTime() - i * 86400000);
      days.push(ymd(d));
    }
    const inRange = recs.filter((r) => r.date >= days[0] && r.date <= days[days.length - 1]);
    const totals = new Map();
    const counts = new Map();
    inRange.forEach((r) => {
      totals.set(r.project, (totals.get(r.project) || 0) + r.min);
      counts.set(r.project, (counts.get(r.project) || 0) + 1);
    });
    const ranked = [...totals.entries()].sort((a, b) => b[1] - a[1]);
    const colorOf = new Map();
    ranked.forEach(([name], i) => colorOf.set(name, Math.min(i, 5)));
    const per = days.map((day) => {
      const m = new Map();
      inRange.filter((r) => r.date === day).forEach((r) => {
        const k = colorOf.get(r.project);
        m.set(k, (m.get(k) || 0) + r.min);
      });
      return m;
    });
    const maxDay = Math.max(15, ...per.map((m) => [...m.values()].reduce((s, v) => s + v, 0)));

    const NS = 'http://www.w3.org/2000/svg';
    const doc = el.ownerDocument;
    const W = 300;
    const H = 150;
    const padB = 18;
    const padT = 8;
    const svg = doc.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('class', 'apomo-chart');
    const slot = W / days.length;
    const bw = Math.max(3, slot * (this.range === 7 ? 0.56 : 0.66));
    const base = H - padB;
    const scale = (base - padT) / maxDay;
    const rule = doc.createElementNS(NS, 'line');
    rule.setAttribute('x1', 0);
    rule.setAttribute('x2', W);
    rule.setAttribute('y1', base);
    rule.setAttribute('y2', base);
    rule.setAttribute('class', 'apomo-axis');
    svg.appendChild(rule);
    const weekdays = t('weekdays');
    days.forEach((day, i) => {
      const x = i * slot + (slot - bw) / 2;
      let y = base;
      const m = per[i];
      [...m.keys()].sort((a, b) => a - b).forEach((k) => {
        const h = m.get(k) * scale;
        y -= h;
        const r = doc.createElementNS(NS, 'rect');
        r.setAttribute('x', x.toFixed(1));
        r.setAttribute('y', y.toFixed(1));
        r.setAttribute('width', bw.toFixed(1));
        r.setAttribute('height', Math.max(0, h - 1).toFixed(1));
        r.setAttribute('class', 'apomo-seg apomo-c' + k);
        const tt = doc.createElementNS(NS, 'title');
        tt.textContent = t('chartTooltip', { day, min: m.get(k) });
        r.appendChild(tt);
        svg.appendChild(r);
      });
      const showLabel = this.range === 7 || i % 5 === 4 || i === days.length - 1;
      if (showLabel) {
        const txt = doc.createElementNS(NS, 'text');
        txt.setAttribute('x', (i * slot + slot / 2).toFixed(1));
        txt.setAttribute('y', H - 4);
        txt.setAttribute('class', 'apomo-day' + (day === today ? ' is-today' : ''));
        txt.textContent = this.range === 7
          ? weekdays[new Date(day + 'T12:00').getDay()]
          : String(Number(day.slice(8)));
        svg.appendChild(txt);
      }
    });
    el.appendChild(svg);

    const legend = el.createDiv({ cls: 'apomo-legend' });
    if (!ranked.length) {
      legend.createDiv({ cls: 'apomo-empty', text: t('emptyStats') });
      return;
    }
    const merged = ranked.slice(0, 5).map(([name, min]) => [name, min, counts.get(name)]);
    const restList = ranked.slice(5);
    if (restList.length) {
      merged.push([
        t('otherCategory'),
        restList.reduce((s, [, v]) => s + v, 0),
        restList.reduce((s, [n]) => s + counts.get(n), 0),
      ]);
    }
    const all = ranked.reduce((s, [, v]) => s + v, 0);
    merged.forEach(([name, min, cnt], i) => {
      const row = legend.createDiv({ cls: 'apomo-legend-row' });
      row.createSpan({ cls: 'apomo-swatch apomo-c' + i });
      row.createSpan({ cls: 'apomo-legend-name', text: name });
      row.createSpan({ cls: 'apomo-legend-val', text: t('legendVal', { count: cnt, min }) });
      const bar = row.createDiv({ cls: 'apomo-legend-bar' });
      const fill = bar.createDiv({ cls: 'apomo-legend-fill apomo-c' + i });
      fill.style.transform = `scaleX(${(min / all).toFixed(3)})`;
    });
  }
}

/* ====================== Floating Always-On-Top Window ====================== */
class FloatView extends PomoView {
  constructor(leaf, plugin) {
    super(leaf, plugin);
    this.asking = false;
    this.notice = null;
    this.collapsed = !!plugin.loadLocal('floatCollapsed');
  }
  getViewType() { return FLOAT_TYPE; }
  getDisplayText() { return this.plugin.t('floatTitle'); }
  getIcon() { return 'picture-in-picture-2'; }

  async onOpen() {
    this.boundsTick = 0;
    this.tries = 0;
    this.win = null;
    this.ew = null;
    this.setupTimer = 0;
    this.pinTimer = 0;
    this.blurTimer = 0;
    this.render();
    this.attach();
    this.attachTimer = window.setInterval(() => this.attach(), 500);
  }
  async onClose() {
    window.clearInterval(this.attachTimer);
    this.saveBounds();
    this.detachWin();
  }

  inPopout() {
    return !!this.win && this.win !== window;
  }

  bindDrag(bar) {
    let start = null;
    let raf = 0;
    let next = null;
    bar.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('button') || !this.ew) return;
      try {
        const b = this.ew.getBounds();
        start = { sx: e.screenX, sy: e.screenY, x: b.x, y: b.y, w: b.width, h: b.height };
        bar.setPointerCapture(e.pointerId);
        bar.addClass('is-dragging');
      } catch (err) {
        start = null;
      }
    });
    bar.addEventListener('pointermove', (e) => {
      if (!start) return;
      next = [Math.round(start.x + e.screenX - start.sx), Math.round(start.y + e.screenY - start.sy)];
      if (raf) return;
      raf = this.win.requestAnimationFrame(() => {
        raf = 0;
        try {
          if (next && this.ew && start) {
            this.ew.setBounds({ x: next[0], y: next[1], width: start.w, height: start.h });
          }
        } catch (err) { /* ignore */ }
      });
    });
    const end = (e) => {
      if (!start) return;
      start = null;
      bar.removeClass('is-dragging');
      try { bar.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      this.saveBounds();
    };
    bar.addEventListener('pointerup', end);
    bar.addEventListener('pointercancel', end);
  }

  attach() {
    const doc = this.containerEl.ownerDocument;
    const win = doc.defaultView;
    if (document.body.hasClass('apomo-float-window')) document.body.removeClass('apomo-float-window');
    if (!win || win === this.win) return;
    this.detachWin();
    if (win === window) return;
    this.win = win;
    this.tries = 0;
    doc.body.addClass('apomo-float-window');
    this.secTimer = win.setInterval(() => {
      this.plugin.onSecond();
      this.boundsTick++;
      if (this.boundsTick % 3 === 0) this.saveBounds();
      if (this.boundsTick % 5 === 0) this.checkPin();
    }, 1000);
    this.onBlur = () => {
      if (this.blurTimer) win.clearTimeout(this.blurTimer);
      this.blurTimer = win.setTimeout(() => {
        this.blurTimer = 0;
        if (this.win === win) this.pin(true);
      }, 60);
    };
    win.addEventListener('blur', this.onBlur);
    this.setupWindow();
    this.render();
  }

  detachWin() {
    const win = this.win;
    if (win) {
      try {
        win.clearInterval(this.secTimer);
        if (this.setupTimer) win.clearTimeout(this.setupTimer);
        if (this.pinTimer) win.clearTimeout(this.pinTimer);
        if (this.blurTimer) win.clearTimeout(this.blurTimer);
        win.removeEventListener('blur', this.onBlur);
        if (win !== window) win.document.body.removeClass('apomo-float-window');
      } catch (e) { /* Window already closed */ }
    }
    this.setupTimer = 0;
    this.pinTimer = 0;
    this.blurTimer = 0;
    this.win = null;
    this.ew = null;
    this.materialReset = false;
  }

  pin(hard) {
    const ew = this.ew;
    if (!ew) return;
    try {
      if (hard) ew.setAlwaysOnTop(false);
      ew.setAlwaysOnTop(true, 'screen-saver');
      if (hard && ew.moveTop) ew.moveTop();
    } catch (e) { /* ignore */ }
  }

  checkPin() {
    if (!this.ew) return;
    try {
      if (!this.ew.isAlwaysOnTop()) this.pin(true);
    } catch (e) { /* Window closed */ }
  }

  setupWindow() {
    this.setupTimer = 0;
    this.tries++;
    if (!this.inPopout()) return;
    const win = this.win;
    const ew = win.electronWindow;
    if (!ew) {
      if (this.tries < 20) {
        this.setupTimer = win.setTimeout(() => this.setupWindow(), 250);
      } else {
        try { win.document.body.removeClass('apomo-float-window'); } catch (e) { /* ignore */ }
        new Notice(this.plugin.t('noticeFloatUnavailable'));
      }
      return;
    }
    this.ew = ew;
    let visible = true;
    try { visible = ew.isVisible(); } catch (e) { /* ignore */ }
    if (!visible && this.tries < 20) {
      this.setupTimer = win.setTimeout(() => this.setupWindow(), 250);
      return;
    }
    const safe = (fn) => { try { fn(); } catch (e) { /* ignore */ } };
    safe(() => { if (ew.isMaximized()) ew.unmaximize(); });
    this.pin(false);
    safe(() => { if (ew.getParentWindow && ew.getParentWindow()) ew.setParentWindow(null); });
    this.applyMaterial();
    safe(() => ew.setMinimumSize(180, BAR_H));
    const b = this.plugin.loadLocal('floatBounds');
    if (b && b.width && b.height) {
      safe(() => ew.setBounds({ x: b.x, y: b.y, width: b.width, height: this.collapsed ? BAR_H : b.height }));
    } else if (this.collapsed) {
      safe(() => ew.setSize(260, BAR_H));
    }
    if (this.pinTimer) win.clearTimeout(this.pinTimer);
    this.pinTimer = win.setTimeout(() => {
      this.pinTimer = 0;
      if (this.win === win) this.pin(true);
    }, 400);
  }

  applyMaterial() {
    const ew = this.ew;
    if (!ew || !this.inPopout() || this.materialReset) return;
    this.materialReset = true;
    const safe = (fn) => { try { fn(); } catch (e) { /* ignore */ } };
    safe(() => { if (typeof ew.setBackgroundMaterial === 'function') ew.setBackgroundMaterial('none'); });
    safe(() => { if (this.win.document.body.hasClass('mod-macos')) ew.setVibrancy(null); });
    safe(() => {
      const bg = this.win.getComputedStyle(this.win.document.body).getPropertyValue('--background-primary').trim();
      ew.setBackgroundColor(/^#[0-9a-f]{6}$/i.test(bg) ? bg : '#ffffff');
    });
    safe(() => ew.setOpacity(1));
    safe(() => ew.setContentProtection(false));
    this.win.document.body.removeClass('apomo-float-blur');
  }

  saveBounds() {
    if (!this.ew) return;
    try {
      const b = this.ew.getBounds();
      if (!b) return;
      const old = this.plugin.loadLocal('floatBounds') || {};
      const next = { x: b.x, y: b.y, width: b.width, height: this.collapsed ? (old.height || 300) : b.height };
      if (JSON.stringify(next) !== JSON.stringify(old)) this.plugin.saveLocal('floatBounds', next);
    } catch (e) { /* Window closed */ }
  }

  toggleCollapse() {
    this.saveBounds();
    this.collapsed = !this.collapsed;
    this.plugin.saveLocal('floatCollapsed', this.collapsed);
    if (this.ew) {
      try {
        const b = this.ew.getBounds();
        const h = (this.plugin.loadLocal('floatBounds') || {}).height || 300;
        this.ew.setBounds({ x: b.x, y: b.y, width: b.width, height: this.collapsed ? BAR_H : h });
      } catch (e) { /* ignore */ }
    }
    this.render();
  }

  closeWindow() {
    this.saveBounds();
    if (this.ew) {
      try {
        this.ew.close();
        return;
      } catch (e) { /* ignore */ }
    }
    this.leaf.detach();
  }

  raise() {
    if (!this.ew) return;
    try {
      if (this.ew.isMinimized()) this.ew.restore();
      this.ew.moveTop();
    } catch (e) { /* ignore */ }
  }

  startAsk() {
    this.notice = null;
    this.asking = true;
    if (this.collapsed) this.toggleCollapse();
    else this.render();
    this.raise();
    try { if (this.ew) this.ew.focus(); } catch (e) { /* ignore */ }
  }

  showNotice(opts) {
    this.asking = false;
    this.notice = opts;
    if (this.collapsed) this.toggleCollapse();
    else this.render();
    this.raise();
  }

  render() {
    const p = this.plugin;
    const t = p.t;
    const st = p.state;
    const skin = currentSkin();
    this.skin = skin;
    this.progress = null;
    this.timeEl = null;
    const root = this.contentEl;
    root.empty();
    root.className = 'view-content apomo-float apomo-skin-' + skin + ' apomo-phase-' + st.phase
      + (st.paused ? ' is-paused' : '')
      + (this.collapsed ? ' is-collapsed' : '')
      + (this.notice ? ' has-notice' : '')
      + (this.asking ? ' is-asking' : '')
      + (this.inPopout() ? ' is-popout' : '');
    const todayN = (p.records || []).filter((r) => r.date === ymd(new Date())).length;

    const bar = root.createDiv({ cls: 'apomo-fbar' });
    this.bindDrag(bar);
    this.applyMaterial();
    bar.createSpan({ cls: 'apomo-fmark' });
    const title = bar.createDiv({ cls: 'apomo-ftitle' });
    if (this.collapsed && st.phase !== 'idle') {
      title.createSpan({ text: (st.phase === 'focus' ? t('statusFocus') : t('statusBreak')) + ' ' });
      this.timeEl = title.createSpan({ cls: 'apomo-ftime-mini', text: fmt(p.remaining()) });
      if (st.paused) title.createSpan({ text: ' ⏸' });
    } else {
      title.createSpan({ cls: 'apomo-fno', text: `N°${pad(Math.min(99, todayN + (st.phase === 'focus' ? 1 : 0)) || 1)} ` });
      title.createSpan({ text: st.project || t('pluginName') });
    }
    const ctrls = bar.createDiv({ cls: 'apomo-fctrls' });
    const minBtn = ctrls.createEl('button', {
      cls: 'apomo-fbtn',
      text: this.collapsed ? '+' : '−',
      attr: { 'aria-label': this.collapsed ? t('ariaExpand') : t('ariaCollapse') },
    });
    minBtn.addEventListener('click', () => this.toggleCollapse());
    const xBtn = ctrls.createEl('button', {
      cls: 'apomo-fbtn',
      text: '×',
      attr: { 'aria-label': t('ariaCloseFloat') },
    });
    xBtn.addEventListener('click', () => this.closeWindow());
    if (this.collapsed) return;

    const body = root.createDiv({ cls: 'apomo-fbody' });
    if (this.asking) return this.renderAsk(body);
    if (this.notice) return this.renderNotice(body);

    const face = body.createDiv({ cls: 'apomo-face apomo-fface apomo-shape-' + SHAPE[skin] });
    this.buildProgress(face, SHAPE[skin]);
    this.timeEl = face.createDiv({ cls: 'apomo-time', text: fmt(p.remaining()) });
    const word = st.phase === 'focus' ? t('vertFocus') : st.phase === 'break' ? t('vertBreak') : t('vertIdle');
    face.createDiv({ cls: 'apomo-fvert', text: st.paused ? t('vertPaused') : word });
    face.createDiv({ cls: 'apomo-fseal', text: st.phase === 'break' ? t('sealBreak') : t('sealFocus') });

    const foot = root.createDiv({ cls: 'apomo-ffoot' });
    const label = foot.createEl('button', {
      cls: 'apomo-flabel',
      text: t('floatTodayLabel', { phase: p.phaseLabel(), count: todayN }),
      attr: { 'aria-label': t('ariaEditProject') },
    });
    label.addEventListener('click', () => this.startAsk());
    const acts = foot.createDiv({ cls: 'apomo-facts' });
    const act = (text, run) => {
      const b = acts.createEl('button', { cls: 'apomo-fact', text });
      b.addEventListener('click', () => {
        p.chime.unlock();
        run();
      });
    };
    if (st.phase === 'idle') {
      act(t('btnStart'), () => this.startAsk());
    } else {
      act(st.paused ? t('btnResume') : t('btnPause'), () => (st.paused ? p.resume() : p.pause()));
      if (st.phase === 'focus') act(t('btnAbandon'), () => p.abandon());
      else act(t('btnSkip'), () => p.skipBreak());
    }
    this.tick();
  }

  renderAsk(body) {
    const p = this.plugin;
    const t = p.t;
    body.createDiv({ cls: 'apomo-fq', text: t('askTitleStart') });
    const input = body.createEl('input', {
      cls: 'apomo-input apomo-ask-input apomo-finput',
      attr: { type: 'text', placeholder: t('floatAskPlaceholder'), spellcheck: 'false' },
    });
    input.value = p.state.project || '';
    const go = (name) => {
      this.asking = false;
      p.setProject(name);
      if (p.state.phase === 'idle') p.startFocus();
      else p.changed();
    };
    const cancel = () => {
      this.asking = false;
      this.render();
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        go(input.value);
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        cancel();
      }
    });
    const chips = body.createDiv({ cls: 'apomo-chips' });
    p.recentProjects().slice(0, 6).forEach((name) => {
      const chip = chips.createEl('button', {
        cls: 'apomo-chip' + (name === p.state.project ? ' is-last' : ''),
        text: name,
      });
      chip.addEventListener('click', () => go(name));
    });
    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase();
      chips.querySelectorAll('.apomo-chip').forEach((el) => {
        el.toggleClass('is-hidden', !!q && !el.textContent.toLowerCase().includes(q));
      });
    });
    const foot = this.contentEl.createDiv({ cls: 'apomo-ffoot' });
    foot.createSpan({ cls: 'apomo-flabel', text: t('floatFocusLabel', { min: p.settings.focusMin }) });
    const acts = foot.createDiv({ cls: 'apomo-facts' });
    const ok = acts.createEl('button', {
      cls: 'apomo-fact',
      text: p.state.phase === 'idle' ? t('btnStart') : t('btnSave'),
    });
    ok.addEventListener('click', () => go(input.value));
    const no = acts.createEl('button', { cls: 'apomo-fact', text: t('btnCancel') });
    no.addEventListener('click', cancel);
    window.setTimeout(() => {
      input.focus();
      input.select();
    }, 40);
  }

  renderNotice(body) {
    const n = typeof this.notice === 'function' ? this.notice() : this.notice;
    body.addClass('apomo-fnotice', 'apomo-kind-' + n.kind);
    body.createDiv({ cls: 'apomo-modal-mark', text: n.kind === 'done' ? '✓' : '→' });
    body.createDiv({ cls: 'apomo-fq', text: n.title });
    body.createDiv({ cls: 'apomo-fsub', text: n.body });
    const foot = this.contentEl.createDiv({ cls: 'apomo-ffoot' });
    foot.createSpan({ cls: 'apomo-flabel', text: this.plugin.phaseLabel() });
    const acts = foot.createDiv({ cls: 'apomo-facts' });
    n.buttons.forEach((b) => {
      const el = acts.createEl('button', { cls: 'apomo-fact', text: b.short || b.text });
      el.addEventListener('click', () => {
        this.notice = null;
        if (b.run) b.run(this);
        else this.render();
      });
    });
  }
}

/* ====================== Settings Tab ====================== */
class PomoSettings extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl: c } = this;
    const p = this.plugin;
    const t = p.t;
    c.empty();

    new Setting(c).setName(t('headingTimer')).setHeading();
    new Setting(c)
      .setName(t('settingFocusMin'))
      .setDesc(t('settingFocusMinDesc'))
      .addText((txt) =>
        txt.setValue(String(p.settings.focusMin)).onChange(async (v) => {
          const n = parseInt(v, 10);
          if (n > 0 && n <= 180) {
            p.settings.focusMin = n;
            await p.saveSettings();
          }
        })
      );
    new Setting(c)
      .setName(t('settingBreakMin'))
      .setDesc(t('settingBreakMinDesc'))
      .addText((txt) =>
        txt.setValue(String(p.settings.breakMin)).onChange(async (v) => {
          const n = parseInt(v, 10);
          if (n > 0 && n <= 60) {
            p.settings.breakMin = n;
            await p.saveSettings();
          }
        })
      );

    new Setting(c).setName(t('headingDisplay')).setHeading();
    new Setting(c)
      .setName(t('settingOpenIn'))
      .setDesc(t('settingOpenInDesc'))
      .addDropdown((d) =>
        d
          .addOptions({
            window: t('optWindow'),
            tab: t('optTab'),
            sidebar: t('optSidebar'),
          })
          .setValue(p.settings.openIn)
          .onChange(async (v) => {
            p.settings.openIn = v;
            await p.saveSettings();
          })
      );
    new Setting(c)
      .setName(t('settingFolder'))
      .setDesc(t('settingFolderDesc'))
      .addText((txt) =>
        txt.setValue(p.settings.folder).onChange(async (v) => {
          p.settings.folder = v.trim() || DEFAULTS.folder;
          await p.saveSettings();
        })
      );
    new Setting(c)
      .setName(t('settingDeviceLabel'))
      .setDesc(t('settingDeviceLabelDesc'))
      .addText((txt) =>
        txt.setValue(p.device).onChange((v) => {
          const clean = cleanDevice(v);
          if (clean) {
            p.device = clean;
            try { window.localStorage.setItem(p.deviceKey, clean); } catch (e) { /* ignore */ }
          }
        })
      );
    new Setting(c)
      .setName(t('settingLanguage'))
      .setDesc(t('settingLanguageDesc'))
      .addDropdown((d) =>
        d
          .addOptions({
            auto: t('optLangAuto'),
            en: t('optLangEn'),
            zh: t('optLangZh'),
          })
          .setValue(p.settings.language || 'auto')
          .onChange(async (v) => {
            p.settings.language = v;
            await p.saveSettings();
            await p.loadStats();
            p.updateStatus();
            p.eachView((view) => view.render());
            this.display();
          })
      );

    new Setting(c).setName(t('headingAlerts')).setHeading();
    new Setting(c)
      .setName(t('settingSound'))
      .setDesc(t('settingSoundDesc'))
      .addToggle((tg) =>
        tg.setValue(p.settings.sound).onChange(async (v) => {
          p.settings.sound = v;
          await p.saveSettings();
        })
      )
      .addSlider((s) =>
        s
          .setLimits(0, 1, 0.05)
          .setValue(p.settings.volume)
          .setDynamicTooltip()
          .onChange(async (v) => {
            p.settings.volume = v;
            await p.saveSettings();
          })
      )
      .addButton((b) =>
        b.setButtonText(t('btnPreviewChime')).onClick(() => p.chime.play(currentSkin(), 'done', p.settings.volume))
      );
    new Setting(c)
      .setName(t('settingSystemNotify'))
      .setDesc(t('settingSystemNotifyDesc'))
      .addToggle((tg) =>
        tg.setValue(p.settings.systemNotify).onChange(async (v) => {
          p.settings.systemNotify = v;
          await p.saveSettings();
        })
      );
  }
}

/* ====================== Main Plugin ====================== */
module.exports = class ArtPomodoro extends Plugin {
  async onload() {
    this.settings = Object.assign({}, DEFAULTS, await this.loadData());
    this.t = createTranslator(() => detectLocale(this.settings.language));
    this.stateKey = 'art-pomodoro:' + this.app.vault.getName();
    this.deviceKey = this.stateKey + ':deviceId';
    this.device = loadDeviceId(this.deviceKey);
    this.state = this.loadState();
    this.records = [];
    this.chime = new Chime();
    this.endTimer = null;
    document.body.removeClass('apomo-float-window');

    this.registerView(VIEW_TYPE, (leaf) => new PomoView(leaf, this));
    this.registerView(FLOAT_TYPE, (leaf) => new FloatView(leaf, this));
    this.addRibbonIcon('timer', this.t('ribbonOpen'), () => this.openView());
    if (!Platform.isMobile) {
      this.addRibbonIcon('picture-in-picture-2', this.t('ribbonFloat'), () => this.openFloat());
      this.statusEl = this.addStatusBarItem();
      this.statusEl.addClass('apomo-status', 'mod-clickable');
      this.registerDomEvent(this.statusEl, 'click', () => this.openView());
    } else {
      this.statusEl = null;
    }
    this.addSettingTab(new PomoSettings(this.app, this));

    this.addCommand({ id: 'open', name: this.t('cmdOpen'), callback: () => this.openView() });
    this.addCommand({ id: 'open-window', name: this.t('cmdOpenWindow'), callback: () => this.openView('window') });
    this.addCommand({ id: 'open-tab', name: this.t('cmdOpenTab'), callback: () => this.openView('tab') });
    this.addCommand({ id: 'open-sidebar', name: this.t('cmdOpenSidebar'), callback: () => this.openView('sidebar') });
    this.addCommand({ id: 'project', name: this.t('cmdProject'), callback: () => this.askProject(false) });
    this.addCommand({ id: 'float', name: this.t('cmdFloat'), callback: () => this.openFloat() });
    this.addCommand({ id: 'toggle', name: this.t('cmdToggle'), callback: () => this.toggle() });
    this.addCommand({ id: 'abandon', name: this.t('cmdAbandon'), callback: () => this.abandon() });

    this.registerInterval(window.setInterval(() => this.onSecond(), 1000));
    const refresh = () => {
      window.clearTimeout(this.statsTimer);
      this.statsTimer = window.setTimeout(async () => {
        await this.loadStats();
        this.eachView((v) => v.renderStats());
      }, 800);
    };
    this.registerEvent(this.app.vault.on('modify', (f) => this.isLog(f) && refresh()));
    this.registerEvent(this.app.vault.on('create', (f) => this.isLog(f) && refresh()));

    this.app.workspace.onLayoutReady(async () => {
      await this.flushPendingRecords(false);
      await this.loadStats();
      await this.catchUp(true);
      this.schedule();
      this.updateStatus();
      this.eachView((v) => v.render());
    });
  }

  onunload() {
    window.clearTimeout(this.endTimer);
    window.clearTimeout(this.statsTimer);
    document.body.removeClass('apomo-float-window');
    if (this.chime) this.chime.close();
    const fl = this.floatView();
    if (fl) {
      window.clearInterval(fl.attachTimer);
      fl.detachWin();
    }
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  /* ---------- Per-Device Local Timer State ---------- */
  loadState() {
    try {
      const s = JSON.parse(window.localStorage.getItem(this.stateKey));
      if (s && s.phase) {
        if (!Array.isArray(s.pendingRecords)) s.pendingRecords = [];
        return s;
      }
    } catch (e) { /* ignore */ }
    return { phase: 'idle', endAt: 0, remain: 0, paused: false, project: '', duration: 0, startedAt: 0, focusMin: 0, pendingRecords: [] };
  }
  saveState() {
    try {
      window.localStorage.setItem(this.stateKey, JSON.stringify(this.state));
    } catch (e) { /* ignore */ }
  }
  remaining() {
    const s = this.state;
    if (s.phase === 'idle') return this.settings.focusMin * 60000;
    return s.paused ? s.remain : Math.max(0, s.endAt - Date.now());
  }
  fraction() {
    const s = this.state;
    if (s.phase === 'idle' || !s.duration) return 0;
    return Math.min(1, Math.max(0, 1 - this.remaining() / s.duration));
  }
  phaseLabel() {
    const s = this.state;
    if (s.phase === 'idle') return this.t('phaseReady');
    const name = s.phase === 'focus' ? this.t('phaseFocus') : this.t('phaseBreak');
    return s.paused ? name + this.t('phasePausedSuffix') : name;
  }

  setProject(v) {
    this.state.project = cleanProject(v);
    this.saveState();
    this.updateStatus();
  }
  startFocus() {
    const focusMin = this.settings.focusMin;
    const ms = focusMin * 60000;
    const now = Date.now();
    Object.assign(this.state, { phase: 'focus', startedAt: now, focusMin, endAt: now + ms, remain: 0, paused: false, duration: ms });
    this.changed();
  }
  startBreak(from) {
    const ms = this.settings.breakMin * 60000;
    Object.assign(this.state, { phase: 'break', endAt: (from || Date.now()) + ms, remain: 0, paused: false, duration: ms });
  }
  pause() {
    const s = this.state;
    if (s.phase === 'idle' || s.paused) return;
    s.remain = Math.max(0, s.endAt - Date.now());
    s.paused = true;
    this.changed();
  }
  resume() {
    const s = this.state;
    if (!s.paused) return;
    s.endAt = Date.now() + s.remain;
    s.paused = false;
    this.changed();
  }
  askProject(start) {
    this.chime.unlock();
    new ProjectModal(this.app, this, start).open();
  }
  toggle() {
    this.chime.unlock();
    const s = this.state;
    if (s.phase === 'idle') this.askProject(true);
    else if (s.paused) this.resume();
    else this.pause();
  }
  abandon() {
    if (this.state.phase === 'idle') return;
    this.state.phase = 'idle';
    this.state.paused = false;
    this.changed();
    new Notice(this.t('noticeAbandoned'));
  }
  skipBreak() {
    this.state.phase = 'idle';
    this.state.paused = false;
    this.changed();
  }

  changed() {
    this.saveState();
    this.schedule();
    this.updateStatus();
    this.eachView((v) => v.render());
  }

  schedule() {
    window.clearTimeout(this.endTimer);
    const s = this.state;
    if (s.phase === 'idle' || s.paused) return;
    const wait = Math.max(0, s.endAt - Date.now());
    this.endTimer = window.setTimeout(() => this.catchUp(false), wait + 50);
  }

  onSecond() {
    const s = this.state;
    if (s.phase !== 'idle' && !s.paused && Date.now() >= s.endAt) this.catchUp(false);
    this.updateStatus();
    this.eachView((v) => v.tick());
  }

  async catchUp(startup) {
    const s = this.state;
    if (this.busy || s.phase === 'idle' || s.paused || Date.now() < s.endAt) return;
    this.busy = true;
    try {
      let event = null;
      let writeOk = true;
      if (s.phase === 'focus') {
        const end = s.endAt;
        const durMin = s.focusMin || Math.max(1, Math.round((s.duration || this.settings.focusMin * 60000) / 60000));
        const startMs = s.startedAt || (end - durMin * 60000);
        writeOk = await this.writeRecord(new Date(startMs), durMin, s.project);
        if (!writeOk) {
          if (!Array.isArray(s.pendingRecords)) s.pendingRecords = [];
          s.pendingRecords.push({ startMs, min: durMin, project: cleanProject(s.project) });
        }
        this.startBreak(end);
        event = 'focusDone';
      }
      if (s.phase === 'break' && Date.now() >= s.endAt) {
        s.phase = 'idle';
        event = event === 'focusDone' ? 'bothDone' : 'breakDone';
      }
      this.saveState();
      this.schedule();
      this.updateStatus();
      this.eachView((v) => v.render());
      if (startup) {
        if (event) {
          if (event === 'breakDone') new Notice(this.t('noticeStartupBreakDone'));
          else new Notice(writeOk ? this.t('noticeStartupFocusDone') : this.t('noticeStartupFocusWriteFailed'));
        }
      } else if (event) {
        this.announce(event, writeOk);
      }
    } finally {
      this.busy = false;
    }
  }

  async flushPendingRecords(notifySuccess) {
    const list = this.state && Array.isArray(this.state.pendingRecords) ? this.state.pendingRecords : [];
    if (!list.length) return true;
    const remaining = [];
    let savedAny = false;
    for (const item of list) {
      const ok = await this.writeRecord(new Date(item.startMs), item.min, item.project, true);
      if (ok) savedAny = true;
      else remaining.push(item);
    }
    this.state.pendingRecords = remaining;
    this.saveState();
    if (savedAny) {
      this.eachView((v) => v.renderStats());
      if (notifySuccess && !remaining.length) new Notice(this.t('noticeRetrySaved'));
    }
    return remaining.length === 0;
  }

  buildNoticeOpts(event, writeOk) {
    const t = this.t;
    const proj = this.state.project || t('noProject');
    if (event === 'focusDone') {
      if (!writeOk) {
        return {
          kind: 'done',
          title: t('announceFocusDoneTitle'),
          body: t('announceFocusWriteFailedBody', { project: proj, min: this.settings.breakMin }),
          buttons: [
            {
              text: t('announceBtnRetrySave'),
              short: t('announceBtnRetrySaveShort'),
              run: async (v) => {
                await this.flushPendingRecords(true);
                if (v) v.render();
              },
            },
            { text: t('announceBtnStartBreak'), short: t('announceBtnStartBreakShort') },
          ],
        };
      }
      return {
        kind: 'done',
        title: t('announceFocusDoneTitle'),
        body: t('announceFocusDoneBody', { project: proj, min: this.settings.breakMin }),
        buttons: [
          { text: t('announceBtnStartBreak'), short: t('announceBtnStartBreakShort') },
          { text: t('announceBtnSkipBreak'), short: t('announceBtnSkipBreak'), run: () => this.skipBreak() },
        ],
      };
    }
    return {
      kind: 'next',
      title: t('announceBreakDoneTitle'),
      body: t('announceBreakDoneBody', { project: proj }),
      buttons: [
        { text: t('announceBtnNextPomo'), short: t('announceBtnNextPomoShort'), run: (v) => (v ? v.startAsk() : this.askProject(true)) },
        { text: t('announceBtnNotNow'), short: t('announceBtnNotNow') },
      ],
    };
  }

  announce(event, writeOk = true) {
    const skin = currentSkin();
    if (this.settings.sound) this.chime.play(skin, event === 'breakDone' ? 'next' : 'done', this.settings.volume);
    const makeOpts = () => this.buildNoticeOpts(event, writeOk);
    const fl = this.floatView();
    if (fl) {
      fl.showNotice(makeOpts);
      return;
    }
    const opts = makeOpts();
    if (this.modal) this.modal.close();
    this.modal = new PomoModal(this.app, opts);
    this.modal.open();
    if (this.settings.systemNotify && !this.anyWindowFocused() && 'Notification' in window) {
      try {
        const n = new Notification(opts.title, { body: opts.body, silent: true });
        n.onclick = () => { try { window.focus(); } catch (e) { /* ignore */ } };
      } catch (e) { /* ignore */ }
    }
  }

  updateStatus() {
    const s = this.state;
    if (!this.statusEl) return;
    let text = this.t('statusIdle');
    if (s.phase === 'focus') text = `${this.t('statusFocus')} ${fmt(this.remaining())}${s.paused ? ' ⏸' : ''}`;
    else if (s.phase === 'break') text = `${this.t('statusBreak')} ${fmt(this.remaining())}${s.paused ? ' ⏸' : ''}`;
    this.statusEl.setText(text);
    this.statusEl.setAttr('aria-label', s.project ? `${this.t('pluginName')} · ${s.project}` : this.t('pluginName'));
    this.statusEl.toggleClass('is-running', s.phase !== 'idle' && !s.paused);
    this.statusEl.toggleClass('is-break', s.phase === 'break');
  }

  eachView(fn) {
    [VIEW_TYPE, FLOAT_TYPE].forEach((type) =>
      this.app.workspace.getLeavesOfType(type).forEach((leaf) => {
        if (leaf.view instanceof PomoView) fn(leaf.view);
      })
    );
  }
  floatView() {
    const leaf = this.app.workspace.getLeavesOfType(FLOAT_TYPE)[0];
    return leaf && leaf.view instanceof FloatView ? leaf.view : null;
  }

  loadLocal(key) {
    try {
      return JSON.parse(window.localStorage.getItem(this.stateKey + ':' + key));
    } catch (e) {
      return null;
    }
  }
  saveLocal(key, value) {
    try {
      window.localStorage.setItem(this.stateKey + ':' + key, JSON.stringify(value));
    } catch (e) { /* ignore */ }
  }

  async openFloat() {
    const ws = this.app.workspace;
    const fl = this.floatView();
    if (fl) {
      fl.raise();
      return;
    }
    if (Platform.isMobile || typeof ws.openPopoutLeaf !== 'function') {
      new Notice(this.t('noticeFloatDesktopOnly'));
      return;
    }
    const b = this.loadLocal('floatBounds') || {};
    const leaf = ws.openPopoutLeaf({ size: { width: b.width || 260, height: b.height || 300 } });
    await leaf.setViewState({ type: FLOAT_TYPE, active: true });
  }

  anyWindowFocused() {
    if (document.hasFocus()) return true;
    return [
      ...this.app.workspace.getLeavesOfType(VIEW_TYPE),
      ...this.app.workspace.getLeavesOfType(FLOAT_TYPE),
    ].some((l) => {
      try {
        return l.view.containerEl.ownerDocument.hasFocus();
      } catch (e) {
        return false;
      }
    });
  }

  async openView(where) {
    const ws = this.app.workspace;
    const existing = ws.getLeavesOfType(VIEW_TYPE)[0];
    if (existing && !where) {
      ws.revealLeaf(existing);
      try { existing.view.containerEl.ownerDocument.defaultView.focus(); } catch (e) { /* ignore */ }
      return;
    }
    where = where || this.settings.openIn;
    if (where === 'window' && (Platform.isMobile || typeof ws.openPopoutLeaf !== 'function')) where = 'tab';
    if (existing) existing.detach();
    let leaf;
    if (where === 'window') leaf = ws.openPopoutLeaf({ size: { width: 760, height: 620 } });
    else if (where === 'sidebar') leaf = ws.getRightLeaf(false);
    else leaf = ws.getLeaf('tab');
    await leaf.setViewState({ type: VIEW_TYPE, active: true });
    ws.revealLeaf(leaf);
  }

  /* ---------- Multi-Device Markdown Logs ---------- */
  normalizedFolder() {
    const raw = (this.settings.folder || '').trim();
    if (!raw || raw === '/' || raw === '.') return '';
    return normalizePath(raw);
  }
  joinFolder(filename) {
    const folder = this.normalizedFolder();
    return folder ? normalizePath(`${folder}/${filename}`) : normalizePath(filename);
  }
  logPath() {
    const enPath = this.joinFolder(`Pomodoro-${this.device}.md`);
    const zhPath = this.joinFolder(`番茄记录-${this.device}.md`);
    if (this.app.vault.getAbstractFileByPath(enPath)) return enPath;
    if (this.app.vault.getAbstractFileByPath(zhPath)) return zhPath;
    return this.joinFolder(`${this.t('logFilePrefix')}${this.device}.md`);
  }
  isLog(f) {
    if (!(f instanceof TFile) || f.extension !== 'md') return false;
    if (!(f.name.startsWith('Pomodoro-') || f.name.startsWith('番茄记录-'))) return false;
    const folder = this.normalizedFolder();
    if (!folder) return !f.path.includes('/');
    return f.path.startsWith(folder + '/');
  }
  async writeRecord(start, min, project, isRetry = false) {
    const vault = this.app.vault;
    const folder = this.normalizedFolder();
    const label = cleanProject(project) || this.t('noProject');
    const unit = this.t('logUnit');
    const line = `- ${ymd(start)} ${hm(start)} | ${min}${unit === 'min' ? ' min' : unit} | ${label}\n`;
    try {
      if (!isRetry && this.state && Array.isArray(this.state.pendingRecords) && this.state.pendingRecords.length) {
        await this.flushPendingRecords(false);
      }
      if (folder && !vault.getAbstractFileByPath(folder)) await vault.createFolder(folder);
      const path = this.logPath();
      const f = vault.getAbstractFileByPath(path);
      if (f instanceof TFile) {
        await vault.process(f, (txt) => (txt.endsWith('\n') || !txt ? txt : txt + '\n') + line);
      } else {
        const header = `${this.t('logHeaderTitle', { device: this.device })}\n\n${this.t('logHeaderDesc')}\n\n${line}`;
        await vault.create(path, header);
      }
      this.records.push({ date: ymd(start), time: hm(start), min, project: label });
      return true;
    } catch (e) {
      console.error('[Art Pomodoro] Failed to write record', e);
      new Notice(this.t('noticeWriteFailed', { err: e.message }));
      return false;
    }
  }
  async loadStats() {
    const files = this.app.vault.getFiles().filter((f) => this.isLog(f));
    const out = [];
    const fallbackProject = this.t('noProject');
    const untagged = new Set(['Untagged', '未标注', '']);
    for (const f of files) {
      const txt = await this.app.vault.cachedRead(f);
      txt.split(/\r?\n/).forEach((l) => {
        const m = LINE_RE.exec(l.trim());
        if (m) {
          const rawProj = m[4].trim();
          out.push({ date: m[1], time: m[2], min: parseInt(m[3], 10), project: untagged.has(rawProj) ? fallbackProject : rawProj });
        }
      });
    }
    this.records = out;
    return out;
  }
  recentProjects() {
    const seen = [];
    const skip = new Set([this.t('noProject'), 'Untagged', '未标注']);
    [...this.records]
      .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))
      .forEach((r) => {
        if (!skip.has(r.project) && !seen.includes(r.project)) seen.push(r.project);
      });
    return seen.slice(0, 12);
  }
};
