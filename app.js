'use strict';

const el = id => document.getElementById(id);
const STORAGE_LANG = 'ring-cut.language';
const STORAGE_PREFS = 'ring-cut.prefs';
const SCHEMA_VERSION = 1;
const MIN_CLIP_SEC = 0.2;

const state = {
  lang: 'en',
  choice: null,
  buffer: null,
  isUserFile: false,
  fileName: 'ring-cut-sample',
  duration: 0,
  startSec: 0,
  endSec: 0,
  viewStart: 0,
  viewEnd: 0,
  fadeInSec: 0.3,
  fadeOutSec: 1.2,
  loop: true,
  format: 'mp3',
  bitrate: 128,
  normalize: false,
  zeroCross: true,
  m4rMode: 'none',
  isPlaying: false,
  isExporting: false,
  exportCancelled: false,
  playheadSec: 0,
  playStartCtxTime: 0,
  playOffsetSec: 0,
  playClipEndSec: 0,
  peaksKey: '',
  peaks: null,
  rafId: 0,
  undoSnapshot: null
};

let audioCtx = null;
let activeNode = null;
let activeGain = null;
let toastTimer = 0;

function getCtx() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    audioCtx = new Ctx();
  }
  return audioCtx;
}

function loadPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_PREFS);
    if (!raw) return;
    const p = JSON.parse(raw);
    if (!p || typeof p !== 'object' || p.schemaVersion !== SCHEMA_VERSION) return;
    if (['mp3', 'm4r', 'wav'].includes(p.format)) state.format = p.format;
    if (p.bitrate === 128 || p.bitrate === 192) state.bitrate = p.bitrate;
    if (typeof p.loop === 'boolean') state.loop = p.loop;
    if (typeof p.normalize === 'boolean') state.normalize = p.normalize;
    if (typeof p.zeroCross === 'boolean') state.zeroCross = p.zeroCross;
    if (Number.isFinite(p.fadeInSec) && p.fadeInSec >= 0 && p.fadeInSec <= 5) state.fadeInSec = p.fadeInSec;
    if (Number.isFinite(p.fadeOutSec) && p.fadeOutSec >= 0 && p.fadeOutSec <= 5) state.fadeOutSec = p.fadeOutSec;
  } catch { /* Safe degradation on corrupt storage or Safari private mode */ }
}

function savePrefs() {
  try {
    localStorage.setItem(STORAGE_PREFS, JSON.stringify({
      schemaVersion: SCHEMA_VERSION,
      format: state.format,
      bitrate: state.bitrate,
      loop: state.loop,
      normalize: state.normalize,
      zeroCross: state.zeroCross,
      fadeInSec: state.fadeInSec,
      fadeOutSec: state.fadeOutSec
    }));
  } catch {}
}

// Global error safety net (design.md resilience rule).
window.addEventListener('error', () => {
  const t = messages[state.lang] || messages.en;
  showToast(t.storageError, 4000);
});
window.addEventListener('unhandledrejection', () => {
  const t = messages[state.lang] || messages.en;
  showToast(t.storageError, 4000);
});

const toastEl = el('toast');
const toastTextEl = el('toastText');
const toastActionEl = el('toastAction');
function showToast(message, durationMs = 1800, actionLabel = '', onAction = null) {
  if (!toastEl) return;
  clearTimeout(toastTimer);
  toastTextEl.textContent = String(message ?? '');
  if (actionLabel && onAction) {
    toastActionEl.textContent = actionLabel;
    toastActionEl.hidden = false;
    toastActionEl.onclick = () => {
      onAction();
      hideToast();
    };
    toastEl.classList.add('has-action');
  } else {
    toastActionEl.hidden = true;
    toastActionEl.onclick = null;
    toastEl.classList.remove('has-action');
  }
  if (typeof toastEl.showPopover === 'function') {
    try { if (toastEl.matches(':popover-open')) toastEl.hidePopover(); } catch {}
    try { toastEl.showPopover(); } catch {}
  }
  toastEl.classList.add('show');
  toastTimer = setTimeout(hideToast, durationMs);
}

function hideToast() {
  clearTimeout(toastTimer);
  toastEl.classList.remove('show', 'has-action');
  toastActionEl.hidden = true;
  if (typeof toastEl.hidePopover === 'function') {
    try { if (toastEl.matches(':popover-open')) toastEl.hidePopover(); } catch {}
  }
}

function renderBoldText(node, raw) {
  node.replaceChildren();
  const parts = String(raw || '').split(/(\*\*[^*]+\*\*)/g);
  for (const part of parts) {
    if (part.startsWith('**') && part.endsWith('**')) {
      const strong = document.createElement('strong');
      strong.textContent = part.slice(2, -2);
      node.append(strong);
    } else if (part) {
      node.append(document.createTextNode(part));
    }
  }
}

function formatTime(sec) {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const rem = s - mins * 60;
  const whole = Math.floor(rem);
  const cs = Math.floor((rem - whole) * 100 + 0.0001);
  return String(mins).padStart(2, '0') + ':' + String(whole).padStart(2, '0') + '.' + String(Math.min(99, cs)).padStart(2, '0');
}

function parseTime(str) {
  const clean = String(str || '').trim();
  if (/^\d+(?:\.\d+)?$/.test(clean)) return Number(clean);
  const m = /^(\d+):(\d{1,2}(?:\.\d+)?)$/.exec(clean);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  return NaN;
}

// Language setup (template contract).
const language = el('language');
const dialog = el('helpDialog');
state.choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { state.choice ||= matchLanguage(localStorage.getItem(STORAGE_LANG)); } catch {}
el('version').textContent = RELEASE + ' · Beta';
language.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

function translate() {
  const code = state.choice || detectLanguage(navigator.languages, navigator.language);
  state.lang = code;
  const t = messages[code] || messages.en;
  document.documentElement.lang = code;
  document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
  document.title = t.appName;
  el('appTitle').textContent = t.appName;
  language.options[0].textContent = t.auto;
  language.value = state.choice || 'auto';
  for (const id of ['language', 'help', 'close']) el(id).setAttribute('aria-label', t[id]);
  el('loopBtn').setAttribute('aria-label', t.loop);
  el('loopBtn').title = t.loop;
  el('resetBtn').setAttribute('aria-label', t.resetTrim);
  el('resetBtn').title = t.resetTrim;
  el('zoomInBtn').setAttribute('aria-label', t.zoomIn);
  el('zoomOutBtn').setAttribute('aria-label', t.zoomOut);
  el('startHandle').setAttribute('aria-label', t.startHandle);
  el('endHandle').setAttribute('aria-label', t.endHandle);
  el('waveform').setAttribute('aria-label', t.waveformLabel);
  el('playBtn').setAttribute('aria-label', state.isPlaying ? t.pause : t.play);
  el('moreApps').setAttribute('aria-label', t.moreAppsLabel);
  for (const node of document.querySelectorAll('[data-text]')) {
    const key = node.dataset.text;
    if (t[key]) node.textContent = t[key];
  }
  for (const node of document.querySelectorAll('[data-guide]')) {
    const key = node.dataset.guide;
    if (t[key]) renderBoldText(node, t[key]);
  }
  if (!state.isUserFile) el('trackName').textContent = t.sampleTitle;
  const fb = el('feedback');
  if (fb) {
    const params = new URLSearchParams({ app: 'ring-cut', v: RELEASE, lang: code });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }
  updateExportUI();
  updateStatusNote();
}

language.onchange = () => {
  state.choice = matchLanguage(language.value);
  try {
    if (state.choice) localStorage.setItem(STORAGE_LANG, state.choice);
    else localStorage.removeItem(STORAGE_LANG);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};
window.addEventListener('languagechange', () => { if (!state.choice) translate(); });

// Canvas & Waveform Rendering
const stage = el('stageInner');
const canvas = el('waveform');
const ctx2d = canvas.getContext('2d');

function clampSelection() {
  if (!state.buffer) return;
  const dur = state.duration;
  const minClip = Math.min(MIN_CLIP_SEC, dur);
  state.startSec = Math.max(0, Math.min(state.startSec, dur - minClip));
  state.endSec = Math.max(state.startSec + minClip, Math.min(state.endSec, dur));
  if (state.viewEnd <= state.viewStart || state.viewEnd > dur) {
    state.viewStart = 0;
    state.viewEnd = dur;
  }
  if (state.playheadSec < state.startSec || state.playheadSec > state.endSec) {
    if (!state.isPlaying) state.playheadSec = state.startSec;
  }
}

function getPeaks(widthCss) {
  if (!state.buffer) return null;
  const buckets = Math.max(80, Math.min(1600, Math.round(widthCss * 1.25)));
  const key = `${state.viewStart.toFixed(3)}:${state.viewEnd.toFixed(3)}:${buckets}`;
  if (state.peaksKey !== key) {
    state.peaks = RingCutAudio.computeRangePeaks(state.buffer, state.viewStart, state.viewEnd, buckets);
    state.peaksKey = key;
  }
  return state.peaks;
}

function timeToPct(sec) {
  const span = Math.max(0.001, state.viewEnd - state.viewStart);
  return ((sec - state.viewStart) / span) * 100;
}

function pctToTime(pct) {
  return state.viewStart + pct * (state.viewEnd - state.viewStart);
}

function drawWaveform() {
  if (!state.buffer) return;
  const rect = stage.getBoundingClientRect();
  const w = Math.max(100, Math.round(rect.width));
  const h = Math.max(80, Math.round(rect.height));
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx2d.clearRect(0, 0, w, h);

  const peaks = getPeaks(w);
  if (!peaks) return;
  const midY = (h - 18) * 0.5;
  const ampH = midY * 0.86;
  const viewSpan = Math.max(0.001, state.viewEnd - state.viewStart);
  const clipLen = Math.max(0.001, state.endSec - state.startSec);
  const effFadeIn = state.fadeInSec + state.fadeOutSec > clipLen
    ? state.fadeInSec * (clipLen / (state.fadeInSec + state.fadeOutSec)) : state.fadeInSec;
  const effFadeOut = state.fadeInSec + state.fadeOutSec > clipLen
    ? state.fadeOutSec * (clipLen / (state.fadeInSec + state.fadeOutSec)) : state.fadeOutSec;

  // Center baseline
  ctx2d.fillStyle = 'rgba(35,45,39,0.09)';
  ctx2d.fillRect(0, midY, w, 1);

  const count = peaks.mins.length;
  const barW = w / count;

  for (let i = 0; i < count; i++) {
    const x = i * barW;
    const t = state.viewStart + ((i + 0.5) / count) * viewSpan;
    const selected = t >= state.startSec && t <= state.endSec;
    let gain = 1;
    if (selected) {
      if (effFadeIn > 0 && t - state.startSec < effFadeIn) {
        const p = (t - state.startSec) / effFadeIn;
        gain *= 0.5 - 0.5 * Math.cos(Math.PI * p);
      }
      if (effFadeOut > 0 && state.endSec - t < effFadeOut) {
        const p = (state.endSec - t) / effFadeOut;
        gain *= 0.5 - 0.5 * Math.cos(Math.PI * p);
      }
    }
    const mn = peaks.mins[i] * (selected ? gain : 1);
    const mx = peaks.maxs[i] * (selected ? gain : 1);
    const y0 = midY - mx * ampH;
    const y1 = midY - mn * ampH;
    const bh = Math.max(1.5, y1 - y0);
    ctx2d.fillStyle = selected ? '#2f5d50' : 'rgba(44,56,47,0.22)';
    ctx2d.fillRect(x, y0, Math.max(1, barW - 0.35), bh);
  }

  // Draw crisp fade envelope guides inside selection
  const sx = (timeToPct(state.startSec) / 100) * w;
  const ex = (timeToPct(state.endSec) / 100) * w;
  if (effFadeIn > 0) {
    const fx = (timeToPct(state.startSec + effFadeIn) / 100) * w;
    ctx2d.strokeStyle = 'rgba(47,93,80,0.52)';
    ctx2d.lineWidth = 1.4;
    ctx2d.beginPath();
    ctx2d.moveTo(sx, midY);
    for (let s = 1; s <= 18; s++) {
      const p = s / 18;
      const g = 0.5 - 0.5 * Math.cos(Math.PI * p);
      ctx2d.lineTo(sx + (fx - sx) * p, midY - g * ampH);
    }
    ctx2d.stroke();
  }
  if (effFadeOut > 0) {
    const fx = (timeToPct(state.endSec - effFadeOut) / 100) * w;
    ctx2d.strokeStyle = 'rgba(47,93,80,0.52)';
    ctx2d.lineWidth = 1.4;
    ctx2d.beginPath();
    ctx2d.moveTo(fx, midY - ampH);
    for (let s = 1; s <= 18; s++) {
      const p = s / 18;
      const g = 0.5 - 0.5 * Math.cos(Math.PI * (1 - p));
      ctx2d.lineTo(fx + (ex - fx) * p, midY - g * ampH);
    }
    ctx2d.stroke();
  }

  // Bottom ruler ticks
  const stepChoices = [0.5, 1, 2, 5, 10, 15, 30, 60, 120];
  const targetStep = viewSpan / Math.max(4, Math.floor(w / 72));
  const tickStep = stepChoices.find(v => v >= targetStep) || 300;
  ctx2d.fillStyle = 'rgba(35,45,39,0.48)';
  ctx2d.strokeStyle = 'rgba(35,45,39,0.18)';
  ctx2d.lineWidth = 1;
  ctx2d.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx2d.textBaseline = 'bottom';
  const firstTick = Math.ceil(state.viewStart / tickStep) * tickStep;
  for (let t = firstTick; t <= state.viewEnd; t += tickStep) {
    const tx = ((t - state.viewStart) / viewSpan) * w;
    ctx2d.beginPath();
    ctx2d.moveTo(tx, h - 18);
    ctx2d.lineTo(tx, h - 13);
    ctx2d.stroke();
    const mins = Math.floor(t / 60);
    const secs = Math.floor(t % 60);
    const label = mins + ':' + String(secs).padStart(2, '0');
    if (tx > 14 && tx < w - 26) ctx2d.fillText(label, tx - 12, h - 2);
  }
}

function syncOverlayUI() {
  if (!state.buffer) return;
  const sPct = Math.max(0, Math.min(100, timeToPct(state.startSec)));
  const ePct = Math.max(0, Math.min(100, timeToPct(state.endSec)));
  const pPct = Math.max(0, Math.min(100, timeToPct(state.playheadSec)));

  el('shadeLeft').style.width = sPct + '%';
  el('shadeRight').style.width = (100 - ePct) + '%';
  const sh = el('startHandle');
  const eh = el('endHandle');
  sh.style.left = sPct + '%';
  eh.style.left = ePct + '%';
  sh.hidden = state.startSec < state.viewStart - 0.001 || state.startSec > state.viewEnd + 0.001;
  eh.hidden = state.endSec < state.viewStart - 0.001 || state.endSec > state.viewEnd + 0.001;
  sh.setAttribute('aria-valuemax', String(state.duration.toFixed(2)));
  sh.setAttribute('aria-valuenow', String(state.startSec.toFixed(2)));
  eh.setAttribute('aria-valuemax', String(state.duration.toFixed(2)));
  eh.setAttribute('aria-valuenow', String(state.endSec.toFixed(2)));
  const ph = el('playhead');
  ph.style.left = pPct + '%';
  ph.hidden = state.playheadSec < state.viewStart || state.playheadSec > state.viewEnd;

  if (document.activeElement !== el('startInput')) el('startInput').value = formatTime(state.startSec);
  if (document.activeElement !== el('endInput')) el('endInput').value = formatTime(state.endSec);
  el('lenReadout').textContent = formatTime(state.endSec - state.startSec);
  el('fadeInRange').value = String(state.fadeInSec);
  el('fadeOutRange').value = String(state.fadeOutSec);
  el('fadeInVal').textContent = state.fadeInSec.toFixed(1) + ' s';
  el('fadeOutVal').textContent = state.fadeOutSec.toFixed(1) + ' s';

  el('loopBtn').setAttribute('aria-pressed', String(state.loop));
  el('fmtMp3').setAttribute('aria-pressed', String(state.format === 'mp3'));
  el('fmtM4r').setAttribute('aria-pressed', String(state.format === 'm4r'));
  el('fmtWav').setAttribute('aria-pressed', String(state.format === 'wav'));
  el('bitrateSelect').value = String(state.bitrate);
  el('normalizeToggle').checked = state.normalize;
  el('zeroCrossToggle').checked = state.zeroCross;

  const isFull = state.startSec <= 0.02 && state.endSec >= state.duration - 0.02;
  const clipLen = state.endSec - state.startSec;
  el('preset30').setAttribute('aria-pressed', String(Math.abs(clipLen - 30) < 0.08 && !isFull));
  el('preset40').setAttribute('aria-pressed', String(Math.abs(clipLen - 40) < 0.08 && !isFull));
  el('presetFull').setAttribute('aria-pressed', String(isFull));
  el('sampleBtn').hidden = !state.isUserFile;

  drawWaveform();
  updateExportUI();
  updateStatusNote();
}

function updateExportUI() {
  const t = messages[state.lang] || messages.en;
  const fmtUpper = state.format.toUpperCase();
  const dur = state.buffer ? Math.max(0, state.endSec - state.startSec) : 0;
  const sr = state.buffer ? state.buffer.sampleRate : 44100;
  const ch = state.buffer ? state.buffer.numberOfChannels : 2;
  const targetSr = state.format === 'mp3' ? RingCutAudio.pickMp3Rate(sr) : (state.format === 'm4r' ? 44100 : sr);
  const bytes = RingCutAudio.estimateBytes(state.format, dur, targetSr, ch, state.bitrate);

  el('exportLabel').textContent = state.isExporting ? t.exporting : (t.exportBtn + ' ' + fmtUpper);
  el('exportSize').textContent = state.buffer ? '~' + RingCutAudio.formatBytes(bytes) : '';
  const m4rBlocked = state.format === 'm4r' && state.m4rMode === 'none';
  el('exportBtn').disabled = !state.buffer || state.isExporting || m4rBlocked;
  el('fmtM4r').disabled = false; // Keep selectable so user sees honest compatibility note
}

function updateStatusNote(customMsg = '') {
  const t = messages[state.lang] || messages.en;
  const note = el('statusNote');
  if (customMsg) { note.textContent = customMsg; return; }
  if (state.format === 'm4r') {
    if (state.m4rMode === 'none') { note.textContent = t.m4rUnavailable; return; }
    if (state.m4rMode === 'mediarecorder') { note.textContent = t.m4rFallback + ' · ' + t.m4rTip; return; }
    note.textContent = t.m4rTip;
    return;
  }
  note.textContent = '';
}

function updateTrackMeta() {
  if (!state.buffer) return;
  const khz = (state.buffer.sampleRate / 1000).toFixed(1).replace(/\.0$/, '');
  el('trackMeta').textContent = `${formatTime(state.duration)} · ${khz} kHz · ${state.buffer.numberOfChannels} ch`;
}

// Playback (Web Audio API with smooth cosine fade preview)
function stopPlayback() {
  if (activeNode) {
    try { activeNode.onended = null; activeNode.stop(); activeNode.disconnect(); } catch {}
    activeNode = null;
  }
  if (activeGain) {
    try { activeGain.disconnect(); } catch {}
    activeGain = null;
  }
  cancelAnimationFrame(state.rafId);
  state.isPlaying = false;
  el('playIcon').hidden = false;
  el('pauseIcon').hidden = true;
  el('playBtn').setAttribute('aria-label', (messages[state.lang] || messages.en).play);
}

async function startPlayback(fromSec) {
  if (!state.buffer) return;
  stopPlayback();
  const ac = getCtx();
  if (ac.state === 'suspended') {
    try { await ac.resume(); } catch {}
  }

  const clipStart = state.startSec;
  const clipEnd = state.endSec;
  const clipLen = Math.max(0.05, clipEnd - clipStart);
  const startAt = (fromSec !== undefined && fromSec >= clipStart && fromSec < clipEnd - 0.05) ? fromSec : clipStart;
  const remaining = clipEnd - startAt;

  const sourceNode = ac.createBufferSource();
  sourceNode.buffer = state.buffer;
  const gain = ac.createGain();
  sourceNode.connect(gain);
  gain.connect(ac.destination);

  const now = ac.currentTime;
  const effFadeIn = state.fadeInSec + state.fadeOutSec > clipLen
    ? state.fadeInSec * (clipLen / (state.fadeInSec + state.fadeOutSec)) : state.fadeInSec;
  const effFadeOut = state.fadeInSec + state.fadeOutSec > clipLen
    ? state.fadeOutSec * (clipLen / (state.fadeInSec + state.fadeOutSec)) : state.fadeOutSec;

  // Apply cosine curve envelope relative to the clip start
  const curveSteps = 32;
  const curve = new Float32Array(curveSteps);
  for (let i = 0; i < curveSteps; i++) {
    const tRel = (i / (curveSteps - 1)) * remaining;
    const tClip = (startAt - clipStart) + tRel;
    let g = 1;
    if (effFadeIn > 0 && tClip < effFadeIn) g *= 0.5 - 0.5 * Math.cos(Math.PI * (tClip / effFadeIn));
    if (effFadeOut > 0 && clipLen - tClip < effFadeOut) g *= 0.5 - 0.5 * Math.cos(Math.PI * ((clipLen - tClip) / effFadeOut));
    curve[i] = Math.max(0.0001, g);
  }
  try {
    gain.gain.setValueCurveAtTime(curve, now, remaining);
  } catch {
    gain.gain.setValueAtTime(1, now);
  }

  activeNode = sourceNode;
  activeGain = gain;
  state.isPlaying = true;
  state.playStartCtxTime = now;
  state.playOffsetSec = startAt;
  state.playClipEndSec = clipEnd;
  state.playheadSec = startAt;
  el('playIcon').hidden = true;
  el('pauseIcon').hidden = false;
  el('playBtn').setAttribute('aria-label', (messages[state.lang] || messages.en).pause);

  sourceNode.onended = () => {
    if (activeNode !== sourceNode) return;
    if (state.loop) {
      startPlayback(state.startSec);
    } else {
      stopPlayback();
      state.playheadSec = state.startSec;
      syncOverlayUI();
    }
  };

  sourceNode.start(now, startAt, remaining);
  const tick = () => {
    if (!state.isPlaying) return;
    const pos = state.playOffsetSec + (ac.currentTime - state.playStartCtxTime);
    state.playheadSec = Math.min(state.playClipEndSec, pos);
    const pPct = Math.max(0, Math.min(100, timeToPct(state.playheadSec)));
    const ph = el('playhead');
    ph.style.left = pPct + '%';
    ph.hidden = state.playheadSec < state.viewStart || state.playheadSec > state.viewEnd;
    state.rafId = requestAnimationFrame(tick);
  };
  state.rafId = requestAnimationFrame(tick);
}

function togglePlay() {
  if (state.isPlaying) stopPlayback();
  else startPlayback(state.playheadSec);
}

// Buffer loading
function applyBuffer(buffer, name, isUser) {
  stopPlayback();
  state.buffer = buffer;
  state.isUserFile = isUser;
  state.fileName = name;
  state.duration = buffer.duration;
  state.startSec = 0;
  state.endSec = buffer.duration;
  state.viewStart = 0;
  state.viewEnd = buffer.duration;
  state.playheadSec = 0;
  state.peaksKey = '';
  el('trackName').textContent = isUser ? name : (messages[state.lang] || messages.en).sampleTitle;
  updateTrackMeta();
  syncOverlayUI();
}

function loadDemoAudio() {
  // Synthesize demo buffer offline-safely without requiring user gesture (OfflineAudioContext fallback)
  let ctx = audioCtx;
  if (!ctx) {
    const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    ctx = Offline ? new Offline(2, 44100, 44100) : getCtx();
  }
  const demo = RingCutAudio.createDemoBuffer(ctx);
  applyBuffer(demo, 'ring-cut-sample', false);
}

async function loadAudioFile(file) {
  if (!file) return;
  const t = messages[state.lang] || messages.en;
  if (file.size > 50 * 1024 * 1024) {
    showToast(t.largeFileWarn, 3500);
  }
  try {
    const arr = await file.arrayBuffer();
    const ac = getCtx();
    const decoded = await ac.decodeAudioData(arr.slice(0));
    const cleanName = file.name.replace(/\.[^.]+$/, '') || 'audio';
    applyBuffer(decoded, cleanName, true);
    updateStatusNote(file.size > 50 * 1024 * 1024 ? t.largeFileWarn : '');
  } catch {
    showToast(t.decodeError, 3500);
  }
}

// Handle Dragging & Seeking
function bindHandle(handleEl, which) {
  let dragging = false;
  handleEl.addEventListener('pointerdown', e => {
    if (!state.buffer) return;
    e.preventDefault();
    e.stopPropagation();
    dragging = true;
    handleEl.setPointerCapture(e.pointerId);
  });
  handleEl.addEventListener('pointermove', e => {
    if (!dragging || !state.buffer) return;
    const rect = stage.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    let sec = pctToTime(pct);
    const minClip = Math.min(MIN_CLIP_SEC, state.duration);
    if (which === 'start') state.startSec = Math.max(0, Math.min(sec, state.endSec - minClip));
    else state.endSec = Math.min(state.duration, Math.max(sec, state.startSec + minClip));
    clampSelection();
    syncOverlayUI();
  });
  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    if (state.zeroCross && state.buffer) {
      if (which === 'start') state.startSec = RingCutAudio.findZeroCrossing(state.buffer, state.startSec);
      else state.endSec = RingCutAudio.findZeroCrossing(state.buffer, state.endSec);
      clampSelection();
    }
    state.playheadSec = which === 'start' ? state.startSec : Math.max(state.startSec, state.endSec - 0.5);
    syncOverlayUI();
  };
  handleEl.addEventListener('pointerup', endDrag);
  handleEl.addEventListener('pointercancel', endDrag);

  handleEl.addEventListener('keydown', e => {
    if (!state.buffer) return;
    const step = e.shiftKey ? 1 : e.altKey ? 0.01 : 0.1;
    let delta = 0;
    if (e.key === 'ArrowLeft') delta = -step;
    else if (e.key === 'ArrowRight') delta = step;
    else return;
    e.preventDefault();
    if (which === 'start') state.startSec += delta;
    else state.endSec += delta;
    clampSelection();
    syncOverlayUI();
  });
}

bindHandle(el('startHandle'), 'start');
bindHandle(el('endHandle'), 'end');

canvas.addEventListener('pointerdown', e => {
  if (!state.buffer) return;
  const rect = stage.getBoundingClientRect();
  const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
  const sec = pctToTime(pct);
  state.playheadSec = Math.max(state.startSec, Math.min(state.endSec, sec));
  if (state.isPlaying) startPlayback(state.playheadSec);
  else syncOverlayUI();
});

// Time Inputs
function bindTimeInput(inputEl, which) {
  const commit = () => {
    if (!state.buffer) return;
    const parsed = parseTime(inputEl.value);
    if (Number.isFinite(parsed)) {
      if (which === 'start') state.startSec = parsed;
      else state.endSec = parsed;
      clampSelection();
    }
    syncOverlayUI();
  };
  inputEl.addEventListener('change', commit);
  inputEl.addEventListener('blur', commit);
}
bindTimeInput(el('startInput'), 'start');
bindTimeInput(el('endInput'), 'end');

// Drag & drop audio files
let dragDepth = 0;
const dropZone = el('dropZone');
dropZone.addEventListener('dragenter', e => {
  if (!e.dataTransfer?.types?.includes('Files')) return;
  e.preventDefault();
  dragDepth++;
  el('dropBanner').hidden = false;
});
dropZone.addEventListener('dragover', e => {
  if (!e.dataTransfer?.types?.includes('Files')) return;
  e.preventDefault();
});
dropZone.addEventListener('dragleave', () => {
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) el('dropBanner').hidden = true;
});
dropZone.addEventListener('drop', e => {
  e.preventDefault();
  dragDepth = 0;
  el('dropBanner').hidden = true;
  const file = e.dataTransfer?.files?.[0];
  if (file) loadAudioFile(file);
});

// Primary Buttons & Controls
el('openBtn').onclick = () => el('fileInput').click();
el('fileInput').onchange = e => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (file) loadAudioFile(file);
};
el('sampleBtn').onclick = () => loadDemoAudio();
el('playBtn').onclick = togglePlay;
el('loopBtn').onclick = () => {
  state.loop = !state.loop;
  savePrefs();
  syncOverlayUI();
};
el('resetBtn').onclick = () => {
  if (!state.buffer) return;
  state.undoSnapshot = {
    startSec: state.startSec, endSec: state.endSec,
    fadeInSec: state.fadeInSec, fadeOutSec: state.fadeOutSec
  };
  state.startSec = 0;
  state.endSec = state.duration;
  state.viewStart = 0;
  state.viewEnd = state.duration;
  state.fadeInSec = 0.3;
  state.fadeOutSec = 1.2;
  state.playheadSec = 0;
  state.peaksKey = '';
  syncOverlayUI();
  const t = messages[state.lang] || messages.en;
  showToast(t.trimResetDone, 4000, t.undo, () => {
    if (!state.undoSnapshot) return;
    Object.assign(state, state.undoSnapshot);
    state.undoSnapshot = null;
    clampSelection();
    syncOverlayUI();
  });
};

// Zoom controls
function zoomAroundSelection(factor) {
  if (!state.buffer) return;
  const curSpan = state.viewEnd - state.viewStart;
  const newSpan = Math.max(Math.min(1, state.duration), Math.min(state.duration, curSpan * factor));
  const center = (state.startSec + state.endSec) * 0.5;
  let s = center - newSpan * 0.5;
  let e = center + newSpan * 0.5;
  if (s < 0) { e -= s; s = 0; }
  if (e > state.duration) { s = Math.max(0, s - (e - state.duration)); e = state.duration; }
  state.viewStart = s;
  state.viewEnd = e;
  state.peaksKey = '';
  syncOverlayUI();
}
el('zoomInBtn').onclick = () => zoomAroundSelection(0.5);
el('zoomOutBtn').onclick = () => zoomAroundSelection(2);
el('zoomFitBtn').onclick = () => {
  state.viewStart = 0;
  state.viewEnd = state.duration;
  state.peaksKey = '';
  syncOverlayUI();
};

// Fades
el('fadeInRange').oninput = e => {
  state.fadeInSec = Number(e.target.value);
  savePrefs();
  syncOverlayUI();
};
el('fadeOutRange').oninput = e => {
  state.fadeOutSec = Number(e.target.value);
  savePrefs();
  syncOverlayUI();
};

// Presets
function applyDurationPreset(targetSec) {
  if (!state.buffer) return;
  state.endSec = Math.min(state.duration, state.startSec + targetSec);
  if (state.endSec - state.startSec < Math.min(targetSec, state.duration)) {
    state.startSec = Math.max(0, state.endSec - targetSec);
  }
  clampSelection();
  syncOverlayUI();
}
el('preset30').onclick = () => applyDurationPreset(30);
el('preset40').onclick = () => applyDurationPreset(40);
el('presetFull').onclick = () => {
  if (!state.buffer) return;
  state.startSec = 0;
  state.endSec = state.duration;
  clampSelection();
  syncOverlayUI();
};

// Format buttons
for (const [id, fmt] of [['fmtMp3', 'mp3'], ['fmtM4r', 'm4r'], ['fmtWav', 'wav']]) {
  el(id).onclick = () => {
    state.format = fmt;
    savePrefs();
    syncOverlayUI();
  };
}

// Audio options in Help
el('bitrateSelect').onchange = e => {
  state.bitrate = Number(e.target.value) === 192 ? 192 : 128;
  savePrefs();
  updateExportUI();
};
el('normalizeToggle').onchange = e => {
  state.normalize = e.target.checked;
  savePrefs();
};
el('zeroCrossToggle').onchange = e => {
  state.zeroCross = e.target.checked;
  savePrefs();
};

// Export pipeline
function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.setAttribute('href', url);
  a.setAttribute('download', filename);
  document.body.append(a);
  a.click();
  a.remove();
  // Generous delay so iOS Safari completes download sheet safely.
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

el('cancelExportBtn').onclick = () => { state.exportCancelled = true; };

el('exportBtn').onclick = async () => {
  if (!state.buffer || state.isExporting) return;
  const t = messages[state.lang] || messages.en;
  if (state.format === 'm4r' && state.m4rMode === 'none') {
    showToast(t.m4rUnavailable, 3000);
    return;
  }

  state.isExporting = true;
  state.exportCancelled = false;
  el('progressWrap').hidden = false;
  el('progressBar').style.width = '4%';
  el('progressPct').textContent = '4%';
  updateExportUI();

  const onProgress = p => {
    const pct = Math.max(4, Math.min(100, Math.round(p * 100)));
    el('progressBar').style.width = pct + '%';
    el('progressPct').textContent = pct + '%';
  };
  const isCancelled = () => state.exportCancelled;

  try {
    const sr = state.buffer.sampleRate;
    const targetSr = state.format === 'mp3'
      ? RingCutAudio.pickMp3Rate(sr)
      : (state.format === 'm4r' ? ((sr === 44100 || sr === 48000) ? sr : 44100) : sr);

    const pcm = RingCutAudio.renderTrimmedPCM(state.buffer, {
      startSec: state.startSec,
      endSec: state.endSec,
      fadeInSec: state.fadeInSec,
      fadeOutSec: state.fadeOutSec,
      normalize: state.normalize,
      targetSampleRate: targetSr
    });

    let blob = null;
    if (state.format === 'wav') {
      blob = RingCutAudio.encodeWav(pcm);
      onProgress(1);
    } else if (state.format === 'mp3') {
      blob = await RingCutAudio.encodeMp3(pcm, state.bitrate, onProgress, isCancelled);
    } else if (state.format === 'm4r') {
      if (state.m4rMode === 'webcodecs') {
        blob = await RingCutAudio.encodeM4rWebCodecs(pcm, state.bitrate, onProgress, isCancelled);
      } else {
        blob = await RingCutAudio.encodeM4rMediaRecorder(getCtx(), pcm, onProgress, isCancelled);
      }
    }

    if (blob && !isCancelled()) {
      const safeBase = state.fileName.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim().slice(0, 48) || 'ring-cut';
      const outName = `${safeBase}-ringcut.${state.format}`;
      triggerDownload(blob, outName);
      showToast(`${t.exported} ${outName} (${RingCutAudio.formatBytes(blob.size)})`, 2600);
    }
  } catch {
    if (!isCancelled()) showToast(t.exportError, 3500);
  } finally {
    state.isExporting = false;
    el('progressWrap').hidden = true;
    el('progressBar').style.width = '0%';
    updateExportUI();
  }
};

// Help & Share (R053: personal utility -> Share placed at top of Help dialog)
el('help').onclick = () => dialog.showModal();
el('shareBtn').onclick = async () => {
  const t = messages[state.lang] || messages.en;
  const shareUrl = location.protocol === 'https:'
    ? 'https://peterkuo.github.io/ring-cut/'
    : location.href.split('#')[0];
  const payload = { title: t.appName, text: t.shareText, url: shareUrl };
  if (typeof navigator.share === 'function') {
    try { await navigator.share(payload); return; } catch (e) { if (e?.name === 'AbortError') return; }
  }
  const textToCopy = `${t.shareText}\n${shareUrl}`;
  try {
    await navigator.clipboard.writeText(textToCopy);
    showToast(t.shareCopied, 1800);
  } catch {
    showToast(shareUrl, 3000);
  }
};

// Keyboard shortcuts
document.addEventListener('keydown', e => {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
  const tag = e.target?.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
  if (e.key === '?' && !dialog.open) {
    e.preventDefault();
    dialog.showModal();
    return;
  }
  if (dialog.open) return;
  if (e.key === ' ') {
    e.preventDefault();
    togglePlay();
  } else if (e.key.toLowerCase() === 'i' && state.buffer) {
    e.preventDefault();
    state.startSec = state.playheadSec;
    clampSelection();
    syncOverlayUI();
  } else if (e.key.toLowerCase() === 'o' && state.buffer) {
    e.preventDefault();
    state.endSec = state.playheadSec;
    clampSelection();
    syncOverlayUI();
  } else if (e.key === '[' && state.buffer) {
    state.playheadSec = state.startSec;
    syncOverlayUI();
  } else if (e.key === ']' && state.buffer) {
    state.playheadSec = state.endSec;
    syncOverlayUI();
  }
});

let resizeRaf = 0;
window.addEventListener('resize', () => {
  cancelAnimationFrame(resizeRaf);
  resizeRaf = requestAnimationFrame(() => drawWaveform());
});

// Boot
loadPrefs();
translate();
loadDemoAudio();
RingCutAudio.detectM4rMode().then(mode => {
  state.m4rMode = mode;
  updateExportUI();
  updateStatusNote();
});
