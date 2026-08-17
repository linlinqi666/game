// ============================================================
// boss.js — Boss system
// ============================================================

// iGEM Perf: Boss 孢子硬上限（安全网）。正常弹幕不会逼近此值；仅用于防止极端/异常情况下
// 弹幕无限增长导致数组过大、每帧迭代与内存失控。超额时移除最旧孢子（见 updateSporeArray）。
var BOSS_SPORE_CAP = 600;
var doubleThreatActive = false; // 机制4：双重威胁张力床是否激活（START/STOP 守卫，与 AudioEngine._dtGain 同步）

// 红线：Boss 入场不得清除上一波残留 viruses（协战），禁止新增 viruses=[]。
function spawnBoss() {
  let type;
  // v463: 里程碑波固定 Boss（BOSS_SLOT_TABLE）；无尽模式走 ENDLESS_BOSS_CYCLE 6-Boss 循环
  if (BOSS_SLOT_TABLE[waveNumber] !== undefined) {
    type = BOSS_SLOT_TABLE[waveNumber];
  } else {
    type = ENDLESS_BOSS_CYCLE[Math.floor((waveNumber - 1) / 5) % ENDLESS_BOSS_CYCLE.length];
  }
  boss = createBossEntity(type);
  // 机制4 START：若上一波有残敌（非 Boss 小兵）未清，启动双重威胁张力床
  if (countAlive(viruses, v => !v.isBossMinion) > 0) { AudioEngine.startDoubleThreat(); doubleThreatActive = true; }
  // 主 Boss 入场初始化（孢子/计时器/引导）
  bossSpores = [];
  bossAttackTimer = 0;
  capsidDebris = []; // 清除腺病毒残留衣壳，防止Boss战期间持续存在
  bossSpawnFrame = gameTime;
  bossSpawnFiredStart = totalSporesFired;
  bossSpawnHitStart = totalSporesHit;
  peakViralLoad = 0;
  bossAttackInterval = Math.round(60 * getDifficultyMultipliers().bossAttackInterval); // v450 base × diff.bossAttackInterval（§6.2，A4 接线：easy 96 / normal 60 / hard 39 帧）
  bossHealTimer = 0;
  bossFlashTimer = 30;
  // ==== P2: Boss技能预警与虚弱机制 ====
  boss._warningTimer = 0;
  boss._warningActive = false;
  boss._weaknessTimer = 0;
  boss._weaknessActive = false;
  // 新手引导：首次Boss
  if (isTutorialEnabled() && !tutorialTips.firstBoss) {
    tutorialTips.firstBoss = true;
    showTutorialTip(TUTORIAL_TIPS.firstBoss);
    AudioEngine.playFirstBossWarn(); // 机制5：首 boss 登场预警（教学向，one-shot，受 firstBoss 标志守卫）
  }
}

// v463: 构造 Boss 实体（主 Boss 与次级 Boss 共用同一套属性/招式）
function createBossEntity(type) {
  const diff = getDifficultyMultipliers();
  const baseHp = 1000 * Math.pow(1.5, waveNumber / 5 - 1);
  // 硬核早期 Boss 软减（balance-optimization-plan.md §1.4-B）：W5/W10 全部 Boss ×0.85，
  // 缓解"进首 Boss 时零基因零成长"的结构错配；W15/W20 不收，保后期硬度与默认难度曲线不变。
  const earlyHard = (typeof difficulty !== 'undefined' && difficulty === 'hard' && waveNumber <= 10) ? 0.75 : 1;
  let hp;
  if (type === 'H1N1') hp = Math.round(baseHp * 0.75 * diff.hp * earlyHard); // v463.4: 1.0→0.75；硬核 W5 ×0.85→1020
  else if (type === 'H3N2') hp = Math.round(baseHp * 1.3 * diff.hp * earlyHard); // v463.4: 1.7→1.3；硬核 W10 ×0.85→2652
  else if (type === 'H5N1') hp = Math.round(baseHp * 1.7 * diff.hp * earlyHard); // v463.4: 2.25→1.7
  else if (type === 'H1N2') hp = Math.round(baseHp * 1.0 * diff.hp * earlyHard); // v463.4: 1.3→1.0
  else if (type === 'H5N6') hp = Math.round(baseHp * 1.5 * diff.hp * earlyHard); // v463.BOSS-REWORK (B3)+v463.4: 1.5（W20 双Boss 不收）
  else if (type === 'IAV') hp = Math.round(baseHp * 1.8 * diff.hp * earlyHard); // v487: 终末型甲流·巨型弧缘，硬核上限 ~12185
  else hp = Math.round(baseHp * 1.4 * diff.hp * earlyHard); // H7N9 (v463.4: 1.9→1.4；W20 不收)
  let w, h;
  if (type === 'H1N1') { w = Math.round(120 * ENTITY_SCALE); h = Math.round(120 * ENTITY_SCALE); }
  else if (type === 'H3N2') { w = Math.round(140 * ENTITY_SCALE); h = Math.round(100 * ENTITY_SCALE); }
  else if (type === 'H5N1') { w = Math.round(150 * ENTITY_SCALE); h = Math.round(150 * ENTITY_SCALE); }
  else if (type === 'H1N2') { w = Math.round(130 * ENTITY_SCALE); h = Math.round(130 * ENTITY_SCALE); }
  else if (type === 'H5N6') { w = Math.round(150 * ENTITY_SCALE); h = Math.round(150 * ENTITY_SCALE); }
  else if (type === 'IAV') { w = Math.round(W * 0.88); h = 520; } // v494: 巨型像素风甲流病毒（宽~950 × 高520，占上半屏）
  else { w = Math.round(135 * ENTITY_SCALE); h = Math.round(135 * ENTITY_SCALE); } // H7N9

  const b = {
    x: W / 2 - w / 2,
    y: -h,                     // 从屏幕上方降入
    w, h,
    hp, maxHp: hp,
    type,
    familyTag: getReceptorForBossType(type), // R2: Boss 家族标签（config.js 单一来源；Boss 均为 orthomyxo）
    requiredReceptor: getReceptorForBossType(type), // vFIX 主Boss bind 修复：同源 MINI_BIND_BUG。设受体=R_HA，使 systems.js:1224 守卫取 requiredReceptor 而非回落 FAMILY_RECEPTOR[familyTag]（'R_HA' 非家族键→undefined→isEffectiveBind 恒 false→永久0.3×）。familyTag 保持 R_HA 以保 HUD 显示不变；Mini 路径在 spawnMiniBoss:250 覆盖，无回归
    speedX: 0.3 * diff.speed,  // Boss水平漂移速度受难度影响
    speedY: 2.0 * diff.speed,  // E1.3：加快入场下降（0.5→2.0），避免 Boss 长时间停留在屏幕外或被 HUD 遮挡
    alive: true,
    targetY: LAYOUT.topHudH + 130, // v489 B2.1：统一停驻区下移出顶栏 HUD（覆盖 E1 随机化，定为固定 topHudH+130）
  };
  b._spawnInvuln = true; // v489 B2.2：入场无敌（下降到 targetY 前不可被击杀，避免高 DPS 秒清尚未现身的 Boss）
  b.attackMode = 0;  // 攻击模式索引
  // iGEM Layout Strategy: Boss type-specific state initialization for differentiated mechanics
  if (type === 'H1N1') {
    b._lastHpThreshold = 1.0; // Track HP thresholds: 1.0, 0.75, 0.5, 0.25
  } else if (type === 'H3N2') {
    b._form = 'rapid';        // 'rapid', 'spiral', 'split'
    b._formTimer = 0;
    b._formDuration = 480;    // 8 seconds initially
    b._damageResist = 0;
    b._speedBoost = 1.0;
    b._damageTakenBoost = 0;
  } else if (type === 'H5N1') {
    b._charging = false;
    b._chargeTimer = 0;
    b._organStrikeCooldown = 0;
    b._chargeAlpha = 1.0;
    b._hasHeal = true;  // Bug 3.1修复：H5N1原始自愈标记
  } else if (type === 'H1N2') {
    b._lastHpThreshold = 1.0; // 仿 H1N1：HP 阈值阶段机制
  } else if (type === 'H5N6') {
    b._charging = false;
    b._chargeTimer = 0;
    b._organStrikeCooldown = 0;
    b._chargeAlpha = 1.0;
    b._hasHeal = false;      // H5N6 无自愈
    b._sporeSpeedMul = 1.15; // 孢子提速
  } else if (type === 'H7N9') {
    b._charging = false;
    b._chargeTimer = 0;
    b._organStrikeCooldown = 0;
    b._chargeAlpha = 1.0;
    b._stealthRevealed = false; // 隐身直至 HP ≤ 0.6 显形
  } else if (type === 'IAV') {
    b._enraged = false;
    b._sporeSpeedMul = 1.0;
    b._name = '甲流病毒·终末株';
    b.targetY = LAYOUT.topHudH + 20;  // v494: HUD 下方 20px，露出完整大病毒
    b.y = -b.h;
    b.speedX = 0;
    b.speedY = 1.5 * diff.speed;  // v494: 缓慢庄重入场
  }
  // v450: Multi-move attack system with combo chains
  b._moves = [];
  b._moveCooldowns = {};
  b._moveRestTimer = 0; // pause between moves
  b._currentMove = null;
  b._comboChain = 0;    // v450: consecutive move counter for combo chains
  b._comboTimer = 0;    // v450: combo chain window timer
  b._comboDelay = 0; b._comboExecuted = false; b._pendingComboMove = null;

  // v450: Define boss moves based on type - each boss has 4 distinct attack patterns
  // with fast/medium/slow pacing, unique visuals, and HP-threshold unlocks
  if (type === 'H1N1') {
    // v463.BOSS-REWORK (B1): 弹幕数 −30% 重点招式 + 冷却 +20%（avalanche 32→20, pandemic 16→12）
    b._moves = [
      { id: 'droplet', name: '飞沫散射', cooldown: 96, minHp: 0, sporeCount: 6, sporeSpeed: 1.8, damage: 5, pattern: 'fan60', desc: '快速扇形散射' },
      { id: 'drift', name: '抗原漂移', cooldown: 192, minHp: 0, sporeCount: 10, sporeSpeed: 2.2, damage: 6, pattern: 'random', desc: '随机方向弹幕' },
      { id: 'pandemic', name: '大流行扩散', cooldown: 384, minHp: 0.5, sporeCount: 12, sporeSpeed: 2.8, damage: 7, pattern: 'fan180', desc: '180°宽幅覆盖' },
      { id: 'avalanche', name: '雪崩感染', cooldown: 648, minHp: 0.25, sporeCount: 20, sporeSpeed: 3.2, damage: 8, pattern: 'topRain', desc: '全屏孢子倾泻' },
    ];
  } else if (type === 'H3N2') {
    // v463.BOSS-REWORK (B1): 螺旋 14→10, 抗原风暴 20→14, 冷却 +20%
    b._moves = [
      { id: 'rapidNeedle', name: '速射针', cooldown: 48, minHp: 0, sporeCount: 4, sporeSpeed: 4.0, damage: 5, pattern: 'aimed', desc: '极速三联瞄准' },
      { id: 'spiralVortex', name: '螺旋涡流', cooldown: 168, minHp: 0, sporeCount: 10, sporeSpeed: 2.8, damage: 6, pattern: 'doubleSpiral', desc: '双螺旋扩散弹幕' },
      { id: 'splitBomb', name: '裂弹增殖', cooldown: 264, minHp: 0, sporeCount: 4, sporeSpeed: 1.8, damage: 7, pattern: 'splitter', desc: '大型可分裂孢子' },
      { id: 'antigenStorm', name: '抗原风暴', cooldown: 408, minHp: 0.4, sporeCount: 14, sporeSpeed: 3.2, damage: 6, pattern: 'mixed', desc: '混合弹幕连招' },
    ];
  } else if (type === 'H5N1') {
    // v463.BOSS-REWORK (B1): 冷却 +20%（弹幕数不变）
    b._moves = [
      { id: 'heavyBarrage', name: '重型弹幕', cooldown: 132, minHp: 0, sporeCount: 6, sporeSpeed: 2.2, damage: 7, pattern: 'blockerTracking', desc: '阻挡+追踪混合' },
      { id: 'organStrike', name: t('ui.boss.organ'), cooldown: 528, minHp: 0, sporeCount: 1, sporeSpeed: 2.2, damage: 10, pattern: 'megaCharged', desc: '蓄力巨型孢子·无视减伤' },
      { id: 'cytokineStorm', name: '细胞因子风暴', cooldown: 336, minHp: 0.5, sporeCount: 8, sporeSpeed: 4.5, damage: 8, pattern: 'sixWayAccel', desc: '六向加速扩散' },
      { id: 'immuneEscape', name: '免疫逃逸', cooldown: 264, minHp: 0.3, sporeCount: 4, sporeSpeed: 2.8, damage: 6, pattern: 'stealth', desc: '半透明隐形孢子' },
    ];
  } else if (type === 'H1N2') {
    // v463.BOSS-REWORK (B1): 镜像 H1N1 — avalanche2 30→20, pandemic2 16→12, 冷却 +20%
    b._moves = [
      { id: 'droplet2', name: '乙型飞沫', cooldown: 96, minHp: 0, sporeCount: 6, sporeSpeed: 1.9, damage: 5, pattern: 'fan60', desc: '快速扇形散射' },
      { id: 'drift2', name: '抗原微漂', cooldown: 192, minHp: 0, sporeCount: 10, sporeSpeed: 2.3, damage: 6, pattern: 'random', desc: '随机方向弹幕' },
      { id: 'pandemic2', name: '区域大流行', cooldown: 384, minHp: 0.5, sporeCount: 12, sporeSpeed: 2.9, damage: 7, pattern: 'fan180', desc: '180°宽幅覆盖' },
      { id: 'avalanche2', name: '雪崩再临', cooldown: 648, minHp: 0.25, sporeCount: 20, sporeSpeed: 3.3, damage: 8, pattern: 'topRain', desc: '全屏孢子倾泻' },
    ];
  } else if (type === 'H5N6') {
    // v463.BOSS-REWORK (B1): 冷却 +20%（弹幕数不变）
    b._moves = [
      { id: 'heavyBarrage2', name: '重型弹幕', cooldown: 132, minHp: 0, sporeCount: 6, sporeSpeed: 2.3, damage: 7, pattern: 'blockerTracking', desc: '阻挡+追踪混合' },
      { id: 'organStrike2', name: t('ui.boss.organ'), cooldown: 528, minHp: 0, sporeCount: 1, sporeSpeed: 2.3, damage: 10, pattern: 'megaCharged', desc: '蓄力巨型孢子·无视减伤' },
      { id: 'cytokineStorm2', name: '细胞因子风暴', cooldown: 336, minHp: 0.5, sporeCount: 6, sporeSpeed: 4.6, damage: 8, pattern: 'sixWayAccel', desc: '六向加速扩散' },
      { id: 'immuneEscape2', name: '免疫逃逸', cooldown: 264, minHp: 0.3, sporeCount: 4, sporeSpeed: 2.9, damage: 6, pattern: 'stealth', desc: '半透明隐形孢子' },
    ];
  } else if (type === 'H7N9') {
    // v463.BOSS-REWORK (B1): 螺旋2 14→10, 抗原风暴2 20→14, 冷却 +20%
    b._moves = [
      { id: 'seekNeedle', name: '速射针', cooldown: 48, minHp: 0, sporeCount: 4, sporeSpeed: 4.0, damage: 5, pattern: 'aimed', desc: '极速三联瞄准' },
      { id: 'spiralVortex2', name: '螺旋涡流', cooldown: 168, minHp: 0, sporeCount: 10, sporeSpeed: 2.9, damage: 6, pattern: 'doubleSpiral', desc: '双螺旋扩散弹幕' },
      { id: 'splitBomb2', name: '裂弹增殖', cooldown: 264, minHp: 0, sporeCount: 4, sporeSpeed: 1.9, damage: 7, pattern: 'splitter', desc: '大型可分裂孢子' },
      { id: 'antigenStorm2', name: '抗原风暴', cooldown: 408, minHp: 0.4, sporeCount: 14, sporeSpeed: 3.3, damage: 6, pattern: 'mixed', desc: '混合弹幕连招' },
    ];
  } else if (type === 'IAV') {
    // v487: 终末型甲流·巨型弧缘：弹幕由弧缘多点喷发，伤害 14-22（约为既有 Boss 2-3 倍），半血解锁更密招式、残血解锁全屏倾泻
    b._moves = [
      { id: 'arcSalvo', name: '弧缘齐射', cooldown: 120, minHp: 0, sporeCount: 14, sporeSpeed: 2.4, damage: 7, pattern: 'fan180', desc: '全屏弧缘弹幕' },
      { id: 'drift', name: '抗原漂移', cooldown: 200, minHp: 0, sporeCount: 16, sporeSpeed: 2.8, damage: 7, pattern: 'doubleSpiral', desc: '螺旋漂移弹幕' },
      { id: 'receptorStorm', name: '受体风暴', cooldown: 360, minHp: 0.5, sporeCount: 18, sporeSpeed: 3.2, damage: 9, pattern: 'mixed', desc: '混合弹幕连招（半血解锁）' },
      { id: 'pandemic', name: '大流行倾泻', cooldown: 480, minHp: 0.25, sporeCount: 24, sporeSpeed: 3.4, damage: 11, pattern: 'topRain', desc: '全屏孢子倾泻（残血解锁）' },
    ];
  }
  // Initialize cooldowns
  for (const m of b._moves) {
    b._moveCooldowns[m.id] = 0;
  }
  b._spawnFrame = gameTime; // v463: 记录入场帧（击杀耗时统计，主/次级 Boss 通用）

  return b;
}

// v463: 次级 Boss（W20 enrage 二阶段 H5N6 协战）
function spawnSecondaryBoss(type) {
  bossSecondary = createBossEntity(type);
  bossSecondarySpores = [];
  // 从屏幕另一侧入场，错开主 Boss
  bossSecondary.x = W - bossSecondary.w - 10;
  bossSecondary.targetY = LAYOUT.topHudH + 130; // v489 B2.1：统一停驻区下移出 HUD（覆盖 E1 随机化）
  bossSecondary._secondary = true;
}

// ===== pace-boss-ending v1.1 §2.3 / §3.2：轻量 Mini-Boss（精英波 {2,4,7,9,12,14,17,19}）=====
// 复用 Boss 弹幕框架（executeBossMove / updateSporeArray），仅 1–2 招式、体型小、血低、密度低于主 Boss。
// 键 = MINI_BOSS_SLOT_TABLE 的显示名；招式表格式与 createBossEntity._moves 一致。
var MINI_BOSS_MOVES = {
  '腺病毒变异株': [
    { id: 'mini_aimed',   name: '速射',   cooldown: 96,  minHp: 0, sporeCount: 3, sporeSpeed: 3.0, damage: 4, pattern: 'aimed' },
    { id: 'mini_split',   name: '裂弹',   cooldown: 210, minHp: 0, sporeCount: 4, sporeSpeed: 1.8, damage: 5, pattern: 'splitter' },
  ],
  '乙型流感变异株': [
    { id: 'mini_fan60',   name: '飞沫',   cooldown: 110, minHp: 0, sporeCount: 4, sporeSpeed: 2.0, damage: 4, pattern: 'fan60' },
    { id: 'mini_random',  name: '飘散',   cooldown: 210, minHp: 0, sporeCount: 5, sporeSpeed: 2.2, damage: 4, pattern: 'random' },
  ],
  'hMPV变异株': [
    { id: 'mini_six',     name: '六向',   cooldown: 120, minHp: 0, sporeCount: 6, sporeSpeed: 4.0, damage: 5, pattern: 'sixWayAccel' },
    { id: 'mini_blocker', name: '阻挡',   cooldown: 240, minHp: 0, sporeCount: 3, sporeSpeed: 2.2, damage: 5, pattern: 'blockerTracking' },
  ],
  '博卡病毒变异株': [
    { id: 'mini_fan180',  name: '广散',   cooldown: 120, minHp: 0, sporeCount: 5, sporeSpeed: 2.4, damage: 5, pattern: 'fan180' },
    { id: 'mini_split2',  name: '裂弹',   cooldown: 210, minHp: 0, sporeCount: 4, sporeSpeed: 1.8, damage: 5, pattern: 'splitter' },
  ],
  'RSV变异株': [
    { id: 'mini_spiral',  name: '螺旋',   cooldown: 120, minHp: 0, sporeCount: 6, sporeSpeed: 2.6, damage: 5, pattern: 'doubleSpiral' },
    { id: 'mini_rain',    name: '倾泻',   cooldown: 260, minHp: 0, sporeCount: 6, sporeSpeed: 2.8, damage: 5, pattern: 'topRain' },
  ],
  '麻疹变异株': [
    { id: 'mini_fan180b', name: '广散',   cooldown: 120, minHp: 0, sporeCount: 5, sporeSpeed: 2.4, damage: 5, pattern: 'fan180' },
    { id: 'mini_stealth', name: '隐形',   cooldown: 240, minHp: 0, sporeCount: 4, sporeSpeed: 2.6, damage: 5, pattern: 'stealth' },
  ],
  '腮腺炎变异株': [
    { id: 'mini_six2',    name: '六向',   cooldown: 110, minHp: 0, sporeCount: 6, sporeSpeed: 4.0, damage: 5, pattern: 'sixWayAccel' },
    { id: 'mini_fan180c', name: '广散',   cooldown: 210, minHp: 0, sporeCount: 5, sporeSpeed: 2.4, damage: 5, pattern: 'fan180' },
  ],
  '混编精英': [
    { id: 'mini_mixed',   name: '混合',   cooldown: 120, minHp: 0, sporeCount: 6, sporeSpeed: 3.0, damage: 5, pattern: 'mixed' },
    { id: 'mini_fan180d', name: '广散',   cooldown: 220, minHp: 0, sporeCount: 5, sporeSpeed: 2.4, damage: 5, pattern: 'fan180' },
  ],
};

// 生成 Mini-Boss：复用 createBossEntity 取出基准框架，再按 mini 规格覆盖尺寸/血/招式。
function spawnMiniBoss(name) {
  // v477: 禁止用精英顶替 Boss —— 里程碑波(W5/10/15/20)绝不生成精英，确保真实 Boss 出场
  if (typeof waveNumber === 'number' && waveNumber % 5 === 0) return;
  miniBoss = createBossEntity('MINI', false);
  miniBoss._spawnInvuln = false; // v489 B2.2：精英 Boss 不参与入场无敌（下落慢，否则被长时间锁血无法击杀；主/次级 Boss 才需要）
  const diff = getDifficultyMultipliers();
  const baseHp = 1000 * Math.pow(1.5, waveNumber / 5 - 1);
  const hp = Math.max(120, Math.round(baseHp * MINI_BOSS_HP_COEFF * diff.hp)); // 轻量：主 Boss 的 ~18%（MINI_BOSS_HP_COEFF，下调以缩短 TTK）
  miniBoss.hp = hp; miniBoss.maxHp = hp;
  const _isMixed = (name === '混编精英');
  miniBoss.w = Math.round((_isMixed ? 58 : 54) * PIXEL_SCALE); // E9: 精英 54*PIXEL_SCALE=162（混编 58*PIXEL_SCALE=174），对齐 elite-sprites-spec §1.1/§5.2
  miniBoss.h = Math.round((_isMixed ? 58 : 54) * PIXEL_SCALE);
  miniBoss.x = W / 2 - miniBoss.w / 2;
  miniBoss.y = -miniBoss.h;
  miniBoss.targetY = LAYOUT.topHudH + 130; // v489 B2.1：统一停驻区下移出 HUD（覆盖 E1 随机化）
  miniBoss.speedX = 0.25 * diff.speed;
  miniBoss.speedY = 0.5 * diff.speed;
  miniBoss.type = 'MINI';
  miniBoss._mini = true;
  miniBoss._name = name;
  // v472: 受体引导 — 在实体上固化所需受体（单一来源），供渲染与 QA 校验（RO-06）
  miniBoss.familyTag = (typeof MINI_BOSS_FAMILY !== 'undefined' && MINI_BOSS_FAMILY[name]) || null; // 精英家族键（病毒型键）
  miniBoss.requiredReceptor = (typeof getReceptorForFamilyKey === 'function') ? getReceptorForFamilyKey(miniBoss.familyTag) : null; // 所需受体 id
  miniBoss._hurtTimer = 0;   // 受击帧计时（lin-art elite-sprites-spec §5.1）
  miniBoss._attackTimer = 0; // 攻击帧计时
  miniBoss._moves = MINI_BOSS_MOVES[name] || MINI_BOSS_MOVES['混编精英'];
  for (const m of miniBoss._moves) miniBoss._moveCooldowns[m.id] = 0;
  miniBoss._pendingMove = null;
  miniBoss._warningActive = false;
  miniBoss._warningTimer = 0;
  miniBoss._disengaged = false; // v470：脱战标记（软上限到时置位，停止攻击并缓慢回血，保留至被击杀）
  miniBossSpores = [];
  miniBossName = name;
  miniBossAttackTimer = 0;
  // 比主 Boss 更松（×1.5），保证"轻量压迫"而非压垮
  miniBossAttackInterval = Math.round(90 * diff.bossAttackInterval);
  if (typeof tutorialTips !== 'undefined' && !tutorialTips.firstBoss) { /* Mini 不触发首Boss引导 */ }
}

// pacing-balance-v2 §2.2：Mini-Boss 击杀 → 永久写入 eliteBonusMods（自动、与阶段奖励区分）。
// 8 项与 MINI_BOSS_SLOT_TABLE 显示名一一对应。
function applyEliteBonus(name) {
  switch (name) {
    case '腺病毒变异株':   eliteBonusMods.atkMul *= 1.06; break;      // W2  +6% ATK（E1 §C.2）
    case '乙型流感变异株': eliteBonusMods.fireRateMul *= 0.94; break;  // W4  射速 +6%（间隔×0.94）
    case 'hMPV变异株':     eliteBonusMods.atkMul *= 1.07; break;      // W7  +7% ATK
    case '博卡病毒变异株': eliteBonusMods.moveSpeedMul *= 1.06; break; // W9  移速 +6%
    case 'RSV变异株':      eliteBonusMods.atkMul *= 1.08; break;      // W12 +8% ATK
    case '麻疹变异株':     eliteBonusMods.fireRateMul *= 0.94; break;  // W14 射速 +6%
    case '腮腺炎变异株':   eliteBonusMods.pierce += 1; eliteBonusMods.atkMul *= 1.05; break; // W17 穿透+1 且 +5% ATK
    case '混编精英':       eliteBonusMods.atkMul *= 1.10; break;      // W19 +10% ATK（终前强化）
  }
}

// 更新 Mini-Boss（自包含，不触碰主 Boss 共享全局 boss/bossSecondary）
function updateMiniBoss() {
  if (!miniBoss) return;
  // 修复（任务 A）：不再因 `!miniBoss.alive` 早退。孢子击杀会把 alive 置 false（hp<=0），
  // 此时仍须进入函数体执行底部死亡安全网（置 miniBoss=null + 结算精英奖励），否则 miniBoss
  // 残留导致精英波卡死。hp<=0 的死亡安全网见 :335。
  if (!miniBoss.alive && miniBoss.hp > 0) return; // 保险：alive=false 仅伴 hp<=0（命中即死）
  if (miniBoss._hurtTimer > 0) miniBoss._hurtTimer--;
  if (miniBoss._attackTimer > 0) miniBoss._attackTimer--;
  // v470（eng-lead）：精英波软上限到时不再强制清场（修复跨波消失 bug）；
  // 改为「脱战回血」兜底：置位 _disengaged，停止攻击并缓慢回血，保留至被玩家击杀后才推进波次（与 Boss 战一致）。
  if (waveElapsed >= softCapFrames) miniBoss._disengaged = true;
  activeBossSpores = miniBossSpores; // 出弹目标指向 Mini 弹幕数组
  // 入场下降
  if (miniBoss.y < miniBoss.targetY) miniBoss.y += miniBoss.speedY;
  else miniBoss.y = miniBoss.targetY;
  if (miniBoss._spawnInvuln && miniBoss.y >= miniBoss.targetY) miniBoss._spawnInvuln = false; // v489 B2.2：到达停驻区即结束入场无敌
  // 水平漂移
  miniBoss.x += miniBoss.speedX;
  if (miniBoss.x <= 0 || miniBoss.x + miniBoss.w >= W) miniBoss.speedX *= -1;
  miniBoss.x = Math.max(0, Math.min(W - miniBoss.w, miniBoss.x));
  miniBoss.y = Math.max(0, Math.min(H - miniBoss.h, miniBoss.y));
  miniBossAttackTimer++;
  for (const m of miniBoss._moves) if (miniBoss._moveCooldowns[m.id] > 0) miniBoss._moveCooldowns[m.id]--;
  // 招式预警 → 发射（复用 executeBossMove）；脱战状态下停止攻击，仅缓慢回血（v470 防软锁兜底）
  if (!miniBoss._disengaged) {
    if (miniBoss._warningActive) {
      miniBoss._warningTimer--;
      if (miniBoss._warningTimer <= 0) {
        miniBoss._warningActive = false;
        if (miniBoss._pendingMove) {
          activeBossSpores = miniBossSpores;
          executeBossMove(miniBoss, miniBoss._pendingMove);
          miniBoss._attackTimer = 12; // 攻击帧（lin-art elite-sprites-spec §5.1）
          miniBoss._pendingMove = null;
          triggerShake(4, 8);
          AudioEngine.playBossWarn();
        }
      }
    } else if (miniBossAttackTimer >= miniBossAttackInterval) {
      miniBossAttackTimer = 0;
      const avail = miniBoss._moves.filter(m => miniBoss._moveCooldowns[m.id] <= 0);
      if (avail.length > 0) {
        const mv = avail[Math.floor(Math.random() * avail.length)];
        miniBoss._pendingMove = mv;
        miniBoss._moveCooldowns[mv.id] = Math.round(mv.cooldown * 1.2);
        miniBoss._warningActive = true;
        miniBoss._warningTimer = 36; // 0.6s 预警
        currentBossMoveName = miniBoss._name + '·' + mv.name;
        currentBossMoveTimer = 90;
        bossWarnFlash = 14;
      }
    }
  } else if (miniBoss.hp > 0 && miniBoss.hp < miniBoss.maxHp * MINI_BOSS_DISENGAGE_HEAL_CAP) { // 脱战回血（hp>0 守卫：防 0 血被回血复活导致死亡安全网永不触发 → 精英波卡死）
    miniBoss.hp = Math.min(miniBoss.maxHp * MINI_BOSS_DISENGAGE_HEAL_CAP, miniBoss.hp + MINI_BOSS_DISENGAGE_HEAL); // 脱战回血（上限 maxHp*MINI_BOSS_DISENGAGE_HEAL_CAP，防软锁兜底）
  }
  // 死亡安全网
  if (miniBoss.hp <= 0) {
    applyEliteBonus(miniBoss._name); // pacing-balance-v2 §2.2：击杀 Mini-Boss 永久写入精英加成
    BONUS_STREAMS += 0.25; // v480: 精英击杀奖励少量弹道成长
    // E2: 精英击杀即时反馈（atp/viralLoad + 金色飘字，音频由音频板块后续接）
    atp = Math.min(getAtpCap(), atp + 10);
    viralLoad = Math.max(0, viralLoad - 8); // v484方案B(S5): -15→-8 精英击杀不再秒清载量
    {
      const _et = {
        '腺病毒变异株': '精英击破！攻击 +6%',
        '乙型流感变异株': '精英击破！射速 +6%',
        'hMPV变异株': '精英击破！攻击 +7%',
        '博卡病毒变异株': '精英击破！移速 +6%',
        'RSV变异株': '精英击破！攻击 +8%',
        '麻疹变异株': '精英击破！射速 +6%',
        '腮腺炎变异株': '精英击破！穿透 +1',
        '混编精英': '精英击破！攻击 +10%',
      }[miniBoss._name];
      if (_et && floatingTexts.length < PARTICLE_LIMITS.floatingTexts) {
        floatingTexts.push({ x: player.x + player.w / 2, y: player.y, text: _et, alpha: 1, scale: 1.0, vy: -2.5, life: 72, maxLife: 72, color: '#FFD700', strokeColor: '#000' });
      }
    }
    miniBoss.alive = false;
    miniBossSpores.length = 0;
    killCount++; totalKills++;
    glucose += 200;
    triggerShake(8, 14);
    AudioEngine.playEliteKill(); // §4.3 F2：精英（Mini-Boss）击杀重音，与屏震同步
    try { if (typeof spawnBossPeel === 'function') spawnBossPeel(miniBoss, 0); } catch (e) {}
    miniBossName = '';
    miniBoss = null;
    miniBossAttackTimer = 0;
  }
}

// 渲染 Mini-Boss（PIXEL-ENG-03 sprite-priority，lin-art elite-sprites-spec.md §5.1）
// 由 miniBoss._name → family 映射 'elite_' + family；受击/攻击态追加 _hurt/_attack 后缀；
// 精灵未就绪时回落现有程序化绘制（安全网，游戏永远可玩）。
function drawMiniBoss() {
  if (!miniBoss || !miniBoss.alive) return;
  const cx = miniBoss.x + miniBoss.w / 2;
  const cy = miniBoss.y + miniBoss.h / 2;
  const family = (typeof MINI_BOSS_FAMILY !== 'undefined' && miniBoss._name && MINI_BOSS_FAMILY[miniBoss._name]) || 'mixed';
  let spriteKey = 'elite_' + family;
  if (miniBoss._hurtTimer > 0 && pixelSpriteReady(spriteKey + '_hurt')) spriteKey += '_hurt';
  else if (miniBoss._attackTimer > 0 && pixelSpriteReady(spriteKey + '_attack')) spriteKey += '_attack';
  // 有精灵则绘像素精灵；缺失/未就绪回落程序化绘制（与 drawBoss 同构）
  drawPixelEntity(ctx, spriteKey, cx, cy, miniBoss.w, miniBoss.h, function () {
    ctx.save();
    // 柔软光晕
    const glow = ctx.createRadialGradient(cx, cy, miniBoss.w * 0.2, cx, cy, miniBoss.w * 0.7);
    glow.addColorStop(0, 'rgba(186,104,200,0.18)');
    glow.addColorStop(1, 'rgba(186,104,200,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, miniBoss.w * 0.7, 0, Math.PI * 2);
    ctx.fill();
    // 主体
    const body = ctx.createRadialGradient(cx - 4, cy - 4, miniBoss.w * 0.08, cx, cy, miniBoss.w * 0.45);
    body.addColorStop(0, '#F3E5F5');
    body.addColorStop(0.5, '#BA68C8');
    body.addColorStop(1, 'rgba(123,31,162,0.6)');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(cx, cy, miniBoss.w * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(206,147,216,0.5)';
    ctx.lineWidth = Math.round(1.5 * ENTITY_SCALE);
    ctx.stroke();
    // 预警描边
    if (miniBoss._warningActive) {
      const pulse = 0.5 + 0.5 * Math.sin(gameTime * 0.4);
      ctx.strokeStyle = 'rgba(255,82,82,' + (0.4 + 0.5 * pulse) + ')';
      ctx.lineWidth = Math.round(3 * ENTITY_SCALE);
      ctx.beginPath();
      ctx.arc(cx, cy, miniBoss.w * 0.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  });

  // v482: 精英包膜环 — 用对应抗体颜色标识受体，让玩家一眼知道该切哪个数字键
  const eliteRecId = (typeof miniBoss.requiredReceptor !== 'undefined' && miniBoss.requiredReceptor)
    ? miniBoss.requiredReceptor
    : getReceptorForFamilyKey(family);
  if (eliteRecId) {
    const ringColor = getReceptorColor(eliteRecId);
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = ringColor;
    ctx.shadowColor = ringColor;
    ctx.shadowBlur = Math.round(10 * UI_SCALE);
    ctx.lineWidth = Math.max(2, Math.round(3 * ENTITY_SCALE));
    ctx.beginPath();
    ctx.arc(cx, cy, miniBoss.w * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = Math.max(1, Math.round(2 * ENTITY_SCALE));
    ctx.beginPath();
    ctx.arc(cx, cy, miniBoss.w * 0.78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // HP 条（无论精灵/回落都绘制）
  const barW = miniBoss.w, barH = Math.round(5 * UI_SCALE);
  const barX = miniBoss.x, barY = miniBoss.y - barH - 4;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(barX, barY, barW, barH);
  const ratio = Math.max(0, miniBoss.hp / miniBoss.maxHp);
  ctx.fillStyle = ratio > 0.5 ? '#BA68C8' : '#EF5350';
  ctx.fillRect(barX, barY, barW * ratio, barH);
  // 名称
  if (miniBossName) {
    ctx.fillStyle = '#E1BEE7';
    ctx.font = `bold ${Math.round(20 * UI_SCALE)}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('★ ' + miniBossName, cx, barY - 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  // v480: 移除精英头顶受体色标，避免头顶「NK/HA」等文字与名称条/血条堆叠 clutter
}

// ==== P2: Boss大技能弹幕 ====

function fireBossUltimate() {
  if (!boss || !boss.alive) return;
  if (!activeBossSpores) activeBossSpores = []; // 防冻屏：确保出弹目标始终为数组
  const cx = boss.x + boss.w / 2;
  const cy = boss.y + boss.h / 2;
  const count = Math.max(1, Math.round((12 + Math.floor(waveNumber * 1.0)) * 0.9)); // v463.4: 环波弹幕总数 -10%
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 / count) * i;
    activeBossSpores.push({
      x: cx,
      y: cy,
      w: Math.round(12 * ENTITY_SCALE),
      h: Math.round(12 * ENTITY_SCALE),
      vx: Math.cos(angle) * 2,
      vy: Math.sin(angle) * 2,
      hp: 1, maxHp: 1,
      _viralLoad: 1.7,
      alive: true,
    });
  }
}


// v450: Execute a boss move with the specified pattern
function executeBossMove(boss, move) {
  if (!activeBossSpores) activeBossSpores = []; // 防冻屏：确保出弹目标始终为数组
  // pace-boss-ending v1.1 §3.2：弹幕感知强化 —— 招式名 HUD 显示
  currentBossMoveName = (boss && boss._name ? boss._name + '·' : '') + move.name;
  currentBossMoveTimer = 90;
  let cx = boss.x + boss.w / 2;
  let cy = boss.y + boss.h / 2;
  if (boss.type === 'IAV') { // v494: 巨型椭圆病毒——弹幕从下半椭圆表面随机点喷发
    const spawnAngle = Math.PI * (0.15 + Math.random() * 0.7); // 下半圆范围（-135°~+45° 从底部算起）
    const spawnRx = boss.w / 2;
    const spawnRy = boss.h / 2;
    cx = boss.x + spawnRx + Math.cos(spawnAngle) * spawnRx * (0.75 + Math.random() * 0.25);
    cy = boss.y + spawnRy + Math.sin(spawnAngle) * spawnRy * (0.75 + Math.random() * 0.25);
  }
  // v463.BOSS-REWORK (B9 decoy): 诱饵激活时 Boss 弹改瞄诱饵位置（吸收/免疫玩家受击）
  const _aimTX = decoyTimer > 0 ? decoyX : player.x;
  const _aimTY = decoyTimer > 0 ? decoyY : player.y;
  const diffMult = getDifficultyMultipliers();
  const spdMul = diffMult.bossSporeSpeed;
  const _enr = (boss.type === 'IAV' && boss._enraged) ? 1.3 : 1.0; // v487: 终末狂暴
  const count = Math.max(1, Math.round(move.sporeCount * 0.9 * diffMult.bossSporeCount * _enr)); // v463.4: 弹幕总数 -10%；× diff.bossSporeCount（§6.2，A4 接线）
  const speed = move.sporeSpeed * spdMul * (boss._sporeSpeedMul || 1) * (boss.type === 'IAV' && boss._enraged ? 1.15 : 1);
  const dmg = move.damage * 0.75 * _enr; // v463.4: 弹幕 viralLoad -15% → v484方案B: -25%（megaCharged/topRain/splitter 的 dmg*0.45 行自动叠加为 0.3375x，不再单独乘）
  
  // Calculate spore damage dynamically: clamp(5 + (sporesPerMinute/60)*2, 5, 10)
  const sporesPerMinute = (count / (move.cooldown / 60));
  const dynDamage = Math.max(5, Math.min(10, Math.floor(5 + (sporesPerMinute / 60) * 2)));
  
  // v450: Warning ring for ultimate moves
  if (move.pattern === 'megaCharged' || move.pattern === 'topRain' || move.pattern === 'mixed') {
    boss._warningActive = true;
    boss._warningTimer = 30; // 0.5s warning
  }
  
  switch (move.pattern) {
    case 'fan60': {
      // 飞沫散射: 60° fan toward player
      const baseAngle = Math.atan2(_aimTY - cy, _aimTX - cx);
      const startAngle = baseAngle - Math.PI / 6;
      for (let i = 0; i < count; i++) {
        const angle = startAngle + (Math.PI / 3) * i / (count - 1);
        activeBossSpores.push(makeBossSpore(cx, cy, angle, speed, dmg, 12));
      }
      break;
    }
    case 'fan180': {
      // 大流行扩散: 180° wide fan
      const baseAngle = Math.atan2(_aimTY - cy, _aimTX - cx);
      const startAngle = baseAngle - Math.PI / 2;
      for (let i = 0; i < count; i++) {
        const angle = startAngle + Math.PI * i / (count - 1);
        activeBossSpores.push(makeBossSpore(cx, cy, angle, speed, dmg, 12));
      }
      break;
    }
    case 'random': {
      // 抗原漂移: random directions
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        activeBossSpores.push(makeBossSpore(cx, cy, angle, speed, dmg, 14));
      }
      break;
    }
    case 'topRain': {
      // 雪崩感染: spores rain from top
      for (let i = 0; i < count; i++) {
        const sx = 40 + Math.random() * (W - 80);
        const sy = -20 - Math.random() * 100;
        activeBossSpores.push({
          x: sx, y: sy,
          w: Math.round(12 * ENTITY_SCALE), h: Math.round(12 * ENTITY_SCALE),
          vx: 0, vy: speed,
          hp: 2, maxHp: 2,
          alive: true, _viralLoad: dmg * 0.45,
        });
      }
      break;
    }
    case 'aimed': {
      // 速射针: 3 aimed shots at player
      const angle = Math.atan2(_aimTY - cy, _aimTX - cx);
      for (let i = 0; i < count; i++) {
        const spread = (i - 1) * 0.1;
        activeBossSpores.push(makeBossSpore(cx, cy, angle + spread, speed, dmg, 10, { _rapid: true }));
      }
      break;
    }
    case 'doubleSpiral': {
      // 螺旋涡流: double spiral pattern
      for (let i = 0; i < count; i++) {
        const spiralAngle = (i / count) * Math.PI * 4 + (boss._spiralPhase || 0);
        activeBossSpores.push(makeBossSpore(cx, cy, spiralAngle, speed, dmg, 14, { _spiral: true }));
      }
      boss._spiralPhase = (boss._spiralPhase || 0) + 0.5;
      break;
    }
    case 'splitter': {
      // 裂弹增殖: large spores that split on death
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
        activeBossSpores.push(makeBossSpore(cx, cy, angle, speed, dmg, 20, { _splitter: true, _viralLoad: dmg * 0.45 }));
      }
      break;
    }
    case 'mixed': {
      // 抗原风暴: mix of rapid + spiral + split
      // 3 aimed rapid
      const aimAngle = Math.atan2(_aimTY - cy, _aimTX - cx);
      for (let i = 0; i < 3; i++) {
        activeBossSpores.push(makeBossSpore(cx, cy, aimAngle + (i - 1) * 0.15, speed * 1.5, Math.round(5 * 0.85), 10, { _rapid: true })); // v463.4: -15%
      }
      // 6 spiral
      for (let i = 0; i < Math.max(1, Math.round(6 * 0.9)); i++) { // v463.4: 6→5（-10%，antigenStorm 弹数同步减）
        const sa = (i / 6) * Math.PI * 2;
        activeBossSpores.push(makeBossSpore(cx, cy, sa, speed, Math.round(6 * 0.85), 14, { _spiral: true })); // v463.4: -15%
      }
      // 3 splitters
      for (let i = 0; i < 3; i++) {
        const sa = (i / 3) * Math.PI * 2;
        activeBossSpores.push(makeBossSpore(cx, cy, sa, speed * 0.8, Math.round(7 * 0.85), 20, { _splitter: true })); // v463.4: -15%
      }
      break;
    }
    case 'blockerTracking': {
      // 重型弹幕: blocker + tracking spores
      const aimAngle = Math.atan2(_aimTY - cy, _aimTX - cx);
      // 2-3 blockers
      for (let i = 0; i < Math.min(3, count); i++) {
        const a = aimAngle + (i - 1) * 0.3;
        activeBossSpores.push(makeBossSpore(cx, cy, a, speed * 0.8, dmg, 30, { _blocker: true, _ignoreReduction: true }));
      }
      // 2 tracking
      for (let i = 0; i < Math.min(2, count - 3); i++) {
        const a = aimAngle + (Math.random() - 0.5) * 0.8;
        activeBossSpores.push(makeBossSpore(cx, cy, a, speed * 1.5, dmg - 1, 14, { _tracking: true, _ignoreReduction: true }));
      }
      break;
    }
    case 'megaCharged': {
      // 器官侵袭: single mega spore
      const angle = Math.atan2(_aimTY - cy, _aimTX - cx);
      activeBossSpores.push({
        x: cx, y: cy,
        w: Math.round(40 * ENTITY_SCALE), h: Math.round(40 * ENTITY_SCALE),
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        hp: 10, maxHp: 10,
        alive: true, _viralLoad: dmg * 0.45, _organStrike: true, _ignoreReduction: true,
      });
      break;
    }
    case 'sixWayAccel': {
      // 细胞因子风暴: 6 direction accelerated spores
      for (let i = 0; i < Math.max(1, Math.round(6 * 0.9)); i++) { // v463.4: 6→5（-10%）
        const angle = (i / 6) * Math.PI * 2;
        activeBossSpores.push(makeBossSpore(cx, cy, angle, speed * 0.5, dmg, 14, { _accelerating: true }));
      }
      break;
    }
    case 'stealth': {
      // 免疫逃逸: semi-transparent stealth spores
      for (let i = 0; i < count; i++) {
        const angle = Math.atan2(_aimTY - cy, _aimTX - cx) + (Math.random() - 0.5) * 0.5;
        activeBossSpores.push(makeBossSpore(cx, cy, angle, speed, dmg, 12, { _stealth: true }));
      }
      break;
    }
  }
}

function makeBossSpore(cx, cy, angle, speed, damage, size, extra) {
  const spore = {
    x: cx - Math.round(size * ENTITY_SCALE / 2),
    y: cy - Math.round(size * ENTITY_SCALE / 2),
    w: Math.round(size * ENTITY_SCALE),
    h: Math.round(size * ENTITY_SCALE),
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    hp: 3, maxHp: 3,
    alive: true,
    _viralLoad: damage * 0.45,
  };
  if (extra) Object.assign(spore, extra);
  return spore;
}


// v463.BOSS-REWORK 实验数据：推送一条 Boss 战报（击杀/阵亡）
function pushBossBattleLog(outcome, cause, bossRef) {
  const ttkFrames = gameTime - bossSpawnFrame;
  const ttkSec = Math.max(0, ttkFrames) / 60;
  const ref = bossRef || boss || bossSecondary;
  bossBattleLog.push({
    wave: waveNumber,
    type: ref ? ref.type : 'unknown',
    outcome: outcome,
    ttkSec: ttkSec,
    peakViralLoad: peakViralLoad,
    viralLoadMaxAtKill: getViralLoadMax(),
    bossSporesFired: Math.max(0, totalSporesFired - bossSpawnFiredStart),
    bossSporesHit: Math.max(0, totalSporesHit - bossSpawnHitStart),
    dodgeRate: (totalSporesFired - bossSpawnFiredStart) > 0 ? 1 - (totalSporesHit - bossSpawnHitStart) / (totalSporesFired - bossSpawnFiredStart) : 0,
    achievedDPS: (ref && ref.maxHp > 0 && ttkSec > 0) ? ref.maxHp / ttkSec : 0,
    genesAtKill: (GeneRegistry._activeList || []).slice(),
    equipUsed: Object.keys(equipUsedCount),
    deathCause: cause || null,
    recognizeAccuracy: Math.round((bindTotalCount > 0 ? bindMatchCount / bindTotalCount : 0) * 100), // R2: 识别准确率（有效结合/总结合，%）
  });
}

function updateBossCommon(b, spores) {
  if (!b || !b.alive) return;
  // 机制4 STOP：Boss 战中上一波残敌被清空 → 解除张力床（即便 Boss 被定身也检查，避免床滞留）
  if (doubleThreatActive && countAlive(viruses, v => !v.isBossMinion) === 0) { AudioEngine.stopDoubleThreat(); doubleThreatActive = false; }
  activeBossSpores = spores; // 当前出弹目标数组（fireBossUltimate/executeBossMove 使用）
  // v463.BOSS-REWORK 实验数据：逐帧峰值信号
  if (viralLoad > peakViralLoad) peakViralLoad = viralLoad;
  // v463.BOSS-REWORK (B9 emp/time_stop): Boss 被定身时暂停出弹与攻击计时
  if (bossStunTimer > 0) return;

  // Boss 入场：下降到目标 Y 位置
  if (b.y < b.targetY) {
    b.y += b.speedY;
  } else {
    b.y = b.targetY;
  }
  if (b._spawnInvuln && b.y >= b.targetY) b._spawnInvuln = false; // v489 B2.2：到达停驻区即结束入场无敌

  // 缓慢水平漂移（enrage 提速 +10%）
  const eMul = bossEnrage ? 1.1 : 1.0;
  b.x += b.speedX * eMul;
  if (b.x <= 0 || b.x + b.w >= W) {
    b.speedX *= -1;
  }
  // 通用边界安全钳：确保Boss永远不会逃出屏幕
  b.x = Math.max(0, Math.min(W - b.w, b.x));
  b.y = Math.max(0, Math.min(H - b.h, b.y));

  // 攻击计时与类型特化机制
  bossAttackTimer++;

  // ==== P2: Boss技能预警与虚弱机制 ====
  if (b._weaknessActive) {
    b._weaknessTimer--;
    // v420: 虚弱期治疗粒子 - 绿色粒子从周围飘向boss, 最多10个
    if (!b._weaknessHealCount) b._weaknessHealCount = 0;
    if (b._weaknessHealCount < 10) {
      const spawnCount = Math.min(2, 10 - b._weaknessHealCount);
      for (let h = 0; h < spawnCount; h++) {
        const hp = effectsPool.acquire();
        if (hp) {
          const angle = Math.random() * Math.PI * 2;
          const dist = b.w * 0.8 + Math.random() * 60;
          const bx = b.x + b.w / 2;
          const by = b.y + b.h / 2;
          hp.x = bx + Math.cos(angle) * dist;
          hp.y = by + Math.sin(angle) * dist;
          hp.targetX = bx; hp.targetY = by;
          hp.vx = 0; hp.vy = 0;
          hp.size = Math.round((2 + Math.random() * 2) * ENTITY_SCALE);
          hp.life = 113; hp.maxLife = 113; // v440: 3x speed ~5s visible
          hp.color = '#66BB6A';
          hp.type = 'spark';
          hp._weaknessHeal = true;
          hp.alpha = 0.8;
          hp.alive = true;
          hp.rot = 0; hp.rotSpeed = 0;
          hp.gravity = 0;
          hp.t = 0;
          b._weaknessHealCount++;
          activeParticleCount++;
        }
      }
    }
    if (b._weaknessTimer <= 0) {
      b._weaknessActive = false;
      b._weaknessHealCount = 0;
    }
  }

  // 大技能预警（每 12-18 秒一次，当未在预警/虚弱时）
  if (!b._warningActive && !b._weaknessActive && bossAttackTimer >= bossAttackInterval) {
    // 30% 概率触发大技能（带预警）
    if (Math.random() < 0.18 && waveNumber > 5) { // v463.BOSS-REWORK (B2): 大技能触发概率 30%→18%
      b._warningActive = true;
      b._warningTimer = 120; // 2秒预警
      // 暂停攻击计时器
      bossAttackTimer = 0;
    }
  }

  if (b._warningActive) {
    b._warningTimer--;
    if (b._warningTimer <= 0) {
      b._warningActive = false;
      // 大型环波 - 扩展到屏幕对角线
      const ring = ringShockPool.acquire();
      if (ring) {
        ring.x = b.x + b.w / 2;
        ring.y = b.y + b.h / 2;
        ring.maxRadius = Math.sqrt(W * W + H * H) / 2;
        ring.radius = 0;
        ring.alpha = 0.6;
        ring.color = '#FF5252';
        ring.lineWidth = 4;
        ring.maxLife = 113;
        ring.life = 113;
        ring.shrinkPhase = false;
        ring.shrinkTarget = 0;
        ring.alive = true;
      }
      // 释放大技能：密集弹幕
      fireBossUltimate();
      // 进入虚弱期
      b._weaknessActive = true;
      triggerShake(6);
      b._weaknessTimer = 180; // 3秒虚弱
    }
  }

  // v450: Unified move-based attack system with combo chains
  for (const m of b._moves) {
    if (b._moveCooldowns[m.id] > 0) b._moveCooldowns[m.id]--;
  }

  if (b._comboTimer > 0) {
    b._comboTimer--;
    if (b._comboDelay > 0) {
      b._comboDelay--;
    } else if (b._pendingComboMove && !b._comboExecuted) {
      const cm = b._pendingComboMove;
      b._moveCooldowns[cm.id] = Math.floor(cm.cooldown * 0.7 * (bossEnrage ? 1.4 : 1.2)); // v463.4: combo 冷却 enrage 1.0→1.4，基础 ×1.2
      executeBossMove(b, cm);
      b._moveRestTimer = 35 + Math.floor(Math.random() * 40); // v481: 连携击后也补一段喘息间隔
      b._comboTimer = 0;
      b._comboExecuted = true;
      b._pendingComboMove = null;
    }
  }

  if (b._moveRestTimer > 0) {
    b._moveRestTimer--;
  } else if (bossAttackTimer >= bossAttackInterval) {
    bossAttackTimer = 0;

    const hpPct = b.hp / b.maxHp;
    const availableMoves = b._moves.filter(m =>
      b._moveCooldowns[m.id] <= 0 && hpPct <= m.minHp
    );

    const movesToConsider = availableMoves.length > 0 ? availableMoves : [b._moves[0]];

    const thresholdMoves = movesToConsider.filter(m => m.minHp > 0 && hpPct <= m.minHp);
    const chosenMoves = thresholdMoves.length > 0 ? thresholdMoves : movesToConsider;
    const move = chosenMoves[Math.floor(Math.random() * chosenMoves.length)];

    b._currentMove = move;
    // v463: enrage 时弹幕冷却 −20%
    b._moveCooldowns[move.id] = Math.round(move.cooldown * (bossEnrage ? 1.4 : 1.2)); // v463.4: enrage 1.0→1.4（狂暴期更慢，保留反差），基础冷却 ×1.2
    b._moveRestTimer = 45 + Math.floor(Math.random() * 55); // v481: 每次弹幕后强制 45–100 帧（0.75–1.67s）喘息间隔

    executeBossMove(b, move);

    b._comboChain++;
    if (b._comboChain >= 3 && hpPct <= 0.4) {
      b._comboChain = 0;
      b._comboTimer = 10;
      b._comboDelay = 12;       // ~200ms@60fps，随 gameSpeed 加速（原 setTimeout 200ms 不跟速）
      b._comboExecuted = false;
      const comboMoves = b._moves.filter(m =>
        m.id !== move.id && b._moveCooldowns[m.id] <= 0 && hpPct <= m.minHp
      );
      if (comboMoves.length > 0) {
        const comboMove = comboMoves[Math.floor(Math.random() * comboMoves.length)];
        b._pendingComboMove = comboMove;
      }
    }

    bossWarnFlash = 18;
    triggerShake(8, 12);
    AudioEngine.playBossWarn();
  }

  // 统一自愈逻辑
  if (b._hasHeal) {
    bossHealTimer++;
    if (bossHealTimer >= 900) {
      bossHealTimer = 0;
      b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.05);
    }
  }

  // v460: H7N9 隐身 — HP 降至 60% 时显形
  if (b.type === 'H7N9' && !b._stealthRevealed && b.hp / b.maxHp <= 0.6) {
    b._stealthRevealed = true;
  }
  // v463 主理人决策：W20 H7N9 血量 ≤50% → H5N6 作为 enrage 二阶段入场协战
  if (b === boss && b.type === 'H7N9' && waveNumber === 20 && bossSecondary === null && b.hp / b.maxHp <= 0.5) {
    spawnSecondaryBoss('H5N6');
  }
  // v487: IAV 终末株 —— 半血触发「终末狂暴」（弹速/弹量/伤害提升）
  if (b.type === 'IAV' && !b._enraged && b.hp / b.maxHp <= 0.5) {
    b._enraged = true;
    b._sporeSpeedMul = (b._sporeSpeedMul || 1) * 1.15;
    triggerShake(10, 18);
  }

  // 闪烁计时器递减
  if (bossFlashTimer > 0) bossFlashTimer--;
  if (bossWarnFlash > 0) bossWarnFlash--;

  // Boss 死亡安全网
  if (b.hp <= 0) {
    b.alive = false;
    spores.length = 0;
    bossFlashAlpha = 0.5;
    // v489 B2.4：W20 终末 Boss（主 Boss 于最终波阵亡）→ 进入退场演出（延迟结局），
    // 避免「刚露头/刚现形就被秒清 → 立刻 startEnding」导致玩家根本没看到 Boss 退场。
    if (b === boss && waveNumber === 20 && !endlessMode) {
      b._deathAnim = 150; // 退场动画计时（约 2.5s@60fps），由 updateBoss 倒计时结束后才真正推进结局
      return;
    }
    if (b === boss) {
      bossPhase = false; boss = null;
      AudioEngine.stopDoubleThreat(); doubleThreatActive = false; // 机制4防御性：床随主 Boss 退场
      // NARR-ENG-01R / v466: 主 Boss 死亡立即强制完成本波。
      // 不再依赖 checkWaveComplete 的帧调度，直接清空残余并推进到下一阶段。
      forceCompleteWave();
    }
    else { bossSecondary = null; }
    // v463.BOSS-REWORK 实验数据：Boss 击杀战报
    pushBossBattleLog('kill', null, b);
    tryVictory();
  }
}

function updateBoss() {
  if (!boss) return;
  // v489 B2.4：终末 Boss 退场动画倒计时（alive=false 但 _deathAnim>0 期间仅播放演出，不跑常规更新）
  if (!boss.alive && boss._deathAnim > 0) {
    boss._deathAnim--;
    if (boss._deathAnim <= 0) {
      const _dead = boss;
      boss = null;
      AudioEngine.stopDoubleThreat(); doubleThreatActive = false;
      bossPhase = false;
      forceCompleteWave();
      pushBossBattleLog('kill', null, _dead);
      tryVictory();
    }
    return;
  }
  updateBossCommon(boss, bossSpores);
}
function updateBossSecondary() { if (!bossSecondary) return; updateBossCommon(bossSecondary, bossSecondarySpores); }

// v463: W20 双 Boss 胜利判定
//     条件：H7N9（主 Boss）已被击败 且（H5N6 尚未入场 或 H5N6 也已击败）
//     无尽模式（endlessMode）下永不触发胜利，Boss 循环持续。
function tryVictory() {
  // v482: W20 结局兜底（原 victory/阶段奖励面板逻辑已废弃，改为自动装配最终奖励后进入结局演出）
  if (!endlessMode && waveNumber === 20 && !boss && (!bossSecondary || !bossSecondary.alive)) {
    if (gameState === 'ending' || gameState === 'stage_reward') return;
    if (typeof autoApplyFinalStageReward === 'function') autoApplyFinalStageReward();
    if (typeof startEnding === 'function') startEnding();
    return;
  }
}

// P0 perf: IAV Boss 主体/高光渐变缓存（本地坐标，绘制时 translate 复用，避免每帧 createRadialGradient）
var _iavBodyGradCache = {};
function _getIAVBodyGrad(enr, rx, ry) {
  const key = (enr ? 'E' : 'N') + '|' + rx + '|' + ry;
  let g = _iavBodyGradCache[key];
  if (!g) {
    g = ctx.createRadialGradient(-rx * 0.25, -ry * 0.25, 0, 0, 0, rx);
    if (enr) {
      g.addColorStop(0, '#F48FB1');
      g.addColorStop(0.35, '#E91E63');
      g.addColorStop(0.7, '#AD1457');
      g.addColorStop(1, '#4A0033');
    } else {
      g.addColorStop(0, '#E1BEE7');
      g.addColorStop(0.35, '#AB47BC');
      g.addColorStop(0.7, '#6A1B9A');
      g.addColorStop(1, '#2D0A3E');
    }
    _iavBodyGradCache[key] = g;
  }
  return g;
}
var _iavHlGradCache = {};
function _getIAVHlGrad(rx, ry) {
  const key = rx + '|' + ry;
  let g = _iavHlGradCache[key];
  if (!g) {
    g = ctx.createRadialGradient(-rx * 0.4, -ry * 0.4, 0, -rx * 0.4, -ry * 0.4, rx * 0.55);
    g.addColorStop(0, 'rgba(255,255,255,0.6)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    _iavHlGradCache[key] = g;
  }
  return g;
}

// v494: 终末型甲流·巨型像素风病毒渲染（大圆形病毒体，占上半屏，像素风格）
function drawBossIAV() {
  if (!boss || !(boss.alive || boss._deathAnim > 0)) return;
  const cx = boss.x + boss.w / 2;   // 病毒中心 x
  const cy = boss.y + boss.h / 2;   // 病毒中心 y
  const rx = Math.round(boss.w / 2); // 半宽
  const ry = Math.round(boss.h / 2); // 半高
  const tAnim = gameTime * 0.015;
  const hpPct = Math.max(0, boss.hp / boss.maxHp);
  const enr = !!boss._enraged;
  const flash = (bossFlashTimer > 0) ? Math.min(0.6, bossFlashTimer / 30) : 0;
  const recCol = (typeof getReceptorColor === 'function') ? getReceptorColor('R_HA') : '#4FC3F7';

  // 像素缩放：所有绘制坐标取整，配合 imageSmoothingEnabled=false 产生像素风
  const P = (v) => Math.round(v);
  const pxSz = Math.max(3, Math.round(4 * ENTITY_SCALE)); // 像素块大小

  ctx.save();

  // ===== 1. 外膜光晕（脂质包膜外沿模糊辉光） =====
  const glowPulse = 0.08 + Math.sin(tAnim * 1.5) * 0.03;
  ctx.save();
  ctx.globalAlpha = enr ? 0.18 : 0.12;
  ctx.fillStyle = enr ? '#FF4081' : '#9C27B0';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx + 20, ry + 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // ===== 2. 病毒主体（椭球体，像素风渐变填充） =====
  // 分层绘制：底层暗 → 中层主色 → 顶层高光，模拟体积感
  // P0 perf: body 渐变按 (enr, rx, ry) 缓存为本地坐标，绘制时 translate(cx,cy) 复用，避免每帧 createRadialGradient
  const bodyGrad = _getIAVBodyGrad(enr, rx, ry);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // ===== 3. 脂质双层膜纹理（内圈暗环，模拟膜厚度） =====
  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.strokeStyle = enr ? '#880E4F' : '#311B92';
  ctx.lineWidth = Math.max(4, Math.round(10 * ENTITY_SCALE));
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx - Math.round(12 * ENTITY_SCALE), ry - Math.round(10 * ENTITY_SCALE), 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // ===== 4. 内部基因组核心（深色椭圆，偏中心下——病毒遗传物质） =====
  ctx.save();
  const coreScale = 0.52 + Math.sin(tAnim * 0.8) * 0.03; // 微呼吸
  ctx.globalAlpha = 0.45;
  const coreGrad = ctx.createRadialGradient(cx, cy + ry * 0.12, 0, cx, cy + ry * 0.12, ry * coreScale);
  coreGrad.addColorStop(0, enr ? '#FFCDD2' : '#CE93D8');
  coreGrad.addColorStop(0.5, enr ? '#C2185B' : '#7B1FA2');
  coreGrad.addColorStop(1, 'rgba(0,0,0,0.6)');
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy + ry * 0.12, rx * coreScale * 0.75, ry * coreScale * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // ===== 5. 表面糖蛋白棘突（HA/NA —— 像素风密集分布） =====
  ctx.save();
  const spikeRows = 14; // 棘突圈数
  for (let row = 1; row <= spikeRows; row++) {
    const ratio = row / spikeRows; // 0~1 从中心向外
    // 椭圆参数方程上的点
    const angleStep = 0.12; // 角度步长（弧度）
    for (let a = 0; a < Math.PI * 2; a += angleStep) {
      // 椭圆边界上的基础点
      const baseX = cx + Math.cos(a) * rx * ratio;
      const baseY = cy + Math.sin(a) * ry * ratio;
      // 只在可见外围区域画棘突（内部太密不需要）
      if (ratio < 0.55) continue;
      // 棘突长度随位置变化（极地区稍短）
      const lenVariation = 0.7 + Math.sin(a * 6 + tAnim) * 0.3;
      const spikeLen = Math.max(6, Math.round((14 + Math.sin(row * 2.3 + a * 3) * 6) * ENTITY_SCALE * lenVariation));
      const spikeWobble = Math.sin(tAnim * 2.5 + row * 1.7 + a * 5) * 2;
      // 棘突方向：从椭圆中心向外辐射
      const dx = baseX - cx;
      const dy = baseY - cy;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const nx = dx / dist, ny = dy / dist;
      // 棒端点（向外延伸）
      const tipX = baseX + nx * (spikeLen + spikeWobble);
      const tipY = baseY + ny * (spikeLen + spikeWobble);

      // 棒身（像素线段）
      const isHA = (Math.floor(a * 10 + row) % 3 === 0); // 约 1/3 是 HA（受体色），其余 NA
      ctx.strokeStyle = isHA ? recCol : (enr ? '#F48FB1' : '#BA68C8');
      ctx.lineWidth = Math.max(2, Math.round(3 * ENTITY_SCALE));
      ctx.lineCap = 'square'; // 像素方头
      ctx.beginPath();
      ctx.moveTo(P(baseX), P(baseY));
      ctx.lineTo(P(tipX), P(tipY));
      ctx.stroke();

      // 棒头（小球——像素圆）
      const headR = Math.max(3, Math.round((spikeLen * 0.42) * ENTITY_SCALE));
      ctx.fillStyle = isHA ? recCol : (enr ? '#F8BBD0' : '#E1BEE7');
      ctx.beginPath();
      ctx.arc(P(tipX), P(tipY), headR, 0, Math.PI * 2);
      ctx.fill();
      // HA 头额外描边强调
      if (isHA) {
        ctx.globalAlpha = 0.6;
        ctx.strokeStyle = recCol;
        ctx.lineWidth = Math.max(1, Math.round(1.5 * ENTITY_SCALE));
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
  }
  ctx.restore();

  // ===== 6. M2 离子通道（表面小孔点，随机分布） =====
  ctx.save();
  // 用固定种子伪随机保证帧间稳定
  const m2Seed = 12345;
  for (let i = 0; i < 28; i++) {
    const ang = ((m2Seed * (i + 1) * 7919) % 1000) / 1000 * Math.PI * 2;
    const distRatio = 0.58 + (((m2Seed * (i + 1) * 3571) % 1000) / 1000) * 0.32;
    const mx = cx + Math.cos(ang) * rx * distRatio;
    const my = cy + Math.sin(ang) * ry * distRatio;
    const mr = Math.max(2, Math.round((2.5 + (i % 3)) * ENTITY_SCALE));
    ctx.globalAlpha = 0.35 + Math.sin(tAnim + i) * 0.1;
    ctx.fillStyle = enr ? '#FFAB91' : '#B39DDB';
    ctx.fillRect(P(mx - mr), P(my - mr), mr * 2, mr * 2);
  }
  ctx.restore();

  // ===== 7. 高光反射（左上角弧形高光，增加立体感） =====
  // P0 perf: 高光为静态白色渐变，按 (rx, ry) 缓存为本地坐标，translate(cx,cy) 复用；脉动用 globalAlpha
  ctx.save();
  ctx.globalAlpha = 0.18 + Math.sin(tAnim * 1.2) * 0.05;
  const hlGrad = _getIAVHlGrad(rx, ry);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = hlGrad;
  ctx.beginPath();
  ctx.ellipse(-rx * 0.28, -ry * 0.32, rx * 0.45, ry * 0.38, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();

  // ===== 8. 低血脉动威胁光晕（HP ≤ 50% 时） =====
  if (hpPct <= 0.5) {
    const threatPulse = 0.15 + Math.sin(tAnim * 4) * 0.1;
    ctx.save();
    ctx.globalAlpha = threatPulse;
    ctx.fillStyle = enr ? '#FF1744' : '#CE93D8';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * 1.08, ry * 1.06, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // ===== 9. 受击闪白叠层 =====
  if (flash > 0) {
    ctx.save();
    ctx.globalAlpha = flash;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // ===== 10. 边缘像素描边（增强轮廓清晰度） =====
  ctx.save();
  ctx.globalAlpha = enr ? 0.5 : 0.35;
  ctx.strokeStyle = enr ? '#FCE4EC' : '#D1C4E9';
  ctx.lineWidth = Math.max(2, Math.round(3 * ENTITY_SCALE));
  ctx.setLineDash([pxSz * 2, pxSz]); // 像素虚线效果
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  ctx.restore();
}

// iGEM Layout Strategy: Healing Bio-creature Boss rendering — soft organic bodies,
// asymmetric features, gentle glow animations, pastel color transitions.
function drawBoss() {

  if (!boss || !(boss.alive || boss._deathAnim > 0)) return; // v489 B2.4：退场演出期仍绘制
  if (boss.type === 'IAV') { drawBossIAV(); return; }
  ctx.save();
  // iGEM Layout Strategy: Boss shrink — visual size decreases as HP drops, showing progressive damage
  const hpScale = 0.7 + (boss.hp / boss.maxHp) * 0.3;
  const cx = boss.x + boss.w / 2;
  const cy = boss.y + boss.h / 2;
  ctx.translate(cx, cy);
  ctx.scale(hpScale, hpScale);
  ctx.translate(-cx, -cy);
  const tAnim = gameTime * 0.02;

  // R2: 有效结合荧光光晕（render 仅消费 boss.bindState；弱结合不点亮）
  if (boss.bindState === 'effective') {
    const glowGrad = ctx.createRadialGradient(cx, cy, boss.w * 0.35, cx, cy, boss.w * 0.85);
    glowGrad.addColorStop(0, 'rgba(255,255,255,0.10)');
    glowGrad.addColorStop(0.6, 'rgba(180,255,200,0.10)');
    glowGrad.addColorStop(1, 'rgba(120,255,160,0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, boss.w * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }

  // iGEM Layout Strategy: Sprite-priority — use hand-drawn Boss textures for dramatic visual impact,
  // fall back to detailed geometric construction only when sprite not available.
  // PIXEL-ENG-03: 默认 idle；受击 / 攻击帧在对应状态存在且精灵就绪时使用
  let spriteKey = 'boss_' + boss.type.toLowerCase();
  if (boss._hurtTimer > 0 && pixelSpriteReady(spriteKey + '_hurt')) spriteKey += '_hurt';
  else if (boss._attackTimer > 0 && pixelSpriteReady(spriteKey + '_attack')) spriteKey += '_attack';
  drawPixelEntity(ctx, spriteKey, cx, cy, boss.w, boss.h, () => {
    if (boss.type === 'H1N1') {
      // 外层柔软光晕 (warm cream glow)
      const glowGrad = ctx.createRadialGradient(cx, cy, boss.w * 0.3, cx, cy, boss.w * 0.7);
      glowGrad.addColorStop(0, 'rgba(165,214,167,0.12)');
      glowGrad.addColorStop(1, 'rgba(165,214,167,0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, boss.w * 0.7, 0, Math.PI * 2);
      ctx.fill();

      // 柔软主体球体 (low-saturation pastel green)
      const bodyGrad = ctx.createRadialGradient(cx - Math.round(10 * ENTITY_SCALE), cy - Math.round(10 * ENTITY_SCALE), boss.w * 0.08, cx, cy, boss.w * 0.45);
      bodyGrad.addColorStop(0, '#F1F8E9');
      bodyGrad.addColorStop(0.45, COL.bossH1N1);
      bodyGrad.addColorStop(0.8, 'rgba(129,199,132,0.6)');
      bodyGrad.addColorStop(1, 'rgba(102,187,106,0.5)');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, boss.w * 0.45, 0, Math.PI * 2);
      ctx.fill();
      // 细线描边
      ctx.strokeStyle = 'rgba(165,214,167,0.3)';
      ctx.lineWidth = Math.round(1.5 * ENTITY_SCALE);
      ctx.stroke();

      // 不对称HA飘带 (柔软曲线, 长度不一)
      for (let i = 0; i < 8; i++) {
        const angle = (Math.PI * 2 / 8) * i + tAnim * 0.5 + Math.sin(i * 1.7) * 0.1;
        const spikeLen = boss.w * (0.2 + Math.sin(i * 2.5) * 0.05);
        const sx = cx + Math.cos(angle) * boss.w * 0.45;
        const sy = cy + Math.sin(angle) * boss.w * 0.45;
        const ex = cx + Math.cos(angle) * (boss.w * 0.45 + spikeLen);
        const ey = cy + Math.sin(angle) * (boss.w * 0.45 + spikeLen);

        ctx.strokeStyle = COL.bossH1N1;
        ctx.lineWidth = Math.round(2 * ENTITY_SCALE);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        const cpx = sx + Math.cos(angle + 0.3) * spikeLen * 0.5;
        const cpy = sy + Math.sin(angle + 0.3) * spikeLen * 0.5;
        ctx.quadraticCurveTo(cpx, cpy, ex, ey);
        ctx.stroke();

        // 末端小球 (柔软)
        ctx.fillStyle = '#F1F8E9';
        ctx.beginPath();
        ctx.arc(ex, ey, Math.round(3.5 * ENTITY_SCALE), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (boss.type === 'H3N2') {
      // 外层柔软光晕
      const glowGrad = ctx.createRadialGradient(cx, cy, boss.w * 0.25, cx, cy, boss.w * 0.65);
      glowGrad.addColorStop(0, 'rgba(255,224,178,0.12)');
      glowGrad.addColorStop(1, 'rgba(255,224,178,0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, boss.w * 0.65, boss.h * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();

      // 椭圆柔软主体
      const bodyGrad = ctx.createRadialGradient(cx - Math.round(5 * ENTITY_SCALE), cy - Math.round(5 * ENTITY_SCALE), boss.w * 0.08, cx, cy, boss.w * 0.45);
      bodyGrad.addColorStop(0, '#FFF8E1');
      bodyGrad.addColorStop(0.45, COL.bossH3N2);
      bodyGrad.addColorStop(0.8, 'rgba(255,183,77,0.6)');
      bodyGrad.addColorStop(1, 'rgba(245,124,0,0.5)');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, boss.w * 0.45, boss.h * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,224,178,0.3)';
      ctx.lineWidth = Math.round(1.5 * ENTITY_SCALE);
      ctx.stroke();

      // NA 蘑菇伞突起 (柔软脉冲)
      const pulse = 1 + Math.sin(tAnim * 2) * 0.15;
      for (let i = 0; i < 4; i++) {
        const angle = (Math.PI * 2 / 4) * i + Math.PI / 4 + Math.sin(i * 1.5) * 0.1;
        const bx = cx + Math.cos(angle) * boss.w * 0.42;
        const by = cy + Math.sin(angle) * boss.h * 0.38;
        const bulgeR = Math.round(7 * ENTITY_SCALE) * pulse;

        ctx.fillStyle = 'rgba(255,183,77,0.7)';
        ctx.beginPath();
        ctx.arc(bx, by, bulgeR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,224,178,0.8)';
        ctx.beginPath();
        ctx.arc(bx, by, bulgeR * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (boss.type === 'H5N1') {
      // 外层柔软光晕
      const glowGrad = ctx.createRadialGradient(cx, cy, boss.w * 0.25, cx, cy, boss.w * 0.75);
      glowGrad.addColorStop(0, 'rgba(255,205,210,0.15)');
      glowGrad.addColorStop(0.5, 'rgba(255,205,210,0.06)');
      glowGrad.addColorStop(1, 'rgba(255,205,210,0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, boss.w * 0.75, 0, Math.PI * 2);
      ctx.fill();

      // 柔软外膜
      const outerGrad = ctx.createRadialGradient(cx - Math.round(8 * ENTITY_SCALE), cy - Math.round(8 * ENTITY_SCALE), boss.w * 0.08, cx, cy, boss.w * 0.5);
      outerGrad.addColorStop(0, '#FFEBEE');
      outerGrad.addColorStop(0.45, COL.bossH5N1);
      outerGrad.addColorStop(0.8, 'rgba(229,115,115,0.6)');
      outerGrad.addColorStop(1, 'rgba(198,40,40,0.5)');
      ctx.fillStyle = outerGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, boss.w * 0.5, 0, Math.PI * 2);
      ctx.fill();

      // 柔软内膜 (半透明)
      ctx.fillStyle = 'rgba(255,205,210,0.4)';
      ctx.beginPath();
      ctx.arc(cx, cy, boss.w * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(239,154,154,0.4)';
      ctx.lineWidth = Math.round(1.5 * ENTITY_SCALE);
      ctx.stroke();

      // 核心柔和闪烁
      const flicker = 0.5 + Math.sin(tAnim * 3) * 0.25 + Math.sin(tAnim * 7) * 0.15;
      const coreGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, boss.w * 0.2);
      coreGrad.addColorStop(0, `rgba(255,235,238,${flicker})`);
      coreGrad.addColorStop(0.5, `rgba(239,154,154,${flicker * 0.7})`);
      coreGrad.addColorStop(1, 'rgba(198,40,40,0.4)');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, boss.w * 0.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (boss.type === 'H1N2') {
      // 外层柔软光晕 (peach glow)
      const glowGrad = ctx.createRadialGradient(cx, cy, boss.w * 0.3, cx, cy, boss.w * 0.7);
      glowGrad.addColorStop(0, 'rgba(255,204,128,0.12)');
      glowGrad.addColorStop(1, 'rgba(255,204,128,0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath(); ctx.arc(cx, cy, boss.w * 0.7, 0, Math.PI * 2); ctx.fill();
      const bodyGrad = ctx.createRadialGradient(cx - Math.round(10 * ENTITY_SCALE), cy - Math.round(10 * ENTITY_SCALE), boss.w * 0.08, cx, cy, boss.w * 0.45);
      bodyGrad.addColorStop(0, '#FFF3E0');
      bodyGrad.addColorStop(0.45, COL.bossH1N2);
      bodyGrad.addColorStop(0.8, 'rgba(255,183,77,0.6)');
      bodyGrad.addColorStop(1, 'rgba(251,140,0,0.5)');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath(); ctx.arc(cx, cy, boss.w * 0.45, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,204,128,0.3)';
      ctx.lineWidth = Math.round(1.5 * ENTITY_SCALE); ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const angle = (Math.PI * 2 / 8) * i + tAnim * 0.5 + Math.sin(i * 1.7) * 0.1;
        const spikeLen = boss.w * (0.2 + Math.sin(i * 2.5) * 0.05);
        const sx = cx + Math.cos(angle) * boss.w * 0.45, sy = cy + Math.sin(angle) * boss.w * 0.45;
        const ex = cx + Math.cos(angle) * (boss.w * 0.45 + spikeLen), ey = cy + Math.sin(angle) * (boss.w * 0.45 + spikeLen);
        ctx.strokeStyle = COL.bossH1N2; ctx.lineWidth = Math.round(2 * ENTITY_SCALE); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(sx, sy);
        const cpx = sx + Math.cos(angle + 0.3) * spikeLen * 0.5, cpy = sy + Math.sin(angle + 0.3) * spikeLen * 0.5;
        ctx.quadraticCurveTo(cpx, cpy, ex, ey); ctx.stroke();
        ctx.fillStyle = '#FFF3E0'; ctx.beginPath(); ctx.arc(ex, ey, Math.round(3.5 * ENTITY_SCALE), 0, Math.PI * 2); ctx.fill();
      }
    } else if (boss.type === 'H5N6') {
      // 外层柔软光晕 (deep orange glow)
      const glowGrad2 = ctx.createRadialGradient(cx, cy, boss.w * 0.25, cx, cy, boss.w * 0.75);
      glowGrad2.addColorStop(0, 'rgba(255,138,101,0.15)');
      glowGrad2.addColorStop(0.5, 'rgba(255,138,101,0.06)');
      glowGrad2.addColorStop(1, 'rgba(255,138,101,0)');
      ctx.fillStyle = glowGrad2; ctx.beginPath(); ctx.arc(cx, cy, boss.w * 0.75, 0, Math.PI * 2); ctx.fill();
      const outerGrad = ctx.createRadialGradient(cx - Math.round(8 * ENTITY_SCALE), cy - Math.round(8 * ENTITY_SCALE), boss.w * 0.08, cx, cy, boss.w * 0.5);
      outerGrad.addColorStop(0, '#FBE9E7');
      outerGrad.addColorStop(0.45, COL.bossH5N6);
      outerGrad.addColorStop(0.8, 'rgba(244,67,54,0.6)');
      outerGrad.addColorStop(1, 'rgba(198,40,40,0.5)');
      ctx.fillStyle = outerGrad; ctx.beginPath(); ctx.arc(cx, cy, boss.w * 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,138,101,0.4)'; ctx.beginPath(); ctx.arc(cx, cy, boss.w * 0.42, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,138,101,0.4)'; ctx.lineWidth = Math.round(1.5 * ENTITY_SCALE); ctx.stroke();
      const flicker = 0.5 + Math.sin(tAnim * 3) * 0.25 + Math.sin(tAnim * 7) * 0.15;
      const coreGrad2 = ctx.createRadialGradient(cx, cy, 0, cx, cy, boss.w * 0.2);
      coreGrad2.addColorStop(0, `rgba(255,233,230,${flicker})`);
      coreGrad2.addColorStop(0.5, `rgba(255,138,101,${flicker * 0.7})`);
      coreGrad2.addColorStop(1, 'rgba(198,40,40,0.4)');
      ctx.fillStyle = coreGrad2; ctx.beginPath(); ctx.arc(cx, cy, boss.w * 0.2, 0, Math.PI * 2); ctx.fill();
    } else if (boss.type === 'H7N9') {
      // 外层柔软光晕 (pink glow) + 隐身(alpha) 直至 HP ≤ 0.6
      ctx.save();
      if (boss.type === 'H7N9' && !boss._stealthRevealed) ctx.globalAlpha = Math.max(0.22, Math.min(ctx.globalAlpha, 0.55)); // E1.3 Boss 可见性：H7N9 隐身保留可见下限 0.22（绝不完全透明），淡出上限 0.55；玩家始终能看到轮廓/预警
      const glowGrad3 = ctx.createRadialGradient(cx, cy, boss.w * 0.25, cx, cy, boss.w * 0.7);
      glowGrad3.addColorStop(0, 'rgba(240,98,146,0.12)');
      glowGrad3.addColorStop(1, 'rgba(240,98,146,0)');
      ctx.fillStyle = glowGrad3; ctx.beginPath(); ctx.arc(cx, cy, boss.w * 0.7, 0, Math.PI * 2); ctx.fill();
      const bodyGrad3 = ctx.createRadialGradient(cx - Math.round(8 * ENTITY_SCALE), cy - Math.round(8 * ENTITY_SCALE), boss.w * 0.08, cx, cy, boss.w * 0.45);
      bodyGrad3.addColorStop(0, '#FCE4EC');
      bodyGrad3.addColorStop(0.45, COL.bossH7N9);
      bodyGrad3.addColorStop(0.8, 'rgba(240,98,146,0.6)');
      bodyGrad3.addColorStop(1, 'rgba(194,24,91,0.5)');
      ctx.fillStyle = bodyGrad3; ctx.beginPath(); ctx.arc(cx, cy, boss.w * 0.45, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(240,98,146,0.3)'; ctx.lineWidth = Math.round(1.5 * ENTITY_SCALE); ctx.stroke();
      for (let i = 0; i < 10; i++) {
        const angle = (Math.PI * 2 / 10) * i + tAnim * 0.4;
        const spikeLen = boss.w * (0.18 + Math.sin(i * 2.1) * 0.05);
        const sx = cx + Math.cos(angle) * boss.w * 0.45, sy = cy + Math.sin(angle) * boss.w * 0.45;
        const ex = cx + Math.cos(angle) * (boss.w * 0.45 + spikeLen), ey = cy + Math.sin(angle) * (boss.w * 0.45 + spikeLen);
        ctx.strokeStyle = COL.bossH7N9; ctx.lineWidth = Math.round(1.5 * ENTITY_SCALE); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.fillStyle = '#FCE4EC'; ctx.beginPath(); ctx.arc(ex, ey, Math.round(2.5 * ENTITY_SCALE), 0, Math.PI * 2); ctx.fill();
      }
      // E1 修复（主理人收尾, Task E1.3）：隐身期间始终给玩家「定位提示」—— 脉动描边环 + 「⚠隐身」标签，避免完全找不到 Boss
      if (!boss._stealthRevealed) {
        ctx.save();
        ctx.globalAlpha = 1;
        const pulse = 0.5 + Math.sin(tAnim * 4) * 0.5;
        ctx.strokeStyle = `rgba(255,128,171,${0.45 + pulse * 0.4})`;
        ctx.lineWidth = Math.round(3 * ENTITY_SCALE);
        ctx.beginPath(); ctx.arc(cx, cy, boss.w * 0.58, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#FF80AB';
        ctx.font = TEXT_STYLE.boldFont(FS.caption());
        ctx.textAlign = 'center';
        ctx.fillText(t('ui.boss.stealth'), boss.x + boss.w / 2, boss.y - Math.round(8 * UI_SCALE));
        ctx.textAlign = 'start';
        ctx.restore();
      }
      ctx.restore();
    }
  });

  // 出场闪烁 (柔和金色)
  if (bossFlashTimer > 0) {
    const alpha = (bossFlashTimer / 30) * 0.25;
    ctx.fillStyle = `rgba(255,248,240,${alpha})`;
    ctx.fillRect(0, 0, W, H);
  }
  // 攻击预警脉冲 (柔和红)
  if (bossWarnFlash > 0) {
    const pulse = Math.sin(bossWarnFlash * 0.5) * 0.5 + 0.5;
    ctx.fillStyle = `rgba(229,115,115,${0.1 + pulse * 0.1})`;
    ctx.beginPath();
    ctx.arc(boss.x + boss.w/2, boss.y + boss.h/2, boss.w/2 + 15, 0, Math.PI*2);
    ctx.fill();
  }

  // iGEM Layout Strategy: H3N2 form indicator — shows current antigenic drift state above boss
  if (boss.type === 'H3N2' && boss._form) {
    const formNames = { rapid: '速射', spiral: '螺旋', split: '裂弹' };
    const formColors = { rapid: '#FF8A65', spiral: '#FFD54F', split: '#EF5350' };
    const label = formNames[boss._form] || boss._form;
    ctx.font = TEXT_STYLE.boldFont(FS.caption());
    ctx.fillStyle = formColors[boss._form] || '#FFF';
    ctx.textAlign = 'center';
    ctx.fillText(label, boss.x + boss.w / 2, boss.y - Math.round(10 * UI_SCALE));
    ctx.textAlign = 'start';
  }

  // v450: Show current move name above boss
  if (boss._currentMove && boss._moveRestTimer > 0) {
    ctx.font = TEXT_STYLE.boldFont(FS.caption());
    ctx.fillStyle = '#FFD54F';
    ctx.textAlign = 'center';
    ctx.fillText(boss._currentMove.name, boss.x + boss.w / 2, boss.y - Math.round(10 * UI_SCALE));
    ctx.textAlign = 'start';
  }

  // iGEM Layout Strategy: H5N1 charging indicator — pulsing red ring and t('ui.boss.organ') label
  if (boss.type === 'H5N1' && boss._charging) {
    // Pulsing red ring
    const chargeAlpha = boss._chargeAlpha || 0.5;
    ctx.strokeStyle = `rgba(229,57,53,${0.3 + chargeAlpha * 0.5})`;
    ctx.lineWidth = Math.round(4 * ENTITY_SCALE);
    ctx.beginPath();
    const ringR = boss.w * 0.55 + Math.sin(gameTime * 0.133) * Math.round(8 * ENTITY_SCALE);
    ctx.arc(boss.x + boss.w / 2, boss.y + boss.h / 2, ringR, 0, Math.PI * 2);
    ctx.stroke();

    // t('ui.boss.organ') text
    ctx.font = TEXT_STYLE.boldFont(FS.caption());
    ctx.fillStyle = `rgba(229,57,53,${0.6 + chargeAlpha * 0.4})`;
    ctx.textAlign = 'center';
    ctx.fillText(t('ui.boss.organ'), boss.x + boss.w / 2, boss.y - Math.round(25 * UI_SCALE));
    ctx.textAlign = 'start';
  }

  // ==== P2: Boss技能预警与虚弱标记 ====
  // v420: 技能预警 "!" 标记 + 红色收缩环
  if (boss._warningActive) {
    const warnAlpha = 0.7 + Math.sin(gameTime * 0.3) * 0.3;
    const warnProgress = 1 - (boss._warningTimer / 120); // 0→1 over 2s
    // 红色收缩环 (120→30px)
    const ringRadius = 120 - warnProgress * 90;
    const ringAlpha = 0.6 + warnProgress * 0.4;
    // iGEM Perf: Manual globalAlpha save/restore instead of ctx.save/restore
    const _ga = ctx.globalAlpha;
    ctx.globalAlpha = ringAlpha;
    ctx.strokeStyle = '#FF5252';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(boss.x + boss.w / 2, boss.y + boss.h / 2, ringRadius, 0, Math.PI * 2);
    ctx.stroke();
    // 暗红警告圆脉冲
    const pulse = 0.3 + Math.sin(gameTime * 0.5) * 0.2;
    ctx.fillStyle = `rgba(255, 50, 50, ${pulse})`;
    ctx.beginPath();
    ctx.arc(boss.x + boss.w / 2, boss.y + boss.h / 2, boss.w * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = _ga;
    // "!" 标记
    ctx.globalAlpha = warnAlpha;
    ctx.fillStyle = '#FF5252';
    ctx.font = `bold ${Math.round(40 * ENTITY_SCALE)}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('!', boss.x + boss.w / 2, boss.y - 15);
    ctx.globalAlpha = _ga;
  }
  // v420: 虚弱期标记 + 绿色光晕 + 绿色闪烁
  if (boss._weaknessActive) {
    const cx = boss.x + boss.w / 2, cy = boss.y + boss.h / 2;
    // v420: Boss身体绿色闪烁 (0.3s周期, 18帧切换)
    const flickerOn = Math.floor(gameTime / 18) % 2 === 0;
    if (flickerOn) {
      // iGEM Perf: Manual globalAlpha save/restore
      const _ga2 = ctx.globalAlpha;
      ctx.globalAlpha = 0.15;
      ctx.fillStyle = '#66BB6A';
      ctx.beginPath();
      ctx.arc(cx, cy, boss.w * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = _ga2;
    }
    // 绿色光环在boss下方
    const _ga3 = ctx.globalAlpha;
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = 'rgba(76, 175, 80, 0.3)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + boss.h * 0.4, boss.w * 0.5, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = _ga3;
    // 绿色光点下落
    const _ga4 = ctx.globalAlpha;
    for (let d = 0; d < 5; d++) {
      const dotAngle = (gameTime * 0.05 + d * 1.2) % (Math.PI * 2);
      const dotR = boss.w * 0.6;
      const dx = cx + Math.cos(dotAngle) * dotR;
      const dy = cy + Math.sin(dotAngle) * dotR;
      ctx.globalAlpha = 0.3 + Math.sin(gameTime * 0.1 + d) * 0.2;
      ctx.fillStyle = '#4CAF50';
      ctx.beginPath();
      ctx.arc(dx, dy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = _ga4;
    // 虚弱标记
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = '#FFD54F';
    ctx.font = `${Math.round(16 * UI_SCALE)}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(t('ui.boss.weak'), boss.x + boss.w / 2, boss.y - 30);
    ctx.globalAlpha = _ga4;
  }

  // v482: 主 Boss 包膜环 — 对应抗体颜色（主 Boss 均为 R_HA），让玩家一眼知道该切什么受体
  const bossRecId = boss.familyTag || (typeof getReceptorForBossType === 'function' ? getReceptorForBossType(boss.type) : null) || 'R_HA';
  const bossRingColor = getReceptorColor(bossRecId);
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = bossRingColor;
  ctx.shadowColor = bossRingColor;
  ctx.shadowBlur = Math.round(12 * UI_SCALE);
  ctx.lineWidth = Math.max(2, Math.round(3 * ENTITY_SCALE));
  ctx.beginPath();
  ctx.arc(cx, cy, boss.w * 0.58, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = Math.max(1, Math.round(2 * ENTITY_SCALE));
  ctx.beginPath();
  ctx.arc(cx, cy, boss.w * 0.72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.restore();

  // v481: 主 Boss 头顶受体色标已移除 —— 名称条/血条之外不再叠加受体标签（避免 clutter，与精英表现一致）
}

// v463: 次级 Boss 渲染（临时将全局 boss 指向次级实体，复用主渲染逻辑）
function drawBossSecondary() {
  if (!bossSecondary || !(bossSecondary.alive || bossSecondary._deathAnim > 0)) return; // v489 B2.4：退场演出期仍绘制
  const _saved = boss;
  boss = bossSecondary;
  drawBoss();
  boss = _saved;
}

function updateBossSpores() {
  bossSpores = updateSporeArray(bossSpores, boss);
  bossSecondarySpores = updateSporeArray(bossSecondarySpores, bossSecondary);
  miniBossSpores = updateSporeArray(miniBossSpores, miniBoss); // pace-boss-ending v1.1 §2.3：Mini-Boss 弹幕复用相同碰撞/泄漏逻辑
  enemySpores = updateSporeArray(enemySpores, null); // pace-boss-ending v1.1 §3.3：侵染/减速弹
  // v477: Boss 威胁指标 —— 同一时刻主/副 Boss 在屏孢子总体载量（数量 + 伤害），用于评估 Boss 威胁
  let _btCount = 0, _btDmg = 0;
  const _tally = (arr) => { for (const s of (arr || [])) { if (!s.alive) continue; _btCount++; _btDmg += (s._viralLoad != null ? s._viralLoad : (1 + s.hp * 0.25)); } };
  _tally(bossSpores); _tally(bossSecondarySpores);
  bossThreat.count = _btCount;
  bossThreat.damage = Math.round(_btDmg * 10) / 10;
}

// v477: 读取 Boss 威胁指标（数量 + 总体载量伤害）
function getBossThreat() { return bossThreat; }

// v463: 抽取孢子更新（主/次级 Boss 共用），ownerBoss 用于螺旋中心跟随
function updateSporeArray(spores, ownerBoss) {
  spores = spores || []; // 防冻屏：兜底空数组，避免 "spores is not iterable"
  for (const s of spores) {
    if (!s.alive) continue;

    if (s.spiral) {
      // 螺旋运动：环绕中心点旋转下降
      s.spiralAngle += s.spiralSpeed;
      s.spiralRadius += 0.05; // 缓慢扩大螺旋半径
      s.x = s.spiralCenterX + Math.cos(s.spiralAngle) * s.spiralRadius - Math.round(10 * ENTITY_SCALE);
      s.y += s.baseSpeedY;
      // 更新螺旋中心跟随 Boss（如果 Boss 还在）
      if (ownerBoss && ownerBoss.alive) {
        s.spiralCenterX = ownerBoss.x + ownerBoss.w / 2;
      }
    } else if (s.tracking) {
      // 追踪弹：持续微调方向朝向玩家
      const cx = s.x + s.w / 2;
      const cy = s.y + s.h / 2;
      const dx = (player.x + player.w / 2) - cx;
      const dy = (player.y + player.h / 2) - cy;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const speed = 0.8;
      const targetAngle = Math.atan2(dy, dx);
      const currentAngle = Math.atan2(s.vy, s.vx);
      // 平滑转向
      let newAngle = currentAngle + (targetAngle - currentAngle) * 0.05;
      s.vx = Math.cos(newAngle) * speed;
      s.vy = Math.sin(newAngle) * speed;
      s.x += s.vx;
      s.y += s.vy;
    } else {
      // 普通弹道
      s.x += s.vx;
      s.y += s.vy;
    }

    // iGEM Layout Strategy: H5N1 tracking spores — home in on player position
    if (s._tracking && s.alive) {
      const dx = player.x + player.w / 2 - s.x;
      const dy = player.y + player.h / 2 - s.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > 0) {
        s.vx += (dx / dist) * 0.05;
        s.vy += (dy / dist) * 0.05;
      }
    }

    // 环形扩散回收
    if (s.ringData) {
      const dx = s.x - s.ringData.originX;
      const dy = s.y - s.ringData.originY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (s.ringData.expanding && dist >= s.ringData.maxR) {
        s.ringData.expanding = false;
        s.vx = -s.vx;
        s.vy = -s.vy;
      }
      if (!s.ringData.expanding && dist < 10) {
        s.alive = false;
      }
    }

    // iGEM Layout Strategy: Player-bossSpore collision — organ strike blocks ATP, ignoreReduction skips gene defense
    if (isColliding(s, player)) {
      s.alive = false;
      // v463.BOSS-REWORK (B9 decoy): 诱饵期间玩家无敌，Boss 孢子被诱饵吸收（不叠加 viralLoad）
      if (decoyTimer > 0) continue;
      let vl = s._viralLoad || (1 + s.hp * 0.25);
      // Skip gene-based viral load reduction for _ignoreReduction spores
      if (!s._ignoreReduction) {
        if (GeneRegistry.isActive('D3')) vl *= (GeneRegistry.getLevel('D3') === 2 ? 0.35 : 0.5);
      }
      viralLoad += vl * getDifficultyMultipliers().viralLoadMult;
      // Organ Strike: massive viral load + ATP block
      if (s._organStrike) {
        player._atpBlocked = 180; // 3 seconds no ATP regen
      }
      if (!player.invincible) {
        player.invincible = true;
        player.invincibleTimer = getInvincibilityFrames();
        killStreak = 0; // pace-boss-ending v1.1 §3.4：受击清零连杀
      }
      // pace-boss-ending v1.1 §3.3：侵染/减速弹命中玩家 → 短时减速 + VL 微升（VL 已含在 s._viralLoad）
      if (s.slow && player) {
        player._infectSlow = Math.max(player._infectSlow || 0, 90); // 1.5s 减速
      }
      if (viralLoad >= getViralLoadMax()) {
        if (gameState === 'playing') {
          deathCause = 'boss_kill';
          setGameState('gameover');
          onGameOver();
          gameEndStats();
          AudioEngine.playGameOver();
          if (worldTime > bestTime) bestTime = worldTime;
          pushBossBattleLog('death', 'boss_kill', boss);
        }
        // iGEM Perf + 防崩溃：返回原地压缩后的数组，而非 undefined。
        // 原 return; 会使 bossSpores = undefined，下帧 drawSporeArray/updateSporeArray 报
        // "spores is not iterable" 并（在无 rAF try/catch 兜底时）冻屏。
        return compactAlive(spores);
      }
    }

    // 到达人群线
    if (s.y + s.h >= crowdLineY) {
      s.alive = false;
      // v463.BOSS-REWORK (B4+B10): 泄漏载量公式重构（hp 系数 0.25→0.12 + D3 减漏生效）+ 培养皿清洗期间跳过累积
      if (cultureWashTimer <= 0) {
        viralLoad += (1 + s.hp * 0.12) * (GeneRegistry.isActive('D3') ? (GeneRegistry.getLevel('D3') === 2 ? 0.35 : 0.5) : 1) * getDifficultyMultipliers().viralLoadMult;
      }
      if (viralLoad >= getViralLoadMax()) {
        if (gameState === 'playing') {
          deathCause = 'crowd_breach';
          setGameState('gameover');
          onGameOver();
          gameEndStats();
          AudioEngine.playGameOver();
          if (worldTime > bestTime) bestTime = worldTime;
          pushBossBattleLog('death', 'crowd_breach', boss);
        }
      }
    }

    // 超出屏幕边界
    if (s.y > H + 50 || s.x < -50 || s.x > W + 50) {
      s.alive = false;
    }
  }
  spores = compactAlive(spores);
  // iGEM Perf: Boss 孢子硬上限（安全网）—— 超额时移除最旧孢子
  if (spores.length > BOSS_SPORE_CAP) spores.splice(0, spores.length - BOSS_SPORE_CAP);
  return spores;
}


function drawBossSpores() {
  drawSporeArray(bossSpores);
  drawSporeArray(bossSecondarySpores);
}

function drawSporeArray(spores) {
  spores = spores || []; // 防冻屏：兜底空数组，避免 "spores is not iterable"
  for (const s of spores) {
    if (!s.alive) continue;
    // iGEM Perf: Removed unnecessary ctx.save/restore — no transforms applied
    // iGEM Layout Strategy: Sprite-priority — use hand-drawn boss spore texture,
    // fall back to healing-style soft orange circle with gentle spikes.
    const cx = s.x + s.w / 2;
    const cy = s.y + s.h / 2;
    drawPixelEntity(ctx, 'boss_spore', cx, cy, s.w, s.h, () => {
      const radius = s.w / 2;
      const isInfect = s.slow || s._infect; // pace-boss-ending §3.3：侵染弹配色（紫绿）
      ctx.save();
      ctx.translate(cx, cy);

      // 柔软内核 (warm dark, not pure black)
      ctx.fillStyle = cachedGrad('bossSporeCore', 0, 0, 0, radius * 0.5,
        [[0, 'rgba(62,39,35,0.6)'], [1, 'rgba(62,39,35,0.2)']]);
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();

      // 外层（侵染弹=紫绿，普通=橙）
      ctx.fillStyle = isInfect
        ? cachedGrad('infectSporeOuter', 0, 0, radius * 0.35, radius,
            [[0, 'rgba(186,104,200,0.5)'], [1, 'rgba(129,199,132,0.7)']])
        : cachedGrad('bossSporeOuter', 0, 0, radius * 0.35, radius,
            [[0, 'rgba(255,183,77,0.5)'], [1, 'rgba(255,152,0,0.7)']]);
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // 细线描边
      ctx.strokeStyle = isInfect ? 'rgba(206,147,216,0.5)' : 'rgba(255,183,77,0.3)';
      ctx.lineWidth = Math.round(1 * ENTITY_SCALE);
      ctx.stroke();

      // 柔软表面突起 (6个, 不对称)
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 / 6) * i + gameTime * 0.02 + Math.sin(i * 1.3) * 0.1;
        const px = cx + Math.cos(a) * (radius + Math.round(2 * ENTITY_SCALE));
        const py = cy + Math.sin(a) * (radius + Math.round(2 * ENTITY_SCALE));
        ctx.fillStyle = 'rgba(255,224,178,0.7)';
        ctx.beginPath();
        ctx.arc(px, py, Math.round(2 * ENTITY_SCALE), 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // HP 条 (柔和风格)
    const barW = Math.round(16 * ENTITY_SCALE);
    const barH = Math.round(3 * ENTITY_SCALE);
    const barX = s.x + Math.round(2 * ENTITY_SCALE);
    const barY = s.y - Math.round(6 * ENTITY_SCALE);
    ctx.fillStyle = 'rgba(62,39,35,0.3)';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, barH, Math.round(1.5 * ENTITY_SCALE));
    ctx.fill();
    const hpRatio = s.hp / s.maxHp;
    const barColor = hpRatio > 0.5 ? 'rgba(255,183,77,0.8)' : 'rgba(229,115,115,0.8)';
    ctx.fillStyle = barColor;
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW * hpRatio, barH, Math.round(1.5 * ENTITY_SCALE));
    ctx.fill();
  }
}
