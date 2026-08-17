// ============================================================
// entities.js — Game entities
// ============================================================

function initPlayer() {
  player = {
    x: W / 2 - Math.round(25 * ENTITY_SCALE),
    y: LAYOUT.playerY,
    w: Math.round(50 * ENTITY_SCALE),
    h: LAYOUT.playerH,
    invincible: false,
    invincibleTimer: 0,
    alive: true,
    _atpBlocked: 0, // iGEM: H5N1 organ strike ATP block timer
    // ==== P2: 道具副作用状态 ====
    _clusterDebuff: 0,
    _chainDebuff: 0,
    _atpShield: 0,
  };
}

function updatePlayer() {
  // pace-boss-ending v1.1 §3.4：玩家受击（病毒载量上升）→ 连杀清零
  if (viralLoad > (player._lvPrev || 0)) killStreak = 0;
  // 基因-道具联动：玩家速度
  const glPlayer = getGeneLinkContext();
  // D4联动: 膜流动性×信号转导 - 移速+15%
  // C4联动: 趋化因子×信号转导 - 移速+20%
  const speedBonus = 1 + glPlayer.speedBonus + glPlayer.moveSpeedBonus;
  // iGEM Layout Strategy: Coronavirus slow debuff — reduces movement speed by 40%
  const baseSpeed = playerSpeed * speedBonus * stageRewardMods.moveSpeedMul * growthMods.moveSpeedMul * eliteBonusMods.moveSpeedMul;
  // pace-boss-ending v1.1 §3.3：侵染/减速弹命中 → _infectSlow 减速（与 _slowDebuff 同效）
  const speed = (player._slowDebuff > 0 || player._infectSlow > 0) ? baseSpeed * 0.6 : baseSpeed;
  if (!isDragging) {
    if (keys['a'] || keys['A'] || keys['ArrowLeft']) {
      player.x -= speed;
    }
    if (keys['d'] || keys['D'] || keys['ArrowRight']) {
      player.x += speed;
    }
  }
  if (player.x < 0) player.x = 0;
  if (player.x + player.w > W) player.x = W - player.w;

  if (player.invincible) {
    player.invincibleTimer--;
    if (player.invincibleTimer <= 0) {
      player.invincible = false;
    }
  }
  // iGEM Layout Strategy: Debuff timers — decrement each frame
  if (player._accuracyDebuff > 0) player._accuracyDebuff--;
  if (player._slowDebuff > 0) player._slowDebuff--;
  if (player._infectSlow > 0) player._infectSlow--; // pace-boss-ending §3.3：侵染弹减速计时
  player._lvPrev = viralLoad; // pace-boss-ending §3.4：记录每帧病毒载量用于受击检测
}

// 根据滑块 x 坐标更新游戏速度（开局界面使用）
function updateGameSpeedForStart(x) {
  const sliderX = W / 2 - Math.round(100 * UI_SCALE), sliderW = Math.round(200 * UI_SCALE);
  const ratio = Math.max(0, Math.min(1, (x - sliderX) / sliderW));
  gameSpeed = Math.round((1.0 + ratio * 9.0) * 10) / 10; // v463.BOSS-REWORK: 1.0 ~ 10.0，步进0.1
}

// ---- 代谢超频 ----
function triggerFermentation() {
  if (gameState !== 'playing') return;
  const fermentCost = 25 - (GeneRegistry.isActive('S4') ? (GeneRegistry.getLevel('S4') === 2 ? 10 : 5) : 0);
  // v485 (手感·P1)：发酵失败即时反馈 —— 条件不满足时不再静默吞掉，转为 DCZ 按钮上方浮动文字，
  // 消除「按了键却没反应」的沮丧感（与 receptorLock 反馈同源思路）。
  if (atp < fermentCost) {
    const fr = (typeof getFermentButtonRect === 'function') ? getFermentButtonRect() : null;
    if (fr && typeof spawnFloatText === 'function') {
      spawnFloatText(fr.x + fr.w / 2, fr.y - Math.round(14 * UI_SCALE), 'ATP 不足', '#FFCDD2', { size: 16, life: 60, vy: -1.5 });
    }
    return;
  }
  if (fermentCooldown > 0) {
    const fr = (typeof getFermentButtonRect === 'function') ? getFermentButtonRect() : null;
    if (fr && typeof spawnFloatText === 'function') {
      spawnFloatText(fr.x + fr.w / 2, fr.y - Math.round(14 * UI_SCALE), '冷却中', '#FFE0B2', { size: 16, life: 60, vy: -1.5 });
    }
    return;
  }
  atp -= fermentCost;
  // B4: 阶段奖励 代谢超频优化 — DCZ 持续延长 / 冷却缩短
  fermentTimer = Math.round((GeneRegistry.isSynergyActive('metabolicStorm') ? 420 : 300) * stageRewardMods.dcDurationMul);
  fermentCooldown = Math.round((GeneRegistry.isSynergyActive('metabolicStorm') ? 600 : 900) * stageRewardMods.dcCooldownMul);
  totalFermentTriggers++;
  AudioEngine.playFerment();
}

// P0 perf: 玩家主体渐变缓存（本地坐标，translate 复用；仅在精灵回退时构建）
var _playerBodyGradCache = null;
var _playerBodyGradW = -1, _playerBodyGradH = -1;
function _getPlayerBodyGrad(w, h) {
  if (_playerBodyGradCache && _playerBodyGradW === w && _playerBodyGradH === h) return _playerBodyGradCache;
  const g = ctx.createRadialGradient(-w * 0.1, -h * 0.1, w * 0.05, 0, 0, w * 0.45);
  g.addColorStop(0, '#FFFEF5');
  g.addColorStop(0.5, '#E8C97A');
  g.addColorStop(1, '#C9A66B');
  _playerBodyGradCache = g;
  _playerBodyGradW = w;
  _playerBodyGradH = h;
  return g;
}

function drawPlayer() {
  if (player.invincible && Math.floor(gameTime / 6) % 2 === 0) {
    ctx.globalAlpha = 0.3;
  }

  const cx = player.x + player.w / 2;
  const cy = player.y + player.h / 2;

  // PIXEL-ENG-01: 试点 — 玩家酵母优先用像素精灵，按 PIXEL_SCALE 取整对齐像素网格；
  // 缺失素材时回落现有矢量绘制（fallback 保持原样）。
  // P0 仅提供 idle 单帧；发酵/拖拽状态变体放 P1。
  const px = pixelRound(player.x);
  const py = pixelRound(player.y);
  const pw = pixelRound(player.w);
  const ph = pixelRound(player.h);
  // PIXEL-ENG-03: 按游戏状态选帧（发酵 / 受击 i-frame / 拖拽辉光 / 待机）
  let spriteKey = 'player_yeast_idle';
  if (fermentTimer > 0) spriteKey = 'player_yeast_ferment';
  else if (player.invincible) spriteKey = 'player_yeast_hit';
  else if (isDragging) spriteKey = 'player_yeast_glow';

  if (pixelSpriteReady(spriteKey)) {
    // 像素精灵路径：精灵自带发光层，无需实时阴影模糊（避免破坏像素硬边）
    ctx.shadowBlur = 0;
    drawPixelSprite(spriteKey, px, py, pw, ph, COL.accent);
  } else {
    // ---- 现有矢量绘制（fallback，保持原样）----
    // 外发光 (healing warm glow)
    if (fermentTimer > 0) {
      ctx.shadowColor = '#FFA726';
      ctx.shadowBlur = Math.round(18*UI_SCALE) + Math.sin(gameTime / 6) * 6;
    } else if (player.invincible) {
      ctx.shadowColor = '#E57373';
      ctx.shadowBlur = Math.round(14*UI_SCALE) + Math.sin(gameTime / 6) * 6;
    } else if (isDragging) {
      // iGEM Layout Strategy: Visual feedback for drag — subtle warm pulse confirms touch capture
      ctx.shadowColor = '#FFF8E1';
      ctx.shadowBlur = Math.round(12*UI_SCALE) + Math.sin(gameTime / 12) * 4;
    } else {
      ctx.shadowColor = '#C9A66B';
      ctx.shadowBlur = Math.round(20*UI_SCALE) + Math.sin(gameTime / 30) * 5;
    }

    // iGEM Layout Strategy: Sprite-priority rendering — use hand-drawn yeast texture for visual richness,
    // fall back to geometric ellipse only when sprite fails to load.
    drawPixelEntity(ctx, spriteKey, cx, cy, player.w, player.h, () => {
      // 主体 — 酵母细胞椭圆 (healing warm cream)
      // P0 perf: 玩家主体渐变按 (w, h) 缓存为本地坐标，translate(cx,cy) 复用（仅在精灵回退时构建）
      const bodyGrad = _getPlayerBodyGrad(player.w, player.h);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, player.w / 2.5, player.h / 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 内层高光
      ctx.fillStyle = 'rgba(255,248,225,0.7)';
      ctx.beginPath();
      ctx.ellipse(cx, cy - Math.round(3 * ENTITY_SCALE), player.w / 5, player.h / 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // 出芽标记 (酵母特征)
      ctx.fillStyle = '#D4A84B';
      ctx.beginPath();
      ctx.arc(cx + player.w / 3, cy - player.h / 3, Math.round(5 * ENTITY_SCALE) + Math.sin(gameTime / 18) * 1, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;

  // v420: ATP shield visual - semi-transparent blue sphere
  if (player._atpShield > 0) {
    const atpFlash = Math.floor(gameTime / 6) % 2 === 0;
    const shieldAlpha = atpFlash ? 0.2 : 0.35;
    // iGEM Perf: Manual globalAlpha save/restore instead of ctx.save/restore
    const _ga = ctx.globalAlpha;
    ctx.globalAlpha = shieldAlpha;
    const shieldGrad = ctx.createRadialGradient(cx, cy, player.w * 0.3, cx, cy, player.w * 0.6);
    shieldGrad.addColorStop(0, 'rgba(100, 180, 255, 0.1)');
    shieldGrad.addColorStop(0.7, 'rgba(100, 180, 255, 0.3)');
    shieldGrad.addColorStop(1, 'rgba(100, 180, 255, 0)');
    ctx.fillStyle = shieldGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, player.w * 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(100, 180, 255, 0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.globalAlpha = _ga;
  }
}

// ---- 病毒 ----

// pace-boss-ending.md v1.1 §2.2：20 波固定节奏表（保留 20 波 / 目标 1x≈480s 游戏内）。
// n=小兵预算(生效值), m=同屏上限, b=批次间隔(秒), s=软上限(秒，到点强制清场，≈本波目标游戏内秒)。
// 主 Boss 波 {5,10,15,20} 纯 Boss 战，残余≤6 协战（setupNextWave 覆盖）；精英波 {2,4,7,9,12,14,17,19} 带 Mini-Boss。
var WAVE_TABLE = [
  { n: 14, m: 10, b: 0.9,  s: 14 }, // 1  P1 普通（v485：加密出怪+降间隔，避免开局空窗发慌）
  { n: 18, m: 12, b: 0.85, s: 17 }, // 2  P1 精英 + Mini·腺病毒变异株
  { n: 16, m: 12, b: 0.85, s: 14 }, // 3  P1 普通（前 6 种混合）
  { n: 16, m: 12, b: 1.0,  s: 18 }, // 4  P1 精英 + Mini·乙型流感变异株
  { n: 6,  m: 6,  b: 1.6,  s: 36 }, // 5  P1 主Boss H1N1（协战残余≤6）
  { n: 14, m: 12, b: 1.0,  s: 15 }, // 6  P2 普通（冠状病毒+hMPV 登场）
  { n: 18, m: 14, b: 0.95, s: 19 }, // 7  P2 精英 + Mini·hMPV变异株
  { n: 16, m: 14, b: 0.95, s: 15 }, // 8  P2 普通（前 11 种混合）
  { n: 20, m: 16, b: 0.9,  s: 19 }, // 9  P2 精英 + Mini·博卡病毒变异株
  { n: 6,  m: 6,  b: 1.5,  s: 38 }, // 10 P2 主Boss H3N2
  { n: 18, m: 16, b: 0.9,  s: 16 }, // 11 P3 普通（RSV+呼肠孤病毒）
  { n: 22, m: 18, b: 0.85, s: 20 }, // 12 P3 精英 + Mini·RSV变异株
  { n: 20, m: 18, b: 0.85, s: 16 }, // 13 P3 普通（前 14 种混合）
  { n: 24, m: 20, b: 0.8,  s: 20 }, // 14 P3 精英 + Mini·麻疹变异株
  { n: 6,  m: 6,  b: 1.4,  s: 40 }, // 15 P3 主Boss H5N1（带自愈节奏）
  { n: 22, m: 20, b: 0.8,  s: 16 }, // 16 P4 普通（腮腺炎 + 全池混合，密度峰值起点）
  { n: 26, m: 22, b: 0.75, s: 21 }, // 17 P4 精英 + Mini·腮腺炎变异株
  { n: 24, m: 22, b: 0.75, s: 16 }, // 18 P4 普通（全池混编）
  { n: 28, m: 24, b: 0.7,  s: 21 }, // 19 P4 精英（峰值）+ Mini·混编精英
  { n: 6,  m: 6,  b: 1.3,  s: 48 }, // 20 P4 最终Boss H7N9（HP≤50% 召 H5N6 二阶段）→ 阶段奖励→结局
];

function getWaveVirusCount(waveNumber) {
  if (waveNumber >= 1 && waveNumber <= 20) return WAVE_TABLE[waveNumber - 1].n;
  return Math.round(110 + (waveNumber - 20) * 12); // 无尽模式兜底
}

function getWaveMaxOnScreen(waveNumber) {
  if (waveNumber >= 1 && waveNumber <= 20) return WAVE_TABLE[waveNumber - 1].m;
  return 33 + (waveNumber - 20); // 无尽模式兜底
}

function getWaveBatchInterval(waveNumber) {
  let b;
  if (waveNumber >= 1 && waveNumber <= 20) b = WAVE_TABLE[waveNumber - 1].b;
  else b = Math.max(0.6, 0.8 - (waveNumber - 20) * 0.02);
  return Math.round(b * 60); // 秒→帧
}

function getWaveSoftCapFrames(waveNumber) {
  let s;
  if (waveNumber >= 1 && waveNumber <= 20) s = WAVE_TABLE[waveNumber - 1].s;
  else s = 34 + (waveNumber - 20);
  return Math.round(s * 60); // 秒→帧
}

function setupNextWave() {
  // v463 反馈修复：Boss 波(5/10/15/20) 纯 Boss、不刷普通小兵；
  // v463.BOSS-REWORK (B8): 但保留残余(≤6) 供 Boss 战低速刷新协战（落实决策②，不再清场）
  waveVirusRemaining = (waveNumber % 5 === 0) ? 6 : getWaveVirusCount(waveNumber);
  waveResidualSpawnTimer = 0;
  waveMaxOnScreen = getWaveMaxOnScreen(waveNumber);
  waveBatchInterval = getWaveBatchInterval(waveNumber);
  softCapFrames = getWaveSoftCapFrames(waveNumber);
  waveBaseTime = Math.max(30, waveVirusRemaining / waveMaxOnScreen * waveBatchInterval / 60);
  waveBatchTimer = 0;
  waveVirusAlive = 0;
  waveElapsed = 0;
}

function getWaveConfig() {
  const diff = getDifficultyMultipliers();
  // 波次决定生成间隔（数字越大→间隔越久→出病毒越慢）
  let interval;
  if (waveNumber <= 5) {
    const configs = [90, 78, 68, 58, 50];
    interval = configs[waveNumber - 1];
  } else {
    interval = Math.max(30, 60 - waveNumber * 1.5);
  }
  return { interval: Math.round(interval * diff.interval) };
}

function getAvailableVirusTypes() {
  // v2 §3.1 分阶段解锁门控：Phase A(W1-10) 仅 orthomyxo+naked（R_HA+R_NAKED）；
  // Phase B(W11+) 解锁 enveloped+picorna（R_ENV+R_PIC），与受体解锁同波。
  if (waveNumber <= 1) return ['influenza', 'rhinovirus'];
  if (waveNumber <= 2) return ['influenza', 'rhinovirus', 'adenovirus'];
  if (waveNumber <= 3) return ['influenza', 'rhinovirus', 'adenovirus', 'influenzab'];
  if (waveNumber <= 4) return ['influenza', 'rhinovirus', 'adenovirus', 'influenzab', 'influenzac'];
  if (waveNumber <= 5) return ['influenza', 'rhinovirus', 'adenovirus', 'influenzab', 'influenzac', 'parainfluenza3'];
  if (waveNumber <= 6) return ['influenza', 'rhinovirus', 'adenovirus', 'influenzab', 'influenzac', 'parainfluenza3', 'reovirus'];
  if (waveNumber <= 10) return ['influenza', 'rhinovirus', 'adenovirus', 'influenzab', 'influenzac', 'parainfluenza3', 'reovirus']; // W7–10：Phase A 全集（7 种）
  if (waveNumber <= 11) return ['influenza', 'rhinovirus', 'adenovirus', 'influenzab', 'influenzac', 'parainfluenza3', 'reovirus', 'coronavirus', 'hmpv'];
  if (waveNumber <= 12) return ['influenza', 'rhinovirus', 'adenovirus', 'influenzab', 'influenzac', 'parainfluenza3', 'reovirus', 'coronavirus', 'hmpv', 'bocavirus', 'evd68'];
  if (waveNumber <= 13) return ['influenza', 'rhinovirus', 'adenovirus', 'influenzab', 'influenzac', 'parainfluenza3', 'reovirus', 'coronavirus', 'hmpv', 'bocavirus', 'evd68', 'rsv', 'hpev'];
  if (waveNumber <= 14) return ['influenza', 'rhinovirus', 'adenovirus', 'influenzab', 'influenzac', 'parainfluenza3', 'reovirus', 'coronavirus', 'hmpv', 'bocavirus', 'evd68', 'rsv', 'hpev', 'measles'];
  if (waveNumber <= 15) return ['influenza', 'rhinovirus', 'adenovirus', 'influenzab', 'influenzac', 'parainfluenza3', 'reovirus', 'coronavirus', 'hmpv', 'bocavirus', 'evd68', 'rsv', 'hpev', 'measles', 'mumps'];
  return ['influenza', 'rhinovirus', 'adenovirus', 'influenzab', 'influenzac', 'parainfluenza3', 'reovirus', 'coronavirus', 'hmpv', 'bocavirus', 'evd68', 'rsv', 'hpev', 'measles', 'mumps']; // W16+ 15 种全可用
}


function spawnVirus() {
  const diff = getDifficultyMultipliers();
  const available = getAvailableVirusTypes();
  // v460: 加权随机（甲流权重不平等 · 维度2）——只在当前可用类型里筛出权重，按权重随机选
  const weighted = [];
  for (const t of available) {
    const w = ENCOUNTER_WEIGHTS[t];
    if (w === undefined) continue;
    for (let i = 0; i < w; i++) weighted.push(t);
  }
  const types = weighted.length > 0 ? weighted : available;
  const type = types[Math.floor(Math.random() * types.length)];
  const level = getVariantLevel();
  const virusData = VIRUS_CATALOG.viruses.find(v => v.type === type);
  const variant = virusData ? virusData.variants.find(v => v.level === level) : null;
  const levelHpMultiplier = variant ? variant.hpMul : 1.0;
  const levelSpeedMultiplier = variant ? variant.spMul : 1.0;
  const baseHp = virusData.baseHp;
  const baseSpeed = virusData.baseSpeed;
  // ==== P2: 台阶式血量 - 每5波一个台阶，台阶内血量不变 ====
  const phaseMul = getPhaseMultiplier(waveNumber, 'hp');
  // v460: 甲流权重不平等 · 维度3 —— IAV 在目录基准上额外 ×1.25 血量（仅 spawn 叠加，不改目录）
  const hp = Math.ceil(baseHp * levelHpMultiplier * phaseMul * diff.hp * (type === 'influenza' ? INFLUENZA_AFFINITY_HP : 1));
  const speedPhaseMul = getPhaseMultiplier(waveNumber, 'speed');
  const chainSpeedBonus = (player._chainDebuff || 0);
  // v460: 甲流权重不平等 · 维度3 —— IAV 额外 ×1.15 速度（上限 2.0）
  const speed = Math.min(2.0, baseSpeed * levelSpeedMultiplier * speedPhaseMul * diff.speed * (1 + chainSpeedBonus) * (type === 'influenza' ? INFLUENZA_AFFINITY_SPEED : 1));
  const size = Math.round(virusData.size * ENTITY_SCALE);
  const v = {
    x: Math.random() * (W - 60) + 10,
    y: -size - Math.random() * 120,
    w: size,
    h: size,
    speedX: 0,
    speedY: speed,
    hp: hp,
    maxHp: hp,
    type: type,
    familyTag: VIRUS_FAMILY[type] || 'unknown', // R2: 抗原家族标签（familyTag↔receptorType 单一来源在 config.js）
    level: level,
    color: virusData.color,
    alive: true,
    bindState: 'none',   // R2: 'none' | 'weak' | 'effective'（结合判定结果，systems 写、render 只读）
    fluoAlpha: 0,        // R2: 荧光表达强度 0..1（有效结合后点亮）
    _weakBindTimer: 0,   // R2: 弱结合减速剩余帧
    image: null,
    rot: 0,
    rotSpeed: (Math.random() - 0.5) * 0.02,
    sparkTimer: 0,
    sparkPhase: Math.random() * Math.PI * 2,
    // v420: 生成特效 — 旋转紫色漩涡淡入
    _spawnTimer: 30,
    _spawnPhase: Math.random() * Math.PI * 2,
  };
  // iGEM Layout Strategy: Virus-specific spawn traits — each type has unique size/speed/ability modifiers
  if (type === 'rhinovirus') {
    // Tiny Dodger: smaller hitbox, faster movement
    v.w = Math.round(v.w * 0.7);
    v.h = Math.round(v.h * 0.7);
    v.speedY *= 1.2;
  }
  if (type === 'adenovirus') {
    // Heavy Blocker: larger hitbox
    v.w = Math.round(v.w * 1.2);
    v.h = Math.round(v.h * 1.2);
    v.isHardCapsid = true; // v2 §8.9：标记「坚硬衣壳」，render 头顶画药丸（匹配恒满伤，仅以高血量+可见标签体现）
  }
  if (type === 'coronavirus') {
    // Stealth Ambusher: starts invisible, bursts at midline
    v._stealth = true;
    v._speedBurst = 0;
  }
  if (type === 'rsv') {
    // Syncytial Fusion: flattened ellipse
    v.w = size;
    v.h = Math.round(size * 0.75);
    v._fused = false;
    v._fusionCount = 0;
  }
  // ===== v460: 新病毒类型专属轻量 tweaks（不实现复杂机制，仅命中箱/速度/潜行/减伤） =====
  if (type === 'bocavirus') {
    // 体积极小、命中箱×0.7、速度最快（天然难命中）
    v.w = Math.round(v.w * 0.7);
    v.h = Math.round(v.h * 0.7);
    v.speedY *= 1.15;
  }
  if (type === 'evd68') {
    // 小命中箱×0.85（无力减益机制暂缓）
    v.w = Math.round(v.w * 0.85);
    v.h = Math.round(v.h * 0.85);
  }
  if (type === 'hmpv') {
    // 复用 coronavirus 潜行行为：上半屏潜伏（半透明，不被自动索敌），过中线显形并加速冲刺
    v._stealth = true;
    v._speedBurst = 0;
  }
  if (type === 'reovirus') {
    // 双层衣壳物理屏障：自带 25% 固定伤害减免（handleBulletVirus 中 *=0.75）
    v._damageReduction = 0.25;
  }
  // R2: 新家族首次出现 → assist 高亮建议受体（硬核档默认关闭；已匹配则不提示）
  if (typeof seenFamilies !== 'undefined' && !seenFamilies[VIRUS_FAMILY[type]]) {
    seenFamilies[VIRUS_FAMILY[type]] = true;
    if (typeof assistEnabled !== 'undefined' && assistEnabled &&
        typeof suggestedReceptor !== 'undefined' && typeof activeReceptor !== 'undefined') {
      const _frec = FAMILY_RECEPTOR[VIRUS_FAMILY[type]];
      if (_frec && _frec !== activeReceptor) suggestedReceptor = _frec;
    }
  }
  // v474：首次「无包膜病毒（naked 家族：鼻病毒 W1 / 腺病毒 W2）」遭遇 → 一次性提示卡（§4.2）
  // 门控按家族而非波次（R4）：当前鼻病毒在 W1、腺病毒在 W2 即属 naked 家族，首次出现即触发。
  if (isTutorialEnabled() && typeof FAMILY_RECEPTOR !== 'undefined' && FAMILY_RECEPTOR[VIRUS_FAMILY[type]] === 'R_NAKED' &&
      typeof receptorNakedShown !== 'undefined' && !receptorNakedShown && waveNumber >= 2) {
    receptorNakedShown = true;
    receptorNakedTimer = 480; // ~8s @60fps
  }
  viruses.push(v);
}

// v463.BOSS-REWORK (B8): Boss 波残余协战弱病毒（低血低速，纯填充，可被清理）
function spawnVirusWeak() {
  const type = 'influenza'; // 最基础类型，命中稳定
  const virusData = VIRUS_CATALOG.viruses.find(v => v.type === type);
  const size = Math.round(virusData.size * ENTITY_SCALE * 0.85);
  const hp = Math.max(1, Math.round(virusData.baseHp * 0.35)); // 弱血：约 35% 基准
  const v = {
    x: Math.random() * (W - 60) + 10,
    y: -size - Math.random() * 120,
    w: size, h: size,
    speedX: 0,
    speedY: Math.min(1.4, virusData.baseSpeed * 0.6),
    hp: hp, maxHp: hp,
    type: type, level: 1,
    familyTag: VIRUS_FAMILY[type] || 'unknown', // R2
    bindState: 'none', fluoAlpha: 0, _weakBindTimer: 0, // R2
    color: virusData.color, alive: true,
    image: null, rot: 0,
    rotSpeed: (Math.random() - 0.5) * 0.02,
    sparkTimer: 0, sparkPhase: Math.random() * Math.PI * 2,
    _spawnTimer: 30, _spawnPhase: Math.random() * Math.PI * 2,
    _isBossResidual: true, // 标记：Boss 波协战残余
  };
  viruses.push(v);
}


function initViruses() {
  viruses = [];
  capsidDebris = [];
  virusTimer = 0;
  virusInterval = 120;
  waveNumber = 1;
  waveTimer = 0;
  // Setup first wave with new batch system
  waveVirusRemaining = getWaveVirusCount(waveNumber);
  waveMaxOnScreen = getWaveMaxOnScreen(waveNumber);
  waveBatchInterval = getWaveBatchInterval(waveNumber);
  waveBaseTime = Math.max(30, waveVirusRemaining / waveMaxOnScreen * waveBatchInterval / 60);
  waveBatchTimer = 0;
  waveVirusAlive = 0;
  speedClearSeconds = 0;
  waveElapsedTime = 0;
  waveElapsed = 0;
  softCapFrames = getWaveSoftCapFrames(waveNumber); // v463 反馈修复：wave-1 初始化必须取正确软上限（W1=22s），否则 0>=0 首帧即"撤退+完成"
  freezeTimer = 0;
  // Boss 变量重置
  bossPhase = false;
  boss = null;
  bossSecondary = null;
  bossSpores = [];
  bossAttackTimer = 0;
  bossAttackInterval = 0;
  bossFlashAlpha = 0;
  bossHealTimer = 0;
  bossFlashTimer = 0;
  bossWarnFlash = 0;
  bossEnrage = false;
  bossStunTimer = 0;
  // pace-boss-ending v1.1：Mini-Boss 变量重置
  miniBoss = null;
  miniBossSpores = [];
  miniBossName = '';
  enemySpores = []; // §3.3：侵染弹重置
}


// v466: 波次完成核心逻辑，可被 checkWaveComplete / Boss 死亡兜底 / update 顶层安全网复用。
function completeWaveCore() {
  // Wave complete! Calculate speed clear bonus
  const timeUsed = waveTimer / 60; // frames to seconds
  if (timeUsed < waveBaseTime) {
    speedClearSeconds = Math.floor(waveBaseTime - timeUsed);
  } else {
    speedClearSeconds = 0;
  }

  // Wave end logic
  waveTimer = 0;
  waveElapsedTime = 0;
  if (!waveHitTaken) noHitWave++;
  waveHitTaken = false;
  if (gameTime - waveStartFrame < 3600) speedWave++;
  waveStartFrame = gameTime;
  waveNumber++;
  // pacing-balance-v2 §1.5：清波后 cleared = waveNumber-1 并重算保底成长（永久、跨波累积）
  cleared = waveNumber - 1;
  recomputeGrowth();
  waveKillCount = 0;

  // H4: 生物膜形成
  if (GeneRegistry.isActive('H4')) {
    const shieldLayers = GeneRegistry.getLevel('H4') === 2 ? 2 : 1;
    for (let i = 0; i < shieldLayers; i++) {
      GeneRegistry.setTimer('biofilmShields', GeneRegistry.getTimer('biofilmShields') + 1);
      GeneRegistry.setTimer('biofilmShieldTimer', 900);
    }
  }

  // v460: 波次间喘息阶段
  if (waveNumber % 5 === 0) {
    breatherDuration = 100; // ~1.7秒 Boss波前
  } else if ((waveNumber - 1) % 5 === 0) {
    breatherDuration = 150; // ~2.5秒 Boss波后（刚击败Boss的下一波）
  } else {
    breatherDuration = 80;  // ~1.3秒 普通波
  }
  breatherPhase = true;
  breatherTimer = breatherDuration;
  currentTip = pickRandomTip();

  // Setup next wave (but don't start yet, wait for breather to end)
  setupNextWave();

  // ENG-NARR-001: 波次间叙事接管（对话 / 标准喘息，两分支）
  decideIntermission(waveNumber);
}

// ENG-NARR-001R: 抽离波次完成检查，Boss 死亡时可同帧触发，避免浏览器帧调度导致下一帧检查丢失。
function checkWaveComplete() {
  // v501: 间歇(喘息)阶段是「上一波刚清、下一波尚未开场」的合法等待窗口，
  // 此时残余病毒可能已被清空(waveVirusRemaining 波动到 0 且 aliveCount===0)，
  // 若在此误触发结算会直接把 Boss 波(W5/10/15)跳过、永远不生成 Boss。
  // 故间歇期间一律不结算，交给我们自己的 breather→resolveIntermission 单源开波。
  if (typeof breatherPhase !== 'undefined' && breatherPhase) return;
  const aliveCount = countAlive(viruses);
  // 非 Boss 波（含精英波 Mini-Boss 已清）才走自动结算；Boss 战由击杀触发
  if (boss || bossSecondary || miniBoss) return;
  // 全部清除（无残留病毒）→ 立即结算
  if (waveVirusRemaining <= 0 && aliveCount === 0) {
    completeWaveCore();
    return;
  }
  // 软上限到达 → 结算（保留敌人，不清除）
  if (waveElapsed >= softCapFrames) {
    completeWaveCore();
  }
}

// v466: Boss 战后卡死兜底 —— 清空残余并强制完成本波，不依赖上层检查通过。
function forceCompleteWave() {
  AudioEngine.stopDoubleThreat(); doubleThreatActive = false; // 机制4兜底：进阶段奖励/结局前停止张力床，防渗入 ending BGM
  // A2: Boss 死亡兜底 —— 不再清空残余病毒（保留 enemies；Boss 战也不清场）
  waveVirusRemaining = 0;
  bossPhase = false;
  // pace-boss-ending v1.1 §2.3：W20 主Boss清场 → 第4阶段奖励 → 大结局。
  // completeWaveCore 会把 waveNumber 20→21（波次推进先于胜利判定），
  // 因此此处 waveNumber 仍为 20 时是唯一可靠的落点。
  if (!endlessMode && waveNumber === 20) {
    // E1 修复（eng-lead, Task E1.2）：W20 双 Boss（H7N9 主 + enrage H5N6 次级）。
    // 仅当次级 Boss 也已退场（或从未入场）才启动结局链路；否则只清空主 Boss 残态，
    // 保留 waveNumber=20 与场内 H5N6，继续战斗 —— 杜绝「刚杀主 Boss 就直接通关」（PREMATURE_ENDING）。
    if (bossSecondary && bossSecondary.alive) {
      waveVirusRemaining = 0;
      bossPhase = false;
      return;
    }
    // v482: W20 奖励面板选择后立刻结局、毫无实战意义，改为自动装配一项 P4 最终奖励后直接进结局。
    if (typeof autoApplyFinalStageReward === 'function') autoApplyFinalStageReward();
    if (typeof startEnding === 'function') startEnding();
    return;
  }
  // v470（eng-lead）：移除「强制清场 Mini-Boss」——精英波须由玩家击杀 Mini-Boss 才推进（与 Boss 战一致），
  // forceCompleteWave 现仅服务 Boss 战卡死兜底，正常不会在 Mini-Boss 存活时调用。
  completeWaveCore();
}

// pace-boss-ending v1.1 §3.3：侵染/减速弹生成（独立数组 enemySpores，复用 updateSporeArray/drawSporeArray）
// 命中玩家 → updateSporeArray 内 s.slow 分支置 player._infectSlow（减速），并小幅抬升病毒载量。
function spawnInfectionSpore(x, y) {
  if (enemySpores.length > 36) return; // 安全上限，避免侵染弹过载
  const cx = player.x + player.w / 2;
  const cy = player.y + player.h / 2;
  const ang = Math.atan2(cy - y, cx - x);
  const sp = 1.2 * ENTITY_SCALE; // 低速 ≈1.2
  enemySpores.push({
    x: x, y: y,
    w: Math.round(12 * ENTITY_SCALE), h: Math.round(12 * ENTITY_SCALE),
    vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
    hp: 1, maxHp: 1,
    alive: true,
    slow: true,     // updateSporeArray 命中→减速；drawSporeArray 紫绿配色
    _viralLoad: 3 * SMALL_ENEMY_DMG_MUL,  // 小幅病毒载量上升（v488: ×小怪倍率）
  });
}

function updateViruses() {
  // iGEM Layout Strategy: RSV Syncytial Fusion — nearby RSVs merge into a larger, tougher entity
  // iGEM Perf: Collect RSVs, sort by Y, and use early exit to reduce O(n²) collision checks
  const rsvList = [];
  for (let i = 0; i < viruses.length; i++) {
    const v = viruses[i];
    if (v.alive && v.type === 'rsv' && !v._fused) rsvList.push(v);
  }
  if (rsvList.length >= 2) {
    rsvList.sort((a, b) => a.y - b.y);
    for (let i = 0; i < rsvList.length; i++) {
      const a = rsvList[i];
      for (let j = i + 1; j < rsvList.length; j++) {
        const b = rsvList[j];
        // iGEM Perf: Y-axis early exit — sorted by Y, skip if too far apart
        if (b.y - a.y > 100) break;
        const dx = (a.x + a.w / 2) - (b.x + b.w / 2);
        const dy = (a.y + a.h / 2) - (b.y + b.h / 2);
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 80) {
          // Fuse: merge into a
          a.hp = Math.min(a.hp + b.hp, a.maxHp * 3);
          a.maxHp = Math.max(a.maxHp, a.hp);
          a.w = Math.round(a.w * 1.5);
          a.h = Math.round(a.h * 1.5);
          a._fusionCount = (a._fusionCount || 0) + 1;
          a._fused = true;
          b.alive = false;
          b._fused = true;
          break;
        }
      }
    }
  }

  // RSV proximity debuff: check if any RSV is near the player
  let rsvNearby = false;
  for (const v of viruses) {
    if (!v.alive || v.type !== 'rsv') continue;
    const dx = (v.x + v.w / 2) - (player.x + player.w / 2);
    const dy = (v.y + v.h / 2) - (player.y + player.h / 2);
    if (Math.sqrt(dx * dx + dy * dy) < 150) {
      rsvNearby = true;
      break;
    }
  }
  player._rsvSlow = rsvNearby;

  // v463: 本波累计帧计时（软上限 / 撤退 / Boss 狂暴判定）— 喘息阶段不计
  if (!breatherPhase) waveElapsed++;

  // Boss 战中暂停波次计时器和普通病毒生成
  if (bossPhase) {
    // v466: 安全网 —— 若 bossPhase 仍为 true 但主/次级 Boss 均已死亡，说明死亡处理丢失，强制完成本波。
    if (!boss && !bossSecondary) {
      forceCompleteWave();
      return;
    }
    // 冻结的病毒仍然移动
    if (freezeTimer > 0) freezeTimer--;
    // C1: 冷冻保护蛋白 - 病毒减速
    let virusSpeedMult = 1.0;
    if (GeneRegistry.isActive('C1')) {
      virusSpeedMult -= GeneRegistry.getLevel('C1') === 2 ? 0.25 : 0.15;
    }
    if (GeneRegistry.getTimer('frostSlowTimer') > 0) {
      virusSpeedMult -= 0.10;
    }
    // 基因-道具联动：全局减速
    const glVirusBoss = getGeneLinkContext();
    if (glVirusBoss.hasH3 && glVirusBoss.globalSlow > 0) {
      virusSpeedMult -= glVirusBoss.globalSlow;
    }
    const speedMultiplier = freezeTimer > 0 ? 0.5 : 1;
    for (const v of viruses) {
      // v420: 生成特效计时器递减
      if (v._spawnTimer > 0) v._spawnTimer--;
      if (v._burnTimer > 0) {
        v._burnTimer--;
        v.hp -= 1 / 60;
        if (v.hp <= 0) {
          v.alive = false;
          killCount++;
          totalKills++;
          if (killCounts[v.type] !== undefined) killCounts[v.type]++;
          killDamageBonus += 0.0015; // v450: further reduced for new balance curve
        }
      }
      // A5 毒性蛋白持续伤害
      if (v._poisonTimer > 0) {
        v._poisonTimer--;
        v.hp -= (v._poisonDps || 0.3) / 60;
        if (v.hp <= 0) {
          v.alive = false;
          killCount++;
          totalKills++;
          if (killCounts[v.type] !== undefined) killCounts[v.type]++;
          killDamageBonus += 0.0015; // v450: further reduced for new balance curve
          if (fermentTimer <= 0) { const killAtp = 0.25 + (v ? v.maxHp * 0.01 : 0); atp = Math.min(getAtpCap(), atp + (killAtp * getAtpGainMultiplier()) * (1 - atp / getAtpCap())); }
          spawnKillParticles(v.x + v.w / 2, v.y + v.h / 2, v.type);
        }
      }
      if (GeneRegistry.getTimer('freezeActive') <= 0) {
        let _vm = virusSpeedMult * speedMultiplier;
        if (empTimer > 0) _vm = 0;               // EMP 定身（全场病毒）
        else if (timeStopTimer > 0) _vm *= 0.1; // 时停减速（×0.1 速）
        if (v._weakBindTimer > 0) { v._weakBindTimer--; _vm *= WEAK_BIND_SLOW_FACTOR; } // R2: 弱结合减速（仅减速、容错）
        v.y += v.speedY * _vm;
      }
      // C4: 趋化因子受体 - 排斥力
      if (GeneRegistry.isActive('C4') && v.alive) {
        const range = GeneRegistry.getLevel('C4') === 2 ? 200 : 150;
        const force = GeneRegistry.getLevel('C4') === 2 ? 0.8 : 0.5;
        const dx = (v.x + v.w / 2) - (player.x + player.w / 2);
        const dy = (v.y + v.h / 2) - (player.y + player.h / 2);
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < range && dist > 0) {
          const nx = dx / dist;
          const ny = dy / dist;
          v.x += nx * force;
          v.y += ny * force;
        }
      }
      // iGEM Layout Strategy: Coronavirus / hMPV Stealth Ambusher — reveals and bursts at midline
      // v460: hmpv 复用 coronavirus 潜行逻辑（v._stealth 对任意类型生效）
      if (v.type === 'coronavirus' || v.type === 'hmpv') {
        if (v._stealth && v.y >= H / 2) {
          v._stealth = false;
          v._speedBurst = 30;
          v.speedY *= 2;
        }
        if (v._speedBurst > 0) {
          v._speedBurst--;
          if (v._speedBurst === 0) {
            v.speedY /= 2;
          }
        }
      }
      if (v.y > H + 50) {
        v.alive = false;
      }
    }
    // In-place compaction: avoid creating new array with filter()
    let writeIdx = 0;
    for (let i = 0; i < viruses.length; i++) {
      if (viruses[i].alive) viruses[writeIdx++] = viruses[i];
    }
    viruses.length = writeIdx;
    // 衣壳残影更新：Boss阶段也必须递减生命，否则永久阻塞孢子
    for (let i = capsidDebris.length - 1; i >= 0; i--) {
      capsidDebris[i].life--;
      if (capsidDebris[i].life <= 0) {
        capsidDebris[i] = capsidDebris[capsidDebris.length - 1];
        capsidDebris.pop();
      }
    }
    // v463.BOSS-REWORK (B8): Boss 波保留残余 + 低速刷新协战弱病毒（~1/3s 一只，≤6 同屏）
    // 落实决策②：不再清场；残余病毒随 Boss 战持续低速补充，供玩家协战/清载目标
    if (waveVirusRemaining <= 0 && countAlive(viruses, v => !v.isBossMinion) < 6) {
      waveVirusRemaining = 6; // 维持低速补充池
    }
    if (cultureWashTimer <= 0) {
      waveResidualSpawnTimer--;
      if (waveResidualSpawnTimer <= 0) {
        waveResidualSpawnTimer = 20; // ~1/3 秒 @60fps
        const aliveResidual = countAlive(viruses, v => !v.isBossMinion);
        if (aliveResidual < 6 && waveVirusRemaining > 0) {
          spawnVirusWeak();
          waveVirusRemaining--;
        }
      }
    }
    return;
  }

  waveTimer++;
  waveElapsedTime = waveTimer / 60; // Convert frames to seconds

  // Batch spawning: spawn viruses in batches within the wave
  if (waveVirusRemaining > 0 && cultureWashTimer <= 0) {   // v463: 培养皿清洗期间抑制生成
    waveBatchTimer++;
    if (waveBatchTimer >= waveBatchInterval) {
      waveBatchTimer = 0;
      const aliveCount = countAlive(viruses);
      const canSpawn = Math.min(
        waveMaxOnScreen - aliveCount,
        Math.ceil(waveVirusRemaining / Math.max(1, (waveBaseTime * 60 - waveTimer) / waveBatchInterval + 1)),
        waveVirusRemaining
      );
      const batchSize = Math.max(0, Math.min(3 + Math.floor(waveNumber / 5), canSpawn));
      if (batchSize <= 0) { waveBatchTimer = waveBatchInterval - 1; } // v451: respect waveMaxOnScreen limit, skip batch
      else {
        for (let i = 0; i < batchSize && waveVirusRemaining > 0; i++) {
          spawnVirus();
          waveVirusRemaining--;
          // pace-boss-ending v1.1 §3.3：普通/精英波按概率发射侵染/减速弹（独立于 Boss 弹幕，全程可见）
          if (Math.random() < 0.14) {
            spawnInfectionSpore(Math.random() * (W - 24 * ENTITY_SCALE) + 12 * ENTITY_SCALE, -12 * ENTITY_SCALE);
          }
        }
      }
    }
  }

  // v463 反馈修复：软上限到点不再"清场撤退"，残余病毒保留并带入下一波（与新波敌人一起打）
  // （原撤退分支已删除：玩家反馈"清场消失"看不懂）

  // Check if wave is complete: all viruses spawned AND none alive on screen (carry-over 保留)
  const aliveCount = countAlive(viruses);
  waveVirusAlive = aliveCount;

  // 完成条件：①全部清完；或 ②软上限(softCap)到点（残余病毒保留，带入下一波）。
  // 守卫 !boss && !bossSecondary：Boss 战期间(及 W20 双 Boss 未全灭时)不触发普通波推进。
  checkWaveComplete();

  if (freezeTimer > 0) freezeTimer--;

  // C1: 冷冻保护蛋白 - 病毒减速
    let virusSpeedMult = 1.0;
    if (GeneRegistry.isActive('C1')) {
      virusSpeedMult -= GeneRegistry.getLevel('C1') === 2 ? 0.25 : 0.15;
    }
    // SYN9: 冰封战场 - 冻结后额外减速
    if (GeneRegistry.getTimer('frostSlowTimer') > 0) {
      virusSpeedMult -= 0.10;
    }
    // 基因-道具联动：全局减速
    const glVirus = getGeneLinkContext();
    // H3联动: 群体感应×低温抑制 - 减速覆盖全屏(-10%)
    if (glVirus.hasH3 && glVirus.globalSlow > 0) {
      virusSpeedMult -= glVirus.globalSlow;
    }
    const speedMultiplier = freezeTimer > 0 ? 0.5 : 1;
    for (const v of viruses) {
    // v420: 生成特效计时器递减
    if (v._spawnTimer > 0) v._spawnTimer--;
    if (v._burnTimer > 0) {
      v._burnTimer--;
      v.hp -= 1 / 60;
      if (v.hp <= 0) {
        v.alive = false;
        killCount++;
        totalKills++;
        if (killCounts[v.type] !== undefined) killCounts[v.type]++;
        killDamageBonus += 0.0015; // v450: further reduced for new balance curve
      }
    }
    // A5 毒性蛋白持续伤害
    if (v._poisonTimer > 0) {
      v._poisonTimer--;
      v.hp -= (v._poisonDps || 0.3) / 60;
      if (v.hp <= 0) {
        v.alive = false;
        killCount++;
        totalKills++;
        if (killCounts[v.type] !== undefined) killCounts[v.type]++;
        killDamageBonus += 0.0015; // v450: further reduced for new balance curve
        if (fermentTimer <= 0) { const killAtp = 0.25 + (v ? v.maxHp * 0.01 : 0); atp = Math.min(getAtpCap(), atp + (killAtp * getAtpGainMultiplier()) * (1 - atp / getAtpCap())); }
        spawnKillParticles(v.x + v.w / 2, v.y + v.h / 2, v.type);
      }
    }
    if (GeneRegistry.getTimer('freezeActive') <= 0) {
      let _vm = virusSpeedMult * speedMultiplier;
      if (empTimer > 0) _vm = 0;               // EMP 定身（全场病毒）
        else if (timeStopTimer > 0) _vm *= 0.15; // 时停减速（×0.15 速）
        if (v._weakBindTimer > 0) { v._weakBindTimer--; _vm *= WEAK_BIND_SLOW_FACTOR; } // R2: 弱结合减速（仅减速、容错）
      v.y += v.speedY * _vm;
    }
    // C4: 趋化因子受体 - 排斥力
    if (GeneRegistry.isActive('C4') && v.alive) {
      const range = GeneRegistry.getLevel('C4') === 2 ? 200 : 150;
      const force = GeneRegistry.getLevel('C4') === 2 ? 0.8 : 0.5;
      const dx = (v.x + v.w / 2) - (player.x + player.w / 2);
      const dy = (v.y + v.h / 2) - (player.y + player.h / 2);
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < range && dist > 0) {
        const nx = dx / dist;
        const ny = dy / dist;
        v.x += nx * force;
        v.y += ny * force;
      }
    }
    // iGEM Layout Strategy: Coronavirus Stealth Ambusher — reveals and bursts at midline
    if (v.type === 'coronavirus') {
      if (v._stealth && v.y >= H / 2) {
        v._stealth = false;
        v._speedBurst = 30;
        v.speedY *= 2;
      }
      if (v._speedBurst > 0) {
        v._speedBurst--;
        if (v._speedBurst === 0) {
          v.speedY /= 2;
        }
      }
    }
    if (v.y > H + 50) {
      v.alive = false;
    }
  }
  // In-place compaction: avoid creating new array with filter()
  let writeIdx = 0;
  for (let i = 0; i < viruses.length; i++) {
    if (viruses[i].alive) viruses[writeIdx++] = viruses[i];
  }
  viruses.length = writeIdx;

  // pace-boss-ending v1.1 §3.3：普通/精英波零星侵染/减速弹（密度受难度缩放，全程低频）
  // 直接注入 enemySpores（独立于 Boss 弹幕，render 中始终绘制），命中玩家减速+VL 微升（updateSporeArray 处理）。
  {
    const diffInf = getDifficultyMultipliers();
    const eliteWave = (typeof MINI_BOSS_SLOT_TABLE !== 'undefined' && MINI_BOSS_SLOT_TABLE[waveNumber] !== undefined);
    const baseProb = eliteWave ? 0.012 : 0.003; // 每帧发射概率（精英波≈0.7/s，普通波≈0.18/s）
    const diffMul = diffInf.viralLoadMult >= 1.2 ? 1.3 : (diffInf.viralLoadMult <= 0.8 ? 0.6 : 1);
    const prob = baseProb * diffMul;
    for (const v of viruses) {
      if (!v.alive) continue;
      if (v._infectCd === undefined) v._infectCd = Math.floor(60 + Math.random() * 120);
      v._infectCd--;
      if (v._infectCd > 0) continue;
      v._infectCd = Math.floor(90 + Math.random() * 150); // 1.5~4s 冷却
      if (Math.random() > prob) continue;
      const cx = v.x + v.w / 2, cy = v.y + v.h / 2;
      const px = player.x + player.w / 2, py = player.y + player.h / 2;
      const ang = Math.atan2(py - cy, px - cx);
      const sp = 1.2; // 低速
      const sz = Math.round(14 * ENTITY_SCALE);
      enemySpores.push({
        x: cx - sz / 2, y: cy - sz / 2, w: sz, h: sz,
        vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
        hp: 2, maxHp: 2, alive: true,
        _viralLoad: 1.5 * SMALL_ENEMY_DMG_MUL, slow: true, _infect: true,
      });
      if (enemySpores.length > BOSS_SPORE_CAP) enemySpores.splice(0, enemySpores.length - BOSS_SPORE_CAP);
    }
  }

  // iGEM Layout Strategy: Capsid debris — adenovirus remnants that persist and block spores
  for (let i = capsidDebris.length - 1; i >= 0; i--) {
    capsidDebris[i].life--;
    if (capsidDebris[i].life <= 0) {
      capsidDebris[i] = capsidDebris[capsidDebris.length - 1];
      capsidDebris.pop();
    }
  }
}

// iGEM Layout Strategy: Healing Bio-creature virus rendering — soft organic shapes,
// asymmetric features, hand-drawn thin lines, low-saturation pastel colors.

function drawInfluenzaVirus(v) {
  const cx = v.x + v.w / 2, cy = v.y + v.h / 2, r = v.w / 2;
  // 柔软包膜光晕 (warm cream glow)
  ctx.fillStyle = 'rgba(255,248,240,0.08)';
  ctx.beginPath(); ctx.arc(cx, cy, r + Math.round(8 * ENTITY_SCALE), 0, Math.PI * 2); ctx.fill();
  // 不规则球形主体 (slightly asymmetric organic body)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = cachedGrad('influenza', -r * 0.2, -r * 0.3, r * 0.05, r,
    [[0, '#FAFAFA'], [0.35, v.color], [0.8, 'rgba(139,195,74,0.6)'], [1, 'rgba(104,159,56,0.5)']]);
  ctx.beginPath();
  // 轻微不规则椭圆
  ctx.ellipse(0, 0, r, r * 0.95, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // 柔软细线边缘
  ctx.strokeStyle = 'rgba(139,195,74,0.3)';
  ctx.lineWidth = Math.round(1 * ENTITY_SCALE);
  ctx.stroke();
  // 不对称HA飘带 (6-8根, 长度不一, 柔软曲线)
  const spikeBaseCount = 7 + Math.floor(Math.sin(v.rot * 1.3) * 1.5); // 动态变化
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + v.rot + Math.sin(i * 1.7) * 0.1; // 不对称偏移
    const len = Math.round((8 + Math.sin(i * 2.5) * 3) * ENTITY_SCALE); // 长度不一
    const sx = cx + Math.cos(a) * r * 0.85;
    const sy = cy + Math.sin(a) * r * 0.85;
    ctx.strokeStyle = v.color;
    ctx.lineWidth = Math.round(1.5 * ENTITY_SCALE);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    // 柔软曲线而非直线
    const cp1x = sx + Math.cos(a + 0.3) * len * 0.5;
    const cp1y = sy + Math.sin(a + 0.3) * len * 0.5;
    const ex = sx + Math.cos(a) * len;
    const ey = sy + Math.sin(a) * len;
    ctx.quadraticCurveTo(cp1x, cp1y, ex, ey);
    ctx.stroke();
    // 末端小圆点
    ctx.fillStyle = '#FAFAFA';
    ctx.beginPath();
    ctx.arc(ex, ey, Math.round(2 * ENTITY_SCALE), 0, Math.PI * 2);
    ctx.fill();
  }
}


function drawRhinovirus(v) {
  const cx = v.x + v.w / 2, cy = v.y + v.h / 2, r = v.w / 2;
  // 柔软光晕
  ctx.fillStyle = 'rgba(144,202,249,0.08)';
  ctx.beginPath(); ctx.arc(cx, cy, r + Math.round(6 * ENTITY_SCALE), 0, Math.PI * 2); ctx.fill();
  // 不规则星形主体 (非完美正二十面体, 柔和凹陷)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = cachedGrad('rhinovirus', -r * 0.15, -r * 0.2, r * 0.05, r,
    [[0, '#FAFAFA'], [0.4, v.color], [1, 'rgba(100,181,246,0.5)']]);
  ctx.beginPath();
  const petalCount = 5 + Math.floor(Math.sin(v.rot * 0.7) * 1); // 动态变化
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + v.rot * 0.3;
    // 每个花瓣大小略有不同
    const petalR = r * (0.7 + Math.sin(i * 2.1) * 0.15);
    const px = Math.cos(a) * petalR * 0.6;
    const py = Math.sin(a) * petalR * 0.6;
    if (i === 0) ctx.moveTo(px, py);
    // 使用贝塞尔曲线创建柔和凹陷
    const nextA = ((i + 1) / 6) * Math.PI * 2 + v.rot * 0.3;
    const midA = (a + nextA) / 2;
    const midR = r * 0.35; // 凹陷深度
    const mpx = Math.cos(midA) * midR;
    const mpy = Math.sin(midA) * midR;
    const npx = Math.cos(nextA) * (r * (0.7 + Math.sin((i + 1) * 2.1) * 0.15)) * 0.6;
    const npy = Math.sin(nextA) * (r * (0.7 + Math.sin((i + 1) * 2.1) * 0.15)) * 0.6;
    ctx.quadraticCurveTo(mpx, mpy, npx, npy);
  }
  ctx.closePath(); ctx.fill();
  ctx.restore();
  // 细线描边
  ctx.strokeStyle = 'rgba(144,202,249,0.4)';
  ctx.lineWidth = Math.round(1 * ENTITY_SCALE);
  ctx.stroke();
  // 内部纹理: 柔和细线
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = Math.round(0.5 * ENTITY_SCALE);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI + v.rot * 0.5;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * r * 0.15, cy + Math.sin(a) * r * 0.15, r * 0.3, 0, Math.PI * 2);
    ctx.stroke();
  }
}


function drawAdenovirus(v) {
  const cx = v.x + v.w / 2, cy = v.y + v.h / 2, r = v.w / 2;
  // 柔软光晕
  ctx.fillStyle = 'rgba(128,222,234,0.08)';
  ctx.beginPath(); ctx.arc(cx, cy, r + Math.round(8 * ENTITY_SCALE), 0, Math.PI * 2); ctx.fill();
  // 柔和正二十面体近似 (水母状)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = cachedGrad('adenovirus', -r * 0.2, -r * 0.25, r * 0.05, r,
    [[0, '#FAFAFA'], [0.4, v.color], [0.8, 'rgba(0,188,212,0.5)'], [1, 'rgba(0,151,167,0.4)']]);
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const px = Math.cos(a) * r * 0.85;
    const py = Math.sin(a) * r * 0.85;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(128,222,234,0.3)';
  ctx.lineWidth = Math.round(1 * ENTITY_SCALE);
  ctx.stroke();
  // 柔软纤突 (水母触手状, 长度不一, 柔和弯曲)
  const fiberCount = 10 + Math.floor(Math.sin(v.rot * 0.5) * 2);
  for (let i = 0; i < fiberCount; i++) {
    const a = (i / fiberCount) * Math.PI * 2 + v.rot * 0.25;
    const len = Math.round((8 + Math.sin(i * 1.8) * 4) * ENTITY_SCALE);
    const sx = cx + Math.cos(a) * r * 0.8;
    const sy = cy + Math.sin(a) * r * 0.8;
    ctx.strokeStyle = v.color;
    ctx.lineWidth = Math.round(1 * ENTITY_SCALE);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    const cpx = sx + Math.cos(a + 0.25) * len * 0.6;
    const cpy = sy + Math.sin(a + 0.25) * len * 0.6;
    const ex = sx + Math.cos(a) * len;
    const ey = sy + Math.sin(a) * len;
    ctx.quadraticCurveTo(cpx, cpy, ex, ey);
    ctx.stroke();
    // 末端球
    ctx.fillStyle = '#FAFAFA';
    ctx.beginPath();
    ctx.arc(ex, ey, Math.round(1.5 * ENTITY_SCALE), 0, Math.PI * 2);
    ctx.fill();
  }
}


function drawCoronavirus(v) {
  const cx = v.x + v.w / 2, cy = v.y + v.h / 2, r = v.w / 2;
  // 云朵状光晕
  ctx.fillStyle = 'rgba(255,249,196,0.1)';
  ctx.beginPath(); ctx.arc(cx, cy, r + Math.round(10 * ENTITY_SCALE), 0, Math.PI * 2); ctx.fill();
  // 云朵状主体 (柔软, 不规则)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = cachedGrad('coronavirus', -r * 0.2, -r * 0.3, r * 0.05, r,
    [[0, '#FFFEF5'], [0.35, v.color], [0.8, 'rgba(253,216,53,0.4)'], [1, 'rgba(249,168,37,0.3)']]);
  ctx.beginPath();
  // 弱化圆形为不规则云朵
  const cloudPts = 8;
  for (let i = 0; i < cloudPts; i++) {
    const a = (i / cloudPts) * Math.PI * 2;
    const cloudR = r * (0.85 + Math.sin(i * 2.3 + v.rot * 0.2) * 0.12);
    const px = Math.cos(a) * cloudR;
    const py = Math.sin(a) * cloudR;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(253,216,53,0.25)';
  ctx.lineWidth = Math.round(1 * ENTITY_SCALE);
  ctx.stroke();
  // 花瓣状冠突 (柔软, 不对称, 数量动态)
  const crownCount = 10 + Math.floor(Math.sin(v.rot * 0.6) * 2);
  for (let i = 0; i < crownCount; i++) {
    const a = (i / crownCount) * Math.PI * 2 + v.rot * 0.3;
    const petalLen = Math.round((6 + Math.sin(i * 2.7) * 3) * ENTITY_SCALE);
    const bx = cx + Math.cos(a) * (r - Math.round(2 * ENTITY_SCALE));
    const by = cy + Math.sin(a) * (r - Math.round(2 * ENTITY_SCALE));
    // 花瓣茎
    ctx.strokeStyle = v.color;
    ctx.lineWidth = Math.round(1.5 * ENTITY_SCALE);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx, by);
    const tipX = bx + Math.cos(a) * petalLen;
    const tipY = by + Math.sin(a) * petalLen;
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    // 花瓣顶端 (柔软椭圆)
    ctx.fillStyle = '#FFFEF5';
    ctx.beginPath();
    ctx.ellipse(tipX, tipY, Math.round(3 * ENTITY_SCALE), Math.round(2 * ENTITY_SCALE), a, 0, Math.PI * 2);
    ctx.fill();
  }
}


function drawRSV(v) {
  const cx = v.x + v.w / 2, cy = v.y + v.h / 2, rw = v.w / 2, rh = v.h / 2;
  // 柔和光晕
  ctx.fillStyle = 'rgba(206,147,216,0.08)';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rw + Math.round(6 * ENTITY_SCALE), rh + Math.round(6 * ENTITY_SCALE), 0, 0, Math.PI * 2);
  ctx.fill();
  // 多形性柔软主体 (不规则椭圆 + 绒毛感)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = cachedGrad('rsv', -rw * 0.15, -rh * 0.2, 1, rw,
    [[0, '#FAFAFA'], [0.4, v.color], [0.8, 'rgba(171,71,188,0.5)'], [1, 'rgba(123,31,162,0.4)']]);
  ctx.beginPath();
  // 不规则椭圆带绒毛感
  const pts = 12;
  for (let i = 0; i < pts; i++) {
    const a = (i / pts) * Math.PI * 2;
    const wobbleRw = rw * (0.9 + Math.sin(i * 2.5 + v.rot * 0.4) * 0.1);
    const wobbleRh = rh * (0.9 + Math.cos(i * 2.3 + v.rot * 0.3) * 0.1);
    const px = Math.cos(a) * wobbleRw;
    const py = Math.sin(a) * wobbleRh;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(206,147,216,0.3)';
  ctx.lineWidth = Math.round(1 * ENTITY_SCALE);
  ctx.stroke();
  // 柔软F蛋白突起 (不规则排列, 融合蛋白)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + v.rot * 0.5;
    const px = cx + Math.cos(a) * rw * 0.7;
    const py = cy + Math.sin(a) * rh * 0.7;
    const bumpLen = Math.round((3 + Math.sin(i * 2.9) * 2) * ENTITY_SCALE);
    ctx.fillStyle = '#FAFAFA';
    ctx.beginPath();
    ctx.arc(px + Math.cos(a) * bumpLen, py + Math.sin(a) * bumpLen, Math.round(2 * ENTITY_SCALE), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = v.color;
    ctx.lineWidth = Math.round(0.8 * ENTITY_SCALE);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(a) * bumpLen, py + Math.sin(a) * bumpLen);
    ctx.stroke();
  }
  // 丝状突起 (RSV特征, 柔软卷曲)
  ctx.strokeStyle = v.color;
  ctx.lineWidth = Math.round(1.2 * ENTITY_SCALE);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + rw * 0.85, cy - rh * 0.2);
  ctx.quadraticCurveTo(cx + rw + Math.round(6 * ENTITY_SCALE), cy - Math.round(10 * ENTITY_SCALE), cx + rw + Math.round(4 * ENTITY_SCALE), cy - Math.round(16 * ENTITY_SCALE));
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - rw * 0.8, cy + rh * 0.3);
  ctx.quadraticCurveTo(cx - rw - Math.round(6 * ENTITY_SCALE), cy - Math.round(4 * ENTITY_SCALE), cx - rw - Math.round(3 * ENTITY_SCALE), cy - Math.round(14 * ENTITY_SCALE));
  ctx.stroke();
}


// ===== v460: 10 种新普通病毒的可辨识程序化回退绘制（webp 缺失/无头时使用）=====

function drawInfluenzabVirus(v) {
  const cx = v.x + v.w / 2, cy = v.y + v.h / 2, r = v.w / 2;
  ctx.fillStyle = 'rgba(244,143,177,0.08)';
  ctx.beginPath(); ctx.arc(cx, cy, r + Math.round(6 * ENTITY_SCALE), 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(cx, cy);
  ctx.fillStyle = cachedGrad('influenzab', -r * 0.15, -r * 0.2, r * 0.05, r,
    [[0, '#FAFAFA'], [0.45, v.color], [1, 'rgba(255,255,255,0.18)']]);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(244,143,177,0.3)'; ctx.lineWidth = Math.round(1 * ENTITY_SCALE); ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + v.rot * 0.3;
    const len = Math.round((7 + Math.sin(i * 3.1) * 2) * ENTITY_SCALE);
    const sx = cx + Math.cos(a) * r * 0.85, sy = cy + Math.sin(a) * r * 0.85;
    const ex = sx + Math.cos(a) * len, ey = sy + Math.sin(a) * len;
    ctx.strokeStyle = v.color; ctx.lineWidth = Math.round(1.5 * ENTITY_SCALE); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.fillStyle = '#FAFAFA'; ctx.beginPath(); ctx.arc(ex, ey, Math.round(2 * ENTITY_SCALE), 0, Math.PI * 2); ctx.fill();
  }
}

function drawInfluenzacVirus(v) {
  const cx = v.x + v.w / 2, cy = v.y + v.h / 2, r = v.w / 2;
  ctx.fillStyle = 'rgba(161,136,127,0.08)';
  ctx.beginPath(); ctx.arc(cx, cy, r + Math.round(6 * ENTITY_SCALE), 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(cx, cy);
  ctx.fillStyle = cachedGrad('influenzac', -r * 0.15, -r * 0.2, r * 0.05, r,
    [[0, '#FAFAFA'], [0.45, v.color], [1, 'rgba(255,255,255,0.18)']]);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(161,136,127,0.3)'; ctx.lineWidth = Math.round(1 * ENTITY_SCALE); ctx.stroke();
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * Math.PI * 2 + v.rot * 0.4;
    const len = Math.round((4 + Math.sin(i * 2.7) * 1.2) * ENTITY_SCALE);
    const sx = cx + Math.cos(a) * r * 0.9, sy = cy + Math.sin(a) * r * 0.9;
    const ex = sx + Math.cos(a) * len, ey = sy + Math.sin(a) * len;
    ctx.strokeStyle = v.color; ctx.lineWidth = Math.round(1.2 * ENTITY_SCALE); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
  }
}

function drawParainfluenza3Virus(v) {
  const cx = v.x + v.w / 2, cy = v.y + v.h / 2, r = v.w / 2;
  ctx.fillStyle = 'rgba(92,107,192,0.08)';
  ctx.beginPath(); ctx.arc(cx, cy, r + Math.round(6 * ENTITY_SCALE), 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(cx, cy);
  ctx.fillStyle = cachedGrad('parainfluenza3', -r * 0.15, -r * 0.2, r * 0.05, r,
    [[0, '#FAFAFA'], [0.45, v.color], [1, 'rgba(255,255,255,0.18)']]);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(92,107,192,0.3)'; ctx.lineWidth = Math.round(1 * ENTITY_SCALE); ctx.stroke();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + v.rot * 0.35;
    const len = Math.round((8 + Math.sin(i * 2.3) * 2) * ENTITY_SCALE);
    const sx = cx + Math.cos(a) * r * 0.85, sy = cy + Math.sin(a) * r * 0.85;
    const ex = sx + Math.cos(a) * len, ey = sy + Math.sin(a) * len;
    ctx.strokeStyle = v.color; ctx.lineWidth = Math.round(1.3 * ENTITY_SCALE); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.fillStyle = '#FAFAFA'; ctx.beginPath(); ctx.arc(ex, ey, Math.round(2 * ENTITY_SCALE), 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + v.rot * 0.2;
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r * 0.4, cy + Math.sin(a) * r * 0.4, Math.round(1.5 * ENTITY_SCALE), 0, Math.PI * 2); ctx.fill();
  }
}

function drawHmpvVirus(v) {
  const cx = v.x + v.w / 2, cy = v.y + v.h / 2, r = v.w / 2;
  ctx.fillStyle = 'rgba(38,166,154,0.08)';
  ctx.beginPath(); ctx.arc(cx, cy, r + Math.round(6 * ENTITY_SCALE), 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(cx, cy);
  ctx.fillStyle = cachedGrad('hmpv', -r * 0.15, -r * 0.2, r * 0.05, r,
    [[0, '#FAFAFA'], [0.45, v.color], [1, 'rgba(255,255,255,0.18)']]);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(38,166,154,0.3)'; ctx.lineWidth = Math.round(1 * ENTITY_SCALE); ctx.stroke();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + v.rot * 0.4;
    const len = Math.round((12 + Math.sin(i * 2.3) * 3) * ENTITY_SCALE);
    const sx = cx + Math.cos(a) * r * 0.85, sy = cy + Math.sin(a) * r * 0.85;
    const cpx = sx + Math.cos(a + 0.3) * len * 0.5, cpy = sy + Math.sin(a + 0.3) * len * 0.5;
    const ex = sx + Math.cos(a) * len, ey = sy + Math.sin(a) * len;
    ctx.strokeStyle = v.color; ctx.lineWidth = Math.round(1.5 * ENTITY_SCALE); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(cpx, cpy, ex, ey); ctx.stroke();
    ctx.fillStyle = '#FAFAFA'; ctx.beginPath(); ctx.arc(ex, ey, Math.round(2 * ENTITY_SCALE), 0, Math.PI * 2); ctx.fill();
  }
}

function drawBocavirus(v) {
  const cx = v.x + v.w / 2, cy = v.y + v.h / 2, r = v.w / 2;
  ctx.fillStyle = 'rgba(239,154,154,0.08)';
  ctx.beginPath(); ctx.arc(cx, cy, r + Math.round(5 * ENTITY_SCALE), 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(cx, cy);
  ctx.fillStyle = cachedGrad('bocavirus', -r * 0.15, -r * 0.2, r * 0.05, r,
    [[0, '#FAFAFA'], [0.45, v.color], [1, 'rgba(255,255,255,0.18)']]);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(239,154,154,0.3)'; ctx.lineWidth = Math.round(1 * ENTITY_SCALE); ctx.stroke();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + v.rot * 0.4;
    const len = Math.round((4 + Math.sin(i * 3.3) * 1) * ENTITY_SCALE);
    const sx = cx + Math.cos(a) * r * 0.85, sy = cy + Math.sin(a) * r * 0.85;
    const ex = sx + Math.cos(a) * len, ey = sy + Math.sin(a) * len;
    ctx.strokeStyle = v.color; ctx.lineWidth = Math.round(1.5 * ENTITY_SCALE); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
  }
}

function drawEvd68Virus(v) {
  const cx = v.x + v.w / 2, cy = v.y + v.h / 2, r = v.w / 2;
  ctx.fillStyle = 'rgba(255,183,77,0.08)';
  ctx.beginPath(); ctx.arc(cx, cy, r + Math.round(6 * ENTITY_SCALE), 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(cx, cy);
  ctx.fillStyle = cachedGrad('evd68', -r * 0.15, -r * 0.2, r * 0.05, r,
    [[0, '#FAFAFA'], [0.45, v.color], [1, 'rgba(255,255,255,0.18)']]);
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + v.rot * 0.3;
    const px = Math.cos(a) * r, py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,183,77,0.3)'; ctx.lineWidth = Math.round(1 * ENTITY_SCALE); ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + v.rot * 0.3;
    const len = Math.round((5 + Math.sin(i * 2.7) * 1.5) * ENTITY_SCALE);
    const sx = cx + Math.cos(a) * r * 0.9, sy = cy + Math.sin(a) * r * 0.9;
    const ex = sx + Math.cos(a) * len, ey = sy + Math.sin(a) * len;
    ctx.strokeStyle = v.color; ctx.lineWidth = Math.round(1.2 * ENTITY_SCALE); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
  }
}

function drawHpevVirus(v) {
  const cx = v.x + v.w / 2, cy = v.y + v.h / 2, r = v.w / 2;
  ctx.fillStyle = 'rgba(120,144,156,0.08)';
  ctx.beginPath(); ctx.arc(cx, cy, r + Math.round(6 * ENTITY_SCALE), 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(cx, cy);
  ctx.fillStyle = cachedGrad('hpev', -r * 0.15, -r * 0.2, r * 0.05, r,
    [[0, '#FAFAFA'], [0.45, v.color], [1, 'rgba(255,255,255,0.18)']]);
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + v.rot * 0.3;
    const px = Math.cos(a) * r, py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(120,144,156,0.3)'; ctx.lineWidth = Math.round(1 * ENTITY_SCALE); ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + v.rot * 0.25;
    for (const off of [-0.12, 0.12]) {
      const pa = a + off;
      const len = Math.round((8 + Math.sin(i * 3.1) * 2) * ENTITY_SCALE);
      const sx = cx + Math.cos(pa) * r * 0.85, sy = cy + Math.sin(pa) * r * 0.85;
      const ex = sx + Math.cos(pa) * len, ey = sy + Math.sin(pa) * len;
      ctx.strokeStyle = v.color; ctx.lineWidth = Math.round(1.3 * ENTITY_SCALE); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.fillStyle = '#FAFAFA'; ctx.beginPath(); ctx.arc(ex, ey, Math.round(1.8 * ENTITY_SCALE), 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawReovirus(v) {
  const cx = v.x + v.w / 2, cy = v.y + v.h / 2, r = v.w / 2;
  ctx.fillStyle = 'rgba(141,110,99,0.08)';
  ctx.beginPath(); ctx.arc(cx, cy, r + Math.round(6 * ENTITY_SCALE), 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(cx, cy);
  ctx.fillStyle = cachedGrad('reovirus', -r * 0.15, -r * 0.2, r * 0.05, r,
    [[0, '#FAFAFA'], [0.45, v.color], [1, 'rgba(255,255,255,0.18)']]);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = Math.round(1 * ENTITY_SCALE);
  ctx.beginPath(); ctx.arc(0, 0, r * 0.6, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(141,110,99,0.3)'; ctx.lineWidth = Math.round(1 * ENTITY_SCALE); ctx.stroke();
}

function drawMeaslesVirus(v) {
  const cx = v.x + v.w / 2, cy = v.y + v.h / 2, r = v.w / 2;
  ctx.fillStyle = 'rgba(255,112,67,0.08)';
  ctx.beginPath(); ctx.arc(cx, cy, r + Math.round(7 * ENTITY_SCALE), 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(cx, cy);
  ctx.fillStyle = cachedGrad('measles', -r * 0.15, -r * 0.2, r * 0.05, r,
    [[0, '#FAFAFA'], [0.45, v.color], [1, 'rgba(255,255,255,0.18)']]);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,112,67,0.3)'; ctx.lineWidth = Math.round(1 * ENTITY_SCALE); ctx.stroke();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + v.rot * 0.35;
    const len = Math.round((6 + Math.sin(i * 2.9) * 2) * ENTITY_SCALE);
    const sx = cx + Math.cos(a) * r * 0.85, sy = cy + Math.sin(a) * r * 0.85;
    const ex = sx + Math.cos(a) * len, ey = sy + Math.sin(a) * len;
    ctx.strokeStyle = v.color; ctx.lineWidth = Math.round(1.2 * ENTITY_SCALE); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.fillStyle = '#FAFAFA'; ctx.beginPath(); ctx.arc(ex, ey, Math.round(1.6 * ENTITY_SCALE), 0, Math.PI * 2); ctx.fill();
  }
}

function drawMumpsVirus(v) {
  const cx = v.x + v.w / 2, cy = v.y + v.h / 2, r = v.w / 2;
  ctx.fillStyle = 'rgba(171,71,188,0.08)';
  ctx.beginPath(); ctx.arc(cx, cy, r + Math.round(6 * ENTITY_SCALE), 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(cx, cy);
  ctx.fillStyle = cachedGrad('mumps', -r * 0.15, -r * 0.2, r * 0.05, r,
    [[0, '#FAFAFA'], [0.45, v.color], [1, 'rgba(255,255,255,0.18)']]);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(171,71,188,0.3)'; ctx.lineWidth = Math.round(1 * ENTITY_SCALE); ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + v.rot * 0.3;
    const len = Math.round((9 + Math.sin(i * 2.1) * 2) * ENTITY_SCALE);
    const sx = cx + Math.cos(a) * r * 0.8, sy = cy + Math.sin(a) * r * 0.8;
    const ex = sx + Math.cos(a) * len, ey = sy + Math.sin(a) * len;
    ctx.strokeStyle = v.color; ctx.lineWidth = Math.round(3 * ENTITY_SCALE); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.fillStyle = '#FAFAFA'; ctx.beginPath(); ctx.arc(ex, ey, Math.round(2.5 * ENTITY_SCALE), 0, Math.PI * 2); ctx.fill();
  }
}


function drawViruses() {
  for (const v of viruses) {
    if (!v.alive) continue;

    // iGEM Perf: Only save/restore when needed (spawn effect or stealth alpha)
    var needsSave = v._spawnTimer > 0 || ((v.type === 'coronavirus' || v.type === 'hmpv') && v._stealth);
    if (needsSave) ctx.save();
    v.rot += v.rotSpeed;

    // v420: 生成特效 — 旋转紫色漩涡淡入
    if (v._spawnTimer > 0) {
      const cx = v.x + v.w / 2;
      const cy = v.y + v.h / 2;
      const spawnProgress = 1 - v._spawnTimer / 30;
      const spawnAlpha = 0.8 * (1 - spawnProgress);
      const rotSpeed = (waveNumber >= 10) ? 1.5 : 1.0;
      const baseAngle = v._spawnPhase + spawnProgress * Math.PI * rotSpeed;

      // 病毒淡入
      ctx.globalAlpha = spawnProgress;
      if ((v.type === 'coronavirus' || v.type === 'hmpv') && v._stealth) {
        ctx.globalAlpha = Math.min(ctx.globalAlpha, 0.4);
      }

      // 绘制3个紫色弧线漩涡
      const _ga2 = ctx.globalAlpha;
      ctx.globalAlpha = spawnAlpha;
      const arcRadius = Math.max(v.w, v.h) * 0.8;
      for (let a = 0; a < 3; a++) {
        const arcStart = baseAngle + a * (Math.PI * 2 / 3);
        const arcEnd = arcStart + Math.PI * 0.6;
        ctx.strokeStyle = COL.purple;
        ctx.lineWidth = 2;
        ctx.shadowColor = COL.purple;
        ctx.shadowBlur = Math.round(6 * UI_SCALE);
        ctx.beginPath();
        ctx.arc(cx, cy, arcRadius, arcStart, arcEnd);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
      ctx.globalAlpha = _ga2;
    }

    // iGEM Layout Strategy: Coronavirus Stealth Ambusher — semi-transparent while in stealth mode
    if ((v.type === 'coronavirus' || v.type === 'hmpv') && v._stealth && v._spawnTimer <= 0) {
      ctx.globalAlpha = 0.4;
    }

    // iGEM Layout Strategy: Sprite-priority — use hand-drawn virus textures for biological authenticity,
    // fall back to geometric drawing (with rotation animation) only when sprite not available.
    const spriteKey = 'virus_' + v.type;
    const cx = v.x + v.w / 2;
    const cy = v.y + v.h / 2;
    drawPixelEntity(ctx, spriteKey, cx, cy, v.w, v.h, () => {
      switch (v.type) {
        case 'influenza': drawInfluenzaVirus(v); break;
        case 'rhinovirus': drawRhinovirus(v); break;
        case 'adenovirus': drawAdenovirus(v); break;
        case 'coronavirus': drawCoronavirus(v); break;
        case 'rsv': drawRSV(v); break;
        case 'influenzab': drawInfluenzabVirus(v); break;
        case 'influenzac': drawInfluenzacVirus(v); break;
        case 'parainfluenza3': drawParainfluenza3Virus(v); break;
        case 'hmpv': drawHmpvVirus(v); break;
        case 'bocavirus': drawBocavirus(v); break;
        case 'evd68': drawEvd68Virus(v); break;
        case 'hpev': drawHpevVirus(v); break;
        case 'reovirus': drawReovirus(v); break;
        case 'measles': drawMeaslesVirus(v); break;
        case 'mumps': drawMumpsVirus(v); break;
      }
    });

    // v485 (美术·P3)：统一矢量回退观感 —— 缺失像素素材时回落的径向渐变球，外裹一层柔和生物辉光环，
    // 让其呈现「有意设计的发光胶囊」质感而非廉价占位球；像素精灵就绪时被覆盖、无冲突。
    if (!pixelSpriteReady(spriteKey)) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = v.color || '#FFFFFF';
      ctx.shadowColor = v.color || '#FFFFFF';
      ctx.shadowBlur = Math.round(8 * UI_SCALE);
      ctx.lineWidth = Math.round(2 * UI_SCALE);
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(v.w, v.h) * 0.52, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // R2: 抗原荧光表达（有效结合后点亮；render 只消费 bindState / fluoAlpha，不决策）
    // v477: 包膜病毒 → 仅以对应抗体颜色光环区分（R_ENV 橙），不在病毒本体标注文字
    if (typeof VIRUS_FAMILY !== 'undefined' && VIRUS_FAMILY[v.type] === 'enveloped') {
      const envColor = (typeof getReceptorColor === 'function') ? getReceptorColor('R_ENV') : '#FFB74D';
      const envR = v.w * 0.62;
      const envPulse = 0.75 + 0.25 * Math.sin((gameTime + v._spawnPhase * 30) * 0.15);
      ctx.save();
      ctx.globalAlpha = ctx.globalAlpha * (0.55 + 0.25 * envPulse);
      ctx.strokeStyle = envColor;
      ctx.shadowColor = envColor;
      ctx.shadowBlur = Math.round(10 * UI_SCALE);
      ctx.lineWidth = Math.max(2, Math.round(3 * ENTITY_SCALE));
      ctx.beginPath();
      ctx.arc(cx, cy, envR, 0, Math.PI * 2);
      ctx.stroke();
      // 外圈更宽更淡的柔光
      ctx.globalAlpha = ctx.globalAlpha * 0.5;
      ctx.lineWidth = Math.max(1, Math.round(2 * ENTITY_SCALE));
      ctx.beginPath();
      ctx.arc(cx, cy, envR * 1.18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (v.fluoAlpha > 0.01) {
      const fa = Math.max(0, Math.min(1, v.fluoAlpha));
      const glowR = v.w * 0.95;
      const grad = ctx.createRadialGradient(cx, cy, v.w * 0.2, cx, cy, glowR);
      grad.addColorStop(0, 'rgba(255,255,255,' + (0.55 * fa).toFixed(3) + ')');
      grad.addColorStop(0.5, 'rgba(180,255,200,' + (0.35 * fa).toFixed(3) + ')');
      grad.addColorStop(1, 'rgba(120,255,160,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
      ctx.fill();
    } else if (v.bindState === 'weak') {
      // 弱结合：极淡冷色脉冲（非荧光，提示未中和、仅暂减速）
      const wa = 0.16 + 0.12 * Math.sin((gameTime + v._spawnPhase * 30) * 0.2);
      ctx.strokeStyle = 'rgba(120,170,255,' + wa.toFixed(3) + ')';
      ctx.lineWidth = Math.max(1, Math.round(2 * ENTITY_SCALE));
      ctx.beginPath();
      ctx.arc(cx, cy, v.w * 0.62, 0, Math.PI * 2);
      ctx.stroke();
    } else if (v.bindState === 'none') {
      // v472: 受体识别引导 — 命中前身体描边表达「匹配/不匹配」（ENG-CONFIRM-2 采用规范 §4.2 增强）
      const _req = (typeof FAMILY_RECEPTOR !== 'undefined') ? FAMILY_RECEPTOR[v.familyTag] : null;
      const _matched = (typeof activeReceptor !== 'undefined') && activeReceptor === _req;
      const _ga = ctx.globalAlpha;
      if (_matched) {
        // 已就位：亮受体色 + 呼吸脉冲，命中即有效结合
        ctx.globalAlpha = _ga * (0.6 + 0.3 * Math.sin(gameTime * 0.12));
        ctx.strokeStyle = getReceptorColor(_req || 'R_HA');
        ctx.lineWidth = Math.max(2, Math.round(3 * ENTITY_SCALE));
      } else {
        // 不匹配：中性灰警示，提示快切
        ctx.globalAlpha = _ga * 0.7;
        ctx.strokeStyle = (typeof COL !== 'undefined' && COL.textMuted) ? COL.textMuted : '#B7A896';
        ctx.lineWidth = Math.max(1, Math.round(2 * ENTITY_SCALE));
      }
      ctx.beginPath();
      ctx.arc(cx, cy, v.w * 0.62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = _ga;
    }

    // iGEM Layout Strategy: Rhinovirus dodge — show MISS text when evading damage
    if (v._missFlash > 0) {
      ctx.fillStyle = '#FFD700';
      ctx.font = `bold ${FS.header(24)}px ${TYPO.fontFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText('MISS', cx, v.y - Math.round(10 * ENTITY_SCALE));
      v._missFlash--;
    }

    // 血条 (治愈系柔和风格)
    if (v.hp < v.maxHp) {
      const barW = v.w, barH = Math.round(3 * ENTITY_SCALE), barY = v.y - Math.round(7 * ENTITY_SCALE);
      // 半透明底色
      ctx.fillStyle = 'rgba(62,39,35,0.3)';
      ctx.beginPath();
      ctx.roundRect(v.x, barY, barW, barH, Math.round(2 * ENTITY_SCALE));
      ctx.fill();
      // 柔和渐变色
      const hpRatio = v.hp / v.maxHp;
      const barColor = hpRatio > 0.5 ? 'rgba(165,214,167,0.8)' : hpRatio > 0.25 ? 'rgba(255,183,77,0.8)' : 'rgba(229,115,115,0.8)';
      ctx.fillStyle = barColor;
      ctx.beginPath();
      ctx.roundRect(v.x, barY, barW * hpRatio, barH, Math.round(2 * ENTITY_SCALE));
      ctx.fill();
    }
    if (needsSave) { ctx.restore(); ctx.globalAlpha = 1; }
    // iGEM Perf: Reset globalAlpha without save/restore for non-special viruses
    if (!needsSave && ctx.globalAlpha !== 1) ctx.globalAlpha = 1;

    // v472: 受体识别引导 — 病毒头顶受体色标（颜色+形状+文字 三重编码，色盲友好；§4.1）
    // 色环半径相对病毒尺寸自动缩放；位置在病毒头顶上方
    const _recId = (typeof FAMILY_RECEPTOR !== 'undefined' && FAMILY_RECEPTOR[v.familyTag]) || 'R_HA';
    if (typeof drawReceptorTag !== 'undefined') {
      const _ringR = Math.max(Math.round(11 * UI_SCALE), v.w * 0.30);
      const _tagY = v.y - v.h * 0.55;
      // v478: 移除病毒头顶受体字母药丸（NK/HA/ENV/PIC）—— 避免文字 clutter；
      // 匹配/不匹配已由病毒本体描边色（亮受体色 / 中性灰，见上方 bindState==='none' 分支）传达，无需文字标签
      // v2 §8.9：腺病毒「坚硬衣壳」药丸（钢灰 #9E9E9E），绘于字母药丸下方，体现「更肉但每发满伤」
      // v474：原依赖色环半径 _ringR；新方案无环，改用普通病毒药丸半高 Hb/2（14 逻辑）+ 2 逻辑间距（§3.4）
      if (v.isHardCapsid && typeof t === 'function') {
        ctx.save();
        ctx.font = `bold ${Math.round(13 * UI_SCALE)}px ${TYPO.fontFamily}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        const _pill = t('ui.receptor.hardCapsid');
        const _pw = ctx.measureText(_pill).width + Math.round(16 * UI_SCALE);
        const _ph = Math.round(20 * UI_SCALE);
        const _py = _tagY + Math.round(14 * UI_SCALE) + Math.round(2 * UI_SCALE);
        ctx.fillStyle = '#9E9E9E';
        ctx.beginPath();
        ctx.roundRect(cx - _pw / 2, _py, _pw, _ph, Math.round(10 * UI_SCALE));
        ctx.fill();
        ctx.fillStyle = '#1a1206';
        ctx.fillText(_pill, cx, _py + _ph / 2);
        ctx.restore();
      }
      // v496: 移除 assist "需X受体" 文字提示 —— 包膜颜色已足够传达受体信息，文字造成 clutter
      // 原代码：assistEnabled 时在病毒头顶绘制金色"需 X 受体"标签（§6.2）
      // 现在完全依赖病毒本体包膜颜色 + 受体面板提示，不再绘制额外文字
    }
  }
}

// iGEM Layout Strategy: Adenovirus capsid debris — semi-transparent hexagons that block spores

function drawCapsidDebris() {
  for (const debris of capsidDebris) {
    if (debris.life <= 0) continue;
    const alpha = Math.min(1, debris.life / 60);
    // iGEM Perf: Manual globalAlpha save/restore instead of ctx.save/restore
    const _ga = ctx.globalAlpha;
    ctx.globalAlpha = alpha;
    const cx = debris.x + debris.w / 2;
    const cy = debris.y + debris.h / 2;
    const r = debris.w / 2;
    // Hexagon shape
    ctx.fillStyle = COL.virusAdenovirus;
    ctx.strokeStyle = 'rgba(128,222,234,0.6)';
    ctx.lineWidth = Math.round(1 * ENTITY_SCALE);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.globalAlpha = _ga;
  }
}

// ---- Boss 系统 ----

function initCrowd() {
  crowdShield = 0;
  const count = 6;
  const spacing = Math.round(140 * ENTITY_SCALE);
  const startX = (W - (count - 1) * spacing) / 2 - Math.round(15 * ENTITY_SCALE);
  crowdLineY = LAYOUT.crowdLineY;
  const hairColors = ['#5d4037', '#3e2723', '#4e342e', '#795548', '#8d6e63', '#6d4c41'];
  crowd = [];
  for (let i = 0; i < count; i++) {
    crowd.push({
      x: startX + i * spacing,
      y: crowdLineY,
      w: Math.round(30 * ENTITY_SCALE),
      h: Math.round(44 * ENTITY_SCALE),
      alive: true,
      hairColor: hairColors[i],
      heightOff: (Math.random() - 0.5) * Math.round(6 * ENTITY_SCALE),
    });
  }
}


function drawCrowd() {
  // 人群护盾条 (healing warm style)
  if (crowdShield > 0) {
    ctx.strokeStyle = COL.accent;
    ctx.lineWidth = Math.round(3*UI_SCALE);
    ctx.setLineDash([8, 4]);
    ctx.shadowColor = '#C9A66B';
    ctx.shadowBlur = Math.round(10*UI_SCALE);
    ctx.beginPath();
    ctx.moveTo(crowd[0].x - Math.round(10 * ENTITY_SCALE), crowdLineY - Math.round(15 * ENTITY_SCALE));
    ctx.lineTo(crowd[crowd.length - 1].x + crowd[crowd.length - 1].w + Math.round(10 * ENTITY_SCALE), crowdLineY - Math.round(15 * ENTITY_SCALE));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.shadowBlur = 0;
    ctx.fillStyle = COL.accent;
    ctx.font = `${FS.small()}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${t('ui.entity.crowd')} x${crowdShield}`, W / 2, crowdLineY - Math.round(25 * ENTITY_SCALE));
  }

  // iGEM Layout Strategy: Sprite-priority — use hand-drawn crowd character textures,
  // fall back to healing-style warm geometric body construction.
  // 根据 viralLoad 计算衣服颜色和肤色 (healing warm tones)
  let clothColor, skinColor;
  // v481: 背景人群染色按真实上限归一，避免 hard 上限仅 75 时永远到不了红色
  const _vlMaxC = (typeof getViralLoadMax === 'function') ? getViralLoadMax() : 100;
  const _vlRc = viralLoad / _vlMaxC;
  if (_vlRc < 0.3) {
    clothColor = '#8D9E9E'; skinColor = '#C8E6C9';
  } else if (_vlRc < 0.6) {
    clothColor = '#FFE082'; skinColor = '#FFE0B2';
  } else if (_vlRc < 0.8) {
    clothColor = '#FFB74D'; skinColor = '#FFCCBC';
  } else {
    clothColor = '#E57373'; skinColor = '#FFCDD2';
  }

  for (let i = 0; i < crowd.length; i++) {
    const c = crowd[i];
    const cx = c.x + c.w / 2;
    const baseY = c.y + c.heightOff;

    // 尝试精灵图渲染
    const spriteKey = 'crowd_' + i;
    drawPixelEntity(ctx, spriteKey, cx, baseY + Math.round(25 * ENTITY_SCALE), c.w, c.h, () => {
      // 身体 (梯形) - warm clothing
      ctx.fillStyle = clothColor;
      ctx.beginPath();
      ctx.moveTo(cx - Math.round(8 * ENTITY_SCALE), baseY + Math.round(42 * ENTITY_SCALE));
      ctx.lineTo(cx + Math.round(8 * ENTITY_SCALE), baseY + Math.round(42 * ENTITY_SCALE));
      ctx.lineTo(cx + Math.round(10 * ENTITY_SCALE), baseY + Math.round(20 * ENTITY_SCALE));
      ctx.lineTo(cx - Math.round(10 * ENTITY_SCALE), baseY + Math.round(20 * ENTITY_SCALE));
      ctx.closePath();
      ctx.fill();

      // 手臂
      ctx.strokeStyle = skinColor;
      ctx.lineWidth = Math.round(4 * ENTITY_SCALE);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - Math.round(10 * ENTITY_SCALE), baseY + Math.round(24 * ENTITY_SCALE));
      ctx.lineTo(cx - Math.round(14 * ENTITY_SCALE), baseY + Math.round(36 * ENTITY_SCALE));
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + Math.round(10 * ENTITY_SCALE), baseY + Math.round(24 * ENTITY_SCALE));
      ctx.lineTo(cx + Math.round(14 * ENTITY_SCALE), baseY + Math.round(36 * ENTITY_SCALE));
      ctx.stroke();

      // 腿
      ctx.strokeStyle = clothColor;
      ctx.lineWidth = Math.round(5 * ENTITY_SCALE);
      ctx.beginPath();
      ctx.moveTo(cx - Math.round(4 * ENTITY_SCALE), baseY + Math.round(42 * ENTITY_SCALE));
      ctx.lineTo(cx - Math.round(5 * ENTITY_SCALE), baseY + Math.round(50 * ENTITY_SCALE));
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + Math.round(4 * ENTITY_SCALE), baseY + Math.round(42 * ENTITY_SCALE));
      ctx.lineTo(cx + Math.round(5 * ENTITY_SCALE), baseY + Math.round(50 * ENTITY_SCALE));
      ctx.stroke();

      // 头
      ctx.fillStyle = skinColor;
      ctx.beginPath();
      ctx.arc(cx, baseY + Math.round(12 * ENTITY_SCALE), Math.round(10 * ENTITY_SCALE), 0, Math.PI * 2);
      ctx.fill();

      // 头发
      ctx.fillStyle = c.hairColor;
      ctx.beginPath();
      ctx.arc(cx, baseY + Math.round(8 * ENTITY_SCALE), Math.round(10.5 * ENTITY_SCALE), Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx - Math.round(11 * ENTITY_SCALE), baseY + Math.round(6 * ENTITY_SCALE), Math.round(22 * ENTITY_SCALE), Math.round(4 * ENTITY_SCALE));

      // 眼睛
      ctx.fillStyle = '#3E2723';
      ctx.beginPath();
      ctx.arc(cx - Math.round(3 * ENTITY_SCALE), baseY + Math.round(10 * ENTITY_SCALE), Math.round(1.5 * ENTITY_SCALE), 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + Math.round(3 * ENTITY_SCALE), baseY + Math.round(10 * ENTITY_SCALE), Math.round(1.5 * ENTITY_SCALE), 0, Math.PI * 2);
      ctx.fill();
    });
  }
}

// ---- 咳嗽粒子 ----

function updateCoughParticles() {
  if (gameState !== 'playing') return;

  // 更新现有粒子
  for (const p of coughParticles) {
    p.y -= p.speedY;
    p.life--;
    p.alpha = p.life / p.maxLife * 0.6;
    p.size *= 0.97;
  }
  coughParticles = coughParticles.filter(p => p.life > 0);

  // 生成新粒子
  if (viralLoad > 50) {
    coughTimer--;
    if (coughTimer <= 0) {
      coughTimer = 30 + Math.floor(Math.random() * 30); // 30-60 帧
      const count = 1 + Math.floor(Math.random() * 2); // 1-2 个
      for (let i = 0; i < count; i++) {
        const person = crowd[Math.floor(Math.random() * crowd.length)];
        if (coughParticles.length >= PARTICLE_LIMITS.coughParticles) break;
        coughParticles.push({
          x: person.x + 15 + (Math.random() - 0.5) * 20,
          y: person.y + person.heightOff + 5,
          size: Math.round(4 * ENTITY_SCALE) + Math.random() * Math.round(4 * ENTITY_SCALE),
          speedY: 0.5 + Math.random() * 0.5,
          life: 20 + Math.floor(Math.random() * 20),
          maxLife: 40,
          alpha: 0.6,
        });
      }
    }
  }
}


function drawCoughParticles() {
  for (const p of coughParticles) {
    ctx.fillStyle = `rgba(255,248,240,${p.alpha * 0.5})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
}


function drawEthanolTrails() {
  for (const et of ethanolTrails) {
    const alpha = (et.life / et.maxLife) * 0.35;
    // v420: 同心半透明环 — 热浪效果，3-4层，半径脉动+位置偏移
    const ringCount = 4;
    for (let i = 0; i < ringCount; i++) {
      const ringAlpha = alpha * (0.3 - i * 0.06);
      // iGEM Bugfix: Clamp ringRadius to prevent negative values from Math.sin + small size
      const ringRadius = Math.max(0.5, et.size * (1 + i * 0.6) + Math.sin(gameTime * 0.05 + i) * 3);
      const offsetX = Math.sin(gameTime * 0.05 + i * 1.3) * 3;
      const offsetY = Math.cos(gameTime * 0.05 + i * 0.7) * 3;
      ctx.strokeStyle = `rgba(255,183,77, ${ringAlpha})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(et.x + offsetX, et.y + offsetY, ringRadius, 0, Math.PI * 2);
      ctx.stroke();
    }
    // 中心填充
    const safeSize = Math.max(0.5, et.size); // iGEM Bugfix: Prevent negative radius
    ctx.fillStyle = `rgba(255,183,77, ${alpha})`;
    ctx.shadowColor = `rgba(255,152,0, ${alpha * 0.5})`;
    ctx.shadowBlur = Math.round(4 * UI_SCALE);
    ctx.beginPath();
    ctx.arc(et.x, et.y, safeSize, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

// ---- 道具 ----

// ---- 游戏阶段 ----
// iGEM Layout Strategy: 5-phase DPS curve — extends growth from Wave 5 to Wave 15,

function getPhase() {
  if (waveNumber <= 5) return 1;
  if (waveNumber <= 10) return 2;
  if (waveNumber <= 15) return 3;
  if (waveNumber <= 20) return 4;
  return 5;
}

function getPhaseReduction() {
  const phase = getPhase();
  // rapid interval reduction: 2→3→4→5→6
  return [0, 2, 3, 4, 5, 6][phase];
}

function getPhaseDamagePerLayer() {
  const phase = getPhase();
  // v440: damage per layer further reduced: 0.08→0.15→0.25→0.35→0.50
  return [0, 0.08, 0.15, 0.25, 0.35, 0.50][phase];
}

function getPhaseChainMultiplier() {
  const phase = getPhase();
  // v440: chain multiplier reduced: 0.1→0.2→0.3→0.4→0.5
  return [0, 0.1, 0.2, 0.3, 0.4, 0.5][phase];
}

function getPhaseMultiplier(waveNumber, type) {
  // type: 'hp' or 'speed'
  // v460: 提升速度相位，让早期病毒"在合理时间到达屏幕中段"，匹配用户"2 分钟见 boss"目标
  if (type === 'hp') {
    if (waveNumber <= 3) return 0.30;  // Wave 1-3: 极低血量，充分适应
    if (waveNumber <= 5) return 0.40;  // Wave 4-5: 低血量
    if (waveNumber <= 10) return 0.50 + (waveNumber - 6) * 0.04;  // 0.50→0.70
    if (waveNumber <= 15) return 0.70 + (waveNumber - 11) * 0.06; // 0.70→1.00
    return Math.min(1.15, 1.00 + (waveNumber - 16) * 0.015);       // 1.00→1.15
  } else {
    // speed — v460: 整体上调 30-50%，避免早期病毒慢吞吞
    if (waveNumber <= 3) return 0.65;  // Wave 1-3（原 0.50）
    if (waveNumber <= 5) return 0.80;  // Wave 4-5（原 0.60）
    if (waveNumber <= 10) return 0.90 + (waveNumber - 6) * 0.06;  // 0.90→1.20
    if (waveNumber <= 15) return 1.20;
    return Math.min(1.35, 1.20 + (waveNumber - 16) * 0.01);
  }
}

function getPhaseDropProbs() {
  const phase = getPhase();
  // iGEM Layout Strategy: Damage/rapid probabilities reduced in early phases,
  // cluster/chain boosted to encourage combo-oriented play
  if (phase === 1) {
    return { bomb: 0.05, rapid: 0.03, damage: 0.02, multi: 0.00, shield_crowd: 0.06, freeze: 0.05, cluster: 0.03, chain: 0.03 };
  } else if (phase === 2) {
    return { bomb: 0.03, rapid: 0.04, damage: 0.03, multi: 0.02, shield_crowd: 0.04, freeze: 0.03, cluster: 0.05, chain: 0.05 };
  } else if (phase === 3) {
    return { bomb: 0.03, rapid: 0.05, damage: 0.04, multi: 0.02, shield_crowd: 0.04, freeze: 0.03, cluster: 0.05, chain: 0.05 };
  } else if (phase === 4) {
    return { bomb: 0.03, rapid: 0.06, damage: 0.05, multi: 0.03, shield_crowd: 0.04, freeze: 0.03, cluster: 0.05, chain: 0.05 };
  } else {
    return { bomb: 0.03, rapid: 0.06, damage: 0.06, multi: 0.03, shield_crowd: 0.04, freeze: 0.03, cluster: 0.06, chain: 0.06 };
  }
}


function getDropThreshold() {
  return Math.max(0, waveNumber * 2 - 3);
}

function canDropPowerUp(isBossKill) {
  if (isBossKill) return true;
  return waveKillCount >= getDropThreshold();
}

function updateDropProbs(picked) {
  if (picked === 'multi') {
    dropProbs.damage = Math.min(0.25, dropProbs.damage + 0.02);
    dropProbs.rapid = Math.max(0.01, dropProbs.rapid - 0.01);
  } else if (picked === 'damage') {
    dropProbs.multi = Math.min(0.20, dropProbs.multi + 0.02);
    dropProbs.rapid = Math.max(0.01, dropProbs.rapid - 0.01);
  } else if (picked === 'rapid') {
    dropProbs.multi = Math.min(0.20, dropProbs.multi + 0.02);
    dropProbs.damage = Math.min(0.25, dropProbs.damage + 0.02);
  } else if (picked === 'cluster') {
    dropProbs.chain = Math.min(0.15, dropProbs.chain + 0.02);
    dropProbs.multi = Math.min(0.10, dropProbs.multi + 0.02);
    dropProbs.rapid = Math.max(0.02, dropProbs.rapid - 0.01);
  } else if (picked === 'chain') {
    dropProbs.cluster = Math.min(0.10, dropProbs.cluster + 0.02);
    dropProbs.damage = Math.min(0.10, dropProbs.damage + 0.02);
    dropProbs.rapid = Math.max(0.02, dropProbs.rapid - 0.01);
  }
  // ==== P2: 动态掉落倾向 ====
  applyDynamicDropTendency();
}

// ==== P2: 动态掉落倾向 - 基因联动与组合技倾向修正 ====

function applyDynamicDropTendency() {
  // 基因倾向修正：每个激活的基因对应联动道具 +15%
  const geneLinks = getActiveGeneLinks();
  const geneItemBonuses = {};
  for (const link of geneLinks) {
    if (!geneItemBonuses[link.item]) geneItemBonuses[link.item] = 0;
    geneItemBonuses[link.item] += 0.15;
  }
  
  // 组合技倾向修正：拥有组合技一半时，另一半 +10%
  const counts = { rapid: rapidCount, damage: damageCount, multi: multiCount, chain: chainCount, shield_crowd: (crowdShield > 0 ? 1 : 0) };
  for (const combo of ITEM_COMBOS) {
    let hasCount = 0, missing = [];
    for (const [key, need] of Object.entries(combo.requires)) {
      if ((counts[key] || 0) >= need) hasCount++;
      else missing.push(key);
    }
    if (hasCount > 0 && hasCount < Object.keys(combo.requires).length) {
      for (const m of missing) {
        if (!geneItemBonuses[m]) geneItemBonuses[m] = 0;
        geneItemBonuses[m] += 0.10;
      }
    }
  }
  
  // 应用加成到 dropProbs
  for (const [item, bonus] of Object.entries(geneItemBonuses)) {
    if (dropProbs[item] !== undefined) {
      dropProbs[item] = Math.min(0.35, dropProbs[item] + bonus);
    }
  }
}


function drawPhageEntities() {
  for (const ph of phageEntities) {
    if (!ph.alive) continue;
    const r = Math.round(7 * ENTITY_SCALE);
    ctx.save();
    ctx.shadowColor = '#7CFC9B';
    ctx.shadowBlur = Math.round(8 * UI_SCALE);
    ctx.fillStyle = '#7CFC9B';
    ctx.beginPath();
    ctx.arc(ph.x, ph.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0B3D20';
    ctx.lineWidth = Math.round(1.5 * UI_SCALE);
    ctx.beginPath();
    ctx.moveTo(ph.x - r * 0.5, ph.y); ctx.lineTo(ph.x + r * 0.5, ph.y);
    ctx.moveTo(ph.x, ph.y - r * 0.5); ctx.lineTo(ph.x, ph.y + r * 0.5);
    ctx.stroke();
    ctx.restore();
  }
}

/* ===== v463 旧实现（已停用，保留供追溯，不再被调用） =====
function _applyPowerUp_legacy(type) {
  mutationCount++;
  totalPowerUpsCollected++;
  // 新手引导：首次拾取道具
  if (!tutorialTips.firstItem && totalPowerUpsCollected >= 1) {
    tutorialTips.firstItem = true;
    showTutorialTip(TUTORIAL_TIPS.firstItem);
  }
  collectedTypes.add(type);
  if (sessionItemPickups[type] !== undefined) sessionItemPickups[type]++;
  // ==== P3: 记录道具拾取情境快照 ====
  recordContextSnapshot('item_pickup', type);
  PlayerAnalytics.updateGlobalItemStats(type);
  AudioEngine.playPowerUp();
  const durationBoost = GeneRegistry.getStat('powerupDurationBoost');

  // v420: 道具拾取粒子喷泉 + 浮动文字
  const itemColors = {
    bomb: '#E57373', rapid: '#FFD54F', damage: '#EF5350',
    multi: '#CE93D8', shield_crowd: '#90CAF9', freeze: '#80DEEA',
    cluster: '#AB47BC', chain: '#FFA726',
  };
  const itemNames = {
    bomb: '溶菌酶', rapid: '信号转导', damage: '亲和力',
    multi: '多价结合', shield_crowd: t('ui.entity.crowd'), freeze: '低温抑制',
    cluster: 'GPCR', chain: 'STE2',
  };
  const fountainColor = itemColors[type] || '#FFD54F';
  const px = player.x + player.w / 2;
  const py = player.y + player.h / 2;

  // 粒子喷泉
  for (let i = 0; i < 12; i++) {
    const p = killParticlesPool.acquire();
    if (p) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * 3;
      p.x = px; p.y = py;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed - 2;
      p.life = 25 + Math.floor(Math.random() * 11);
      p.maxLife = p.life;
      p.size = 2 + Math.random() * 3;
      p.color = fountainColor;
      p.type = 'spark';
      p.alive = true;
      activeParticleCount++;
    }
  }
  // 浮动 "+X" 文字
  if (floatingTexts.length < PARTICLE_LIMITS.floatingTexts) {
    floatingTexts.push({
      x: px, y: py - 20,
      text: '+' + (itemNames[type] || type),
      alpha: 1, scale: 1.0,
      vy: -2, life: 113, maxLife: 113, // v440: 3x speed ~5s visible
      color: '#D4A84B', strokeColor: '#000',
    });
    // v450: Brief description sub-line from ITEM_CATALOG
    const catalogItem = ITEM_CATALOG.find(function(it) { return it.id === type; });
    if (catalogItem) {
      const descText = (catalogItem.strategy || catalogItem.desc || '').substring(0, 20);
      if (descText) {
        floatingTexts.push({
          x: px, y: py + 5,
          text: descText,
          alpha: 0.85, scale: 0.8,
          vy: -1.5, life: 113, maxLife: 113,
          color: '#F5F0E8', strokeColor: '#000',
        });
      }
    }
  }

  // v420: 检测组合技激活
  const prevCombos = getActiveCombos();
  switch (type) {
    case 'rapid':
      if (rapidCount >= 3) break;
      rapidCount++;
      // ==== P2: 副作用 - 攻击力 -5% ====
      sporeDamageMult *= 0.95;
      updateDropProbs('rapid');
      break;
    case 'damage':
      if (damageCount >= 3) break;
      damageCount++;
      // ==== P2: 副作用 - 射速间隔 ×1.05 ====
      sporeIntervalMult *= 1.05;
      updateDropProbs('damage');
      break;
    case 'multi':
      if (multiCount >= 3) break;
      multiCount++;
      // 副作用：射速间隔 ×1.05（已在 updateSpores 中处理）
      updateDropProbs('multi');
      break;
    case 'bomb':
      // ==== P2: 副作用 - 病毒负荷 +15% ====
      viralLoad = Math.min(getViralLoadMax(), viralLoad + 15);
      for (const v of viruses) {
        if (v.alive) {
          v.alive = false;
        }
      }
      // 基因-道具联动：炸弹
      const glBomb = getGeneLinkContext();
      // A5联动: 毒性蛋白×溶菌酶 - 清屏时存活病毒叠加3层毒
      if (glBomb.hasA5 && glBomb.toxinOnBomb > 0) {
        for (const v of viruses) {
          if (v.alive) {
            v._poisonTimer = (v._poisonTimer || 0) + glBomb.toxinOnBomb * 60;
            v._poisonDps = 0.5;
          }
        }
      }
      // D5联动: 外排泵×溶菌酶 - 清屏时额外清除20%载量
      if (glBomb.hasD5 && glBomb.bombCleanse > 0) {
        viralLoad = Math.max(0, viralLoad - getViralLoadMax() * glBomb.bombCleanse);
      }
      // U3联动: 葡萄糖转运×溶菌酶 - 清屏时葡萄糖×1.5
      if (glBomb.hasU3 && glBomb.bombGlucoseMult > 1) {
        glucose = Math.round(glucose * glBomb.bombGlucoseMult);
      }
      break;
    case 'shield_crowd':
      // ==== P2: 副作用 - 移速 -10% ====
      playerSpeed *= 0.90;
      crowdShield = Math.min(9, crowdShield + 5);
      // H4联动: 生物膜×群体免疫 - 护盾层数+2
      const glShield = getGeneLinkContext();
      if (glShield.hasH4 && glShield.shieldExtra > 0) {
        crowdShield = Math.min(9, crowdShield + glShield.shieldExtra);
      }
      break;
    case 'freeze':
      // ==== P2: 副作用 - 自身移速 -10% ====
      playerSpeed *= 0.90;
      freezeTimer = Math.round(300 * (1 + durationBoost));
      // D2联动: 抗氧化酶×低温抑制 - 减速时长+50%
      const glFreeze = getGeneLinkContext();
      if (glFreeze.hasD2 && glFreeze.freezeDurationBonus > 0) {
        freezeTimer = Math.round(freezeTimer * (1 + glFreeze.freezeDurationBonus));
      }
      break;
    case 'cluster':
      // ==== P2: 副作用 - 自身受伤害 +15% ====
      if (!player._clusterDebuff) player._clusterDebuff = 0;
      player._clusterDebuff += 0.15;
      clusterTimer = Math.round(360 * (1 + durationBoost));
      break;
    case 'chain':
      // ==== P2: 副作用 - 病毒生成速度 +10% ====
      if (!player._chainDebuff) player._chainDebuff = 0;
      player._chainDebuff += 0.10;
      chainCount = Math.min(3, chainCount + 1);
      break;
  }
  // v420: 组合技激活检测 - 拾取后检测新激活的组合技
  const newCombos = getActiveCombos();
  const activatedCombos = newCombos.filter(c => !prevCombos.some(pc => pc.id === c.id));
  if (activatedCombos.length > 0) {
    comboEffect.active = true;
    comboEffect.name = activatedCombos[0].name;
    comboEffect.timer = 270; // v440: 3x speed ~5s visible
    AudioEngine.playUnlock(); // §4.3 F3：新组合技激活（多弹道解锁）上扬音
    // 金色环波从屏幕中心扩散
    const centerRing = ringShockPool.acquire();
    if (centerRing) {
      centerRing.x = W / 2; centerRing.y = H / 2;
      centerRing.maxRadius = 300; centerRing.radius = 0;
      centerRing.alpha = 0.5; centerRing.color = '#D4A84B';
      centerRing.lineWidth = 3;
      centerRing.maxLife = 18; centerRing.life = 18; // 0.3s
      centerRing.shrinkPhase = false; centerRing.shrinkTarget = 0;
      centerRing.alive = true;
    }
    // 金色能量光环围绕玩家 (使用ringShockPool, 1s pulsing)
    const auraRing = ringShockPool.acquire();
    if (auraRing) {
      const pcx = player.x + player.w / 2;
      const pcy = player.y + player.h / 2;
      auraRing.x = pcx; auraRing.y = pcy;
      auraRing.maxRadius = player.w * 0.8; auraRing.radius = player.w * 0.2;
      auraRing.alpha = 0.5; auraRing.color = '#D4A84B';
      auraRing.lineWidth = 2;
      auraRing.maxLife = 60; auraRing.life = 60; // 1s
      auraRing.shrinkPhase = false; auraRing.shrinkTarget = 0;
      auraRing.alive = true;
    }
    // 金色粒子爆发
    for (let i = 0; i < 20; i++) {
      if (comboEffect.particles.length >= PARTICLE_LIMITS.comboEffectParticles) break;
      const angle = Math.random() * Math.PI * 2;
      const speed = 1 + Math.random() * 3;
      comboEffect.particles.push({
        x: W / 2, y: H / 2,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 30 + Math.floor(Math.random() * 20),
        maxLife: 50,
        size: 2 + Math.random() * 3,
        color: '#D4A84B',
      });
    }
  }
  // v420: 更新前次组合技列表
  _prevComboNames = newCombos.map(c => c.id);
}
*/




/* ===== v463 旧实现（已停用，保留供追溯） =====
function _drawPowerUps_legacy() {
  const colors = {
    bomb: '#E57373', rapid: '#FFD54F', damage: '#EF5350',
    multi: '#CE93D8', shield_crowd: '#90CAF9', freeze: '#80DEEA',
    cluster: '#AB47BC', chain: '#FFA726',
  };
  const labels = {
    bomb: '溶', rapid: '信', damage: '亲',
    multi: '多', shield_crowd: '群', freeze: '低',
    cluster: '放', chain: '传',
  };
  for (const p of powerUps) {
    // 绘制质粒连接线
    if (p.linked && p.pairId) {
      const partner = powerUps.find(pp => pp.pairId === p.pairId && pp !== p);
      if (partner && partner.alive) {
        // iGEM Perf: Manual property save/restore instead of ctx.save/restore
        const _ss = ctx.strokeStyle;
        const _lw = ctx.lineWidth;
        const _fs = ctx.fillStyle;
        const _ta = ctx.textAlign;
        ctx.strokeStyle = 'rgba(201,166,107,0.3)';
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = Math.round(1*UI_SCALE);
        ctx.beginPath();
        ctx.moveTo(p.x + p.w / 2, p.y + p.h / 2);
        ctx.lineTo(partner.x + partner.w / 2, partner.y + partner.h / 2);
        ctx.stroke();
        ctx.setLineDash([]);
        const midX = (p.x + partner.x) / 2 + p.w / 2;
        const midY = (p.y + partner.y) / 2 - 15;
        ctx.fillStyle = 'rgba(255,248,240,0.8)';
        ctx.font = `${FS.caption()}px ${TYPO.fontFamily}`;
        ctx.textAlign = 'center';
        ctx.fillText(t('ui.entity.choose2'), midX, midY);
        ctx.strokeStyle = _ss;
        ctx.lineWidth = _lw;
        ctx.fillStyle = _fs;
        ctx.textAlign = _ta;
      }
    }

    // 基因-道具联动视觉反馈：金色边框
    const geneLinks = getActiveGeneLinks();
    const isLinked = geneLinks.some(link => link.item === p.type);
    if (isLinked) {
      ctx.save();
      ctx.strokeStyle = '#FFD700';
      ctx.lineWidth = Math.round(2.5 * UI_SCALE);
      ctx.shadowColor = '#FFD700';
      ctx.shadowBlur = Math.round(6 * UI_SCALE);
      ctx.globalAlpha = 0.7 + Math.sin(gameTime / 18) * 0.3;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = Math.PI / 3 * i - Math.PI / 6;
        const r = p.w / 2 * 0.95;
        const px = p.x + p.w / 2 + Math.cos(angle) * r;
        const py = p.y + p.h / 2 + Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    // iGEM Layout Strategy: Sprite-priority — use hand-drawn item textures,
    // fall back to healing-style soft hexagon with warm glow.
    const spriteKey = 'item_' + p.type;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    const pulse = 1 + Math.sin(gameTime / 12) * 0.1;
    drawPixelEntity(ctx, spriteKey, cx, cy, p.w * pulse, p.h * pulse, () => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(pulse, pulse);

      // 柔和外光晕 (warm glow)
      ctx.shadowColor = colors[p.type];
      ctx.shadowBlur = Math.round(10 * UI_SCALE);

      // 圆角六边形 (softer, rounded)
      ctx.fillStyle = colors[p.type];
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = Math.PI / 3 * i - Math.PI / 6;
        const r = p.w / 2 * 0.9;
        const px = Math.cos(angle) * r;
        const py = Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;

      // 内部文字
      ctx.fillStyle = '#FFFEF5';
      ctx.font = `bold ${Math.round(16*UI_SCALE)}px ${TYPO.fontFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labels[p.type], 0, 0);
      ctx.restore();
    });
  }
}
*/

// ---- 粒子特效 ----
// v420: 通用特效粒子池，扩展类型字段支持 ring/particle/hex/star/spark/textFloat/glassShard/sporeBg

function initSpores() {
  sporesPool.releaseAll();
  sporeTimer = 0;
  sporeInterval = 20;
  sporeDamage = 1;
  killDamageBonus = 0;
  multiCount = 0;
  BONUS_STREAMS = 0; // v480: 每局重置弹道奖励
  shootSoundCounter = 0;
  // ==== P2: 道具副作用持久倍率重置 ====
  sporeDamageMult = 1;
  sporeIntervalMult = 1;
}


function updateSpores() {
  // 基因-道具联动上下文
  const gl = getGeneLinkContext();
  // 动态计算 sporeInterval：基于 rapidCount 和当前阶段
  sporeInterval = Math.max(8, 15 - waveNumber * 0.15);
  // v460: 多克隆抗体射速惩罚从 1.1→1.05
  if (multiCount > 0) {
    sporeInterval = Math.min(20, sporeInterval * Math.pow(1.05, multiCount));
  }
  // S3联动: 糖原合酶×多价结合 - 射速惩罚减半
  if (gl.hasS3 && gl.multiPenaltyReduction > 0) {
    sporeInterval = sporeInterval / Math.pow(1.05, multiCount * (1 - gl.multiPenaltyReduction));
  }
  // ==== P2: 道具副作用 - damage射速间隔乘数 ====
  sporeInterval = Math.min(20, sporeInterval * sporeIntervalMult);
  // B4: 阶段奖励 识别酶 — 射速提升（间隔缩小）
  sporeInterval = Math.min(20, sporeInterval / (stageRewardMods.fireRateMul * growthMods.fireRateMul * eliteBonusMods.fireRateMul));
  // 动态计算 sporeDamage：基于 damageCount 和当前阶段
  const baseDamage = (1 + getPhaseDamagePerLayer() * damageCount) * (1 + gl.allDamageBonus);
  sporeDamage = baseDamage + Math.min(killDamageBonus, KILL_DMG_BONUS_CAP);
  // S2联动: 己糖激酶×亲和力 - 攻击力额外+20%
  if (gl.hasS2 && gl.attackBonus > 0) {
    sporeDamage *= (1 + gl.attackBonus);
  }
  // ==== P2: 道具副作用 - rapid攻击力乘数 ====
  sporeDamage *= sporeDamageMult;
  // v463.5: 全局玩家伤害倍率（仅影响 sporeDamage；boss 弹幕清理的 bs.hp-=3 不受影响）
  sporeDamage *= PLAYER_DMG_MULT;
  // v479: 早期(≤5 波)伤害阻尼，提升小病毒存在感（不动 Boss/中后期 TTK）
  if (waveNumber <= 4) sporeDamage *= EARLY_GAME_DMG_DAMP; // v485：早期伤害阻尼窗口 ≤8→≤4（仅前 4 波小病毒轻微打折；Boss 本就不受影响）
  // B4: 阶段奖励 裂解弹头 — 孢子伤害提升
  sporeDamage *= stageRewardMods.atkMul * growthMods.atkMul * eliteBonusMods.atkMul;
  // ==== P2: 攻击力阈值突破 ====
  let thresholdPierce = 0;
  let thresholdRange = 1;
  let thresholdHoming = 0;
  // B4: 阶段奖励 信号放大 — 射程（孢子体积/命中范围）提升
  const rangeScale = thresholdRange * stageRewardMods.rangeMul;
  if (sporeDamage >= 5) thresholdPierce = 1;
  if (sporeDamage >= 10) thresholdRange = 1.2;
  if (sporeDamage >= 20) thresholdHoming = 1;
  sporeTimer++;
  let effectiveInterval = fermentTimer > 0 ? Math.max(1, Math.floor(sporeInterval / 3)) : sporeInterval;
  // S4联动: 线粒体增殖×信号转导 - 发酵期间射速额外+30%
  if (gl.hasS4 && gl.fermentFireRateBonus > 0 && fermentTimer > 0) {
    effectiveInterval = Math.max(1, Math.floor(effectiveInterval / (1 + gl.fermentFireRateBonus)));
  }
  // iGEM Layout Strategy: RSV proximity debuff — reduces fire rate by 15%
  if (player._rsvSlow) {
    effectiveInterval = Math.round(effectiveInterval / 0.85);
  }
  if (sporeTimer >= effectiveInterval) {
    sporeTimer = 0;
    shootSoundCounter++;
    if (shootSoundCounter % 3 === 0) AudioEngine.playShoot();
    const cx = player.x + player.w / 2;
    // U1联动: 高效分泌×信号转导 - rapid视为+1层
    const effectiveRapid = rapidCount + gl.rapidExtra;
    // C: 基础弹道随阶段爬升（pacing-balance-v2 §3）；基因 multiCount/S5 在其上叠加
    const baseN = baseStreams(waveNumber);
    const totalStreams = baseN + multiCount + Math.floor(BONUS_STREAMS) +
      (GeneRegistry.isActive('S5') ? (GeneRegistry.getLevel('S5') === 2 ? 2 : 1) : 0); // S5: 核糖体扩增
    const spacing = Math.round(10 * ENTITY_SCALE); // 弹道间距
    const startX = cx - ((totalStreams - 1) * spacing) / 2 - Math.round(3 * ENTITY_SCALE);
    // iGEM Layout Strategy: Rhinovirus accuracy debuff — ±15° random spread
    const accuracyAngle = (player._accuracyDebuff > 0 ? (Math.random() - 0.5) * 0.52 : 0) * stageRewardMods.accuracyMul;
    // C: 各弹道轻微外扩角（弧度）；pacing-balance-v2 §3.3 P3（W11+）baseStreams 间加 ±8° 微散（仅改角度，不增伤害）
    const streamSpreadStep = (waveNumber >= 11)
      ? (8 * Math.PI / 180) / Math.max(1, (baseN - 1) / 2)
      : (6 * Math.PI / 180) / Math.max(1, (baseN - 1) / 2); // E3: P1/P2 保底2流可见间距 ±6°（总张角 12°），仅改角度不增伤
    // 精准打击组合技：每N枪必定暴击
    let shotCrit = false;
    if (comboActive('precise_strike')) {
      const combo = ITEM_COMBOS.find(c => c.id === 'precise_strike');
      const critInterval = combo.getInterval(effectiveRapid, damageCount);
      if (totalSporesFired % critInterval === 0) shotCrit = true;
    }
    for (let i = 0; i < totalStreams; i++) {
      totalSporesFired++;
      const s = sporesPool.acquire();
      if (s) {
        s.x = startX + i * spacing;
        s.y = player.y - Math.round(10 * ENTITY_SCALE);
          s.w = Math.round(6 * ENTITY_SCALE * rangeScale);
          s.h = Math.round(15 * ENTITY_SCALE * rangeScale);
        const streamAngle = (i - (totalStreams - 1) / 2) * streamSpreadStep;
        const ang = accuracyAngle + streamAngle;
        s.speedX = -8 * Math.sin(ang);
        s.speedY = -8 * Math.cos(ang);
        s.alive = true;
        // pacing-balance-v2 §3.3 P4（W16+）：baseStreams 中间条（无 A4 时）自动弱追踪，仅改 _homing，不增伤害
        const a4Active = GeneRegistry.isActive('A4');
        s._homing = a4Active;
        if (waveNumber >= 16 && i === ((totalStreams - 1) >> 1) && !a4Active) {
          s._homing = true;
          s._homingStrength = 0.18; // 弱追踪 = A4 lv1(0.3×1.0) 的 60%
        }
        s._pierceCount = (GeneRegistry.isActive('A2') ? (GeneRegistry.getLevel('A2') === 2 ? 3 : 2) : 0) + thresholdPierce + stageRewardMods.pierce + eliteBonusMods.pierce;
        s._crit = shotCrit;
        // B4: 阶段奖励 群体感应 — 孢子分裂为 2 道（额外平行孢子）
        if (stageRewardMods.splitShot) {
          const s2 = sporesPool.acquire();
          if (s2) {
            s2.x = s.x + Math.round(10 * ENTITY_SCALE);
            s2.y = s.y;
            s2.w = s.w; s2.h = s.h;
            s2.speedX = s.speedX; s2.speedY = s.speedY;
            s2.alive = true;
            s2._homing = s._homing;
            s2._homingStrength = s._homingStrength;
            s2._pierceCount = s._pierceCount;
            s2._crit = shotCrit;
          }
        }
      }
    }
    // A6: 多靶点抗体 - 侧向孢子
    if (GeneRegistry.isActive('A6')) {
      const isLv2 = GeneRegistry.getLevel('A6') === 2;
      let extraCount = isLv2 ? 4 : 3;
      if (GeneRegistry.isSynergyActive('abFactory')) extraCount *= 2; // 抗体工厂组合进化
      // A6联动: 多靶点抗体×多价结合 - 侧向弹道+1
      if (gl.hasA6 && gl.sideSporeBonus > 0) extraCount += gl.sideSporeBonus;
      const angles = isLv2 ? [-20, 20, 0] : [-30, 30];
      for (let i = 0; i < extraCount; i++) {
        const baseAngle = (angles[i % angles.length] * Math.PI) / 180;
        // iGEM Layout Strategy: Rhinovirus accuracy debuff applied to side spores too
        const angle = baseAngle + accuracyAngle;
        totalSporesFired++;
        const s = sporesPool.acquire();
        if (s) {
          s.x = cx + Math.sin(angle) * 15;
          s.y = player.y - Math.round(10 * ENTITY_SCALE);
          s.w = Math.round(6 * ENTITY_SCALE);
          s.h = Math.round(15 * ENTITY_SCALE);
          s.speedX = Math.sin(angle) * 3;
          s.speedY = -8 * Math.cos(angle);
          s.alive = true;
          // SYN11: 自导引孢子 - 追踪最近病毒
          s._homing = GeneRegistry.isSynergyActive('homingSpore') || false;
        }
      }
    }
    // 弹幕风暴组合技：额外散射弹
    if (comboActive('barrage_storm')) {
      const combo = ITEM_COMBOS.find(c => c.id === 'barrage_storm');
      const extraCount = combo.getExtraCount(rapidCount, multiCount);
      for (let i = 0; i < extraCount; i++) {
        totalSporesFired++;
        const s = sporesPool.acquire();
        if (s) {
          const angle = (Math.random() - 0.5) * 0.8 * stageRewardMods.accuracyMul;
          s.x = cx;
          s.y = player.y - Math.round(10 * ENTITY_SCALE);
          s.w = Math.round(6 * ENTITY_SCALE);
          s.h = Math.round(15 * ENTITY_SCALE);
          s.speedX = Math.sin(angle) * 3 + (Math.random() - 0.5) * 2;
          s.speedY = -8 * Math.cos(angle);
          s.alive = true;
          s._homing = true;
          s._barrage = true;
        }
      }
    }
    // ==== P2: 阈值突破 - sporeDamage >= 20 时额外追踪弹 ====
    if (thresholdHoming > 0) {
      totalSporesFired++;
      const s = sporesPool.acquire();
      if (s) {
        s.x = cx;
        s.y = player.y - Math.round(10 * ENTITY_SCALE);
        s.w = Math.round(8 * ENTITY_SCALE);
        s.h = Math.round(18 * ENTITY_SCALE);
        s.speedX = 0;
        s.speedY = -8;
        s.alive = true;
        s._homing = true;
        s._thresholdHoming = true;
        s._pierceCount = 1;
      }
    }
  }

  sporesPool.forEach(b => {
    b.y += b.speedY;
    if (b.speedX) b.x += b.speedX;
    // SYN11: 自导引孢子 - 追踪最近病毒
    if (b._homing && b.alive) {
      // A4联动: 信号肽×信号转导 - 追踪范围+50%,锁定速度+30%
      const trackRange = (GeneRegistry.getLevel('A4') === 2 ? 300 : 200) * (1 + gl.trackRangeBonus);
      const lockSpeed = (b._homingStrength !== undefined ? b._homingStrength : 0.3) * (1 + gl.lockSpeedBonus);
      let closest = null, closestDist = trackRange;
      for (const v of viruses) {
        if (!v.alive) continue;
        // iGEM Layout Strategy: Coronavirus Stealth — invisible to auto-targeting while in stealth mode
        if ((v.type === 'coronavirus' || v.type === 'hmpv') && v._stealth) continue;
        const dx = (v.x + v.w / 2) - (b.x + b.w / 2);
        const dy = (v.y + v.h / 2) - (b.y + b.h / 2);
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < closestDist) { closestDist = dist; closest = v; }
      }
      if (closest) {
        const dx = (closest.x + closest.w / 2) - (b.x + b.w / 2);
        const dy = (closest.y + closest.h / 2) - (b.y + b.h / 2);
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > 0) {
          b.speedX += (dx / dist) * lockSpeed;
          b.speedY += (dy / dist) * lockSpeed;
          const spd = Math.sqrt(b.speedX * b.speedX + b.speedY * b.speedY);
          const maxSpd = 10;
          if (spd > maxSpd) { b.speedX = (b.speedX / spd) * maxSpd; b.speedY = (b.speedY / spd) * maxSpd; }
        }
      }
    }
    if (b.y + b.h < 0 || b.x < 0 || b.x > W) {
      b.alive = false;
    }
  });
}


function drawSpores() {
  sporesPool.forEach(b => {
    // iGEM Layout Strategy: Sprite-priority — use hand-drawn spore texture for player bullets,
    // fall back to healing-style warm gradient teardrop with soft glow.
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    drawPixelEntity(ctx, 'spore', cx, cy, b.w, b.h, () => {
      // iGEM Perf (P0-1): 回退路径去 shadowBlur + 逐孢子渐变分配；
      // 用平面暖金色填充水滴形，避免 file:///精灵未就绪时每帧每颗高开销（正常路径走 drawPixelSprite，不受影响）。
      ctx.fillStyle = '#C9A66B';
      ctx.beginPath();
      // 水滴形孢子
      const hw = b.w / 2, hh = b.h / 2;
      ctx.moveTo(b.x + hw, b.y);
      ctx.bezierCurveTo(b.x + hw * 1.5, b.y + hh * 0.6, b.x + hw * 1.5, b.y + hh * 1.4, b.x + hw, b.y + b.h);
      ctx.bezierCurveTo(b.x - hw * 0.5, b.y + hh * 1.4, b.x - hw * 0.5, b.y + hh * 0.6, b.x + hw, b.y);
      ctx.fill();
    });
  });
}

// ===== 基因图标绘制（Molecular Syntax 风格）=====

function drawGeneIcon(ctx, cx, cy, size, geneId, color) {
  // 优先使用精灵图渲染
  const spriteKey = 'gene_' + geneId.toLowerCase();
  if (drawPixelEntity(ctx, spriteKey, cx, cy, size, size)) return;
  const r = size * 0.38;
  const pi = Math.PI;
  
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.3;
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(cx, cy, r + 4, 0, pi * 2); ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, pi * 2); ctx.stroke();
  
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  
  const glyphs = {
    A1() {
      const off = r * 0.45;
      ctx.globalAlpha = 0.7; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx - off, cy, r, 0, pi * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx + off, cy, r, 0, pi * 2); ctx.stroke();
      ctx.globalAlpha = 0.3;
      ctx.beginPath(); ctx.ellipse(cx, cy, off * 0.7, r * 0.5, 0, 0, pi * 2); ctx.fill();
      ctx.globalAlpha = 1; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx - off + 4, cy); ctx.lineTo(cx + off - 4, cy); ctx.stroke();
    },
    A2() {
      for (let i = 0; i < 3; i++) {
        const rr = r * (0.3 + i * 0.25);
        ctx.globalAlpha = 0.8 - i * 0.25; ctx.lineWidth = 3 - i;
        ctx.beginPath(); ctx.arc(cx, cy, rr, 0, pi * 2); ctx.stroke();
      }
      ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, pi * 2); ctx.fill();
    },
    A3() {
      const pts = [];
      for (let i = 0; i < 5; i++) {
        const a = (-60 + i * 30) * pi / 180;
        const d = r * (0.4 + i * 0.12);
        pts.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d });
      }
      ctx.globalAlpha = 0.5; ctx.lineWidth = 1;
      for (let i = 0; i < pts.length - 1; i++) {
        ctx.beginPath(); ctx.moveTo(pts[i].x, pts[i].y); ctx.lineTo(pts[i+1].x, pts[i+1].y); ctx.stroke();
      }
      for (let i = 0; i < pts.length; i++) {
        ctx.globalAlpha = i < 3 ? 0.9 : 0.5;
        ctx.beginPath(); ctx.arc(pts[i].x, pts[i].y, 4, 0, pi * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
    A4() {
      ctx.globalAlpha = 0.8;
      ctx.beginPath(); ctx.moveTo(cx, cy - r * 0.8); ctx.lineTo(cx - r * 0.5, cy - r * 0.1);
      ctx.lineTo(cx - r * 0.2, cy - r * 0.1); ctx.lineTo(cx - r * 0.2, cy + r * 0.5);
      ctx.lineTo(cx + r * 0.2, cy + r * 0.5); ctx.lineTo(cx + r * 0.2, cy - r * 0.1);
      ctx.lineTo(cx + r * 0.5, cy - r * 0.1); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx - 8, cy + r * 0.7); ctx.lineTo(cx + 8, cy + r * 0.7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, cy + r * 0.55); ctx.lineTo(cx, cy + r * 0.85); ctx.stroke();
    },
    D1() {
      ctx.globalAlpha = 0.8; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.85, pi, 0); ctx.stroke();
      for (let i = 0; i < 3; i++) {
        ctx.globalAlpha = 0.4; ctx.lineWidth = 1;
        const wr = r * (0.2 + i * 0.15);
        ctx.beginPath(); ctx.arc(cx, cy, wr, pi * 0.9, pi * 0.1); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    },
    D2() {
      ctx.globalAlpha = 0.8; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const px = cx - r * 0.8 + t * r * 1.6;
        const py = cy + r * 0.6 - t * r * 1.2;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      const lastX = cx + r * 0.8, lastY = cy - r * 0.6;
      ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(lastX, lastY, 4, 0, pi * 2); ctx.fill();
    },
    D3() {
      for (let i = 0; i < 3; i++) {
        const rr = r * 0.9 - i * r * 0.25;
        ctx.globalAlpha = 0.8 - i * 0.25; ctx.lineWidth = 3 - i;
        ctx.strokeStyle = color;
        ctx.beginPath(); ctx.roundRect(cx - rr, cy - rr, rr * 2, rr * 2, 6); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    },
    S1() {
      ctx.globalAlpha = 0.7;
      ctx.beginPath(); ctx.moveTo(cx, cy - r * 0.9);
      ctx.lineTo(cx - r * 0.5, cy - r * 0.2); ctx.lineTo(cx - r * 0.3, cy + r * 0.3);
      ctx.lineTo(cx - r * 0.15, cy + r * 0.1); ctx.lineTo(cx, cy + r * 0.6);
      ctx.lineTo(cx + r * 0.15, cy + r * 0.1); ctx.lineTo(cx + r * 0.3, cy + r * 0.3);
      ctx.lineTo(cx + r * 0.5, cy - r * 0.2); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.moveTo(cx, cy - r * 0.4); ctx.lineTo(cx - r * 0.2, cy);
      ctx.lineTo(cx, cy + r * 0.25); ctx.lineTo(cx + r * 0.2, cy); ctx.closePath(); ctx.fill();
    },
    S2() {
      ctx.globalAlpha = 0.8; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (-90 + i * 60) * pi / 180;
        const hx = cx + r * 0.7 * Math.cos(a), hy = cy + r * 0.7 * Math.sin(a);
        if (i === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
      }
      ctx.closePath(); ctx.stroke();
      const dotOff = r * 0.25;
      for (const a of [90, 210, 330]) {
        const ra = a * pi / 180;
        ctx.globalAlpha = 1; ctx.beginPath();
        ctx.arc(cx + dotOff * Math.cos(ra), cy + dotOff * Math.sin(ra), 4, 0, pi * 2); ctx.fill();
      }
    },
    S3() {
      for (let i = 0; i < 6; i++) {
        const a = (i * 60) * pi / 180;
        const bx = cx + r * 0.35 * Math.cos(a), by = cy + r * 0.35 * Math.sin(a);
        ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.arc(bx, 5, 0, pi * 2); ctx.fill();
        ctx.globalAlpha = 0.3; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(bx, by); ctx.stroke();
      }
      ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(cx, cy, 6, 0, pi * 2); ctx.fill();
      ctx.globalAlpha = 1;
    },
    // iGEM Layout Strategy: New gene icons for expanded gene pool — distinct visual identities
    A5() {
      // 毒性蛋白: droplet shape
      ctx.globalAlpha = 0.8; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx, cy - r * 0.8);
      ctx.quadraticCurveTo(cx - r * 0.5, cy + r * 0.2, cx, cy + r * 0.7);
      ctx.quadraticCurveTo(cx + r * 0.5, cy + r * 0.2, cx, cy - r * 0.8);
      ctx.stroke();
      ctx.globalAlpha = 0.4; ctx.beginPath();
      ctx.arc(cx, cy + r * 0.3, 3, 0, pi * 2); ctx.fill();
      ctx.globalAlpha = 1;
    },
    A6() {
      // 多靶点抗体: Y-shaped antibodies
      ctx.globalAlpha = 0.8; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const a = (i * 120 - 90) * pi / 180;
        const bx = cx + Math.cos(a) * r * 0.3;
        const by = cy + Math.sin(a) * r * 0.3;
        ctx.beginPath(); ctx.moveTo(bx, by);
        ctx.lineTo(bx - 5, by - 8); ctx.lineTo(bx + 5, by - 8); ctx.closePath();
        ctx.stroke();
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(cx, cy); ctx.stroke();
      }
      ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, pi * 2); ctx.fill();
    },
    D4() {
      // 细胞膜流动性: wavy line
      ctx.globalAlpha = 0.8; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        const px = cx - r * 0.8 + t * r * 1.6;
        const py = cy + Math.sin(t * pi * 2) * r * 0.3;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.globalAlpha = 0.4; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cx - r * 0.8, cy + r * 0.5); ctx.lineTo(cx + r * 0.8, cy + r * 0.5); ctx.stroke();
      ctx.globalAlpha = 1;
    },
    D5() {
      // 外排泵: arrow out of circle
      ctx.globalAlpha = 0.6; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.6, 0, pi * 2); ctx.stroke();
      ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.moveTo(cx, cy - r * 0.5); ctx.lineTo(cx, cy - r * 1.0);
      ctx.moveTo(cx - 5, cy - r * 0.8); ctx.lineTo(cx, cy - r * 1.0); ctx.lineTo(cx + 5, cy - r * 0.8);
      ctx.stroke();
      ctx.globalAlpha = 1;
    },
    S4() {
      // 线粒体增殖: multiple ovals
      ctx.globalAlpha = 0.7; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const a = (i * 120) * pi / 180;
        const ox = cx + Math.cos(a) * r * 0.3;
        const oy = cy + Math.sin(a) * r * 0.3;
        ctx.beginPath(); ctx.ellipse(ox, oy, r * 0.35, r * 0.2, a, 0, pi * 2); ctx.stroke();
        ctx.globalAlpha = 0.3;
        ctx.beginPath(); ctx.moveTo(ox - 3, oy); ctx.lineTo(ox + 3, oy); ctx.stroke();
        ctx.globalAlpha = 0.7;
      }
      ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(cx, cy, 4, 0, pi * 2); ctx.fill();
    },
    S5() {
      // 核糖体扩增: dots in a circle
      ctx.globalAlpha = 0.5; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.7, 0, pi * 2); ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i * 45) * pi / 180;
        const dx = cx + Math.cos(a) * r * 0.6;
        const dy = cy + Math.sin(a) * r * 0.6;
        ctx.globalAlpha = 0.8; ctx.beginPath();
        ctx.arc(dx, dy, 3, 0, pi * 2); ctx.fill();
      }
      ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, pi * 2); ctx.fill();
    },
    // iGEM Layout Strategy: New archetype gene icons (Utility/Sustain/Control) — visual distinction from original Attack/Defense
    U1() {
      // 高效分泌信号肽: vesicle + arrow out
      ctx.globalAlpha = 0.6; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.7, 0, pi * 2); ctx.stroke();
      ctx.globalAlpha = 0.8; ctx.beginPath();
      ctx.arc(cx + r * 0.2, cy - r * 0.2, 5, 0, pi * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx + r * 0.45, cy - r * 0.35);
      ctx.lineTo(cx + r * 0.8, cy - r * 0.6);
      ctx.lineTo(cx + r * 0.7, cy - r * 0.3); ctx.moveTo(cx + r * 0.8, cy - r * 0.6);
      ctx.lineTo(cx + r * 0.55, cy - r * 0.7); ctx.stroke();
      ctx.globalAlpha = 1;
    },
    U2() {
      // ATP合酶增强: gear + lightning
      ctx.globalAlpha = 0.6; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.55, 0, pi * 2); ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (i * 60) * pi / 180;
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r * 0.4, cy + Math.sin(a) * r * 0.4);
        ctx.lineTo(cx + Math.cos(a) * r * 0.6, cy + Math.sin(a) * r * 0.6); ctx.stroke();
      }
      ctx.globalAlpha = 0.9; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx, cy - r * 0.5); ctx.lineTo(cx - 3, cy - r * 0.1);
      ctx.lineTo(cx + 2, cy - r * 0.05); ctx.lineTo(cx - 2, cy + r * 0.3);
      ctx.lineTo(cx + 3, cy - r * 0.05); ctx.lineTo(cx, cy + r * 0.5); ctx.stroke();
      ctx.globalAlpha = 1;
    },
    U3() {
      // 葡萄糖转运蛋白: hexagon + channel
      ctx.globalAlpha = 0.7; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * 60 - 90) * pi / 180;
        const hx = cx + Math.cos(a) * r * 0.5, hy = cy + Math.sin(a) * r * 0.5;
        if (i === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
      }
      ctx.closePath(); ctx.stroke();
      ctx.globalAlpha = 0.9; ctx.beginPath();
      ctx.moveTo(cx - r * 0.6, cy); ctx.lineTo(cx + r * 0.6, cy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - r * 0.6, cy - 3); ctx.lineTo(cx - r * 0.6, cy + 3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + r * 0.6, cy - 3); ctx.lineTo(cx + r * 0.6, cy + 3); ctx.stroke();
      ctx.globalAlpha = 1;
    },
    U4() {
      // 泛素-蛋白酶体: cylinder + tag chain
      ctx.globalAlpha = 0.7; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(cx, cy - r * 0.2, r * 0.5, r * 0.15, 0, 0, pi * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - r * 0.5, cy - r * 0.2); ctx.lineTo(cx - r * 0.5, cy + r * 0.4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + r * 0.5, cy - r * 0.2); ctx.lineTo(cx + r * 0.5, cy + r * 0.4); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.4, r * 0.5, r * 0.15, 0, 0, pi * 2); ctx.stroke();
      ctx.globalAlpha = 0.5;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.arc(cx + r * 0.6 + i * 8, cy - r * 0.1 + i * 4, 3, 0, pi * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
    H1() {
      // 自噬激活: autophagosome double membrane
      ctx.globalAlpha = 0.6; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.7, 0, pi * 2); ctx.stroke();
      ctx.globalAlpha = 0.4; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.5, 0, pi * 2); ctx.stroke();
      ctx.globalAlpha = 0.8; ctx.beginPath();
      ctx.arc(cx + r * 0.2, cy - r * 0.15, 4, 0, pi * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx - r * 0.3, cy + r * 0.3);
      ctx.lineTo(cx - r * 0.6, cy + r * 0.6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - r * 0.6, cy + r * 0.5); ctx.lineTo(cx - r * 0.6, cy + r * 0.7);
      ctx.lineTo(cx - r * 0.4, cy + r * 0.6); ctx.stroke();
      ctx.globalAlpha = 1;
    },
    H2() {
      // 分子伴侣: protein folding + shield
      ctx.globalAlpha = 0.6; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx, cy - r * 0.7);
      ctx.lineTo(cx - r * 0.4, cy - r * 0.1); ctx.lineTo(cx - r * 0.2, cy + r * 0.3);
      ctx.lineTo(cx, cy + r * 0.1); ctx.lineTo(cx + r * 0.2, cy + r * 0.3);
      ctx.lineTo(cx + r * 0.4, cy - r * 0.1); ctx.closePath(); ctx.stroke();
      ctx.globalAlpha = 0.8; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, 5, 0, pi * 2); ctx.fill();
      ctx.globalAlpha = 1;
    },
    H3() {
      // 群体感应保护: crowd + shield ring
      ctx.globalAlpha = 0.5; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.75, 0, pi * 2); ctx.stroke();
      ctx.globalAlpha = 0.7;
      for (let i = 0; i < 3; i++) {
        const px = cx - r * 0.2 + i * r * 0.2;
        ctx.beginPath(); ctx.arc(px, cy - r * 0.1, 3, 0, pi * 2); ctx.fill();
        ctx.fillRect(px - 2, cy + 2, 4, 5);
      }
      ctx.globalAlpha = 0.9; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.9, -pi * 0.7, -pi * 0.3); ctx.stroke();
      ctx.globalAlpha = 1;
    },
    H4() {
      // 生物膜形成: layered membrane + lock
      ctx.globalAlpha = 0.5; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.arc(cx, cy, r * 0.4 + i * r * 0.2, 0, pi * 2); ctx.stroke();
      }
      ctx.globalAlpha = 0.8; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy - r * 0.1, 4, 0, pi * 2); ctx.fill();
      ctx.fillRect(cx - 1, cy - r * 0.1, 2, 8);
      ctx.globalAlpha = 1;
    },
    C1() {
      // 冷冻保护蛋白: snowflake + thermometer
      ctx.globalAlpha = 0.7; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const a = (i * 60) * pi / 180;
        ctx.beginPath(); ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * r * 0.6, cy + Math.sin(a) * r * 0.6); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a + pi) * r * 0.6, cy + Math.sin(a + pi) * r * 0.6); ctx.stroke();
      }
      ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.arc(cx, cy, 4, 0, pi * 2); ctx.fill();
      ctx.globalAlpha = 1;
    },
    C2() {
      // 群体感应抑制剂: prohibit sign + pause
      ctx.globalAlpha = 0.7; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.6, 0, pi * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - r * 0.4, cy - r * 0.4);
      ctx.lineTo(cx + r * 0.4, cy + r * 0.4); ctx.stroke();
      ctx.globalAlpha = 0.5; ctx.lineWidth = 4;
      ctx.fillRect(cx - r * 0.2, cy - r * 0.3, r * 0.15, r * 0.6);
      ctx.fillRect(cx + r * 0.05, cy - r * 0.3, r * 0.15, r * 0.6);
      ctx.globalAlpha = 1;
    },
    C3() {
      // 噬菌体尾部蛋白: phage tail + spike
      ctx.globalAlpha = 0.7; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx, cy - r * 0.7); ctx.lineTo(cx, cy + r * 0.3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - r * 0.2, cy + r * 0.3); ctx.lineTo(cx + r * 0.2, cy + r * 0.3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - r * 0.15, cy + r * 0.3); ctx.lineTo(cx - r * 0.3, cy + r * 0.6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + r * 0.15, cy + r * 0.3); ctx.lineTo(cx + r * 0.3, cy + r * 0.6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, cy + r * 0.3); ctx.lineTo(cx, cy + r * 0.65); ctx.stroke();
      ctx.globalAlpha = 0.5; ctx.beginPath();
      ctx.arc(cx, cy - r * 0.3, r * 0.3, 0, pi * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    },
    C4() {
      // 趋化因子受体: gradient + receptor
      ctx.globalAlpha = 0.5; ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath(); ctx.arc(cx, cy, r * 0.3 + i * 3, 0, pi * 2); ctx.stroke();
      }
      ctx.globalAlpha = 0.8; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx - r * 0.6, cy); ctx.lineTo(cx - r * 0.2, cy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - r * 0.25, cy - 3); ctx.lineTo(cx - r * 0.15, cy); ctx.lineTo(cx - r * 0.25, cy + 3); ctx.stroke();
      ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(cx + r * 0.2, cy, 4, 0, pi * 2); ctx.fill();
      ctx.globalAlpha = 1;
    },
  };
  
  if (glyphs[geneId]) glyphs[geneId]();
  ctx.globalAlpha = 1;
}

// ---- 游戏核心函数 ----


function isColliding(a, b) {
  return a.x < b.x + b.w &&
         a.x + a.w > b.x &&
         a.y < b.y + b.h &&
         a.y + a.h > b.y;
}
