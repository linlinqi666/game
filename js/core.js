// ============================================================
// core.js — Core infrastructure
// ============================================================


// ==== iGEM Perf: reusable radial-gradient cache ====
// CanvasGradient objects are resolved against the CURRENT transform at draw time,
// so a gradient built in LOCAL space (centered at 0,0) can be reused every frame
// after ctx.translate(cx, cy). This removes the per-frame createRadialGradient +
// addColorStop allocation from the hot render loops (viruses, spores, particles),
// which is the dominant Canvas2D cost at high entity counts.
const _gradCache = new Map();
function cachedGrad(key, ox, oy, r0, r1, stops) {
  const ck = key + '#' + Math.round(ox * 100) + '#' + Math.round(oy * 100) + '#' + r0 + '#' +
    Math.round(r1 * 100) + '#' + stops.map(s => s[0] + ':' + s[1]).join(',');
  let g = _gradCache.get(ck);
  if (!g) {
    g = ctx.createRadialGradient(ox, oy, r0, 0, 0, r1);
    for (let i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    _gradCache.set(ck, g);
  }
  return g;
}

// iGEM Perf: 原地压缩（in-place compaction）—— 移除 dead 元素，不分配新数组。
// 用于每仿真步调用的 updateSporeArray / updateViruses 等热路径，避免 .filter 每次产生新数组
// （10x 速下仿真步可达 ~10-20 步/帧，每步分配会显著抬升 GC 压力）。
function compactAlive(arr) {
  let w = 0;
  for (let i = 0; i < arr.length; i++) {
    const e = arr[i];
    if (e && e.alive) {
      if (w !== i) arr[w] = e;
      w++;
    }
  }
  arr.length = w;
  return arr;
}

// iGEM Perf: 统计 alive（可选 predicate 过滤）元素个数，不分配过滤后的新数组。
// 替代 checkWaveComplete / 波次补充逻辑里的 viruses.filter(v => v.alive).length 写法。
function countAlive(arr, pred) {
  let c = 0;
  for (let i = 0; i < arr.length; i++) {
    const e = arr[i];
    if (e && e.alive && (!pred || pred(e))) c++;
  }
  return c;
}

class ObjectPool {
  constructor(maxSize, factory) {
    this.pool = new Array(maxSize);
    this.maxSize = maxSize;
    this.size = 0;
    this.factory = factory;
    // 生成模板对象（浅拷贝基准）
    this.template = factory();
    this.template.alive = false;
    // Pre-allocate all objects
    for (let i = 0; i < maxSize; i++) {
      this.pool[i] = factory();
      this.pool[i].alive = false;
    }
    this.size = maxSize;
  }
  
  acquire() {
    // Find a dead object to reuse
    for (let i = 0; i < this.size; i++) {
      if (!this.pool[i].alive) {
        // 暗坑3修复：确保template中无引用类型字段，Object.assign浅拷贝安全
        // 所有孢子/粒子字段均为原始类型（number/boolean/null），安全使用浅拷贝
        Object.assign(this.pool[i], this.template);
        return this.pool[i];
      }
    }
    // No dead objects available
    return null;
  }
  
  releaseAll() {
    for (let i = 0; i < this.size; i++) {
      this.pool[i].alive = false;
    }
  }

  // P1 重构：对象池扩展——单对象归还与获取别名，便于后续 viruses/particles 接入
  // （见 REFACTOR_PLAN §3.4）。spores 已通过 sporesPool 使用本池。
  obtain() {
    return this.acquire();
  }
  release(obj) {
    if (obj) obj.alive = false;
  }
  
  getActive() {
    const active = [];
    for (let i = 0; i < this.size; i++) {
      if (this.pool[i].alive) {
        active.push(this.pool[i]);
      }
    }
    return active;
  }
  
  get length() { return this.size; }
  
  forEach(fn) {
    for (let i = 0; i < this.size; i++) {
      if (this.pool[i].alive) {
        fn(this.pool[i], i);
      }
    }
  }
}

// ===== Object Pool Initializations (must be after ObjectPool class definition) =====
sporesPool = new ObjectPool(500, () => ({
  x: 0, y: 0, w: 0, h: 0,
  speedX: 0, speedY: 0,
  hp: 1, maxHp: 1,
  alive: false,
  _viralLoad: 0,   // 病毒负荷
  _homing: false,   // 追踪
  _hasChain: false, // 链式传染
  _isBigSpore: false, // Boss大孢子
  _pierceCount: 0,  // 穿透次数
  _poisonTimer: 0,  // 毒性计时器
}));

effectsPool = new ObjectPool(300, () => ({
  x: 0, y: 0, vx: 0, vy: 0,
  life: 0, maxLife: 0,
  size: 0, color: '#fff',
  alive: false,
  radius: 0, type: null,
  // 扩展字段
  isHex: false, rot: 0, rotSpeed: 0,       // 六边形碎片
  text: '', strokeColor: '', scale: 1,       // 浮动文字
  targetX: 0, targetY: 0, t: 0,             // 连线粒子
  gravity: 0,                                // 重力
  ax: 0, ay: 0,                              // v420: 加速度（波次聚集粒子）
}));

// v420: 向后兼容别名
killParticlesPool = effectsPool;

// v420: 环形波池（max 10），用于冲击波效果
ringShockPool = new ObjectPool(10, () => ({
  x: 0, y: 0, radius: 0, maxRadius: 0,
  alpha: 0, color: '#fff', lineWidth: 2,
  shrinkPhase: false, shrinkTarget: 0,
  life: 0, maxLife: 0, alive: false,
}));


// ===== GeneRegistry + Effect 系统 =====
// 替代所有 window._gene* 和 window._synergy* 全局变量
class Effect {
  constructor(id, config) {
    this.id = id;
    this.config = config;
  }
  apply(ctx) { this.config.onApply && this.config.onApply(ctx); }
  tick(ctx, level = 1) { this.config.onTick && this.config.onTick(ctx, level); }
  remove(ctx) { this.config.onRemove && this.config.onRemove(ctx); }
}

var GENE_CTX_VERSION = 0; // P0 perf: 基因联动上下文缓存失效版本号（apply/remove/clear 时自增）

var GeneRegistry = {
  _genes: new Map(),
  _synergies: new Map(),
  _activeList: [],

  // 定时器管理
  _timers: {},
  setTimer(key, value) { this._timers[key] = value; },
  getTimer(key) { return this._timers[key] || 0; },
  tickTimer(key) { if (this._timers[key] && this._timers[key] > 0) this._timers[key]--; },

  // 数值统计管理
  _stats: {},
  setStat(key, value) { this._stats[key] = value; },
  getStat(key, defaultValue = 0) { return this._stats[key] !== undefined ? this._stats[key] : defaultValue; },

  isActive(geneId) { return this._genes.has(geneId) && this._genes.get(geneId).active; },
  getLevel(geneId) { return this._genes.has(geneId) ? this._genes.get(geneId).level : 1; },
  isSynergyActive(synergyId) { return this._synergies.has(synergyId) && this._synergies.get(synergyId).active; },

  apply(geneId, level) {
    if (level === undefined) level = 1;
    const gene = this._genes.get(geneId);
    if (gene) {
      gene.active = true;
      gene.level = level;
      // v463.BOSS-REWORK: 实验数据遥测 — 基因选取计数（每次获取/升级 +1）
      geneAcquireCount[geneId] = (geneAcquireCount[geneId] || 0) + 1;
      if (gene.effect) gene.effect.apply(gameCtx);
      if (!this._activeList.includes(geneId)) this._activeList.push(geneId);
      GENE_CTX_VERSION++; // P0 perf: 基因激活 → 联动上下文缓存失效
    }
  },

  remove(geneId) {
    const gene = this._genes.get(geneId);
    if (gene && gene.active) {
      if (gene.effect) gene.effect.remove(gameCtx);
      gene.active = false;
      this._activeList = this._activeList.filter(id => id !== geneId);
      GENE_CTX_VERSION++; // P0 perf: 基因移除 → 联动上下文缓存失效
    }
  },

  setSynergy(synergyId, active) {
    this._synergies.set(synergyId, { active });
  },

  tickAll(ctx) {
    for (const geneId of this._activeList) {
      const gene = this._genes.get(geneId);
      if (gene && gene.active && gene.effect) gene.effect.tick(ctx, gene.level);
    }
  },

  clear() {
    for (const geneId of [...this._activeList]) {
      const gene = this._genes.get(geneId);
      if (gene && gene.effect) gene.effect.remove(gameCtx);
    }
    this._activeList = [];
    this._synergies.clear();
    this._timers = {};   // 暗坑1修复：clear()必须完整重置timers和stats
    this._stats = {};
    GENE_CTX_VERSION++; // P0 perf: 重开 → 联动上下文缓存失效
  },

  register(geneId, effectConfig) {
    this._genes.set(geneId, {
      effect: effectConfig ? new Effect(geneId, effectConfig) : null,
      active: false,
      level: 1,
    });
  }
};

// gameCtx - 全局上下文对象，传递给所有 Effect
var gameCtx = {
  get player() { return player; },
  get viruses() { return viruses; },
  get spores() { return sporesPool.getActive(); },
  get ethanolTrails() { return ethanolTrails; },
  get bossSpores() { return bossSpores; },
  get viralLoad() { return viralLoad; },
  get atp() { return atp; },
  get glucose() { return glucose; },
  get gameState() { return gameState; },
  get waveNumber() { return waveNumber; },
  get sporeDamage() { return sporeDamage; },
  get killCount() { return killCount; },
  get totalKills() { return totalKills; },
  get killDamageBonus() { return killDamageBonus; },
  get fermentTimer() { return fermentTimer; },
  get killCounts() { return killCounts; },
  get getAtpCap() { return getAtpCap; },
  get getAtpGainMultiplier() { return getAtpGainMultiplier; },
};

// 注册所有基因效果
GeneRegistry.register('A1'); GeneRegistry.register('A2'); GeneRegistry.register('A3');
GeneRegistry.register('A4'); GeneRegistry.register('A5'); GeneRegistry.register('A6');
GeneRegistry.register('D1'); GeneRegistry.register('D2', {
  onApply() { GeneRegistry.setStat('decayRate', GeneRegistry.getLevel('D2') === 2 ? 0.14 : 0.10); },
  onRemove() { GeneRegistry.setStat('decayRate', 0.05); },
}); GeneRegistry.register('D3');
GeneRegistry.register('D4'); GeneRegistry.register('D5');
GeneRegistry.register('U1'); GeneRegistry.register('U2'); GeneRegistry.register('U3');
GeneRegistry.register('U4');
GeneRegistry.register('H1', {
  onApply() { GeneRegistry.setTimer('autophagyTimer', 3600); },
  onRemove() { GeneRegistry.setTimer('autophagyTimer', 0); },
}); GeneRegistry.register('H2'); GeneRegistry.register('H3'); GeneRegistry.register('H4');
GeneRegistry.register('C1'); GeneRegistry.register('C2', {
  onApply() { GeneRegistry.setTimer('freezeTimer', 0); },
  onRemove() { GeneRegistry.setTimer('freezeTimer', 0); },
}); GeneRegistry.register('C3'); GeneRegistry.register('C4');
GeneRegistry.register('S1'); GeneRegistry.register('S2'); GeneRegistry.register('S3');
GeneRegistry.register('S4'); GeneRegistry.register('S5');


function resizeCanvas() {
  const wrapper = document.getElementById('game-wrapper');
  const maxW = wrapper.clientWidth;
  const maxH = wrapper.clientHeight;
  const ratio = Math.min(maxW / canvas.width, maxH / canvas.height);
  scaleRatio = ratio;
  canvas.style.width = (canvas.width * ratio) + 'px';
  canvas.style.height = (canvas.height * ratio) + 'px';
  canvasOffsetX = (maxW - canvas.width * ratio) / 2;
  canvasOffsetY = (maxH - canvas.height * ratio) / 2;
}
window.addEventListener('resize', resizeCanvas);
window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 100));
resizeCanvas();

function canvasToGame(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (clientX - rect.left) / scaleRatio / SCALE,
    y: (clientY - rect.top) / scaleRatio / SCALE,
  };
}

if (DEBUG) console.log('Canvas initialized:', W, 'x', H, 'physical:', canvas.width, 'x', canvas.height, 'scale:', SCALE);



// ---- 音频引擎 (Web Audio API) ----

var AudioEngine = {
  ctx: null,
  muted: false,
  
  init() {
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.muted = localStorage.getItem('yeastMuted') === 'true';
    } catch(e) {
      this.muted = true;
    }
  },
  
  ensureContext() {
    if (!this.ctx) this.init();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },
  
  toggle() {
    this.muted = !this.muted;
    localStorage.setItem('yeastMuted', this.muted ? 'true' : 'false');
  },
  
  _play(freq, type, duration, freqEnd, vol) {
    if (this.muted || !this.ctx) return;
    this.ensureContext();
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (freqEnd) osc.frequency.linearRampToValueAtTime(freqEnd, t + duration);
    gain.gain.setValueAtTime(vol || 0.15, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + duration);
  },
  
  playShoot() {
    if (this.muted || !this.ctx) return;
    this.ensureContext();
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1200, t);
    osc.frequency.exponentialRampToValueAtTime(600, t + 0.05);
    gain.gain.setValueAtTime(0.06, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.05);
  },
  
  playKill() {
    this._play(800, 'sine', 0.1, 1200, 0.12);
  },
  
  playBossWarn() {
    if (this.muted || !this.ctx) return;
    this.ensureContext();
    const t = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(200, t + i * 0.2);
      gain.gain.setValueAtTime(0.08, t + i * 0.2);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.2 + 0.15);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t + i * 0.2);
      osc.stop(t + i * 0.2 + 0.15);
    }
  },
  
  playPowerUp() {
    this._play(400, 'sine', 0.15, 800, 0.15);
  },
  
  playFerment() {
    if (this.muted || !this.ctx) return;
    this.ensureContext();
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(80, t);
    osc.frequency.linearRampToValueAtTime(60, t + 2);
    gain.gain.setValueAtTime(0.05, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 2);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 2);
  },
  
  playGameOver() {
    this._play(600, 'sine', 1.0, 100, 0.2);
  },
  
  playWaveStart() {
    this._play(300, 'triangle', 0.2, 500, 0.1);
  },

  playAchievement() {
    if (this.muted || !this.ctx) return;
    this.ensureContext();
    const t = this.ctx.currentTime;
    const notes = [523, 659, 784, 1047]; // C5, E5, G5, C6
    for (let i = 0; i < notes.length; i++) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(notes[i], t + i * 0.1);
      gain.gain.setValueAtTime(0.1, t + i * 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.1 + 0.2);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t + i * 0.1);
      osc.stop(t + i * 0.1 + 0.2);
    }
  },

  // =========================================================================
  // 新增：程序化 BGM 层 + 反馈/演出 SFX
  // 依据 design/audio/ending-and-feedback-audio.md §4.2 / §4.3（阮和鸣 · audio-director）
  // 全程序化合成、零音频资产、沿用现有 _play / muted 范式。
  // 决策 A（已拍板）＝程序化合成：startBGM 内置 lookahead 调度器，按 §2.2 和弦循环
  // （C-G-Am-F）实时合成；stopBGM 释放振荡器 + 清调度定时器避免泄漏。
  // =========================================================================

  // ---- BGM 层状态（决策 A：程序化合成调度）----
  layerGain: { ui: 1, show: 1, music: 1, warn: 1 },
  _bgmTrack: null,
  _bgmNodes: [],
  _bgmMusicGain: null,
  _duckTimer: null,
  _bgmSchedulerTimer: null, // lookahead 调度定时器（25ms 轮询）
  _bgmChordIndex: 0,        // 当前和弦序号（C-G-Am-F 循环）
  _bgmNextNoteTime: 0,      // 下一和弦排程时间（ctx.currentTime 基准）
  _bgmBeatDur: 1.6667, // 每和弦时长（72 BPM × 2 拍 ≈ 1.667s）
  _dtNodes: [], _dtGain: null, _dtLfo: null, // 机制4：双重威胁张力床节点（§4.1）

  // 启动背景音乐床。trackId 预留（当前仅 'ending'）。
  // 决策 A（程序化合成）：C-G-Am-F 暖大调琶音循环 + sawtooth 低频铺底；
  // 音乐层增益 ≤ .10（R3）；同发 Voice ≤ 4（R2）；基于 ctx.currentTime 的 lookahead
  // 调度（25ms 定时器 + 100ms schedule-ahead），振荡器有限生命周期 + onended 修剪避免泄漏（§2.2）。
  startBGM(trackId) {
    this._bgmTrack = trackId;
    if (this.muted || !this.ctx) return;
    this.ensureContext();
    if (!this._bgmMusicGain) {
      this._bgmMusicGain = this.ctx.createGain();
      this._bgmMusicGain.gain.value = (this.layerGain.music || 1) * 0.10; // R3: 音乐层最弱 ≤ .10
      this._bgmMusicGain.connect(this.ctx.destination);
    }
    // 调度状态复位（支持重玩重复进入结局）
    this._bgmChordIndex = 0;
    this._bgmNextNoteTime = this.ctx.currentTime;
    this._bgmBeatDur = (60 / 72) * 2; // 72 BPM × 2 拍/和弦 ≈ 1.667s
    if (this._bgmSchedulerTimer) clearInterval(this._bgmSchedulerTimer);
    const self = this;
    this._bgmSchedulerTimer = setInterval(function () { self._bgmSchedulerTick(); }, 25); // 25ms lookahead 轮询
    this._bgmSchedulerTick(); // 立即排第一批，避免静音起拍
  },

  // 停止背景音乐并释放所有 BGM 节点（R2：必须释放振荡器避免泄漏）。
  stopBGM() {
    this._bgmTrack = null;
    if (this._bgmSchedulerTimer) { clearInterval(this._bgmSchedulerTimer); this._bgmSchedulerTimer = null; }
    if (typeof clearTimeout !== 'undefined' && this._duckTimer) { clearTimeout(this._duckTimer); this._duckTimer = null; }
    for (const n of this._bgmNodes) {
      try { if (typeof n.stop === 'function') n.stop(); } catch (e) {}
      try { n.disconnect(); } catch (e) {}
    }
    this._bgmNodes = [];
    if (this._bgmMusicGain) { try { this._bgmMusicGain.disconnect(); } catch (e) {} this._bgmMusicGain = null; }
  },

  // ---- BGM lookahead 调度器（决策 A）----
  // 每 25ms 轮询：把 [now, now+100ms) 窗口内的和弦排程出去；和弦音用有限生命周期振荡器，
  // 停止后 onended 自动从 _bgmNodes 修剪，避免节点无限增长（GC 友好）。
  _bgmSchedulerTick() {
    if (!this.ctx || !this._bgmMusicGain || !this._bgmSchedulerTimer) return;
    const AHEAD = 0.1; // 100ms schedule-ahead
    // §2.2 和弦走向 C-G-Am-F（每和弦 2 拍）：bass = sawtooth 低音根音，tones = sine/triangle 和弦音
    const CHORDS = [
      { bass: 65.41,  tones: [261.63, 329.63, 392.00] }, // C  (C4 E4 G4)
      { bass: 98.00,  tones: [196.00, 246.94, 293.66] }, // G  (G3 B3 D4)
      { bass: 110.00, tones: [220.00, 261.63, 329.63] }, // Am (A3 C4 E4)
      { bass: 87.31,  tones: [174.61, 220.00, 261.63] }, // F  (F3 A3 C4)
    ];
    while (this._bgmNextNoteTime < this.ctx.currentTime + AHEAD) {
      const chord = CHORDS[this._bgmChordIndex % CHORDS.length];
      this._scheduleChord(chord, this._bgmNextNoteTime, this._bgmBeatDur);
      this._bgmChordIndex++;
      this._bgmNextNoteTime += this._bgmBeatDur;
    }
  },

  _scheduleChord(chord, t, dur) {
    if (!this.ctx || !this._bgmMusicGain) return;
    // 低音根音（sawtooth，1 Voice）
    this._bgmVoice(chord.bass, 'sawtooth', t, dur * 0.96, 0.06);
    // 和弦音（2–3 个 sine/triangle，总 Voice ≤ 4，含 bass）
    for (let i = 0; i < chord.tones.length; i++) {
      const type = (i % 2 === 0) ? 'sine' : 'triangle';
      this._bgmVoice(chord.tones[i], type, t + i * 0.02, dur * 0.9, 0.035);
    }
  },

  _bgmVoice(freq, type, t, dur, vol) {
    if (!this.ctx || !this._bgmMusicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    // 柔和 attack/decay 避免咔哒声
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(this._bgmMusicGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
    const self = this;
    osc.onended = function () {
      try { gain.disconnect(); } catch (e) {}
      try { osc.disconnect(); } catch (e) {}
      const idx = self._bgmNodes.indexOf(osc);
      if (idx >= 0) self._bgmNodes.splice(idx, 1);
    };
    this._bgmNodes.push(osc);
  },

  // 临时压低音乐层增益（演出 sting 时压 BGM）。amount 0-1，ms 后恢复。
  duck(amount, ms) {
    if (!this.ctx) return;
    const target = Math.max(0, (this.layerGain.music || 1) - (amount || 0));
    if (this._bgmMusicGain) this._bgmMusicGain.gain.value = target * 0.10;
    if (typeof clearTimeout !== 'undefined' && this._duckTimer) clearTimeout(this._duckTimer);
    if (typeof setTimeout !== 'undefined') {
      this._duckTimer = setTimeout(() => {
        if (this._bgmMusicGain) this._bgmMusicGain.gain.value = (this.layerGain.music || 1) * 0.10;
        this._duckTimer = null;
      }, ms || 600);
    }
  },

  // 设置分层增益：layer ∈ 'ui' | 'show' | 'music' | 'warn'，v 为 0-1 增益系数。
  setLayerGain(layer, v) {
    if (!this.layerGain.hasOwnProperty(layer)) return;
    this.layerGain[layer] = Math.max(0, Math.min(1, v));
    if (layer === 'music' && this._bgmMusicGain && this.ctx) {
      this._bgmMusicGain.gain.value = this.layerGain.music * 0.10;
    }
  },

  // ---- 新增反馈/演出 SFX（§4.2；全程序化，沿用 _play 范式，无音频资产） ----

  // F2 精英击杀：比 playKill 更重。sine 600→900→1200(0.18s,.14) + square 150(0.2s,.10)
  playEliteKill() {
    if (this.muted || !this.ctx) return;
    this.ensureContext();
    this._play(600, 'sine', 0.18, 1200, 0.14);
    this._play(150, 'square', 0.2, null, 0.10);
  },

  // F3 多弹道解锁：sine 300→1200(0.25s,.12) + 琶音 C5-E5-G5（错位 0.08s 形成琶音）
  playUnlock() {
    if (this.muted || !this.ctx) return;
    this.ensureContext();
    this._play(300, 'sine', 0.25, 1200, 0.12);
    const t = this.ctx.currentTime;
    const notes = [523, 659, 784]; // C5 E5 G5
    for (let i = 0; i < notes.length; i++) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(notes[i], t + i * 0.08);
      gain.gain.setValueAtTime(0.10, t + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.08 + 0.2);
      osc.connect(gain); gain.connect(this.ctx.destination);
      osc.start(t + i * 0.08); osc.stop(t + i * 0.08 + 0.2);
    }
  },

  // v473 (eng-lead)：锁定受体反馈音（低沉方波短促下滑，明确的「拒绝/锁定」提示，区别于 playUnlock）
  playReceptorLock() {
    if (this.muted || !this.ctx) return;
    this.ensureContext();
    this._play(196, 'square', 0.10, 140, 0.10); // G3 方波下滑，听感为「叮—锁定」
  },

  // F4 阶段奖励选择：triangle/sine 双音 523→784(0.12s,.10)
  playRewardSelect() {
    this._play(523, 'triangle', 0.12, 784, 0.10);
  },

  // v485 (手感·P0)：有效结合确认音 —— 清脆明亮的双音 ping（高频 sine 1320→1760 极短 + triangle 泛音），
  // 与「正确受体命中」强绑定，让玩家通过听觉即时确认「做对了」。区别于 playKill（低沉）与 playUnlock（上扬琶音）。
  playBind() {
    if (this.muted || !this.ctx) return;
    this.ensureContext();
    const t = this.ctx.currentTime;
    const o1 = this.ctx.createOscillator();
    const g1 = this.ctx.createGain();
    o1.type = 'sine';
    o1.frequency.setValueAtTime(1320, t);
    o1.frequency.exponentialRampToValueAtTime(1760, t + 0.06);
    g1.gain.setValueAtTime(0.10, t);
    g1.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    o1.connect(g1); g1.connect(this.ctx.destination);
    o1.start(t); o1.stop(t + 0.1);
    const o2 = this.ctx.createOscillator();
    const g2 = this.ctx.createGain();
    o2.type = 'triangle';
    o2.frequency.setValueAtTime(2640, t + 0.02);
    g2.gain.setValueAtTime(0.05, t + 0.02);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    o2.connect(g2); g2.connect(this.ctx.destination);
    o2.start(t + 0.02); o2.stop(t + 0.13);
  },

  // F5 连杀里程碑：sine 基频随 tier(660/880/1175)(0.1s,.10)；tier 1/2/3 对应连杀 10/20/30
  playKillStreak(tier) {
    const f = [660, 880, 1175][(tier || 1) - 1] || 660;
    this._play(f, 'sine', 0.1, null, 0.10);
  },

  // 大结局 collapse：square 150(0.3s,.14) + 快速衰减扫频（square 400→80, 0.3s）
  playEndingSting() {
    if (this.muted || !this.ctx) return;
    this.ensureContext();
    this._play(150, 'square', 0.3, null, 0.14);
    this._play(400, 'square', 0.3, 80, 0.10);
  },

  // 大结局 purify：sine 200→2000(1.2s,.08) + 柔和 pad 渐入（sine 220 长音）
  playPurify() {
    if (this.muted || !this.ctx) return;
    this.ensureContext();
    this._play(200, 'sine', 1.2, 2000, 0.08);
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine'; osc.frequency.setValueAtTime(220, t);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(0.05, t + 1.0);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
    osc.connect(gain); gain.connect(this.ctx.destination);
    osc.start(t); osc.stop(t + 1.6);
  },

  // 大结局 project：sine 三音叠加渐强(0.8s,.10) G4-B4-D5 暖三和弦
  playProjectSwell() {
    if (this.muted || !this.ctx) return;
    this.ensureContext();
    const t = this.ctx.currentTime;
    const notes = [392, 494, 587];
    for (let i = 0; i < notes.length; i++) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(notes[i], t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.10, t + 0.4);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
      osc.connect(gain); gain.connect(this.ctx.destination);
      osc.start(t); osc.stop(t + 0.8);
    }
  },

  // 大结局 cast：角色铃音（§2.3）sine 基频(0.4s,.10)
  // charId ∈ 'echo' | 'taixi' | 'jipa' | 'erfa' | 'fusi'
  playCastChime(charId) {
    const freq = { echo: 880, taixi: 988, jipa: 1047, erfa: 1175, fusi: 1319 }[charId] || 880;
    this._play(freq, 'sine', 0.4, null, 0.10);
  },

  // =========================================================================
  // 机制4：双重威胁张力床（boss 不清场张力，§4.1）
  // 全程序化合成、零音频资产；节点释放严格遵循 §4.3（stopBGM 范式）避免振荡器泄漏。
  // =========================================================================

  // START：低音不和谐持续床（三全音 sawtooth 55/77.78Hz + 0.5Hz LFO 呼吸调制）。经 warn 层 ≤ .10（R3）。
  startDoubleThreat() {
    if (this.muted || !this.ctx) return;
    this.ensureContext();
    if (this._dtGain) return; // 防重入
    this._dtGain = this.ctx.createGain();
    this._dtGain.gain.value = 0;
    this._dtGain.gain.linearRampToValueAtTime((this.layerGain.warn || 1) * 0.09, this.ctx.currentTime + 0.6); // 0.6s 淡入
    this._dtGain.connect(this.ctx.destination);
    // 三全音不和谐低层（A1 + D#1）
    const a = this.ctx.createOscillator(); a.type = 'sawtooth'; a.frequency.value = 55;
    const b = this.ctx.createOscillator(); b.type = 'sawtooth'; b.frequency.value = 77.78;
    a.connect(this._dtGain); b.connect(this._dtGain);
    // 呼吸式 LFO（0.5Hz）调制 _dtGain
    this._dtLfo = this.ctx.createOscillator(); this._dtLfo.type = 'sine'; this._dtLfo.frequency.value = 0.5;
    const lfoGain = this.ctx.createGain(); lfoGain.gain.value = 0.025;
    this._dtLfo.connect(lfoGain); lfoGain.connect(this._dtGain.gain);
    a.start(); b.start(); this._dtLfo.start();
    this._dtNodes = [a, b, this._dtLfo, lfoGain];
  },

  // STOP：0.4s 淡出后释放全部节点（strict stop/disconnect 防泄漏，与 stopBGM 同构）
  stopDoubleThreat() {
    if (!this._dtGain) return;
    const t = this.ctx.currentTime;
    this._dtGain.gain.linearRampToValueAtTime(0.0001, t + 0.4); // 0.4s 淡出
    const nodes = this._dtNodes, gain = this._dtGain;
    setTimeout(() => {
      for (const n of nodes) { try { n.stop(); } catch (e) {} try { n.disconnect(); } catch (e) {} }
      try { gain.disconnect(); } catch (e) {}
    }, 450);
    this._dtNodes = []; this._dtGain = null; this._dtLfo = null;
  },

  // =========================================================================
  // 机制5：首 boss(W5) 登场预警音（教学向，区别于攻击预警 playBossWarn，§4.2）
  // 2 拍上行 square 160→200→260Hz，one-shot。
  // =========================================================================
  playFirstBossWarn() {
    if (this.muted || !this.ctx) return;
    this.ensureContext();
    const t = this.ctx.currentTime;
    const beat = (f0, f1, dur, vol, at) => {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'square'; o.frequency.setValueAtTime(f0, t + at); o.frequency.linearRampToValueAtTime(f1, t + at + dur);
      g.gain.setValueAtTime(vol, t + at); g.gain.exponentialRampToValueAtTime(0.001, t + at + dur);
      o.connect(g); g.connect(this.ctx.destination); o.start(t + at); o.stop(t + at + dur);
    };
    beat(160, 200, 0.28, 0.09, 0);      // 拍 1
    beat(200, 260, 0.30, 0.10, 0.34);   // 拍 2（上行，强调"登场"）
  },
};

// ---- 屏幕震动 ----

var PlayerAnalytics = {
  STORAGE_KEY: 'yeastGameHistory',
  MAX_HISTORY: 30,

  saveSession: function(session) {
    try {
      var history = this.loadHistory();
      history.push(session);
      if (history.length > this.MAX_HISTORY) {
        history = history.slice(history.length - this.MAX_HISTORY);
      }
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(history));
    } catch(e) {
      console.warn('PlayerAnalytics: Failed to save session', e);
    }
  },

  loadHistory: function() {
    try {
      return JSON.parse(localStorage.getItem(this.STORAGE_KEY) || '[]');
    } catch(e) { return []; }
  },

  clearHistory: function() {
    try { localStorage.removeItem(this.STORAGE_KEY); } catch(e) {}
  },

  getRecentGames: function(n) {
    var history = this.loadHistory();
    return history.slice(-n).reverse();
  },

  getStats: function() {
    var history = this.loadHistory();
    if (history.length === 0) return null;
    var totalGames = history.length;
    var totalSurvival = 0, totalWave = 0, maxScore = 0;
    var deathCauses = { viral_load: 0, crowd_breach: 0, boss_kill: 0, quit: 0 };
    var difficultyStats = { easy: { count: 0, totalWave: 0 }, normal: { count: 0, totalWave: 0 }, hard: { count: 0, totalWave: 0 } };
    var genePickCounts = {};
    var itemPickCounts = { bomb: 0, freeze: 0, shield_crowd: 0, cluster: 0, rapid: 0, damage: 0, multi: 0, chain: 0 };

    for (var i = 0; i < history.length; i++) {
      var g = history[i];
      totalSurvival += g.survivalTime || 0;
      totalWave += g.wave || 0;
      if (g.score > maxScore) maxScore = g.score;
      if (g.deathCause && deathCauses[g.deathCause] !== undefined) deathCauses[g.deathCause]++;
      if (g.difficulty && difficultyStats[g.difficulty]) {
        difficultyStats[g.difficulty].count++;
        difficultyStats[g.difficulty].totalWave += g.wave || 0;
      }
      if (g.genesPicked) {
        for (var j = 0; j < g.genesPicked.length; j++) {
          var gid = g.genesPicked[j].geneId;
          genePickCounts[gid] = (genePickCounts[gid] || 0) + 1;
        }
      }
      if (g.itemPickups) {
        for (var k in g.itemPickups) {
          if (itemPickCounts[k] !== undefined) itemPickCounts[k] += g.itemPickups[k];
        }
      }
    }

    return {
      totalGames: totalGames,
      avgSurvivalTime: Math.round(totalSurvival / totalGames),
      avgWave: Math.round(totalWave / totalGames * 10) / 10,
      maxScore: maxScore,
      deathCauses: deathCauses,
      difficultyStats: difficultyStats,
      genePickCounts: genePickCounts,
      itemPickCounts: itemPickCounts
    };
  },

  updateGlobalItemStats: function(type) {
    try {
      var stats = JSON.parse(localStorage.getItem('yeastItemStats') || '{}');
      stats[type] = (stats[type] || 0) + 1;
      localStorage.setItem('yeastItemStats', JSON.stringify(stats));
    } catch(e) {}
  },

  getGlobalItemStats: function() {
    try {
      return JSON.parse(localStorage.getItem('yeastItemStats') || '{}');
    } catch(e) { return {}; }
  }
};

