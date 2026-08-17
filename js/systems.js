// ============================================================
// systems.js — Game systems
// ============================================================

function onKill() {
  comboCount++;
  comboTimer = 60;
  lastKillTime = gameTime;
  maxCombo = Math.max(maxCombo, comboCount);
}


function getComboMultiplier() {
  if (comboCount >= 30) return 1.5;
  if (comboCount >= 20) return 1.3;
  if (comboCount >= 10) return 1.2;
  if (comboCount >= 5) return 1.1;
  return 1.0;
}


function updateCombo() {
  if (comboTimer > 0) {
    comboTimer--;
    if (comboTimer <= 0) {
      if (comboCount >= 5) {
        comboBreakTimer = 40;
      }
      comboCount = 0;
    }
  }
  if (comboBreakTimer > 0) comboBreakTimer--;
}


function drawCombo() {
  if (comboCount >= 5) {
    const pulse = 1 + Math.sin(gameTime / 12) * 0.1;
    let color;
    if (comboCount >= 30) color = '#E57373';
    else if (comboCount >= 20) color = '#FFA726';
    else if (comboCount >= 10) color = '#D4A84B';
    else color = '#F5F0E8';

    // v420: 连击阈值边缘光晕 - 刚达到阈值时触发
    if (!window._comboLastCount) window._comboLastCount = 0;
    if (comboCount >= 10 && window._comboLastCount < 10 && comboCount < 20) {
      // v440: 闪屏已移除，保留星形粒子
      // 星形粒子爆发
      for (let i = 0; i < 8; i++) {
        const p = killParticlesPool.acquire();
        if (p) {
          const angle = (Math.PI * 2 / 8) * i;
          p.x = W / 2; p.y = H / 2;
          p.vx = Math.cos(angle) * 3;
          p.vy = Math.sin(angle) * 3;
          p.life = 113; p.maxLife = 113; // v440: extended
          p.size = 4 + Math.random() * 3;
          p.color = '#4CAF50';
          p.type = 'star';
          p.rot = 0; p.rotSpeed = (Math.random() - 0.5) * 0.1;
          p.alive = true;
          activeParticleCount++;
        }
      }
    } else if (comboCount >= 20 && window._comboLastCount < 20 && comboCount < 30) {
      // v440: 闪屏已移除
      for (let i = 0; i < 12; i++) {
        const p = killParticlesPool.acquire();
        if (p) {
          const angle = (Math.PI * 2 / 12) * i;
          p.x = W / 2; p.y = H / 2;
          p.vx = Math.cos(angle) * 3;
          p.vy = Math.sin(angle) * 3;
          p.life = 113; p.maxLife = 113; // v440: extended
          p.size = 4 + Math.random() * 3;
          p.color = '#42A5F5';
          p.type = 'star';
          p.rot = 0; p.rotSpeed = (Math.random() - 0.5) * 0.1;
          p.alive = true;
          activeParticleCount++;
        }
      }
    } else if (comboCount >= 30 && window._comboLastCount < 30) {
      // v440: 闪屏已移除
      for (let i = 0; i < 16; i++) {
        const p = killParticlesPool.acquire();
        if (p) {
          const angle = (Math.PI * 2 / 16) * i;
          p.x = W / 2; p.y = H / 2;
          p.vx = Math.cos(angle) * 3;
          p.vy = Math.sin(angle) * 3;
          p.life = 113; p.maxLife = 113; // v440: extended
          p.size = 4 + Math.random() * 3;
          p.color = '#FFD700';
          p.type = 'star';
          p.rot = 0; p.rotSpeed = (Math.random() - 0.5) * 0.1;
          p.alive = true;
          activeParticleCount++;
        }
      }
    }
    window._comboLastCount = comboCount;
    
    ctx.save();
    const cx = W - LAYOUT.sidePad - Math.round(30 * UI_SCALE);
    const cy = LAYOUT.gameplayTop + Math.round(200 * UI_SCALE);
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);
    ctx.shadowColor = color;
    ctx.shadowBlur = Math.round(10 * UI_SCALE);
    ctx.fillStyle = color;
    ctx.font = `bold ${Math.round(60 * UI_SCALE)}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(comboCount, 0, 0);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = `${FS.hudSmall()}px ${TYPO.fontFamily}`;
    ctx.fillText('COMBO', 0, Math.round(56 * UI_SCALE));
    ctx.shadowBlur = 0;
    ctx.restore();
  }
  
  // v420: 连击中断效果
  if (comboBreakTimer > 0) {
    const alpha = Math.min(1, comboBreakTimer / 20);
    // v440: 灰色闪帧已移除
    // 数字碎片
    if (comboBreakTimer === 40) {
      // 仅在中断开始时触发
      for (let i = 0; i < 5; i++) {
        const p = killParticlesPool.acquire();
        if (p) {
          const angle = (Math.PI * 2 / 5) * i + Math.random() * 0.3;
          p.x = W / 2; p.y = LAYOUT.gameplayTop + 100;
          p.vx = Math.cos(angle) * 2;
          p.vy = Math.sin(angle) * 2 - 2;
          p.life = 25; p.maxLife = 25;
          p.size = 3 + Math.random() * 2;
          p.color = 'rgba(255, 82, 82, 0.8)';
          p.type = 'glassShard';
          p.rot = Math.random() * Math.PI * 2;
          p.rotSpeed = (Math.random() - 0.5) * 0.3;
          p.alive = true;
          activeParticleCount++;
        }
      }
    }
    ctx.fillStyle = `rgba(255, 82, 82, ${alpha})`;
    ctx.font = `bold ${FS.header(30)}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.fillText('BREAK', W / 2, LAYOUT.gameplayTop + Math.round(100 * UI_SCALE));
  }
}

// ---- 波次入场动画 ----

function triggerWaveTransition(text) {
  waveTransition = { active: true, text, scale: 0.1, alpha: 1, timer: 300 }; // v451: per-frame timer, 5s regardless of gameSpeed
  // v420: 生成300个聚集粒子 — 从四角向中心加速运动
  waveTransitionParticles = [];
  const corners = [
    { x: 0, y: 0 },
    { x: W, y: 0 },
    { x: 0, y: H },
    { x: W, y: H },
  ];
  const cx = W / 2, cy = H / 2;
  for (let i = 0; i < 300; i++) {
    const corner = corners[i % 4];
    const angle = Math.atan2(cy - corner.y, cx - corner.x) + (Math.random() - 0.5) * 0.5;
    const startX = corner.x + (Math.random() - 0.5) * 60;
    const startY = corner.y + (Math.random() - 0.5) * 60;
    const p = effectsPool.acquire();
    if (p) {
      p.x = startX; p.y = startY;
      p.vx = Math.cos(angle) * (1 + Math.random() * 2);
      p.vy = Math.sin(angle) * (1 + Math.random() * 2);
      p.ax = Math.cos(angle) * 0.08; // 加速
      p.ay = Math.sin(angle) * 0.08;
      p.size = Math.round((2 + Math.random() * 3) * ENTITY_SCALE);
      p.life = 60; p.maxLife = 60;
      p.color = COL.accent;
      p.type = 'spark';
      p.alpha = 0.8;
      p.alive = true;
      p.rot = 0; p.rotSpeed = 0;
      p.gravity = 0;
      p.targetX = 0; p.targetY = 0; p.t = 0;
      activeParticleCount++;
      if (waveTransitionParticles.length >= PARTICLE_LIMITS.waveTransitionParticles) break;
      waveTransitionParticles.push(p);
    }
  }
}


function triggerBossWarning() {
  bossWarning = { active: true, timer: 120 };
}


function updateWaveTransition() {
  if (waveTransition.active) {
    waveTransition.timer--;
    // v451: 文字缩放 0→1.2→1 over 0.5s (30 frames), then hold
    const elapsed = 300 - waveTransition.timer;
    if (elapsed <= 15) {
      waveTransition.scale = (elapsed / 15) * 1.2; // 0→1.2
    } else if (elapsed <= 30) {
      waveTransition.scale = 1.2 - ((elapsed - 15) / 15) * 0.2; // 1.2→1
    } else {
      waveTransition.scale = 1;
    }
    waveTransition.alpha = Math.min(1, waveTransition.timer / 120); // v451: last 2s fade (per-frame timer)
    if (waveTransition.timer <= 0) {
      waveTransition.active = false;
      waveTransitionParticles = [];
    }
  }
  if (bossWarning.active) {
    bossWarning.timer--;
    if (bossWarning.timer <= 0) bossWarning.active = false;
  }
}


function drawWaveTransition() {
  if (waveTransition.active) {
    // v420: 绘制从四角聚集的粒子
    // iGEM Perf: Manual property save/restore instead of ctx.save/restore
    const _ga = ctx.globalAlpha;
    for (const p of waveTransitionParticles) {
      if (p.life <= 0) continue;
      const alpha = p.alpha * (p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = Math.round(3 * UI_SCALE);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = _ga;

    // v420: 文字爆炸 — 金色描边+发光, scale 0→1.2→1
    // iGEM Perf: Manual property save/restore
    const _fs = ctx.fillStyle;
    const _ss = ctx.strokeStyle;
    const _lw = ctx.lineWidth;
    const _sc = ctx.shadowColor;
    const _sb = ctx.shadowBlur;
    const _ta = ctx.textAlign;
    const _tb = ctx.textBaseline;
    const _fn = ctx.font;
    ctx.globalAlpha = waveTransition.alpha;
    const fontSize = Math.round(80 * UI_SCALE * waveTransition.scale);
    ctx.font = `bold ${fontSize}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // 金色描边
    ctx.strokeStyle = COL.gold;
    ctx.lineWidth = Math.round(4 * UI_SCALE);
    ctx.shadowColor = COL.gold;
    ctx.shadowBlur = Math.round(40 * UI_SCALE);
    ctx.strokeText(waveTransition.text, W / 2, H / 2);
    // 填充
    ctx.fillStyle = COL.accent;
    ctx.fillText(waveTransition.text, W / 2, H / 2);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = _ga;
    ctx.fillStyle = _fs;
    ctx.strokeStyle = _ss;
    ctx.lineWidth = _lw;
    ctx.shadowColor = _sc;
    ctx.font = _fn;
    ctx.textAlign = _ta;
    ctx.textBaseline = _tb;
  }
  
  if (bossWarning.active) {
    const pulse = Math.sin(gameTime / 6) * 0.5 + 0.5;
    ctx.strokeStyle = `rgba(255, 0, 0, ${0.3 + pulse * 0.3})`;
    ctx.lineWidth = Math.round(8 * UI_SCALE);
    ctx.strokeRect(0, 0, W, H);
    ctx.fillStyle = `rgba(255, 50, 50, ${0.7 + pulse * 0.3})`;
    ctx.font = `bold ${FS.title()}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.fillText('WARNING: BOSS INCOMING', W / 2, H * 0.35);
  }
}

// ---- 难度系统 ----

function loadDifficulty() {
  const saved = localStorage.getItem('yeastDifficulty');
  if (saved && ['easy', 'normal', 'hard'].includes(saved)) {
    difficulty = saved;
  }
}


// v477: 新手指引开关 —— 仅 简单/普通 启用；硬核=纯挑战模式，默认关闭一切教学引导
function isTutorialEnabled() {
  return typeof difficulty === 'undefined' || difficulty !== 'hard';
}

var _diffMulCache = null;
var _diffMulKey = '';
function getDifficultyMultipliers() {
  const _key = (typeof difficulty !== 'undefined' ? difficulty : '') + '|' + (typeof waveNumber === 'number' ? waveNumber : -1);
  if (_diffMulCache && _diffMulKey === _key) return _diffMulCache; // P0 perf: 难度+波次不变时复用，消除碰撞热路径每命中对象分配
  let result;
  // iGEM Layout Strategy: 三种难度拉大区分度，easy降低50%压力，hard增加50%挑战
  switch (difficulty) {
    case 'easy':
      result = {
        hp: 0.45,           // baby: -55%           // 病毒血量-40%（§6.2）
        speed: 0.6,         // baby: -40%         // 病毒速度降低30%
        interval: 2.2,      // baby: spawn interval +120%      // 生成间隔延长70%（§6.2）
        bossSporeCount: 0.4, // baby: boss spores -60% // Boss弹幕数量-45%（§6.2，A4 接线后生效）
        bossAttackInterval: 1.8, // baby: boss attack interval +80% // Boss攻击间隔延长60%（§6.2，A4 接线后生效）
        bossSporeSpeed: 0.65,    // baby: boss spore speed -35%    // Boss孢子速度降低25%
        atpGain: 1.5,       // baby: ATP +50%       // ATP获取+30%
        viralLoadMult: 0.5, // baby: virus viral-load -50%
        mismatchMul: 0.55,  // baby: 错误抗体仍保留 55% 伤害（宽容，降低切受体门槛）
        viralLoadCapMod: 1.4,   // baby: signal cap +40%   // 信号上限+20%（§6.2，A6 新增）
        invincibleFrameMod: 2.0, // baby: i-frames +100% // 受击无敌时间+50%（§6.2，A6 新增）
        rewardCount: 4,         // 阶段奖励选项数（§6.2，A7 新增）
      };
      break;
    case 'hard': {
      // 硬核 Boss severity 随波次渐进（balance-optimization-plan.md §1.4-A）：
      // 首 Boss 不拉满、W20 维持满 severity，硬核纯度不损、后期曲线不变。
      // waveNumber 在 Boss 生成时即正确；此两值仅 Boss 弹幕消费（boss.js:455/714/774），
      // 非 Boss 波不参与，故不影响常规波密度。
      let _bsCount = 1.7, _bsInterval = 0.55;
      if (typeof waveNumber === 'number') {
        if (waveNumber <= 5) { _bsCount = 1.0; _bsInterval = 0.85; }
        else if (waveNumber <= 10) { _bsCount = 1.15; _bsInterval = 0.78; }
        else if (waveNumber <= 15) { _bsCount = 1.3; _bsInterval = 0.66; }
        else { _bsCount = 1.5; _bsInterval = 0.55; }
      }
      result = {
        hp: 1.8,            // hard: +90% (extreme)            // 病毒血量+60%（§6.2，红线 cap ≤1.6）
        speed: 1.3,         // hard: +70% (v484方案B: +50%→+70%)        // 病毒速度+35%（§6.2）
        interval: 0.33,     // hard: spawn interval -55%     // 生成间隔缩短45%（§6.2）
        bossSporeCount: _bsCount, // Boss弹幕数量：W5 1.15 / W10 1.30 / W15 1.50 / W20 1.60（§1.4-A 渐进）
        bossAttackInterval: _bsInterval, // Boss攻击间隔：W5 0.85 / W10 0.78 / W15 0.70 / W20 0.65（§1.4-A 渐进）
        bossSporeSpeed: 1.25,    // hard: +25% (v484方案B: +50%→+25%)    // Boss孢子速度+30%（§6.2）
        atpGain: 0.40,      // hard: ATP -25%       // ATP获取-20%
        viralLoadMult: 1.2, // hard: virus viral-load +20% (v484方案B: +60%→+20%)
        mismatchMul: 0.05,  // hard: 错误抗体仅 12% 伤害（严苛，逼切受体）
        viralLoadCapMod: 1.0,   // hard: signal cap 0% (v484方案B: -25%→0%)   // 信号上限-10%（§6.2，A6 新增）
        invincibleFrameMod: 0.50, // hard: i-frames -15% (v484方案B: -40%→-15%) // 受击无敌时间-20%（§6.2，A6 新增）
        rewardCount: 3,         // 阶段奖励选项数（§6.2，A7 新增）
      };
      break;
    }
    default:
      result = {
        hp: 1.2,
        speed: 1,
        interval: 1,
        bossSporeCount: 1,
        bossAttackInterval: 1,
        bossSporeSpeed: 1,
        atpGain: 1,
        viralLoadMult: 1,   // normal baseline = 1
        mismatchMul: 0.3,   // normal baseline = 0.3（错误抗体 30% 伤害）
        viralLoadCapMod: 1,
        invincibleFrameMod: 1,
        rewardCount: 4,
      };
  }
  _diffMulCache = result;
  _diffMulKey = _key;
  return result;
}


function getViralLoadMax() {
  // v463.BOSS-REWORK (B5): D5 重做 +60/lv2 +100 → VLmax 135→160/200
  const base = 100 * (1 - GeneRegistry.getStat('viralLoadReduction')) + (GeneRegistry.isActive('D5') ? (GeneRegistry.getLevel('D5') === 2 ? 100 : 60) : 0);
  return base * getDifficultyMultipliers().viralLoadCapMod;
}

// S4: 线粒体增殖 - ATP 上限提升

function getAtpCap() {
  // B4: 阶段奖励 营养储备 — ATP 上限提升
  return Math.round((100 + (GeneRegistry.isActive('S4') ? (GeneRegistry.getLevel('S4') === 2 ? 50 : 30) : 0)) * stageRewardMods.atpCapMul);
}


function recordContextSnapshot(type, detail) {
  contextSnapshots.push({
    type: type,
    detail: detail,
    wave: waveNumber,
    viralLoad: Math.round(viralLoad),
    items: { rapid: rapidCount, damage: damageCount, multi: multiCount, chain: chainCount, crowdShield: Math.min(1, crowdShield || 0) },
    genes: GeneRegistry._activeList.slice(),
    gameTime: gameTime
  });
  if (contextSnapshots.length > 50) contextSnapshots.shift();
}


function resetStats() {
  totalSporesFired = 0; totalSporesHit = 0; totalEquipmentCollected = 0;
  totalFermentTriggers = 0; bossesKilled = 0;
  isNewHighScore = false; isNewMaxCombo = false;
  deathCause = null;
  currentSessionBossKills = [];
  bossSpawnFrame = 0;
  // v463.BOSS-REWORK: 实验数据遥测数组清空
  bossBattleLog = [];
  geneAcquireCount = {};
  equipUsedCount = {};
  stageRewardTakenCount = 0; // B7 重置
  deathCauseCounts = {};
  peakViralLoad = 0;
  bossSpawnFiredStart = 0;
  bossSpawnHitStart = 0;
  waveResidualSpawnTimer = 0;
}


function calculateFinalScore() {
  return Math.round(glucose * (1 + waveNumber * 0.1) * (1 + maxCombo * 0.02));
}


// P1 重构：排行榜防篡改（见 REFACTOR_PLAN §5）。内置密钥仅防"随手改"，非防逆向；
// 若上云，应由 Serverless 端做校验+签名链（src/net/leaderboard.ts）。
var LEADERBOARD_KEY = 'yeast_defender_lb_2026';
function _lbHash(msg) {
  var h = 0x811c9dc5; // FNV-1a
  for (var i = 0; i < msg.length; i++) { h ^= msg.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16);
}
function _lbCanon(e) { return e.score + '|' + e.wave + '|' + e.combo + '|' + e.date; }
function _lbSign(e) { return _lbHash(_lbCanon(e) + '|' + LEADERBOARD_KEY); }

function loadHighScores() {
  try {
    var arr = JSON.parse(localStorage.getItem('yeastHighScores') || '[]');
    if (!Array.isArray(arr)) return [];
    // 升级兼容：无 sig 的旧记录保留；有 sig 但校验失败的一律丢弃（防篡改刷分）
    return arr.filter(function (e) {
      if (!e.sig) return true;
      return e.sig === _lbSign(e);
    });
  } catch(e) { return []; }
}


function saveHighScore(score, wave, combo, date) {
  const scores = loadHighScores();
  const entry = { score: score, wave: wave, combo: combo, date: date };
  entry.sig = _lbSign(entry); // 写入即签名
  scores.push(entry);
  scores.sort((a, b) => b.score - a.score);
  const top5 = scores.slice(0, 5);
  localStorage.setItem('yeastHighScores', JSON.stringify(top5));
  if (top5.length > 0 && top5[0].score === score && top5[0].wave === wave) {
    isNewHighScore = true;
  }
}


function checkNewMaxCombo() {
  const savedCombo = parseInt(localStorage.getItem('yeastMaxCombo') || '0');
  if (maxCombo > savedCombo) {
    localStorage.setItem('yeastMaxCombo', maxCombo.toString());
    isNewMaxCombo = true;
  }
}


function getHitRate() {
  if (totalSporesFired === 0) return 0;
  return Math.round((totalSporesHit / totalSporesFired) * 100);
}


const ACHIEVEMENTS = [
  { id: 'first_kill', name: t('system.achievement.first_kill.name'), desc: t('system.achievement.first_kill.desc'), category: t('system.achievement.first_boss.category'), icon: '◎', check: (ctx) => ctx.killCount >= 1 },
  { id: 'first_ferment', name: t('system.achievement.first_ferment.name'), desc: t('system.achievement.first_ferment.desc'), category: t('system.achievement.first_boss.category'), icon: '⚡', check: (ctx) => ctx.totalFermentTriggers >= 1 },
  { id: 'first_boss', name: t('system.achievement.first_boss.name'), desc: t('system.achievement.first_boss.desc'), category: t('system.achievement.first_boss.category'), icon: '☠', check: (ctx) => ctx.bossesKilled >= 1 },
  { id: 'wave15', name: t('system.achievement.wave15.name'), desc: t('system.achievement.wave15.desc'), category: t('system.achievement.wave15.category'), icon: '◈', check: (ctx) => ctx.waveNumber >= 15 },
  { id: 'wave25', name: t('system.achievement.wave25.name'), desc: t('system.achievement.wave25.desc'), category: t('system.achievement.wave15.category'), icon: '▣', check: (ctx) => ctx.waveNumber >= 25 },
  { id: 'wave35', name: t('system.achievement.wave35.name'), desc: t('system.achievement.wave35.desc'), category: t('system.achievement.wave15.category'), icon: '★', check: (ctx) => ctx.waveNumber >= 35 },
  { id: 'combo15', name: t('system.achievement.combo15.name'), desc: t('system.achievement.combo15.desc'), category: t('system.achievement.combo15.category'), icon: '◆', check: (ctx) => ctx.maxCombo >= 15 },
  { id: 'combo40', name: t('system.achievement.combo40.name'), desc: t('system.achievement.combo40.desc'), category: t('system.achievement.combo15.category'), icon: '✴', check: (ctx) => ctx.maxCombo >= 40 },
  { id: 'kills150', name: t('system.achievement.kills150.name'), desc: t('system.achievement.kills150.desc'), category: t('system.achievement.combo15.category'), icon: '⚔', check: (ctx) => ctx.killCount >= 150 },
  { id: 'kills300', name: t('system.achievement.kills300.name'), desc: t('system.achievement.kills300.desc'), category: t('system.achievement.combo15.category'), icon: '†', check: (ctx) => ctx.killCount >= 300 },
  { id: 'boss_hunter', name: t('system.achievement.boss_hunter.name'), desc: t('system.achievement.boss_hunter.desc'), category: t('system.achievement.combo15.category'), icon: '♛', check: (ctx) => ctx.bossesKilled >= 5 },
  { id: 'collector', name: t('system.achievement.collector.name'), desc: t('system.achievement.collector.desc'), category: t('system.achievement.collector.category'), icon: '⊞', check: (ctx) => ctx.collectedTypes >= 6 },
  { id: 'no_hit_wave', name: t('system.achievement.no_hit_wave.name'), desc: t('system.achievement.no_hit_wave.desc'), category: t('system.achievement.speed_wave.category'), icon: '✳', check: (ctx) => ctx.noHitWave >= 1 },
  { id: 'speed_wave', name: t('system.achievement.speed_wave.name'), desc: t('system.achievement.speed_wave.desc'), category: t('system.achievement.speed_wave.category'), icon: '⚡', check: (ctx) => ctx.speedWave >= 1 },
  { id: 'platinum', name: t('system.achievement.platinum.name'), desc: t('system.achievement.platinum.desc'), category: t('system.achievement.platinum.category'), icon: '❖', check: (ctx) => ctx.allAchievementsDone },
];


function unlockAchievement(id) {
  if (unlockedAchievements[id]) return;
  unlockedAchievements[id] = true;
  const ach = ACHIEVEMENTS.find(a => a.id === id);
  if (ach) {
    achievementPopup = { id, timer: 300 }; // v451: per-frame timer, 5s regardless of gameSpeed
    AudioEngine.playAchievement();
  }
}


function checkAchievements(ctx) {
  if (gameState !== 'playing') return;
  // Auto-check platinum
  const allOthers = ACHIEVEMENTS.filter(a => a.id !== 'platinum');
  if (allOthers.every(a => unlockedAchievements[a.id])) {
    ctx.allAchievementsDone = true;
  }
  for (const ach of ACHIEVEMENTS) {
    if (unlockedAchievements[ach.id]) continue;
    if (ach.check(ctx)) {
      unlockAchievement(ach.id);
    }
  }
}


function updateAchievementPopup() {
  if (achievementPopup) {
    achievementPopup.timer--;
    if (achievementPopup.timer <= 0) achievementPopup = null;
  }
}


function drawAchievementPopup() {
  if (!achievementPopup) return;
  const ach = ACHIEVEMENTS.find(a => a.id === achievementPopup.id);
  if (!ach) return;
  const alpha = achievementPopup.timer > 280 ? (300 - achievementPopup.timer) / 20 : 
              achievementPopup.timer < 60 ? achievementPopup.timer / 60 : 1; // v451: per-frame timer, fade in/out
  const popW = UISpec.achievement.popW();
  const popH = UISpec.achievement.popH();
  const popX = W / 2 - popW / 2;
  const popY = Math.round(60 * UI_SCALE);
  const pad = UISpec.achievement.pad();
  
  // iGEM Perf: Manual globalAlpha save/restore instead of ctx.save/restore
  const _ga = ctx.globalAlpha;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(20, 20, 40, 0.92)';
  ctx.strokeStyle = COL.gold;
  ctx.lineWidth = Math.round(1.5 * UI_SCALE);
  ctx.beginPath();
  ctx.roundRect(popX, popY, popW, popH, 14);
  ctx.fill();
  ctx.stroke();
  
  ctx.fillStyle = COL.gold;
  ctx.font = TEXT_STYLE.boldFont(TEXT_STYLE.fontSize.h3());
  ctx.textAlign = 'left';
  ctx.fillText(ach.icon + t('ui.achievement.unlock'), popX + pad, popY + pad + 28);
  ctx.fillStyle = COL.text;
  ctx.font = TEXT_STYLE.boldFont(TEXT_STYLE.fontSize.body());
  ctx.fillText(ach.name, popX + pad, popY + pad + 62);
  ctx.fillStyle = COL.textDim;
  ctx.font = TEXT_STYLE.font(TEXT_STYLE.fontSize.body());
  const descLines = wrapText(ctx, ach.desc, popW - pad * 2);
  for (let i = 0; i < Math.min(descLines.length, 2); i++) {
    ctx.fillText(descLines[i], popX + pad, popY + pad + 94 + i * 22);
  }
  ctx.globalAlpha = _ga;
}


function togglePause() {
  if (gameState !== 'playing') return;
  isPaused = !isPaused;
  pauseMenuState = 'main';
}


function drawPauseMenu() {
  // v460: 面板过渡动画 — 允许关闭过渡时继续渲染（isPaused 已变 false 但 alpha 未归零）
  if (!isPaused && panelTransition.pause.alpha <= 0.001) return;
  
  // v460: 面板过渡动画 — 跳过不可见渲染
  var pa = panelTransition.pause.alpha;
  if (pa <= 0.001) return;
  ctx.save();
  ctx.globalAlpha = pa;
  ctx.translate(W / 2, H / 2);
  ctx.scale(panelTransition.pause.scale, panelTransition.pause.scale);
  ctx.translate(-W / 2, -H / 2);
  
  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.fillRect(0, 0, W, H);
  
  const menuW = UISpec.pause.menuW();
  const menuH = UISpec.pause.menuH();
  const menuX = W / 2 - menuW / 2;
  const menuY = H / 2 - menuH / 2;
  
  if (pauseMenuState === 'main') {
    ctx.fillStyle = COL.cardBg;
    ctx.strokeStyle = COL.cardBorder;
    ctx.lineWidth = COL.cardBorderWidth();
    ctx.beginPath();
    ctx.roundRect(menuX, menuY, menuW, menuH, UISpec.pause.menuRadius());
    ctx.fill();
    ctx.stroke();
    
    TYPO.draw(ctx, '游戏暂停', W / 2, menuY + 50, 'h2', { weight: 'bold', align: 'center' });
    ctx.fillStyle = COL.accentBright;
    
    const btnW = UISpec.pause.btnW();
    const btnH = UISpec.pause.btnH();
    const btnX = W / 2 - btnW / 2;
    const btnGap = UISpec.pause.btnGap();
    const buttons = [
      { y: menuY + 120, text: '继续游戏', action: 'resume' },
      { y: menuY + 120 + btnGap, text: '操作说明', action: 'controls' },
      { y: menuY + 120 + btnGap * 2, text: t('ui.ending.home'), action: 'quit' },
    ];
    
    for (const btn of buttons) {
      drawButton(btnX, btn.y, btnW, btnH, btn.text, COL.purple, 'pause_' + btn.action);
    }
  } else if (pauseMenuState === 'controls') {
    const helpW = UISpec.pause.menuW();
    const helpH = Math.round(380 * UI_SCALE);
    const helpX = W / 2 - helpW / 2;
    const helpY = H / 2 - helpH / 2;
    
    ctx.fillStyle = COL.cardBg;
    ctx.strokeStyle = COL.cardBorder;
    ctx.lineWidth = COL.cardBorderWidth();
    ctx.beginPath();
    ctx.roundRect(helpX, helpY, helpW, helpH, UISpec.pause.menuRadius());
    ctx.fill();
    ctx.stroke();
    
    ctx.fillStyle = COL.accentBright;
    TYPO.draw(ctx, '操作说明', W / 2, helpY + 45, 'h2', { weight: 'bold', align: 'center' });
    
    ctx.textAlign = 'left';
    TYPO.apply(ctx, 'body', { weight: 'bold' });
    // iGEM Layout Note: 静态固定列表，文本已适配容器宽度，无需 wrapText 换行
    const controls = [
      'WASD / 方向键 - 移动',
      '空格 / 鼠标 - 射击',
      'F 键 - 代谢超频',
      'ESC / P - 暂停',
      '',
      '移动端：',
      '左侧虚拟摇杆 - 移动',
      '右侧按钮 - 射击',
      '底部按钮 - 代谢超频',
    ];
    for (let i = 0; i < controls.length; i++) {
      ctx.fillStyle = controls[i].startsWith('移动端') ? COL.gold : COL.textDim;
      ctx.fillText(controls[i], helpX + 30, helpY + 80 + i * SP.row());
    }

    // iGEM Perf: Memory panel — 显示当前活跃粒子/实体统计
    var memY = helpY + 80 + controls.length * SP.row() + 12;
    ctx.fillStyle = COL.textMuted;
    ctx.font = `${FS.caption()}px ${TYPO.fontFamily}`;
    ctx.fillText(t('ui.debug.particle') + activeParticleCount + t('ui.debug.entity') + (viruses.length + bossSpores.length + (boss && boss.alive ? 1 : 0)) +
      t('ui.debug.pool') + (sporesPool ? Math.round(sporesPool.getActive().length / sporesPool.length * 100) : 0) + '%', helpX + 30, memY);
    
    const btnW = UISpec.button.smallW();
    const btnH = UISpec.pause.btnH();
    const btnX = W / 2 - btnW / 2;
    const btnY = helpY + helpH - 60;
    drawButton(btnX, btnY, btnW, btnH, t('ui.button.back'), COL.purple, 'pause_back');
  }
  ctx.restore();
}

function handlePauseClick(mx, my) {
  if (!isPaused) return;
  // v489 A2：命中检测统一走 hitTestReg（rect 与绘制共用 UI_BUTTONS，注册于 registerAllButtons）
  if (pauseMenuState === 'main') {
    if (hitTestReg(mx, my, 'btn-pause-resume')) {
      isPaused = false;
    } else if (hitTestReg(mx, my, 'btn-pause-controls')) {
      pauseMenuState = 'controls';
    } else if (hitTestReg(mx, my, 'btn-pause-quit')) {
      isPaused = false;
      deathCause = 'quit';
      onGameOver();
      gameEndStats();
      setGameState('start');
    }
  } else if (pauseMenuState === 'controls') {
    if (hitTestReg(mx, my, 'btn-pause-back')) {
      pauseMenuState = 'main';
    }
  }
}

// ---- 游戏状态 ----

function applyGene(geneId) {
  const gene = GENE_CONFIG[geneId];
  if (!gene) return;
  const archetype = gene.slot;
  
  if (activeGenes[archetype]) {
    removeGene(archetype);
  }
  
  const filledSlots = Object.entries(activeGenes).filter(([_, v]) => v !== null);
  if (filledSlots.length >= 3 && !activeGenes[archetype]) {
    if (geneAcquireOrder.length > 0) {
      const oldest = geneAcquireOrder.shift();
      removeGene(oldest.archetype);
    }
  }
  
  GeneRegistry.apply(geneId);
  activeGenes[archetype] = geneId;
  geneAcquireOrder.push({ geneId, archetype });
  synergyCheck();
}


function removeGene(archetype) {
  const geneId = activeGenes[archetype];
  if (!geneId) return;
  GeneRegistry.remove(geneId);
  activeGenes[archetype] = null;
  geneAcquireOrder = geneAcquireOrder.filter(e => e.geneId !== geneId);
  for (let i = activeSynergies.length - 1; i >= 0; i--) {
    const synId = activeSynergies[i];
    const syn = SYNERGY_RULES.find(s => s.id === synId);
    if (syn && syn.requires.includes(geneId)) {
      GeneRegistry.setSynergy(synId, false);
      activeSynergies[i] = activeSynergies[activeSynergies.length - 1];
      activeSynergies.pop();
    }
  }
}

// ===== 组合进化检测 =====

function synergyCheck() {
  for (const rule of SYNERGY_RULES) {
    const allOwned = rule.requires.every(gid => {
      return GeneRegistry.isActive(gid);
    });
    if (allOwned && !activeSynergies.includes(rule.id)) {
      GeneRegistry.setSynergy(rule.id, true);
      activeSynergies.push(rule.id);
      geneFlashAlpha = 0.5;
      showSynergyCard(rule.name, rule.desc);
    } else if (!allOwned && activeSynergies.includes(rule.id)) {
      GeneRegistry.setSynergy(rule.id, false);
      activeSynergies = activeSynergies.filter(s => s !== rule.id);
    }
  }
}


function getSynergyHint(geneId) {
  const hints = [];
  for (const rule of SYNERGY_RULES) {
    if (!rule.requires.includes(geneId)) continue;
    const otherGeneId = rule.requires.find(g => g !== geneId);
    const otherGene = GENE_CONFIG[otherGeneId];
    if (!otherGene) continue;
    if (GeneRegistry.isActive(otherGeneId) && !activeSynergies.includes(rule.id)) {
      hints.push({ geneName: otherGene.name, synergyName: rule.name });
    }
  }
  return hints;
}

// ===== 基因效果辅助函数 =====

function getAtpGainMultiplier() {
  let mult = 1.0;
  if (GeneRegistry.isActive('U2')) mult = GeneRegistry.getLevel('U2') === 2 ? 2.0 : 1.5;
  if (GeneRegistry.isActive('S2')) mult *= 2.0;
  return mult;
}


function getPowerUpCooldown() {
  let cd = 240;
  if (GeneRegistry.isActive('U1')) cd = GeneRegistry.getLevel('U1') === 2 ? 150 : 180;
  if (GeneRegistry.isActive('S3')) cd = GeneRegistry.isActive('U1') ? 150 : 180;
  // SYN7: 经济循环
  if (GeneRegistry.isSynergyActive('economyCycle')) cd = 120;
  return cd;
}


function getDualProbability() {
  let prob = 0.25;
  if (GeneRegistry.isActive('U1')) prob += GeneRegistry.getLevel('U1') === 2 ? 0.15 : 0.10;
  if (GeneRegistry.isActive('S3')) prob += 0.15;
  if (GeneRegistry.isActive('U1') && GeneRegistry.isActive('S3')) prob += 0.05;
  // SYN7: 经济循环 - 锁定50%
  if (GeneRegistry.isSynergyActive('economyCycle')) prob = 0.50;
  return Math.min(0.50, prob);
}


function getPowerUpDurationMultiplier() {
  let mult = 1.0;
  if (GeneRegistry.isActive('U4')) mult = GeneRegistry.getLevel('U4') === 2 ? 2.0 : 1.5;
  return mult;
}


function getInvincibilityFrames() {
  let frames = 90;
  if (GeneRegistry.isActive('D1')) frames = GeneRegistry.getLevel('D1') === 2 ? 180 : 150;
  if (GeneRegistry.isActive('H2')) frames += GeneRegistry.getLevel('H2') === 2 ? 60 : 30;
  // B4: 阶段奖励 细胞壁 — 无敌帧叠加（与难度系数相乘）
  return Math.round(frames * getDifficultyMultipliers().invincibleFrameMod * stageRewardMods.invincibleFrameMod);
}


function getCrowdLeakMultiplier(hasShield) {
  if (GeneRegistry.isActive('H3')) {
    if (GeneRegistry.getLevel('H3') === 2) {
      return hasShield ? 0.02 : 0.08;
    }
    return hasShield ? 0.03 : 0.10;
  }
  return hasShield ? 0.05 : 0.15;
}

// ===== 基因选择生成（Boss掉落池） =====

function rollGenePool(bossType, waveNumber) {
  const pool = BOSS_DROP_POOLS[bossType] || BOSS_DROP_POOLS['H1N1'];
  const allIds = Object.keys(GENE_CONFIG);
  const weighted = [];
  // ==== P2: Wave 20+ 后稀有（史诗/传说）基因概率 +20% ====
  const rarityBoost = waveNumber >= 20 ? 0.2 : 0;
  for (const id of allIds) {
    const gene = GENE_CONFIG[id];
    let weight = pool[gene.rarity] || 5;
    if (pool.preferredSlots && pool.preferredSlots.includes(gene.slot)) {
      weight *= 2;
    }
    const waveScale = 1 + (waveNumber - 5) / 50;
    if (gene.rarity === 'rare' || gene.rarity === 'epic') weight *= Math.min(2, waveScale) * (1 + rarityBoost);
    if (gene.rarity === 'legendary') weight *= Math.min(3, waveScale * 1.5) * (1 + rarityBoost);
    // v460: A7 甲流亲和 — 甲流 Boss 战掉落中，甲流相关基因(A2/A6/A7)权重提升
    if (INFLUENZA_BOSS_SET[bossType] && INFLUENZA_GENE_SET[id] && GeneRegistry.isActive('A7')) {
      const a7 = GENE_CONFIG['A7'];
      const mul = GeneRegistry.getLevel('A7') === 2 ? a7.lv2Params.influenzaGeneWeightMul : a7.baseParams.influenzaGeneWeightMul;
      weight *= Math.min(mul, 4); // 安全上限：权重 ≤ 基础×4
    }
    for (let i = 0; i < Math.round(weight); i++) weighted.push(id);
  }
  const picked = [];
  const shuffled = weighted.sort(() => Math.random() - 0.5);
  for (const id of shuffled) {
    if (!picked.includes(id)) picked.push(id);
    if (picked.length >= getDifficultyMultipliers().rewardCount) break;
  }
  return picked;
}

function emitEvent(event) {
  gameEvents.push(event);
}

// ===== R2 核心动词：结合判定运行态（语义权威在 systems.js）=====
var activeReceptor = 'R_HA';   // 当前激活受体（玩家实时切换）；默认 HA（Boss 均为 orthomyxo）
var bindMatchCount = 0;        // 有效结合计数（识别准确率）
var bindTotalCount = 0;        // 结合尝试计数
var seenFamilies = {};         // 本局已出现过的抗原家族（assist 去重）
var suggestedReceptor = null;  // 新家族首次出现时建议切换到的受体（assist）
var assistEnabled = true;      // 新家族 assist 高亮（硬核档默认关闭）

// 子弹 vs 病毒（纯检测阶段，副作用通过 emitEvent 推入事件队列）

function handleBulletVirus() {
  // P0 perf: 溅射 AoE 空间哈希 —— 每步仅在开启 splash 时建一次病毒网格，避免 spores×viruses×viruses 三重循环
  let _splashGrid = null;
  let _splashCell = 0;
  if (stageRewardMods.splash) {
    _splashCell = Math.max(1, Math.round(95 * ENTITY_SCALE));
    _splashGrid = new Map();
    for (let k = 0; k < viruses.length; k++) {
      const vv = viruses[k];
      if (!vv.alive) continue;
      const gx = Math.floor((vv.x + vv.w / 2) / _splashCell);
      const gy = Math.floor((vv.y + vv.h / 2) / _splashCell);
      const gkey = gx + '|' + gy;
      let arr = _splashGrid.get(gkey);
      if (!arr) { arr = []; _splashGrid.set(gkey, arr); }
      arr.push(k);
    }
  }
  // 衣壳残影吸收孢子
  sporesPool.forEach((b, j) => {
    if (!b.alive) return;
    for (let d = 0; d < capsidDebris.length; d++) {
      const debris = capsidDebris[d];
      if (debris.life <= 0) continue;
      if (isColliding(b, debris)) {
        b.alive = false;
        return;
      }
    }
  });

  sporesPool.forEach((b, j) => {
    if (!b.alive) return;
    const by = b.y; // ==== P3: 碰撞检测Y轴预过滤 ====
    for (let i = 0; i < viruses.length; i++) {
      const v = viruses[i];
      if (!v.alive) continue;
      if (Math.abs(v.y - by) > 150) continue; // ==== P3: 跳过Y轴距离过远的病毒 ====
      if (isColliding(b, v)) {
        // A2: 膜融合蛋白穿透
        if (GeneRegistry.isActive('A2') && b._pierceCount > 0) {
          b._pierceCount--;
          if (b._pierceCount <= 0) b.alive = false;
          else b.y = v.y - b.h;
        } else {
          b.alive = false;
        }
        totalSporesHit++;

        // ===== R2 核心动词：结合判定（唯一语义权威，systems 定义）=====
        // 激活受体 vs 抗原家族标签 → 有效结合(effective) / 弱结合(weak)
        const _recId = FAMILY_RECEPTOR[v.familyTag]; // familyTag→receptorType（config.js 单一来源）
        const _eff = isEffectiveBind(activeReceptor, _recId);
        bindTotalCount++;
        if (_eff) bindMatchCount++;

        // 鼻病毒闪避（v470 修复）：仅「弱结合（非有效结合）」时按 5% 低概率闪避；
        // 有效结合（受体匹配）必定命中，杜绝「错误受体下持续 miss」。
        if (v.type === 'rhinovirus' && !_eff && Math.random() < 0.05) {
          spawnHitGlow(v.x + v.w / 2, v.y + v.h / 2, false, false, v.type);
          v._missFlash = 15;
          b.alive = false;
          continue;
        }

        if (!_eff) {
          // 弱结合（v470 修复）：造成 30% 基础伤害 —— 原仅减速不扣血，导致错误受体下小怪无法击杀。
          // 保留受体识别机制（有效结合满伤 / 弱结合 30%），弱结合命中通过事件系统扣血并给更明显视觉反馈。
          if (v.bindState !== 'effective') { v.bindState = 'weak'; v.fluoAlpha = 0; }
          v._weakBindTimer = WEAK_BIND_DURATION;
          emitEvent({ type: 'sporeHit', source: b, target: v, damage: sporeDamage * getDifficultyMultipliers().mismatchMul, isWeak: true });
          continue;
        }
        // 有效结合：标记 + 荧光点亮（render 仅消费），首次有效接触触发荧光迸发
        const _wasEff = v.bindState === 'effective';
        v.bindState = 'effective';
        v.fluoAlpha = Math.min(1, v.fluoAlpha + 0.5);
        // v485 (手感·P0)：首次有效结合 → 强确认反馈（白闪+扩散环+亮粒子 + 清脆音 + 微震），
        // 让玩家立即感知「用对了受体」。每病毒仅首次触发，避免粒子过载。
        if (!_wasEff) {
          spawnEffectiveBindBurst(v.x + v.w / 2, v.y + v.h / 2, getReceptorColor(activeReceptor));
          try { if (typeof AudioEngine !== 'undefined' && AudioEngine.playBind) AudioEngine.playBind(); } catch (e) {}
          if (typeof triggerShake === 'function') triggerShake(2.5, 5);
        }

        // v2 §8.8：匹配恒满伤 —— 删除腺病毒 0.8× 静默减伤；匹配即 damage=sporeDamage（满伤）。
        // A2 破甲增益（ignoreResistBonus）在下方 GeneRegistry 联动处保留，属透明可见增益。
        let damage = sporeDamage;
        // v460: 呼肠孤病毒双层衣壳 — 25% 固定伤害减免（_damageReduction 由 spawnVirus 设置）
        if (v._damageReduction) {
          damage *= (1 - v._damageReduction);
        }

        // 精准弹幕组合技：概率双倍伤害+穿透
        if (comboActive('precise_barrage')) {
          const combo = ITEM_COMBOS.find(c => c.id === 'precise_barrage');
          if (Math.random() < combo.getDoubleChance(damageCount, multiCount)) {
            damage *= 2;
            b._pierceCount = (b._pierceCount || 0) + 1;
          }
        }

        // 基因-道具联动
        const gl2 = getGeneLinkContext();
        // A2联动: 膜融合蛋白×亲和力 - 无视减伤+15%,穿透+1
        if (gl2.hasA2 && gl2.ignoreResistBonus > 0 && v.type === 'adenovirus') {
          damage *= (1 + gl2.ignoreResistBonus);
        }
        if (gl2.hasA2 && gl2.pierceBonus > 0) {
          b._pierceCount = (b._pierceCount || 0) + gl2.pierceBonus;
        }
        // C3联动: 噬菌体纤维×亲和力 - 暴击+10%
        if (gl2.hasC3 && gl2.critBonus > 0 && Math.random() < gl2.critBonus) {
          damage *= 2;
        }

        // 推入事件队列：孢子命中
        const hitEvent = {
          type: 'sporeHit',
          source: b,
          target: v,
          damage: damage,
          sourceIndex: j,
          targetIndex: i,
        };
        emitEvent(hitEvent);

        // B4: 阶段奖励 广谱中和 — 孢子命中溅射 AoE（对附近病毒造成 40% 伤害；不级联）
        if (stageRewardMods.splash && _splashGrid) {
          const splashRadius = _splashCell;
          const splashDmg = damage * 0.4;
          const ccx = v.x + v.w / 2;
          const ccy = v.y + v.h / 2;
          const cgx = Math.floor(ccx / splashRadius);
          const cgy = Math.floor(ccy / splashRadius);
          const r2 = splashRadius * splashRadius;
          for (let ox = -1; ox <= 1; ox++) {
            for (let oy = -1; oy <= 1; oy++) {
              const arr = _splashGrid.get((cgx + ox) + '|' + (cgy + oy));
              if (!arr) continue;
              for (let a = 0; a < arr.length; a++) {
                const k = arr[a];
                const v2 = viruses[k];
                if (!v2.alive || v2 === v) continue;
                const dx = (v2.x + v2.w / 2) - ccx;
                const dy = (v2.y + v2.h / 2) - ccy;
                if (dx * dx + dy * dy <= r2) {
                  v2.hp -= splashDmg;
                  emitEvent({ type: 'sporeHit', source: b, target: v2, damage: splashDmg });
                }
              }
            }
          }
          spawnHitGlow(v.x + v.w / 2, v.y + v.h / 2, fermentTimer > 0, true, v.type);
        }

        // 腺病毒吸收孢子后停止检查其他病毒
        if (v.type === 'adenovirus') break;
      }
    }
  });
}

// 病毒 vs 玩家

function handleVirusPlayer() {
  for (const v of viruses) {
    if (!v.alive) continue;
    if (isColliding(v, player)) {
      v.alive = false;
      spawnKillParticles(v.x + v.w / 2, v.y + v.h / 2, v.type);
      triggerShake(4, 6);
      AudioEngine.playKill();
      // iGEM Layout Strategy: Rhinovirus accuracy debuff — 2 seconds of spread fire
      if (v.type === 'rhinovirus') {
        player._accuracyDebuff = 120;
      }
      // iGEM Layout Strategy: Coronavirus slow debuff — 1.5 seconds of reduced movement
      if (v.type === 'coronavirus') {
        player._slowDebuff = 90;
      }
      // D4: 细胞膜流动性 - 概率免疫碰撞
      let dodgeChance = 0;
      if (GeneRegistry.isActive('D4')) {
        dodgeChance = GeneRegistry.getLevel('D4') === 2 ? 0.75 : 0.50;
      }
      // 基因-道具联动：防御
      const glDef = getGeneLinkContext();
      // D4联动: 膜流动性×信号转导 - 闪避+10%
      if (glDef.hasD4 && glDef.dodgeBonus > 0) dodgeChance += glDef.dodgeBonus;
      if (GeneRegistry.isSynergyActive('ironCell') && GeneRegistry.isActive('D3') && GeneRegistry.isActive('D4')) {
        dodgeChance = Math.max(dodgeChance, 0.75);
      }
      if (!player.invincible && (!dodgeChance || Math.random() >= dodgeChance)) {
        // ==== P2: ATP溢出护盾 - 吸收本次碰撞伤害 ====
        if (player._atpShield > 0) {
          const wasShield = player._atpShield;
          player._atpShield--;
          // v420: Shield break effects - white glass shards + white ring wave
          if (wasShield <= 1) {
            // 盾碎效果
            const cx = player.x + player.w / 2, cy = player.y + player.h / 2;
            for (let s = 0; s < 5; s++) {
              const p = killParticlesPool.acquire();
              if (p) {
                const angle = Math.random() * Math.PI * 2;
                const speed = 3 + Math.random() * 4;
                p.x = cx; p.y = cy;
                p.vx = Math.cos(angle) * speed;
                p.vy = Math.sin(angle) * speed;
                p.life = 25; p.maxLife = 25;
                p.size = 4 + Math.random() * 3;
                p.color = 'rgba(255,255,255,0.9)';
                p.type = 'glassShard';
                p.rot = Math.random() * Math.PI * 2;
                p.rotSpeed = (Math.random() - 0.5) * 0.3;
                p.alive = true;
                activeParticleCount++;
              }
            }
            const ring = ringShockPool.acquire();
            if (ring) {
              ring.x = cx; ring.y = cy;
              ring.maxRadius = 80; ring.radius = 0;
              ring.alpha = 0.6; ring.color = '#fff';
              ring.lineWidth = 2;
              ring.maxLife = 15; ring.life = 15;
              ring.shrinkPhase = false; ring.shrinkTarget = 0;
              ring.alive = true;
            }
            if (floatingTexts.length < PARTICLE_LIMITS.floatingTexts) {
            floatingTexts.push({
              x: cx, y: cy - 20,
              text: '盾碎', alpha: 1, scale: 1.0,
              vy: -2.5, life: 113, maxLife: 113,
              color: '#fff', strokeColor: '#000',
            });
            }
          }
          continue;
        }
        // 坚韧护盾组合技
        let shieldAbsorbMult = 1;
        let shieldExtraResist = 0;
        if (comboActive('tenacious_shield')) {
          const tCombo = ITEM_COMBOS.find(c => c.id === 'tenacious_shield');
          shieldAbsorbMult = tCombo.getAbsorbBonus();
          shieldExtraResist = tCombo.getExtraResist() * (crowdShield || 0);
        }
        // H4: 生物膜护盾消耗
        if (GeneRegistry.getTimer('biofilmShields') > 0) {
          GeneRegistry.setTimer('biofilmShields', GeneRegistry.getTimer('biofilmShields') - 1);
          // H2联动: 分子伴侣×群体免疫 - 护盾击破无敌+30帧
          if (glDef.hasH2 && glDef.shieldBreakInvincible > 0) {
            player.invincible = true;
            player.invincibleTimer = glDef.shieldBreakInvincible;
          }
          // SYN10: 反弹护盾 - 护盾消耗时对碰撞病毒造成伤害
          if (GeneRegistry.isSynergyActive('reflectShield')) {
            v.hp -= sporeDamage * 2;
            if (v.hp <= 0) {
              v.alive = false;
              killCount++;
              totalKills++;
              if (killCounts[v.type] !== undefined) killCounts[v.type]++;
              killDamageBonus += 0.005;
              if (fermentTimer <= 0) { const killAtp = 0.25 + (v ? v.maxHp * 0.01 : 0); atp = Math.min(getAtpCap(), atp + (killAtp * getAtpGainMultiplier()) * (1 - atp / getAtpCap())); }
              spawnKillParticles(v.x + v.w / 2, v.y + v.h / 2, v.type);
            }
          }
          // 跳过本次碰撞伤害
          continue;
        }
        // ==== P2: GPCR副作用 - 受伤害 +15% ====
        let damageMult = 1;
        if (player._clusterDebuff) damageMult += player._clusterDebuff;
        viralLoad += ((GeneRegistry.isActive('D3') ? (GeneRegistry.getLevel('D3') === 2 ? 1.2 : 1.5) : 3) + v.hp * 0.15) * SMALL_ENEMY_DMG_MUL * damageMult * (1 - shieldExtraResist) * (1 - glDef.shieldResistBonus * (crowdShield || 0)) * getDifficultyMultipliers().viralLoadMult;
        waveHitTaken = true;
        player.invincible = true;
        player.invincibleTimer = getInvincibilityFrames();
        killStreak = 0; // pace-boss-ending v1.1 §3.4：受击清零连杀
        // v440: 受击闪帧已移除，保留浮动伤害数字
        if (floatingTexts.length < PARTICLE_LIMITS.floatingTexts) {
        floatingTexts.push({
          x: player.x + player.w / 2, y: player.y - 10,
          text: '-' + Math.round(viralLoad % 10 + 1),
          alpha: 1, scale: 1.0,
          vy: -2.5, life: 113, maxLife: 113,
          color: '#E57373', strokeColor: '#000',
        });
        }
        if (viralLoad >= getViralLoadMax()) {
          deathCause = 'viral_load';
          setGameState('gameover');
          gameEndStats();
          AudioEngine.playGameOver();
          if (worldTime > bestTime) bestTime = worldTime;
          return;
        }
      }
    }
  }
}

// Boss孢子 vs 玩家碰撞

function handleVirusCrowd() {
  for (const v of viruses) {
    if (!v.alive) continue;
    if (v.y + v.h >= crowdLineY) {
      // 坚韧护盾组合技
      let crowdShieldAbsorb = 1;
      let crowdShieldResist = 0;
      if (comboActive('tenacious_shield')) {
        const tCombo = ITEM_COMBOS.find(c => c.id === 'tenacious_shield');
        crowdShieldAbsorb = tCombo.getAbsorbBonus();
        crowdShieldResist = tCombo.getExtraResist() * (crowdShield || 0);
      }
      const leakMult = getCrowdLeakMultiplier(crowdShield > 0) / crowdShieldAbsorb;
      viralLoad += (5 + v.hp * 0.25) * SMALL_ENEMY_DMG_MUL * leakMult * (1 - crowdShieldResist) * getDifficultyMultipliers().viralLoadMult;
      // 基因-道具联动：人群防御
      const glCrowd = getGeneLinkContext();
      // D3联动: 细胞壁增厚×群体免疫 - 护盾触发时清除5%载量
      if (glCrowd.hasD3 && glCrowd.shieldCleanse > 0 && crowdShield > 0) {
        viralLoad = Math.max(0, viralLoad - getViralLoadMax() * glCrowd.shieldCleanse);
      }
      if (crowdShield > 0) crowdShield--;
      v.alive = false;
      spawnKillParticles(v.x + v.w / 2, crowdLineY, v.type);
      if (viralLoad >= getViralLoadMax()) {
        deathCause = 'crowd_breach';
        setGameState('gameover');
        onGameOver();
        gameEndStats();
        AudioEngine.playGameOver();
        if (worldTime > bestTime) bestTime = worldTime;
        return;
      }
    }
  }
}

// 玩家孢子 vs Boss + Boss 大孢子

// v463: 玩家孢子 vs 单个 Boss（主/次级通用）。
// isPrimary=true：死亡触发掉落与基因选择模态（主 Boss 流程）；
// isPrimary=false（次级 Boss H5N6）：仅计入击杀与胜利判定，不弹模态以免阻断 W20 胜利流程。

// v479: 主 Boss 击杀后波次推进挂起标志。
// 击杀点同步把 boss 置 null，并把「波次推进」延后到玩家选完基因（selectGene 消费本标志调用 forceCompleteWave）。
// 根因修复：旧逻辑在 hitBossWithSpores 主键死亡分支置 geneSelectionActive=true/isPaused=true 却不置 boss=null，
// 波次推进被错误依赖在「暂停态下仍要执行的 updateBoss 安全网」上 → 主循环 isPaused 跳过 update() →
// 安全网永不执行 → 波次永久卡死（精英死亡无暂停故 checkWaveComplete 干净推进，对应「精英能切、Boss 不能切」）。
var pendingBossWaveAdvance = false;

function hitBossWithSpores(bossRef, isPrimary) {
  if (!bossRef || !bossRef.alive) return;
  sporesPool.forEach((b) => {
    if (!b.alive) return;
    if (isColliding(b, bossRef)) {
      b.alive = false;
      if (bossRef._spawnInvuln) return; // v489 B2.2：入场无敌期，孢子命中但不造成伤害（仍消耗孢子）
      // v484方案B(S3对齐): 补偿窗口 ≤5→≤8 与玩家阻尼窗口(entities.js:2383)一致，避免 W6-8 Boss TTK 拉长；原 v480 仅防首 Boss 肉盾
      const bossDampCompensation = (waveNumber <= 4) ? (1 / EARLY_GAME_DMG_DAMP) : 1; // v485：窗口随 entities.js:2383 同步 ≤8→≤4
      let damage = sporeDamage * stageRewardMods.bossDmgMul * bossDampCompensation; // B4: 阶段奖励 靶向富集 — Boss 伤害提升
      if (geneScissorsBuffTimer > 0) damage *= 2; // v463.BOSS-REWORK: 基因剪窗口内所有命中暴击×2（equipment-rework.md 2.6）
      if (bossRef.type === 'H3N2') {
        if (bossRef._form === 'rapid') damage *= 0.7;
        if (bossRef._form === 'split') damage *= 1.3;
      }
      if (bossRef.type === 'H5N1' && bossRef._charging) damage *= 1.5;
      if (bossRef._weaknessActive) {
        damage *= 1.5;
        const gs = effectsPool.acquire();
        if (gs) {
          const hitX = bossRef.x + bossRef.w / 2;
          const hitY = bossRef.y + bossRef.h / 2;
          gs.x = hitX + (Math.random() - 0.5) * 20;
          gs.y = hitY + (Math.random() - 0.5) * 20;
          gs.vx = (Math.random() - 0.5) * 3;
          gs.vy = (Math.random() - 0.5) * 3 - 2;
          gs.size = Math.round((2 + Math.random() * 2) * ENTITY_SCALE);
          gs.life = 15; gs.maxLife = 15;
          gs.color = '#FFD700';
          gs.type = 'spark';
          gs.alive = true;
          gs.rot = 0; gs.rotSpeed = 0;
          gs.gravity = 0;
          gs.targetX = 0; gs.targetY = 0; gs.t = 0;
          activeParticleCount++;
        }
      }
      // R2: Boss 结合判定（与病毒同构；Boss 默认 orthomyxo，须匹配 R_HA）
      // [MINI_BIND_BUG fix] 安全守卫：Mini 命中 R_ 受体时优先用 requiredReceptor（恢复满伤）；
      //   - Mini 混编(requiredReceptor=null) 与 主 Boss(requiredReceptor=undefined，不经 spawnMiniBoss) 均回落 FAMILY_RECEPTOR[familyTag]，维持现状、零回归。
      //   用 `truthy && typeof==='string'` 守卫：原 `!== null` 提案对 undefined 为真，会误喂 undefined → 主 Boss 永久弱结合(30%)，破坏现有平衡。
      const _brec = (bossRef.requiredReceptor && typeof bossRef.requiredReceptor === 'string') ? bossRef.requiredReceptor : FAMILY_RECEPTOR[bossRef.familyTag];
      bindTotalCount++;
      if (isEffectiveBind(activeReceptor, _brec)) {
        bossRef.bindState = 'effective';
        bindMatchCount++;
      } else {
        bossRef.bindState = 'weak'; // 弱结合（v470 修复）：造成 30% 基础伤害 —— 原 damage=0 导致错误受体下 Boss「刮痧」（与小怪一致）
        damage = sporeDamage * getDifficultyMultipliers().mismatchMul * stageRewardMods.bossDmgMul * bossDampCompensation;
      }
      bossRef.hp -= damage;
      if (!bossRef._lastHpPercent) bossRef._lastHpPercent = 1.0;
      const hpPercent = bossRef.hp / bossRef.maxHp;
      if (hpPercent <= 0.75 && bossRef._lastHpPercent > 0.75) { spawnBossPeel(bossRef, 0.75); triggerShake(5); triggerHitstop(3); }
      if (hpPercent <= 0.50 && bossRef._lastHpPercent > 0.50) { spawnBossPeel(bossRef, 0.50); triggerShake(5); triggerHitstop(3); }
      if (hpPercent <= 0.25 && bossRef._lastHpPercent > 0.25) { spawnBossPeel(bossRef, 0.25); triggerShake(5); triggerHitstop(3); }
      if (hpPercent <= 0 && bossRef._lastHpPercent > 0) spawnBossPeel(bossRef, 0);
      bossRef._lastHpPercent = Math.max(0, hpPercent);
      if (bossRef.hp <= 0) {
        if (!bossRef.alive) return; // v479: 已在本次击杀处理过（多颗子弹同帧命中），避免 forceCompleteWave 双发 / 重复弹基因模态
        bossRef.alive = false;
        bossFlashAlpha = 0.5;
        bossesKilled++;
        currentSessionBossKills.push({
          wave: waveNumber,
          type: bossRef.type,
          killFrames: gameTime - (bossRef._spawnFrame || bossSpawnFrame)
        });
        totalBosses++;
        triggerShake(12, 24);
        triggerHitstop(10);
        AudioEngine.playKill();
        spawnKillParticles(bossRef.x + bossRef.w / 2, bossRef.y + bossRef.h / 2, bossRef.type);
        if (isPrimary) {
          BONUS_STREAMS += 1; // v480: 主 Boss 击杀奖励 +1 弹道
          bossPhase = false;
          boss = null; // v479: 立即置空 —— 杜绝 checkWaveComplete 早退 + 解除对暂停态下 updateBoss 安全网的依赖
          geneFlashAlpha = 0;
          if (waveNumber === 20) {
            // v494: W20 终末 Boss 击杀后不弹基因选择（已结局无意义），直接走 forceCompleteWave
            // → W20 自动装配最终奖励(autoApplyFinalStageReward) + startEnding 进入结局。
            pendingBossWaveAdvance = true;
            forceCompleteWave();
          } else {
            geneOptions = rollGenePool(bossRef.type, waveNumber);
            geneSelectionActive = true;
            isPaused = true;
            // W5/10/15 正常走 pendingBossWaveAdvance。选完基因后 selectGene → forceCompleteWave
            pendingBossWaveAdvance = true;
          }
        }
        // E1 修复（eng-lead, Task E1.2）：移除冗余死亡调用点。胜利判定已由
        // updateBossCommon 死亡安全网（boss.js:850）统一驱动，避免双发。
      }
    }
  });
}

function handleBulletBoss() {
  // 玩家孢子 vs Boss（主 Boss）
  hitBossWithSpores(boss, true);
  // 玩家孢子 vs 次级 Boss（W20 enrage H5N6）
  hitBossWithSpores(bossSecondary, false);
  // pace-boss-ending v1.1 §2.3：玩家孢子 vs Mini-Boss（精英波；isPrimary=false：仅计入击杀与清场，不弹基因模态）
  hitBossWithSpores(miniBoss, false);
  if (miniBoss) miniBoss._hurtTimer = 12; // 受击帧计时（lin-art elite-sprites-spec §5.1）

  // 玩家孢子 vs Boss 大孢子（主/次级通用）
  destroyBossSporesWithPlayer(bossSpores);
  destroyBossSporesWithPlayer(bossSecondarySpores);
  // pace-boss-ending v1.1 §2.3：玩家孢子清除 Mini-Boss 弹幕
  destroyBossSporesWithPlayer(miniBossSpores);
}

// 玩家孢子摧毁 Boss 大孢子（含 H3N2 splitter 分裂），主/次级 Boss 弹幕通用
function destroyBossSporesWithPlayer(spores) {
  if (!spores || spores.length === 0) return;
  sporesPool.forEach((b) => {
    if (!b.alive) return;
    for (let i = 0; i < spores.length; i++) {
      const bs = spores[i];
      if (!bs.alive) continue;
      if (isColliding(b, bs)) {
        b.alive = false;
        bs.hp -= 3; // v463.4: 玩家每发孢子对 boss 弹幕扣 3 HP（器官侵袭 10→4发清，普通/topRain 1发清）
        if (bs.hp <= 0) {
          bs.alive = false;
          if (bs._splitter) {
            for (let s = 0; s < 3; s++) {
              const miniAngle = Math.random() * Math.PI * 2;
              spores.push({
                x: bs.x, y: bs.y,
                w: Math.round(8 * ENTITY_SCALE), h: Math.round(8 * ENTITY_SCALE),
                vx: Math.cos(miniAngle) * 3, vy: Math.sin(miniAngle) * 3,
                hp: 1, maxHp: 1,
                alive: true, _viralLoad: 2,
              });
            }
          }
        }
      }
    }
  });
}

// 乙醇残留物 vs 病毒

function handleEthanolVirus() {
  for (const et of ethanolTrails) {
    if (et.life <= 0) continue;
    const etW = et.size * 2;
    const etH = et.size * 2;
    const etX = et.x - et.size;
    const etY = et.y - et.size;
    for (const v of viruses) {
      if (!v.alive) continue;
      if (etX < v.x + v.w && etX + etW > v.x &&
          etY < v.y + v.h && etY + etH > v.y) {
        v.hp -= GeneRegistry.isActive('S1') ? 3/60 : 1/60;
        // v420: 乙醇燃烧火花 — 橙色弹跳粒子，最多5个
        if (_ethanolBurnCount < 5 && !window._skipNewParticles) {
          const p = effectsPool.acquire();
          if (p) {
            p.x = v.x + v.w / 2;
            p.y = v.y + v.h / 2;
            p.vx = (Math.random() - 0.5) * 3;
            p.vy = -2 - Math.random() * 2;
            p.size = Math.round((2 + Math.random() * 2) * ENTITY_SCALE);
            p.life = 20; p.maxLife = 20;
            p.color = '#FFA726';
            p.type = 'spark';
            p._ethanolBurn = true;
            p.gravity = 0.15; // 弹跳效果
            p.alpha = 0.9;
            p.alive = true;
            p.rot = 0; p.rotSpeed = (Math.random() - 0.5) * 0.1;
            p.targetX = 0; p.targetY = 0; p.t = 0;
            p.ax = 0; p.ay = 0;
            _ethanolBurnCount++;
            activeParticleCount++;
          }
        }
        // 毒液风暴: 乙醇残留物附带毒性蛋白效果
        if (GeneRegistry.isSynergyActive('toxinStorm') && !v._poisonTimer) {
          v._poisonTimer = 180;
          v._poisonDps = 0.3;
        }
        // S1联动: 酒精脱氢酶×链式传染 - 乙醇残留物触发连锁伤害
        const glEth = getGeneLinkContext();
        if (glEth.hasS1 && glEth.ethanolChain && v.hp > 0) {
          let closestDist = 80, closestIdx = -1;
          for (let k = 0; k < viruses.length; k++) {
            if (!viruses[k].alive || viruses[k] === v) continue;
            const dx = (v.x + v.w / 2) - (viruses[k].x + viruses[k].w / 2);
            const dy = (v.y + v.h / 2) - (viruses[k].y + viruses[k].h / 2);
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < closestDist) { closestDist = dist; closestIdx = k; }
          }
          if (closestIdx >= 0) {
            viruses[closestIdx].hp -= sporeDamage * 0.3;
            if (viruses[closestIdx].hp <= 0) {
              emitEvent({ type: 'virusKill', target: viruses[closestIdx], x: viruses[closestIdx].x + viruses[closestIdx].w / 2, y: viruses[closestIdx].y + viruses[closestIdx].h / 2 });
            }
          }
        }
        if (v.hp <= 0) {
          // 统一通过事件系统处理击杀，确保统计/掉落/衣壳/RSV分裂等逻辑一致
          emitEvent({ type: 'virusKill', target: v, x: v.x + v.w / 2, y: v.y + v.h / 2 });
        }
      }
    }
  }
}

// ===== 事件分发器 =====

const EffectDispatcher = {
  _listeners: {},

  on(eventType, fn) {
    if (!this._listeners[eventType]) this._listeners[eventType] = [];
    this._listeners[eventType].push(fn);
  },

  dispatch(event) {
    const handlers = this._listeners[event.type];
    if (handlers) {
      for (const fn of handlers) fn(event);
    }
  },

  dispatchAll(events) {
    for (const event of events) {
      this.dispatch(event);
    }
    // 暗坑2修复：消费后清空事件队列，防止累积和重复触发
    events.length = 0;
  }
};

// 注册孢子命中事件处理器（扣血、A5毒伤、C3击退、命中辉光）
EffectDispatcher.on('sporeHit', (event) => {
  const { target: v, damage, source: b } = event;
  v.hp -= damage;

  // A5: 毒性蛋白
  if (GeneRegistry.isActive('A5') && !v._poisonTimer) {
    v._poisonTimer = 180;
    v._poisonDps = GeneRegistry.getLevel('A5') === 2 ? 0.45 : 0.3;
  }

  // C3: 击退
  if (GeneRegistry.isActive('C3')) {
    const gl3 = getGeneLinkContext();
    const knockChance = GeneRegistry.getLevel('C3') === 2 ? 0.30 : 0.20;
    let knockDist = GeneRegistry.getLevel('C3') === 2 ? 120 : 80;
    // C3联动: 噬菌体纤维×亲和力 - 击退+50%
    if (gl3.hasC3 && gl3.knockbackBonus > 0) knockDist *= (1 + gl3.knockbackBonus);
    if (Math.random() < knockChance) {
      const angle = Math.random() * Math.PI * 2;
      v.x += Math.cos(angle) * knockDist;
      v.y += Math.sin(angle) * knockDist;
      v.x = Math.max(0, Math.min(W - v.w, v.x));
      v.y = Math.max(0, Math.min(H - v.h, v.y));
    }
  }

  // 命中辉光（非击杀）
  const isPierce = b && b._pierceCount > 0;
  spawnHitGlow(v.x + v.w / 2, v.y + v.h / 2, fermentTimer > 0, isPierce, v.type, event.isWeak);

  // C1联动: 冷冻蛋白×低温抑制 - 额外冻结概率+10%
  const glC1 = getGeneLinkContext();
  if (glC1.hasC1 && glC1.freezeChanceBonus > 0 && Math.random() < glC1.freezeChanceBonus) {
    if (!v._frostStack) v._frostStack = 0;
    v._frostStack++;
    if (v._frostStack >= 3) {
      v._frostStack = 0;
      v._frozenTimer = 120;
      v.speedX = 0; v.speedY = 0;
    } else {
      v.speedX *= 0.4; v.speedY *= 0.4;
    }
  }
});

// 注册孢子命中→击杀转换（HP归零时发射virusKill事件）
EffectDispatcher.on('sporeHit', (event) => {
  const { target: v, source: b } = event;
  if (v.hp > 0) return; // 只在HP归零时处理

  // 标记击杀
  emitEvent({
    type: 'virusKill',
    target: v,
    x: v.x + v.w / 2,
    y: v.y + v.h / 2,
    source: b,
  });
});

// 注册病毒死亡事件处理器（击杀统计、掉落、粒子、衣壳残影、RSV分裂）
EffectDispatcher.on('virusKill', (event) => {
  const { target: v, x, y } = event;
  // v463: 软上限撤退病毒（淡出离场）不计分、不产 GTP、不掉落
  if (v.retreating) { v.alive = false; return; }
  v.alive = false;
  killCount++;
  // pace-boss-ending v1.1 §3.4：连杀计数（仅玩家孢子击杀累计，环境击杀不计）
  killStreak++;
  if (killStreak > killStreakPeak) killStreakPeak = killStreak;
  // F5 连杀里程碑（§4.2 playKillStreak）：达 10/20/30 触发一次；断连(killStreak=0)不发声（每次连杀递增恰穿阈值一次）
  if (killStreak === 10 || killStreak === 20 || killStreak === 30) {
    AudioEngine.playKillStreak(killStreak / 10);
  }
  totalKills++;
  // 新手引导：首次击杀
  if (!tutorialTips.firstKill) {
    tutorialTips.firstKill = true;
    showTutorialTip(TUTORIAL_TIPS.firstKill);
  }
  if (killCounts[v.type] !== undefined) killCounts[v.type]++;
  killDamageBonus += 0.005; // 每击杀+0.005攻击力（削弱50%）
  if (fermentTimer <= 0) {
    const killAtp = 0.25 + (v ? v.maxHp * 0.01 : 0);
    const atpGain = killAtp * getAtpGainMultiplier();
    const fillRatio = (1 - atp / getAtpCap());
    atp = Math.min(getAtpCap(), atp + atpGain * fillRatio);
    // v460: A7 甲流亲和 — 击杀甲型流感病毒(influenza)额外获得 killGtpBonus 比例的 GTP
    if (GeneRegistry.isActive('A7') && v && v.type === 'influenza') {
      const a7 = GENE_CONFIG['A7'];
      const bonus = GeneRegistry.getLevel('A7') === 2 ? a7.lv2Params.killGtpBonus : a7.baseParams.killGtpBonus;
      atp = Math.min(getAtpCap(), atp + atpGain * bonus * fillRatio);
    }
  }
  const glucoseMult = GeneRegistry.isActive('U3') ? (GeneRegistry.getLevel('U3') === 2 ? 2.0 : 1.5) : 1.0;
  const gNum = Math.round(v.maxHp * 10 * getComboMultiplier() * glucoseMult);
  glucose += gNum;
  // 反馈优化(4.1): 击杀浮动"+N"数字，确认击杀并提供数值奖励
  if (floatingTexts.length < PARTICLE_LIMITS.floatingTexts) {
    floatingTexts.push({ x: x, y: y - 20, text: '+' + gNum, alpha: 1, scale: 1.0, vy: -2.5, life: 60, maxLife: 60, color: '#FFD700', strokeColor: '#000' });
  }
  onKill();
  waveKillCount++;
  AudioEngine.playKill();
  triggerHitstop(2);

  spawnKillParticles(x, y, v.type);
  // 腺病毒衣壳残影（Boss战期间不生成，避免衣壳永久残留）
  if (v.type === 'adenovirus' && !bossPhase) {
    const debrisCount = 3 + Math.floor(Math.random() * 3);
    for (let d = 0; d < debrisCount; d++) {
      capsidDebris.push({
        x: v.x + Math.random() * v.w * 0.8,
        y: v.y + Math.random() * v.h * 0.8,
        w: Math.round(8 * ENTITY_SCALE),
        h: Math.round(8 * ENTITY_SCALE),
        life: 90, maxLife: 90, // v470（eng-lead）：缩短衣壳残影存活（3s→1.5s），降低对身后病毒的过度掩护
      });
    }
  }

  // RSV 合胞体分裂
  if (v._fused && v._fusionCount > 0 && !v._child) {
    for (let s = 0; s < 2; s++) {
      viruses.push({
        x: v.x + (Math.random() - 0.5) * 40,
        y: v.y + (Math.random() - 0.5) * 20,
        w: Math.round(v.w * 0.5), h: Math.round(v.h * 0.5),
        speedX: 0, speedY: v.speedY * 0.8,
        hp: Math.ceil(v.maxHp * 0.3), maxHp: Math.ceil(v.maxHp * 0.3),
        type: 'rsv', level: v.level, color: v.color, alive: true,
        rot: 0, rotSpeed: (Math.random() - 0.5) * 0.02,
        sparkTimer: 0, sparkPhase: Math.random() * Math.PI * 2,
        _child: true, _fused: false, _fusionCount: 0,
      });
    }
  }

  // 传染溅射组合技：扩大爆炸范围
  if (comboActive('infectious_splash')) {
    const combo = ITEM_COMBOS.find(c => c.id === 'infectious_splash');
    const rangeBonus = combo.getRangeBonus(damageCount, chainCount);
    for (const nearby of viruses) {
      if (!nearby.alive || nearby === v) continue;
      const dist = Math.hypot(nearby.x + nearby.w / 2 - v.x - v.w / 2, nearby.y + nearby.h / 2 - v.y - v.h / 2);
      if (dist < 100 * rangeBonus) {
        nearby.hp -= sporeDamage * 0.3 * rangeBonus;
        if (nearby.hp <= 0) {
          emitEvent({ type: 'virusKill', target: nearby, x: nearby.x + nearby.w / 2, y: nearby.y + nearby.h / 2 });
        }
      }
    }
  }
});

// 注册基因触发事件处理器（A1克隆、A3裂解、RNA Explosion链式、GPCR引力波、STE2链式）
EffectDispatcher.on('sporeHit', (event) => {
  const { target: v, source: b } = event;
  if (v.hp > 0) return;

  // A1: 孢子克隆
  const glA1 = getGeneLinkContext();
  const a1Chance = GeneRegistry.getLevel('A1') === 2 ? 0.35 : 0.25;
  if (GeneRegistry.isActive('A1') && Math.random() < a1Chance) {
    const angle = (Math.random() - 0.5) * 30 * Math.PI / 180;
    const cs = sporesPool.acquire();
    if (cs) {
      cs.x = b.x; cs.y = b.y;
      cs.w = Math.round(6 * ENTITY_SCALE); cs.h = Math.round(15 * ENTITY_SCALE);
      cs.speedX = 0; cs.speedY = -8; cs.alive = true;
      cs.x += Math.sin(angle) * 10;
      if (GeneRegistry.isSynergyActive('rnaExplosion')) {
        cs._hasChain = true;
      }
    }
    // A1联动: RNA复制酶×多价结合 - 额外分裂孢子+1
    if (glA1.hasA1 && glA1.splitBonus > 0) {
      for (let s = 0; s < glA1.splitBonus; s++) {
        const cs2 = sporesPool.acquire();
        if (cs2) {
          const angle2 = (Math.random() - 0.5) * 30 * Math.PI / 180;
          cs2.x = b.x; cs2.y = b.y;
          cs2.w = Math.round(6 * ENTITY_SCALE); cs2.h = Math.round(15 * ENTITY_SCALE);
          cs2.speedX = Math.sin(angle2) * 2; cs2.speedY = -8; cs2.alive = true;
        }
      }
    }
  }

  // A3: 裂解酶
  if (GeneRegistry.isActive('A3')) {
    const killX = v.x + v.w / 2, killY = v.y + v.h / 2;
    spawnKillParticles(killX, killY, v.type, false, true);
    // A3联动: 裂解酶×链式传染 - 爆炸范围+50%,连锁伤害+50%
    const glA3 = getGeneLinkContext();
    const explosionRange = (GeneRegistry.getLevel('A3') === 2 ? 120 : 80) * (1 + glA3.explosionRangeBonus);
    const explosionDmg = sporeDamage * (GeneRegistry.getLevel('A3') === 2 ? 0.5 : 0.3) * (1 + glA3.chainDamageBonus);
    for (let k = 0; k < viruses.length; k++) {
      if (!viruses[k].alive) continue;
      const dx = killX - (viruses[k].x + viruses[k].w / 2);
      const dy = killY - (viruses[k].y + viruses[k].h / 2);
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < explosionRange) {
        viruses[k].hp -= explosionDmg;
        if (viruses[k].hp <= 0) {
          // 触发连锁击杀
          emitEvent({ type: 'virusKill', target: viruses[k], x: viruses[k].x + viruses[k].w / 2, y: viruses[k].y + viruses[k].h / 2 });
        }
      }
    }
  }

  // RNA Explosion 链式
  if (GeneRegistry.isSynergyActive('rnaExplosion') && b._hasChain) {
    const killX = v.x + v.w / 2, killY = v.y + v.h / 2;
    let closestDist = 80, closestIdx = -1;
    for (let k = 0; k < viruses.length; k++) {
      if (!viruses[k].alive) continue;
      const dx = killX - (viruses[k].x + viruses[k].w / 2);
      const dy = killY - (viruses[k].y + viruses[k].h / 2);
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < closestDist) { closestDist = dist; closestIdx = k; }
    }
    if (closestIdx >= 0) {
      viruses[closestIdx].hp -= sporeDamage * 0.3;
      if (viruses[closestIdx].hp <= 0) {
        emitEvent({ type: 'virusKill', target: viruses[closestIdx], x: viruses[closestIdx].x + viruses[closestIdx].w / 2, y: viruses[closestIdx].y + viruses[closestIdx].h / 2 });
      }
    }
  }

  // GPCR 引力波（clusterTimer）
  if (clusterTimer > 0) {
    const hitX = b.x, hitY = b.y;
    for (let k = 0; k < viruses.length; k++) {
      if (!viruses[k].alive || viruses[k] === v) continue;
      const dx = hitX - (viruses[k].x + viruses[k].w / 2);
      const dy = hitY - (viruses[k].y + viruses[k].h / 2);
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 120 && dist > 0) {
        const pullStrength = 2;
        viruses[k].x += (dx / dist) * pullStrength;
        viruses[k].y += (dy / dist) * pullStrength;
        viruses[k].hp -= sporeDamage / 60;
        if (viruses[k].hp <= 0) {
          emitEvent({ type: 'virusKill', target: viruses[k], x: viruses[k].x + viruses[k].w / 2, y: viruses[k].y + viruses[k].h / 2 });
        }
      }
    }
  }

  // STE2 链式传染（chainCount）
  if (chainCount > 0) {
    let closestDist = 80, closestIdx = -1;
    for (let k = 0; k < viruses.length; k++) {
      if (!viruses[k].alive || viruses[k] === v) continue;
      const dx = (v.x + v.w / 2) - (viruses[k].x + viruses[k].w / 2);
      const dy = (v.y + v.h / 2) - (viruses[k].y + viruses[k].h / 2);
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < closestDist) { closestDist = dist; closestIdx = k; }
    }
    if (closestIdx >= 0) {
      viruses[closestIdx].hp -= sporeDamage * getPhaseChainMultiplier() * chainCount;
      if (viruses[closestIdx].hp <= 0) {
        emitEvent({ type: 'virusKill', target: viruses[closestIdx], x: viruses[closestIdx].x + viruses[closestIdx].w / 2, y: viruses[closestIdx].y + viruses[closestIdx].h / 2 });
      }
      // 基因-道具联动：链式传染
      const glChain = getGeneLinkContext();
      // H1联动: 自噬×链式传染 - 连锁伤害转载量清除
      if (glChain.hasH1 && glChain.chainCleanse > 0) {
        viralLoad = Math.max(0, viralLoad - glChain.chainCleanse);
      }
      // C2联动: 群体抑制×链式传染 - 连锁传染触发减速
      if (glChain.hasC2 && glChain.chainSlow) {
        if (!viruses[closestIdx]._chainSlowed) {
          viruses[closestIdx]._chainSlowed = true;
          viruses[closestIdx].speedX *= 0.5;
          viruses[closestIdx].speedY *= 0.5;
        }
      }
    }
  }
});


function getGeneBuds() {
  if (!player || !player.alive) return [];
  const buds = [];
  const slots = ['attack', 'defense', 'special', 'utility', 'sustain', 'control'];
  const positions = [
    { dx: 0, dy: -30 },
    { dx: -25, dy: -10 },
    { dx: 25, dy: -10 },
  ];
  const colors = {
    attack: '#E57373', defense: '#66BB6A', special: '#C9A66B',
    utility: '#FFA726', sustain: '#26C6DA', control: '#AB47BC',
  };
  let budIndex = 0;
  for (const slot of slots) {
    const geneId = activeGenes[slot];
    if (geneId && budIndex < 3) {
      buds.push({
        geneId,
        color: colors[slot] || '#FFFFFF',
        pos: positions[budIndex],
        level: GeneRegistry.getLevel(geneId),
        bornTime: geneBudBornTimes[geneId] || gameTime,
      });
      budIndex++;
    }
  }
  return buds;
}


function renderGeneBuds() {
  if (!player || !player.alive) return;

  const buds = [];
  const slots = ['attack', 'defense', 'special', 'utility', 'sustain', 'control'];
  const positions = [
    { dx: 0, dy: -30 },
    { dx: -25, dy: -10 },
    { dx: 25, dy: -10 },
  ];
  const colors = {
    attack: '#E57373', defense: '#66BB6A', special: '#C9A66B',
    utility: '#FFA726', sustain: '#26C6DA', control: '#AB47BC',
  };

  let budIndex = 0;
  for (const slot of slots) {
    const geneId = activeGenes[slot];
    if (geneId && budIndex < 3) {
      // v420: 记录首次出现时间
      if (geneBudBornTimes[geneId] === undefined) {
        geneBudBornTimes[geneId] = gameTime;
      }
      buds.push({
        geneId,
        color: colors[slot] || '#FFFFFF',
        pos: positions[budIndex],
        level: GeneRegistry.getLevel(geneId),
        bornTime: geneBudBornTimes[geneId],
      });
      budIndex++;
    }
  }

  const cx = player.x + player.w / 2;
  const cy = player.y + player.h / 2;

  for (let i = 0; i < buds.length; i++) {
    const bud = buds[i];
    const bx = cx + bud.pos.dx;
    const by = cy + bud.pos.dy;
    const baseSize = 8;

    // v420: 脉动 — ±2px, 1.0s cycle
    const pulse = Math.sin(gameTime * 0.1 + i) * 2;
    const size = baseSize + pulse;

    // v420: 新生成长 — 0.3s内从0→1缩放，带金色光晕
    const age = gameTime - bud.bornTime;
    let growthScale = 1;
    if (age < 18) {
      growthScale = age / 18;
      // 金色光晕
      // iGEM Perf: Manual globalAlpha save/restore
      const _ga = ctx.globalAlpha;
      ctx.globalAlpha = 0.5 * (1 - growthScale);
      ctx.fillStyle = COL.gold;
      ctx.shadowColor = COL.gold;
      ctx.shadowBlur = Math.round(6 * UI_SCALE);
      ctx.beginPath();
      ctx.arc(bx, by, baseSize * growthScale + 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = _ga;
    }

    const drawSize = size * growthScale;

    ctx.fillStyle = bud.color;
    ctx.beginPath();
    ctx.arc(bx, by, drawSize, 0, Math.PI * 2);
    ctx.fill();

    if (bud.level === 2) {
      ctx.strokeStyle = '#FFD700';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, by, drawSize + 2, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#FFD700';
      ctx.font = `${FS.caption()}px ${TYPO.fontFamily}`;
      ctx.textAlign = 'center';
      ctx.fillText('★', bx, by - drawSize - 4);
    }
  }

  // Synergy connection lines
  if (GeneRegistry.isSynergyActive('rna_explosion') ||
      GeneRegistry.isSynergyActive('ab_factory') ||
      GeneRegistry.isSynergyActive('iron_cell')) {
    const synergyAlpha = (Math.sin(gameTime * 0.1) + 1) / 2 * 0.5 + 0.3;
    ctx.strokeStyle = 'rgba(255, 215, 0, ' + synergyAlpha + ')';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]);
    for (let i = 0; i < buds.length; i++) {
      for (let j = i + 1; j < buds.length; j++) {
        ctx.beginPath();
        ctx.moveTo(cx + buds[i].pos.dx, cy + buds[i].pos.dy);
        ctx.lineTo(cx + buds[j].pos.dx, cy + buds[j].pos.dy);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);

    // v420: 组合进化流动粒子 — along the line between bud positions
    // iGEM Layout Strategy: Golden flowing particles between gene buds
    // to visually reinforce the "synergy/combo" narrative.
    if (geneLinkParticles.length < PARTICLE_LIMITS.geneLinkParticles && gameTime % 5 === 0 && buds.length >= 2) {
      for (let i = 0; i < buds.length; i++) {
        for (let j = i + 1; j < buds.length; j++) {
          const x1 = cx + buds[i].pos.dx;
          const y1 = cy + buds[i].pos.dy;
          const x2 = cx + buds[j].pos.dx;
          const y2 = cy + buds[j].pos.dy;
          geneLinkParticles.push({
            x: x1, y: y1,
            x1, y1, x2, y2,
            t: Math.random(),
            speed: 0.008 + Math.random() * 0.012,
            life: 120, maxLife: 120,
            alpha: 0.8,
          });
        }
      }
    }
  }

  // v420: 更新和绘制基因连线流动粒子
  for (let i = geneLinkParticles.length - 1; i >= 0; i--) {
    const gp = geneLinkParticles[i];
    gp.t += gp.speed;
    gp.life--;
    if (gp.life <= 0 || gp.t >= 1) {
      geneLinkParticles[i] = geneLinkParticles[geneLinkParticles.length - 1];
      geneLinkParticles.pop();
      continue;
    }
    gp.alpha = Math.min(1, gp.life / 60) * 0.7;
    // 使用quadraticCurveTo绘制弧形流动轨迹
    const t = gp.t;
    const midX = (gp.x1 + gp.x2) / 2;
    const midY = (gp.y1 + gp.y2) / 2 - 8;
    const px = (1 - t) * (1 - t) * gp.x1 + 2 * (1 - t) * t * midX + t * t * gp.x2;
    const py = (1 - t) * (1 - t) * gp.y1 + 2 * (1 - t) * t * midY + t * t * gp.y2;
    // iGEM Perf: Manual globalAlpha save/restore
    const _ga = ctx.globalAlpha;
    ctx.globalAlpha = gp.alpha;
    ctx.fillStyle = COL.gold;
    ctx.shadowColor = COL.gold;
    ctx.shadowBlur = Math.round(4 * UI_SCALE);
    ctx.beginPath();
    ctx.arc(px, py, Math.round(2 * ENTITY_SCALE), 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = _ga;
  }
}

// iGEM Layout Strategy: Synergy card — floating notification when combination evolution

function showSynergyCard(name, description) {
  synergyCard = { name, description, timer: 90 };
}


function renderSynergyCard() {
  if (!synergyCard || synergyCard.timer <= 0) return;

  const alpha = synergyCard.timer > 70 ? (90 - synergyCard.timer) / 20 :
                synergyCard.timer < 20 ? synergyCard.timer / 20 : 1;

  const cardW = 300;
  const cardH = 120;
  const cardX = W / 2 - cardW / 2;
  const cardY = H / 2 - cardH / 2;

  // iGEM Perf: Manual globalAlpha save/restore instead of ctx.save/restore
  const _ga = ctx.globalAlpha;
  ctx.globalAlpha = alpha;

  ctx.fillStyle = 'rgba(212, 168, 75, 0.15)';
  ctx.strokeStyle = 'rgba(212, 168, 75, 0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 12);
  ctx.fill();
  ctx.stroke();

  // iGEM Layout Strategy: 使用 FS 常量替代硬编码 18px/14px 字号
  ctx.fillStyle = COL.gold;
  ctx.font = `bold ${FS.body()}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.fillText(synergyCard.name, W / 2, cardY + 35);

  ctx.fillStyle = COL.text;
  ctx.font = `${FS.small()}px ${TYPO.fontFamily}`;
  // iGEM Layout Strategy: 使用 safeDrawText 确保描述文本不溢出，最多3行
  const descMaxW = cardW - 40;
  const descLH = FS.small() * TYPO.lineHeight.normal;
  safeDrawText(ctx, synergyCard.description, W / 2 - descMaxW / 2, cardY + 60, descMaxW, descLH, 3);

  ctx.globalAlpha = _ga;
}

// iGEM Layout Strategy: Boss warning — pre-wave visual alert for antigen mutation,
// pulsing red text at top of screen to build tension.

// v450: 波次间喘息阶段 - 更新逻辑
function updateBreather() {
  if (!breatherPhase) return;
  breatherTimer--;
  if (breatherTimer <= 0) {
    breatherPhase = false;
    currentTip = null;
    freezeTimer = 0; // 清除冻结计时器，允许波次开始
    // 触发波次开始
    // ENG-NARR-001: 波次开始逻辑统一收敛到 narrative-director.resolveIntermission（单源），
    // 同时服务于 standard 喘息分支与 finishDialogue（预览 / 阶段过渡衔接）。
    resolveIntermission();
  }
}

// v450: 波次间喘息阶段 - 渲染
function renderBreatherScreen() {
  if (!breatherPhase || breatherTimer <= 0) return;
  
  // 半透明暗色遮罩
  const progress = breatherTimer / breatherDuration;
  const fadeIn = Math.min(1, (breatherDuration - breatherTimer) / 30); // 0.5秒淡入
  const fadeOut = Math.min(1, breatherTimer / 60); // 1秒淡出
  const alpha = Math.min(fadeIn, fadeOut);
  
  // 背景遮罩
  ctx.fillStyle = 'rgba(1, 6, 15, ' + (0.55 * alpha) + ')';
  ctx.fillRect(0, 0, W, H);
  
  // 中央大字 "Phase X 完成！"
  
  // iGEM Perf: Manual property save
  var _ga = ctx.globalAlpha;
  var _ta = ctx.textAlign;
  var _tb = ctx.textBaseline;
  
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  
  // 金色光晕大字 — iGEM Layout Strategy: 使用 FS 常量作为基础字号，pulse 缩放实现呼吸动画
  const pulse = 1 + Math.sin(gameTime * 0.08) * 0.03;
  ctx.save();
  ctx.translate(W / 2, H * 0.35);
  ctx.scale(pulse, pulse);
  ctx.font = `bold ${FS.title()}px ${TYPO.fontFamily}`;
  ctx.shadowColor = COL.gold;
  ctx.shadowBlur = Math.round(30 * UI_SCALE);
  ctx.fillStyle = COL.gold;
  ctx.fillText('Phase ' + (waveNumber - 1) + t('ui.phase_done'), 0, 0);
  ctx.shadowBlur = 0;
  ctx.restore();
  
  // Tips卡片
  if (currentTip) {
    var tipCardW = Math.min(W * 0.8, 560);
    var tipCardX = (W - tipCardW) / 2;
    
    // v450: Dynamic card height based on text length
    var tipLines = wrapText(ctx, currentTip.text, tipCardW - Math.round(40 * UI_SCALE));
    var tipCardH = Math.round(80 * UI_SCALE) + Math.max(0, tipLines.length - 1) * Math.round(22 * UI_SCALE);
    var tipCardY = H * 0.52 - (tipCardH - Math.round(80 * UI_SCALE)) / 2;
    
    // 半透明卡片背景 - 透明化处理
    ctx.fillStyle = 'rgba(20, 25, 45, ' + (0.45 * alpha) + ')';
    ctx.strokeStyle = 'rgba(201, 166, 107, ' + (0.4 * alpha) + ')';
    ctx.lineWidth = Math.round(1.5 * UI_SCALE);
    ctx.beginPath();
    ctx.roundRect(tipCardX, tipCardY, tipCardW, tipCardH, Math.round(10 * UI_SCALE));
    ctx.fill();
    ctx.stroke();
    
    // 分类标签
    var catColors = { '游戏机制': '#448aff', '小秘诀': '#FFA726', '生物背景': '#66BB6A', '项目介绍': '#E57373' };
    var catColor = catColors[currentTip.category] || '#448aff';
    ctx.fillStyle = catColor;
    // iGEM Layout Strategy: 使用 FS 常量替代硬编码字号
    ctx.font = `bold ${FS.caption()}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'left';
    ctx.fillText('[' + currentTip.category + ']', tipCardX + Math.round(16 * UI_SCALE), tipCardY + Math.round(20 * UI_SCALE));
    
    // Tip文字 — 使用 safeDrawText 确保不溢出，最多4行
    ctx.fillStyle = COL.text;
    ctx.font = `${FS.small()}px ${TYPO.fontFamily}`;
    var tipMaxW = tipCardW - Math.round(32 * UI_SCALE);
    var tipLH = FS.small() * TYPO.lineHeight.normal;
    safeDrawText(ctx, currentTip.text, tipCardX + Math.round(16 * UI_SCALE), tipCardY + Math.round(44 * UI_SCALE), tipMaxW, tipLH, UISpec.layout.maxLinesTip);
  }
  
  // 跳过提示
  var skipAlpha = alpha * (0.5 + Math.sin(gameTime * 0.06) * 0.3);
  ctx.fillStyle = 'rgba(200, 200, 200, ' + skipAlpha + ')';
  ctx.font = `${FS.caption()}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.fillText(t('ui.skip'), W / 2, H * 0.72);
  
  // 进度条
  var barW = Math.round(200 * UI_SCALE);
  var barH = Math.round(4 * UI_SCALE);
  var barX = (W - barW) / 2;
  var barY = H * 0.78;
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(barX, barY, barW, barH);
  ctx.fillStyle = COL.gold;
  ctx.fillRect(barX, barY, barW * progress, barH);
  
  ctx.globalAlpha = _ga;
  ctx.textAlign = _ta;
  ctx.textBaseline = _tb;
}

// 跳过喘息阶段
function skipBreather() {
  if (!breatherPhase) return;
  breatherTimer = 0;
  updateBreather();
}

function drawGeneSlots() {
  const slotSize = UISpec.geneSlot.size();
  const slotGap = UISpec.geneSlot.gap();
  const startX = W - LAYOUT.sidePad - slotSize * 3 - slotGap * 2;
  const startY = LAYOUT.topHudH + Math.round(60 * UI_SCALE);
  
  // 获取已填充的3个槽位（按获取顺序）
  const filledSlots = [];
  for (const entry of geneAcquireOrder) {
    if (activeGenes[entry.archetype] === entry.geneId) {
      filledSlots.push({ geneId: entry.geneId, archetype: entry.archetype });
    }
  }
  // 补充剩余活跃基因（兼容直接赋值的情况）
  if (filledSlots.length === 0) {
    for (const archetype of Object.keys(activeGenes)) {
      if (activeGenes[archetype]) {
        filledSlots.push({ geneId: activeGenes[archetype], archetype });
      }
    }
  }
  
  for (let i = 0; i < 3; i++) {
    const sx = startX + i * (slotSize + slotGap);
    const sy = startY;
    const cx = sx + slotSize / 2;
    const cy = sy + slotSize / 2;
    
    if (i < filledSlots.length) {
      const slot = filledSlots[i];
      const color = ARCHETYPE_COLORS[slot.archetype] || '#888';
      drawGeneIcon(ctx, cx, cy, slotSize, slot.geneId, color);
      // 已升级基因显示金色星标
      if (GeneRegistry.getLevel(slot.geneId) === 2) {
        ctx.fillStyle = COL.gold;
        ctx.font = `${FS.small()}px ${TYPO.fontFamily}`;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'top';
        ctx.fillText('★', sx + slotSize, sy - 2);
        ctx.textAlign = 'start';
        ctx.textBaseline = 'alphabetic';
      }
    } else {
      // 空槽位：灰色虚线框
      ctx.strokeStyle = 'rgba(255,255,255,0.15)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.roundRect(sx, sy, slotSize, slotSize, 6); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.font = `${FS.small()}px ${TYPO.fontFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+', cx, cy);
    }
  }
  
  // 激活组合进化金色连接线
  if (activeSynergies.length > 0 && filledSlots.length >= 2) {
    for (let i = 0; i < filledSlots.length - 1; i++) {
      for (let j = i + 1; j < filledSlots.length; j++) {
        const g1 = filledSlots[i].geneId;
        const g2 = filledSlots[j].geneId;
        for (const syn of SYNERGY_RULES) {
          if (syn.requires.includes(g1) && syn.requires.includes(g2) && activeSynergies.includes(syn.id)) {
            // 找到对应槽位索引
            const si = i; // filledSlots[i] 对应槽位 i
            const sj = j;
            const x1 = startX + si * (slotSize + slotGap) + slotSize / 2;
            const x2 = startX + sj * (slotSize + slotGap) + slotSize / 2;
            const y1 = startY + slotSize;
            const y2 = startY + slotSize;
            ctx.strokeStyle = COL.gold;
            ctx.globalAlpha = 0.5 + Math.sin(gameTime / 30) * 0.3;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x1, y1 + 4);
            ctx.quadraticCurveTo((x1 + x2) / 2, y1 + 20, x2, y2 + 4);
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
        }
      }
    }
  }
}

// ---- HUD ----

// iGEM Layout: Human-readable effect summary from baseParams (module scope, shared by renderGeneSelection & handleGeneClick)
var PARAM_LABELS = {
  splitChance: t('system.param.splitChance'), splitDamage: t('system.param.splitDamage'), ignoreResist: t('system.param.ignoreResist'), pierceCount: t('system.param.pierceCount'),
  explosionRange: t('system.param.explosionRange'), explosionDamage: t('system.param.explosionDamage'), trackAngle: t('system.param.trackAngle'), trackRange: t('system.param.trackRange'),
  toxinDps: t('system.param.toxinDps'), toxinMaxStack: t('system.param.toxinMaxStack'), burstDamage: t('system.param.burstDamage'),
  extraSpores: t('system.param.extraSpores'), lockRange: t('system.param.lockRange'), damageReduce: t('system.param.damageReduce'), decayBoost: t('system.param.decayBoost'),
  highLoadResist: t('system.param.highLoadResist'), collisionReduce: t('system.param.collisionReduce'), pierceReduce: t('system.param.pierceReduce'),
  speedBoost: t('system.param.speedBoost'), slowResist: t('system.param.slowResist'), clearPercent: t('system.param.clearPercent'), clearInterval: t('system.param.clearInterval'),
  debuffReduce: t('system.param.debuffReduce'), triggerBonus: t('system.param.triggerBonus'), speedBonus: t('system.param.speedBonus'),
  atpRegen: t('system.param.atpRegen'), atpKillBonus: t('system.param.atpKillBonus'), fermentDuration: t('system.param.fermentDuration'), fermentCooldown: t('system.param.fermentCooldown'),
  threshold: t('system.param.threshold'), clearAmount: t('system.param.clearAmount'), cooldown: t('system.param.cooldown'), freezeChance: t('system.param.freezeChance'),
  slowAmount: t('system.param.slowAmount'), freezeStack: t('system.param.freezeStack'), maxSlow: t('system.param.maxSlow'), fusionWeaken: t('system.param.fusionWeaken'),
  maxResist: t('system.param.maxResist'), barrierHp: t('system.param.barrierHp'), regenTime: t('system.param.regenTime'),
  shieldActive: t('system.param.shieldActive'), splashActive: t('system.param.splashActive'), attackBonus: t('system.archetype.attack'), glucoseThreshold: t('system.param.glucoseThreshold'),
  atpOverflow: t('system.param.atpOverflow'), fermentStack: t('system.param.fermentStack'), allLevelBonus: t('system.param.allLevelBonus'), newGeneStartLevel: t('system.param.newGeneStartLevel'),
};
function formatParam(key, val) {
  if (typeof val === 'boolean') return val ? PARAM_LABELS[key] || key : '';
  if (val < 1 && val > 0) return '+' + Math.round(val * 100) + '% ' + (PARAM_LABELS[key] || key);
  if (val >= 1) return '+' + val + ' ' + (PARAM_LABELS[key] || key);
  return '';
}
function getGeneSummary(gene) {
  if (!gene.baseParams) return '';
  var parts = [];
  for (var k in gene.baseParams) {
    var s = formatParam(k, gene.baseParams[k]);
    if (s) parts.push(s);
  }
  return parts.slice(0, 2).join('，');
}

// v460: 完整重写基因选择界面 — 命中/绘制几何复用
// v470 A7: 2×2 网格，支持 4 个阶段奖励选项（easy/normal 4 槽，hard 3 槽）
var _geneSelLayout = null;

function computeGeneCardLayout() {
  // === v479: 单列竖向布局（3 卡竖排，卡片更宽更高）===
  const sideMargin = Math.round(48 * UI_SCALE);
  const cardGap = Math.round(26 * UI_SCALE);
  const cardW = W - sideMargin * 2;

  // 顶部标题区
  const titleY = Math.round(H * 0.055);
  const subtitleY = titleY + Math.round(40 * UI_SCALE);
  const startY = subtitleY + Math.round(44 * UI_SCALE);

  // === 卡片内部版式（自上而下，适度压缩以容纳 2 行） ===
  const padX = 24;
  const headerH = 44;
  const iconBlockH = 88;     // icon 72 + 上下空隙
  const nameH = 30;
  const enH = 22;
  const descGap = 14;
  const lineH = 28;
  const summaryH = 26;
  const summaryGap = 10;
  const buffHintH = 40;     // v497: 通俗化buff提示区高度（含背景条+间距）
  const upgradeH = 24;
  const synergyH = 22;
  const synergyGap = 10;
  const footerPad = 16;
  const ctaH = 44;

  // 先算一次 height 作 maxBodyH
  const computeBodyH = (gene, descLines, summary, hints, isUpgrade) => {
    const descH = Math.min(descLines.length, 4) * lineH;
    const sumH = summary ? summaryH + summaryGap : 0;
    const bh = gene.buffHint ? buffHintH : 0;   // v497: buffHint 区域高度
    const upH = isUpgrade ? upgradeH + summaryGap : 0;
    const synH = hints.length > 0 ? synergyH + synergyGap : 0;
    return headerH + iconBlockH + nameH + enH + descGap + descH + sumH + bh + upH + synH + footerPad + ctaH;
  };

  const cards = [];
  let maxBodyH = 0;
  for (let i = 0; i < geneOptions.length; i++) {
    const gid = geneOptions[i];
    const gene = GENE_CONFIG[gid];
    if (!gene) continue;
    const isUpgrade = GeneRegistry.isActive(gid);
    const descLines = wrapText(ctx, gene.desc, cardW - padX * 2);
    const summary = getGeneSummary(gene);
    const hints = getSynergyHint(gid);
    const bodyH = computeBodyH(gene, descLines, summary, hints, isUpgrade);
    if (bodyH > maxBodyH) maxBodyH = bodyH;
    cards.push({
      i, gid, gene, isUpgrade, descLines, summary, hints,
      bodyH,
    });
  }

  // 单列竖向定位：卡高按可用高度均分（不小于内容高），内容垂直居中
  const n = cards.length;
  const hintSpace = Math.round(70 * UI_SCALE);
  const availH = H - startY - hintSpace;
  const cardH = n > 0
    ? Math.max(maxBodyH, Math.floor((availH - cardGap * (n - 1)) / n))
    : maxBodyH;
  for (let idx = 0; idx < cards.length; idx++) {
    const c = cards[idx];
    c.x = sideMargin;
    c.y = startY + idx * (cardH + cardGap);
    c.w = cardW;
    c.h = cardH;
    c.vPad = Math.max(0, (cardH - c.bodyH) / 2);
  }

  const hintY = startY + n * (cardH + cardGap) + Math.round(8 * UI_SCALE);

  return {
    cardW, cardGap, sideMargin, startY,
    titleY, subtitleY,
    cards,
    hintY,
    padX, headerH, iconBlockH, nameH, enH, descGap, lineH,
    summaryH, summaryGap, upgradeH, synergyH, synergyGap,
    footerPad, ctaH,
  };
}

function renderGeneSelection() {
  if (!geneSelectionActive) return;

  bossFlashAlpha = 0;
  geneFlashAlpha = 0;

  const RARITY_COLORS = { common: '#9aa3b2', rare: '#5fa8ff', epic: '#c084fc', legendary: '#ffd54a' };
  const RARITY_LABELS = { common: t('system.rarity.common'), rare: t('system.rarity.rare'), epic: t('system.rarity.epic'), legendary: t('system.rarity.legendary') };

  // v460: 遮罩更不透明，杜绝顶部 HUD 透过来
  ctx.fillStyle = 'rgba(1, 6, 15, 0.94)';
  ctx.fillRect(0, 0, W, H);

  const layout = computeGeneCardLayout();
  _geneSelLayout = layout;

  const { cardW, titleY, subtitleY, cards, hintY, padX, headerH, iconBlockH, nameH, enH, descGap, lineH, summaryH, summaryGap, upgradeH, synergyH, synergyGap, footerPad, ctaH } = layout;

  // v470 A7: 2×2 网格窄卡，按 cardW 动态截断文本
  const enMaxChars = Math.max(20, Math.floor(cardW / 14));
  const summaryMaxChars = Math.max(14, Math.floor(cardW / 22));
  const hintMaxChars = Math.max(16, Math.floor(cardW / 22));

  // === 标题 ===
  ctx.shadowColor = COL.accentBright;
  ctx.shadowBlur = Math.round(18 * UI_SCALE);
  ctx.fillStyle = COL.accentBright;
  ctx.font = `bold ${FS.title()}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(t('ui.gene.title'), W / 2, titleY);
  ctx.shadowBlur = 0;

  ctx.fillStyle = COL.textDim;
  ctx.font = `${FS.subtitle()}px ${TYPO.fontFamily}`;
  ctx.fillText(t('ui.gene.title_en'), W / 2, subtitleY);

  for (const c of cards) {
    const { i, x, y, w, h, gid, gene, isUpgrade, descLines, summary, hints, vPad } = c;
    const cy = y + vPad;
    const rarityColor = RARITY_COLORS[gene.rarity] || '#9aa3b2';
    const slotLabel = ARCHETYPE_LABELS[gene.slot] || gene.slot;

    // === 卡背景 ===
    ctx.fillStyle = 'rgba(16, 10, 24, 0.94)';
    ctx.strokeStyle = rarityColor;
    ctx.lineWidth = isUpgrade ? 3 : 2;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, COL.cardRadius()); ctx.fill(); ctx.stroke();

    // === 顶部稀有度色条 ===
    ctx.fillStyle = rarityColor;
    ctx.beginPath();
    ctx.roundRect(x + 12, y + 8, w - 24, 4, 2);
    ctx.fill();

    // === 表头：基因 ID（左）+ 稀有度（右上）===
    ctx.textAlign = 'left';
    ctx.fillStyle = rarityColor;
    ctx.font = `bold ${TYPO.size.h3()}px ${TYPO.fontFamily}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(gid, x + padX, cy + headerH - 14);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `${TYPO.size.hudLabel()}px ${TYPO.fontFamily}`;
    ctx.fillText(RARITY_LABELS[gene.rarity] + ' · ' + slotLabel, x + w - padX, cy + headerH - 14);

    // === Icon ===
    const iconCy = cy + headerH + iconBlockH / 2;
    drawGeneIcon(ctx, x + w / 2, iconCy, 72, gid, gene.color);

    // === 中文名称 ===
    const nameY = cy + headerH + iconBlockH + nameH / 2;
    ctx.fillStyle = COL.text;
    ctx.font = `bold ${TYPO.size.h2()}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.fillText(gene.name, x + w / 2, nameY);

    // === EN 名称 ===
    const enY = nameY + nameH / 2 + enH / 2;
    ctx.fillStyle = COL.textDim;
    ctx.font = `${TYPO.size.hudLabel()}px ${TYPO.fontFamily}`;
    // 截断过长 EN（A7 2×2 网格，按 cardW 动态截断）
    const enText = gene.en.length > enMaxChars ? gene.en.slice(0, enMaxChars - 2) + '…' : gene.en;
    ctx.fillText(enText, x + w / 2, enY);

    // === 描述 ===
    const descStartY = enY + enH / 2 + descGap + lineH / 2;
    ctx.fillStyle = COL.textMuted;
    ctx.font = `${TYPO.size.body()}px ${TYPO.fontFamily}`;
    const maxDescLines = Math.min(descLines.length, 4);
    for (let li = 0; li < maxDescLines; li++) {
      ctx.fillText(descLines[li], x + w / 2, descStartY + li * lineH);
    }

    let cursorY = descStartY + (maxDescLines - 1) * lineH + lineH / 2;

    // === 简明数值 ===
    if (summary) {
      cursorY += summaryGap + lineH / 2;
      ctx.fillStyle = rarityColor;
      ctx.font = `bold ${FS.header(16)}px ${TYPO.fontFamily}`;
      const sText = summary.length > summaryMaxChars ? summary.slice(0, summaryMaxChars - 2) + '…' : summary;
      ctx.fillText('▸ ' + sText, x + w / 2, cursorY);
      cursorY += lineH / 2;
    }

    // === v497: 通俗化 buff 提示（玩家友好描述，说明具体强化了哪些方面） ===
    if (gene.buffHint) {
      cursorY += summaryGap + 2;
      // 浅色高亮背景条
      const hintW = w - padX * 2 - 8;
      const hintX = x + padX + 4;
      const hintH = Math.round(32 * UI_SCALE);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.beginPath();
      ctx.roundRect(hintX, cursorY - hintH + 4, hintW, hintH, 6);
      ctx.fill();
      // buffHint 文字（稍大字号，醒目颜色）
      ctx.fillStyle = 'rgba(255,245,220,0.92)';
      ctx.font = `${TYPO.size.body()}px ${TYPO.fontFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      // 自动换行（最多2行）
      const maxHintW = hintW - 16;
      const hintLines = wrapText(ctx, gene.buffHint, maxHintW);
      const hintLineH = TYPO.size.body() + 4;
      const hintStartY = cursorY - hintH / 2 + 2 - ((hintLines.length - 1) * hintLineH) / 2;
      for (let li = 0; li < Math.min(hintLines.length, 2); li++) {
        ctx.fillText(hintLines[li], x + w / 2, hintStartY + li * hintLineH);
      }
      cursorY += hintH + 2;
    }

    // === 升级指示 ===
    if (isUpgrade) {
      cursorY += summaryGap;
      ctx.fillStyle = '#FFE082';
      ctx.font = `bold ${FS.header(16)}px ${TYPO.fontFamily}`;
      const lv = GeneRegistry.getLevel(gid);
      ctx.fillText(`Lv ${lv}  →  Lv ${Math.min(5, lv + 1)}`, x + w / 2, cursorY);
    }

    // === 协同提示（贴底） ===
    if (hints.length > 0) {
      const sy = y + h - footerPad - ctaH - synergyGap - synergyH / 2;
      ctx.fillStyle = 'rgba(255,215,0,0.85)';
      ctx.font = `${TYPO.size.caption()}px ${TYPO.fontFamily}`;
      const hintText = `✦ ${hints[0].geneName} · ${hints[0].synergyName}`;
      ctx.fillText(hintText.length > hintMaxChars ? hintText.slice(0, hintMaxChars - 2) + '…' : hintText, x + w / 2, sy);
    }

    // === CTA: 按 N 选择（贴底色块胶囊） ===
    const ctaW = w - padX * 2;
    const ctaX = x + padX;
    const ctaY = y + h - footerPad - ctaH;
    const isHover = mouseX >= x && mouseX <= x + w && mouseY >= y && mouseY <= y + h;
    ctx.fillStyle = isHover ? rarityColor : 'rgba(255,255,255,0.10)';
    ctx.strokeStyle = rarityColor;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(ctaX, ctaY, ctaW, ctaH, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = isHover ? '#10141a' : COL.text;
    ctx.font = `bold ${TYPO.size.button()}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${t('ui.gene.select_prefix')}${i + 1}${t('ui.gene.select_suffix')}`, x + w / 2, ctaY + ctaH / 2);
  }

  // === 底部提示 ===
  ctx.fillStyle = COL.textMuted;
  ctx.font = `${TYPO.size.hudLabel()}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(t('ui.gene.hint'), W / 2, hintY);
}


function handleGeneClick(mx, my) {
  if (!geneSelectionActive) return false;
  // v460: 复用 renderGeneSelection 缓存的卡片几何，保证命中与绘制一致
  if (!_geneSelLayout || !_geneSelLayout.cards.length) {
    _geneSelLayout = computeGeneCardLayout();
  }
  for (const c of _geneSelLayout.cards) {
    if (mx >= c.x && mx <= c.x + c.w && my >= c.y && my <= c.y + c.h) {
      selectGene(c.i);
      return true;
    }
  }
  return false;
}

// ===== 基因选择数据追踪 =====

function trackGeneSelection(geneId, archetype) {
  geneSelectionLog.push({
    geneId,
    archetype,
    wave: waveNumber,
    gameTime: gameTime,
    timestamp: Date.now(),
  });
  if (geneArchetypePickCount[archetype] !== undefined) {
    geneArchetypePickCount[archetype]++;
  }
}


function gameEndStats() {
  const filled = Object.entries(activeGenes).filter(([_, v]) => v !== null);

  // Build session data for analytics
  const session = {
    date: new Date().toISOString(),
    survivalTime: Math.floor(worldTime / 60),
    wave: waveNumber,
    score: calculateFinalScore(),
    deathCause: deathCause || 'unknown',
    difficulty: difficulty,
    gameSpeed: gameSpeed,
    bossKills: currentSessionBossKills.slice(),
    itemPickups: Object.assign({}, equipmentCollectedCounts),
    genesPicked: geneSelectionLog.map(function(e) { return { geneId: e.geneId, wave: e.wave }; }),
    combo: maxCombo,
    fermentTriggers: totalFermentTriggers,
    glucose: glucose,
    snapshots: contextSnapshots.slice() // ==== P3: 用情境快照替换静态统计 ====
  };
  PlayerAnalytics.saveSession(session);
}

// 暴露开发者调试接口（仅 DEBUG 模式；生产环境不注册，避免全局污染与 console 泄漏）
if (DEBUG) {
  window.dumpGeneStats = function() {
    console.log('=== 基因选择数据导出 ===');
    console.log('选择日志 (' + geneSelectionLog.length + ' 条):');
    geneSelectionLog.forEach((entry, i) => {
      console.log(`  ${i+1}. [Wave ${entry.wave}] ${entry.geneId} (${ARCHETYPE_LABELS[entry.archetype]}) at ${entry.gameTime}s`);
    });
    console.log('流派选择次数:', geneArchetypePickCount);
    const filled = Object.entries(activeGenes).filter(([_, v]) => v !== null);
    console.log('当前槽位:', filled.map(([a, g]) => `${ARCHETYPE_LABELS[a]}:${g} (${GeneRegistry.isActive(g) ? 'Lv' + GeneRegistry.getLevel(g) : 'Lv1'})`).join(', '));
    console.log('playerGenes:', playerGenes);
    console.log('激活组合:', activeSynergies);
  };
}


function selectGene(index) {
  const geneId = geneOptions[index];
  if (!geneId) return;
  const gene = GENE_CONFIG[geneId];
  if (!gene) return;
  
  // Track analytics
  trackGeneSelection(geneId, gene.slot);
  
  // Check if already owned - upgrade
  if (GeneRegistry.isActive(geneId)) {
    GeneRegistry.apply(geneId, Math.min(5, GeneRegistry.getLevel(geneId) + 1));
  } else {
    GeneRegistry.apply(geneId, 1);
  }
  
  geneFlashAlpha = 0.5;
  geneSelectionTimer = 0;
  geneOptions = [];
  geneSelectionActive = false;
  isPaused = false;
  // v485 (手感·P2)：基因拾取数值提升提示 —— 选完基因后在玩家上方弹出「获得/升级 + 基因名 + 分类强化词」，
  // 把抽象的 geneFlashAlpha 闪烁转译为可见的「我变强了」反馈（养成正反馈）。
  if (typeof player !== 'undefined' && player && typeof spawnFloatText === 'function') {
    const _slotMap = {
      attack: '攻击强化', defense: '防御强化', utility: '机能强化',
      sustain: '续航强化', control: '控场强化', special: '终极强化',
    };
    const _cat = _slotMap[gene.slot] || '强化';
    const _verb = GeneRegistry.isActive(geneId) ? '升级' : '获得';
    const _px = player.x + player.w / 2;
    const _py = player.y - Math.round(40 * UI_SCALE);
    spawnFloatText(_px, _py, _verb + ' · ' + gene.name, '#FFD54F', { size: 20, life: 96, vy: -1.6, scale: 1.1 });
    spawnFloatText(_px, _py + Math.round(22 * UI_SCALE), _cat, '#FFF8E1', { size: 15, life: 96, vy: -1.2 });
  }
  // v479: 主 Boss 击杀 → 选完基因后推进波次（延后于击杀点，避免基因 modal 与阶段过渡重叠 / 暂停卡死）
  if (typeof pendingBossWaveAdvance !== 'undefined' && pendingBossWaveAdvance) {
    pendingBossWaveAdvance = false;
    if (typeof forceCompleteWave === 'function') forceCompleteWave();
  }
  // v482: W20 不再弹第 4 次阶段奖励面板，最终奖励由 forceCompleteWave 自动装配。
  // 移除原 _w20FinaleAfterGene 分支，防止 openStageReward 覆盖已进入的 ending 状态。
  if (typeof _w20FinaleAfterGene !== 'undefined') _w20FinaleAfterGene = false;
  // ==== P3: 记录基因选择情境快照 ====
  recordContextSnapshot('gene_select', geneId);
}


function updateGeneSelection() {
  if (geneFlashAlpha > 0) {
    geneFlashAlpha = Math.max(0, geneFlashAlpha - 0.016);
  }
}


// iGEM Perf: 双数组手动遍历，避免每仿真步 bossSpores.concat(bossSecondarySpores) 分配新数组
// （10x 速下仿真步 ~10-20 步/帧，每步分配会显著抬升 GC 压力）。行为与原式完全一致：
// 主/次级 Boss 孢子合并判定、dodge/护盾分支的 continue、致命时的 return(gameover) 均保留。
function handleBossSporePlayer() {
  if (player.invincible) return;
  for (let _sa = 0; _sa < 2; _sa++) {
    const _arr = _sa === 0 ? bossSpores : bossSecondarySpores;
    for (let i = _arr.length - 1; i >= 0; i--) {
      const bs = _arr[i];
      if (!bs.alive) continue;
      if (isColliding(bs, player)) {
        bs.alive = false;
        // D4: 细胞膜流动性 - 概率免疫碰撞
        let dodgeChance = 0;
        if (GeneRegistry.isActive('D4')) {
          dodgeChance = GeneRegistry.getLevel('D4') === 2 ? 0.75 : 0.50;
        }
        const glDef = getGeneLinkContext();
        if (glDef.hasD4 && glDef.dodgeBonus > 0) dodgeChance += glDef.dodgeBonus;
        if (GeneRegistry.isSynergyActive('ironCell') && GeneRegistry.isActive('D3') && GeneRegistry.isActive('D4')) {
          dodgeChance = Math.max(dodgeChance, 0.75);
        }
        if (dodgeChance && Math.random() < dodgeChance) continue;
        // ATP溢出护盾
        if (player._atpShield > 0) {
          const wasShield = player._atpShield;
          player._atpShield--;
          // v420: 盾碎效果
          if (wasShield <= 1) {
            const cx = player.x + player.w / 2, cy = player.y + player.h / 2;
            for (let s = 0; s < 5; s++) {
              const p = killParticlesPool.acquire();
              if (p) {
                const angle = Math.random() * Math.PI * 2;
                const speed = 3 + Math.random() * 4;
                p.x = cx; p.y = cy;
                p.vx = Math.cos(angle) * speed;
                p.vy = Math.sin(angle) * speed;
                p.life = 25; p.maxLife = 25;
                p.size = 4 + Math.random() * 3;
                p.color = 'rgba(255,255,255,0.9)';
                p.type = 'glassShard';
                p.rot = Math.random() * Math.PI * 2;
                p.rotSpeed = (Math.random() - 0.5) * 0.3;
                p.alive = true;
                activeParticleCount++;
              }
            }
            const ring = ringShockPool.acquire();
            if (ring) {
              ring.x = cx; ring.y = cy;
              ring.maxRadius = 80; ring.radius = 0;
              ring.alpha = 0.6; ring.color = '#fff';
              ring.lineWidth = 2;
              ring.maxLife = 15; ring.life = 15;
              ring.shrinkPhase = false; ring.shrinkTarget = 0;
              ring.alive = true;
            }
            if (floatingTexts.length < PARTICLE_LIMITS.floatingTexts) {
            floatingTexts.push({
              x: cx, y: cy - 20,
              text: '盾碎', alpha: 1, scale: 1.0,
              vy: -2.5, life: 113, maxLife: 113,
              color: '#fff', strokeColor: '#000',
            });
            }
          }
          continue;
        }
        // Boss孢子造成病毒负荷
        const sporeDamage = bs._viralLoad || 5;
        viralLoad += sporeDamage * getDifficultyMultipliers().viralLoadMult;
        waveHitTaken = true;
        player.invincible = true;
        player.invincibleTimer = getInvincibilityFrames();
        killStreak = 0; // pace-boss-ending v1.1 §3.4：受击清零连杀
        triggerShake(6, 10);
        // v440: 受击闪帧已移除，保留浮动伤害
        if (floatingTexts.length < PARTICLE_LIMITS.floatingTexts) {
        floatingTexts.push({
          x: player.x + player.w / 2, y: player.y - 10,
          text: '-' + sporeDamage,
          alpha: 1, scale: 1.0,
          vy: -2.5, life: 113, maxLife: 113,
          color: '#E57373', strokeColor: '#000',
        });
        }
        if (viralLoad >= getViralLoadMax()) {
          deathCause = 'boss_spore';
          setGameState('gameover');
          gameEndStats();
          AudioEngine.playGameOver();
          if (worldTime > bestTime) bestTime = worldTime;
          return;
        }
      }
    }
  }
}
