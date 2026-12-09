'use strict';

const STRINGS = {
  en: {
    pluginName: 'Art Pomodoro',
    floatTitle: 'Floating pomodoro',
    ribbonOpen: 'Open Art Pomodoro',
    ribbonFloat: 'Open floating pomodoro (always on top)',

    cmdOpen: 'Open timer view',
    cmdOpenWindow: 'Open in pop-out window',
    cmdOpenTab: 'Open in new tab',
    cmdOpenSidebar: 'Open in right sidebar',
    cmdProject: 'Edit current project name',
    cmdFloat: 'Open floating window (always on top)',
    cmdToggle: 'Start or pause timer',
    cmdAbandon: 'Abandon current pomodoro',

    skinGlass: 'Frosted glass',
    skinHype: 'Neo pop',
    skinSwiss: 'Swiss grid',
    skinKanso: 'Kanso paper',
    skinNoise: 'Noise arcade',
    skinAether: 'Aether sanctum',
    skinNone: 'Default',

    phaseReady: 'Ready',
    phaseFocus: 'Focusing',
    phaseBreak: 'On break',
    phasePausedSuffix: ' · Paused',
    statusIdle: 'Pomodoro',
    statusFocus: 'Focus',
    statusBreak: 'Break',

    labelPrevProject: 'Last project',
    labelCurrentProject: 'Working on',
    placeholderBeforeStart: 'Asked on start',
    noProject: 'Untagged',
    ariaEditProject: 'Edit project name',

    btnStartFocus: 'Start focus',
    btnStart: 'Start',
    btnPause: 'Pause',
    btnResume: 'Resume',
    btnAbandon: 'Abandon',
    btnSkipBreak: 'Skip break',
    btnSkip: 'Skip',
    btnSave: 'Save',
    btnCancel: 'Cancel',

    askTitleStart: 'What are you focusing on?',
    askTitleEdit: 'Edit project name',
    askBodyStart: 'Focus for {min} min · Press Enter to start',
    askPlaceholder: 'e.g. Sketching, Writing',
    floatAskPlaceholder: 'Enter to start, Esc to cancel',
    floatFocusLabel: 'Focus {min} min',

    todaySummary: 'Today: {count} · {min} min',
    rangeDays: '{days}d',
    weekdays: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
    chartTooltip: '{day}: {min} min',
    emptyStats: 'No completed pomodoros in this range yet',
    otherCategory: 'Other',
    legendVal: '{count} · {min} min',
    floatTodayLabel: '{phase} · Today {count}',

    ariaExpand: 'Expand',
    ariaCollapse: 'Collapse',
    ariaCloseFloat: 'Close floating window (timer keeps running)',

    vertFocus: 'FOCUS',
    vertBreak: 'REST',
    vertIdle: 'READY',
    vertPaused: 'PAUSE',
    sealFocus: '番',
    sealBreak: '息',

    noticeAbandoned: 'Pomodoro abandoned and not logged.',
    noticeStartupBreakDone: 'Art Pomodoro: Break finished while Obsidian was closed.',
    noticeStartupFocusDone: 'Art Pomodoro: A focus session completed while Obsidian was closed and has been logged.',
    noticeStartupFocusWriteFailed: 'Art Pomodoro: A focus session completed while Obsidian was closed, but saving the log failed. Will retry automatically.',
    noticeFloatDesktopOnly: 'The floating window is only available on desktop.',
    noticeFloatUnavailable: 'Art Pomodoro: Native always-on-top window controls are unavailable on this platform.',
    noticeWriteFailed: 'Art Pomodoro: Failed to write log file — {err}',
    noticeRetrySaved: 'Art Pomodoro: Pending pomodoro log saved.',

    announceFocusDoneTitle: 'Focus complete',
    announceFocusDoneBody: 'Logged a pomodoro for "{project}". Take a {min}-minute break.',
    announceFocusWriteFailedBody: 'Focus finished for "{project}", but saving the log failed. Queued for retry; take a {min}-minute break.',
    announceBtnStartBreak: 'Take break',
    announceBtnStartBreakShort: 'OK',
    announceBtnRetrySave: 'Retry save',
    announceBtnRetrySaveShort: 'Retry',
    announceBtnSkipBreak: 'Skip break',
    announceBreakDoneTitle: 'Break finished',
    announceBreakDoneBody: 'Ready to return to "{project}"?',
    announceBtnNextPomo: 'Start next pomodoro',
    announceBtnNextPomoShort: 'Next',
    announceBtnNotNow: 'Not now',

    logHeaderTitle: '# Pomodoro log ({device})',
    logHeaderDesc: 'Automatically written by Art Pomodoro. Format: start date time | duration | project. You can freely edit project names or remove lines.',
    logFilePrefix: 'Pomodoro-',
    logUnit: 'min',

    headingTimer: 'Timer',
    headingDisplay: 'Display & logs',
    headingAlerts: 'Sound & notifications',
    settingFocusMin: 'Focus duration (minutes)',
    settingFocusMinDesc: 'Length of each focus session (1–180 minutes).',
    settingBreakMin: 'Break duration (minutes)',
    settingBreakMinDesc: 'Length of each break session (1–60 minutes).',
    settingOpenIn: 'Default view location',
    settingOpenInDesc: 'Pop-out windows can be dragged to another monitor; falls back to a tab on mobile.',
    optWindow: 'Pop-out window',
    optTab: 'New tab',
    optSidebar: 'Right sidebar',
    settingFolder: 'Log folder',
    settingFolderDesc: 'Each device writes its own Markdown log file to prevent cloud sync conflicts.',
    settingDeviceLabel: 'Device label (this device only)',
    settingDeviceLabelDesc: 'Used in this device’s Markdown log filename. Stored locally and never synced across devices.',
    settingLanguage: 'Interface language',
    settingLanguageDesc: 'Follow Obsidian language automatically or choose a fixed language. Reload the plugin to update command and ribbon labels.',
    optLangAuto: 'Auto (follow Obsidian)',
    optLangEn: 'English',
    optLangZh: '简体中文',
    settingSound: 'Completion chime',
    settingSoundDesc: 'Synthesized via Web Audio API with no external audio files.',
    btnPreviewChime: 'Preview',
    settingSystemNotify: 'Background desktop notifications',
    settingSystemNotifyDesc: 'Send an OS notification when a session ends while Obsidian is unfocused.',
  },
  zh: {
    pluginName: '番茄钟',
    floatTitle: '番茄悬浮窗',
    ribbonOpen: '番茄钟',
    ribbonFloat: '番茄悬浮窗（总在最前）',

    cmdOpen: '打开番茄钟',
    cmdOpenWindow: '在独立窗口打开',
    cmdOpenTab: '在主界面标签页打开',
    cmdOpenSidebar: '在右侧栏打开',
    cmdProject: '改当前项目名',
    cmdFloat: '打开悬浮窗（总在最前）',
    cmdToggle: '开始 / 暂停',
    cmdAbandon: '放弃当前番茄',

    skinGlass: '苹果毛玻璃',
    skinHype: '现代潮酷',
    skinSwiss: '国际主义复古',
    skinKanso: '侘寂纸境',
    skinNoise: '噪点街机',
    skinAether: '以太圣所',
    skinNone: '默认',

    phaseReady: '准备开始',
    phaseFocus: '专注中',
    phaseBreak: '休息中',
    phasePausedSuffix: ' · 已暂停',
    statusIdle: '番茄钟',
    statusFocus: '专注',
    statusBreak: '休息',

    labelPrevProject: '上一个项目',
    labelCurrentProject: '正在做',
    placeholderBeforeStart: '开始时会问你',
    noProject: '未标注',
    ariaEditProject: '改项目名',

    btnStartFocus: '开始专注',
    btnStart: '开始',
    btnPause: '暂停',
    btnResume: '继续',
    btnAbandon: '放弃',
    btnSkipBreak: '跳过休息',
    btnSkip: '跳过',
    btnSave: '保存',
    btnCancel: '取消',

    askTitleStart: '这个番茄做什么？',
    askTitleEdit: '改项目名',
    askBodyStart: '专注 {min} 分钟 · 回车开始',
    askPlaceholder: '比如：画草图、写方案',
    floatAskPlaceholder: '回车开始，Esc 取消',
    floatFocusLabel: '专注 {min} 分钟',

    todaySummary: '今天 {count} 个番茄 · {min} 分钟',
    rangeDays: '{days} 天',
    weekdays: ['日', '一', '二', '三', '四', '五', '六'],
    chartTooltip: '{day}：{min} 分钟',
    emptyStats: '这段时间还没有完成的番茄',
    otherCategory: '其他',
    legendVal: '{count} 个 · {min} 分钟',
    floatTodayLabel: '{phase} · 今日 {count}',

    ariaExpand: '展开',
    ariaCollapse: '收起',
    ariaCloseFloat: '关闭悬浮窗（计时不停）',

    vertFocus: '专注',
    vertBreak: '小憩',
    vertIdle: '静候',
    vertPaused: '暂停',
    sealFocus: '番',
    sealBreak: '息',

    noticeAbandoned: '已放弃这个番茄，不计入记录。',
    noticeStartupBreakDone: '番茄钟：Obsidian 关闭期间休息已结束。',
    noticeStartupFocusDone: '番茄钟：Obsidian 关闭期间完成了一个番茄，已自动记录。',
    noticeStartupFocusWriteFailed: '番茄钟：Obsidian 关闭期间完成了一个番茄，但写入日志失败，已加入队列将自动重试。',
    noticeFloatDesktopOnly: '悬浮窗只能在桌面端使用。',
    noticeFloatUnavailable: '番茄钟：当前平台无法调用原生置顶窗口控制。',
    noticeWriteFailed: '番茄钟：写入记录失败 — {err}',
    noticeRetrySaved: '番茄钟：待补写记录已保存。',

    announceFocusDoneTitle: '专注完成',
    announceFocusDoneBody: '「{project}」记上一个番茄。休息 {min} 分钟，站起来走走。',
    announceFocusWriteFailedBody: '「{project}」专注已完成，但写入日志失败，已加入重试队列。先休息 {min} 分钟。',
    announceBtnStartBreak: '好的，开始休息',
    announceBtnStartBreakShort: '好',
    announceBtnRetrySave: '立即重试保存',
    announceBtnRetrySaveShort: '重试保存',
    announceBtnSkipBreak: '跳过休息',
    announceBreakDoneTitle: '休息结束',
    announceBreakDoneBody: '回到「{project}」？',
    announceBtnNextPomo: '开始下一个番茄',
    announceBtnNextPomoShort: '下一个',
    announceBtnNotNow: '先不了',

    logHeaderTitle: '# 番茄记录（{device}）',
    logHeaderDesc: '番茄钟插件自动写入，每行一个完成的番茄：开始日期 时间 | 时长 | 项目。可以手动改项目名或删行。',
    logFilePrefix: '番茄记录-',
    logUnit: '分钟',

    headingTimer: '计时设置',
    headingDisplay: '界面与记录',
    headingAlerts: '音效与提醒',
    settingFocusMin: '专注时长（分钟）',
    settingFocusMinDesc: '单个专注番茄的时长（1–180 分钟）。',
    settingBreakMin: '休息时长（分钟）',
    settingBreakMinDesc: '每次专注结束后的休息时长（1–60 分钟）。',
    settingOpenIn: '默认打开位置',
    settingOpenInDesc: '独立窗口可以拖到另一块屏幕上；移动端会自动改为标签页。',
    optWindow: '独立窗口',
    optTab: '主界面标签页',
    optSidebar: '右侧栏',
    settingFolder: '记录文件夹',
    settingFolderDesc: '每台设备独立写入一个 Markdown 日志文件，避免多端云同步冲突。',
    settingDeviceLabel: '本机设备标识（仅存本机）',
    settingDeviceLabelDesc: '用于拼接本机 Markdown 日志文件名，仅保存在本机不会同步到其他设备。',
    settingLanguage: '界面语言',
    settingLanguageDesc: '默认自动跟随 Obsidian 语言，也可手动指定。切换后重载插件以更新命令与功能区提示。',
    optLangAuto: '自动（跟随 Obsidian）',
    optLangEn: 'English',
    optLangZh: '简体中文',
    settingSound: '提示音',
    settingSoundDesc: '通过浏览器 Web Audio 实时合成，不依赖外部音频文件。',
    btnPreviewChime: '试听',
    settingSystemNotify: '后台系统通知',
    settingSystemNotifyDesc: 'Obsidian 不在前台时发送系统桌面通知提醒。',
  },
};

function detectLocale(preferred) {
  if (preferred === 'en' || preferred === 'zh') return preferred;
  try {
    const stored = typeof window !== 'undefined' && window.localStorage ? window.localStorage.getItem('language') : '';
    if (stored) return /^zh/i.test(stored) ? 'zh' : 'en';
  } catch (e) { /* ignore */ }
  try {
    if (typeof window !== 'undefined' && window.moment && typeof window.moment.locale === 'function') {
      const m = window.moment.locale();
      if (m) return /^zh/i.test(m) ? 'zh' : 'en';
    }
  } catch (e) { /* ignore */ }
  try {
    if (typeof navigator !== 'undefined' && navigator.language) {
      return /^zh/i.test(navigator.language) ? 'zh' : 'en';
    }
  } catch (e) { /* ignore */ }
  return 'en';
}

function createTranslator(getLocale) {
  return function t(key, vars) {
    const loc = getLocale() === 'zh' ? 'zh' : 'en';
    const dict = STRINGS[loc] || STRINGS.en;
    const raw = Object.prototype.hasOwnProperty.call(dict, key) ? dict[key] : STRINGS.en[key];
    if (typeof raw !== 'string') return raw;
    if (!vars) return raw;
    return raw.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : '{' + k + '}'));
  };
}

module.exports = { STRINGS, detectLocale, createTranslator };
