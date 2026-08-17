// ============================================================
// vfx.js — Visual effects
// ============================================================

function initBgParticles() {
  bgParticles = [];
  for (let i = 0; i < PARTICLE_LIMITS.bgParticles; i++) {
    bgParticles.push({
      x: Math.random() * W,
      y: Math.random() * H,
      size: Math.random() * Math.round(3 * ENTITY_SCALE) + 1,
      speed: Math.random() * 0.4 + 0.1,
      alpha: Math.random() * 0.4 + 0.1,
      pulse: Math.random() * Math.PI * 2,
      pulseSpeed: Math.random() * 0.03 + 0.01,
      hue: Math.random() < 0.3 ? 180 : 200,
    });
  }
  // v420: 浮游孢子背景粒子 — 半透明金色/蓝色，缓慢飘动
  sporeBgParticles.length = 0;
  for (let i = 0; i < PARTICLE_LIMITS.sporeBgParticles; i++) {
    sporeBgParticles.push({
      x: Math.random() * W,
      y: Math.random() * H,
      size: Math.random() * Math.round(4 * ENTITY_SCALE) + 2,
      speed: Math.random() * 0.2 + 0.05,
      driftX: (Math.random() - 0.5) * 0.15,
      alpha: Math.random() * 0.25 + 0.08,
      pulse: Math.random() * Math.PI * 2,
      pulseSpeed: Math.random() * 0.02 + 0.005,
      color: Math.random() < 0.5 ? '#C9A66B' : '#90CAF9',
    });
  }
}


function updateBgParticles() {
  for (const p of bgParticles) {
    p.y += p.speed;
    if (p.y > H) {
      p.y = -5;
      p.x = Math.random() * W;
    }
  }
  // v420: 更新孢子背景粒子 — 根据波次调整密度和速度
  // iGEM Perf: 硬上限 90，超出时清理越界粒子防止内存泄漏
  const SPORE_HARD_CAP = 90;
  const waveSpeedBonus = Math.min(2, 1 + waveNumber * 0.05);
  for (let i = sporeBgParticles.length - 1; i >= 0; i--) {
    const sp = sporeBgParticles[i];
    sp.y += sp.speed * waveSpeedBonus;
    sp.x += sp.driftX;
    if (sp.y > H + 10) {
      sp.y = -10;
      sp.x = Math.random() * W;
    }
    if (sp.x > W + 10) sp.x = -10;
    if (sp.x < -10) sp.x = W + 10;
    // iGEM Perf: 超出硬上限时移除越界粒子
    if (sporeBgParticles.length > SPORE_HARD_CAP && sp.y > H + 50) {
      sporeBgParticles[i] = sporeBgParticles[sporeBgParticles.length - 1];
      sporeBgParticles.pop();
    }
  }
  // v420: 根据波次动态调整孢子密度（总背景粒子 ≤ 150，硬上限 90）
  const maxTotalBg = 150;
  const targetSporeCount = Math.min(SPORE_HARD_CAP, 70 + waveNumber * 4);
  if (sporeBgParticles.length < targetSporeCount && bgParticles.length + sporeBgParticles.length < maxTotalBg) {
    if (sporeBgParticles.length >= SPORE_HARD_CAP) return;
    sporeBgParticles.push({
      x: Math.random() * W,
      y: -5,
      size: Math.random() * Math.round(4 * ENTITY_SCALE) + 2,
      speed: Math.random() * 0.2 + 0.05,
      driftX: (Math.random() - 0.5) * 0.15,
      alpha: Math.random() * 0.25 + 0.08,
      pulse: Math.random() * Math.PI * 2,
      pulseSpeed: Math.random() * 0.02 + 0.005,
      color: Math.random() < 0.5 ? '#C9A66B' : '#90CAF9',
    });
  }
}

// iGEM Layout Strategy: Healing Bio-creature background — warm dark gradient
// with soft cream tones, replacing pure black for a gentle, organic feel.
// iGEM Perf: Cache gradient object — only rebuild on resizeCanvas

var _bgGradCache = null;
var _bgGradW = 0, _bgGradH = 0;
// v463: 阶段背景切换 — 按波次区间(1-5/6-10/11-15/16+)切换背景，~30 帧交叉淡入
var _bgKey = 'bg_petri', _bgPrevKey = '', _bgFade = 1;

// 按游戏状态 + 波次选择底层背景精灵键（缺失时 drawPixelSprite 回退径向渐变）
function currentBgKey() {
  if (typeof gameState !== 'undefined') {
    if (gameState === 'start') return 'bg_start';
    if (gameState === 'gameover' || gameState === 'victory') return 'bg_gameover';
  }
  const stage = getStageBgIndex();
  if (stage <= 0) return 'bg_petri';
  return 'bg_stage' + stage;
}

function getStageBgIndex() {
  if (waveNumber <= 5) return 1;
  if (waveNumber <= 10) return 2;
  if (waveNumber <= 15) return 3;
  return 4;
}

function drawBackground() {
  if (!_bgGradCache || _bgGradW !== W || _bgGradH !== H) {
    _bgGradCache = ctx.createRadialGradient(W / 2, H * 0.3, 50, W / 2, H * 0.5, W);
    _bgGradCache.addColorStop(0, '#2A2435');
    _bgGradCache.addColorStop(0.5, '#1E1A28');
    _bgGradCache.addColorStop(1, '#1A1520');
    _bgGradW = W; _bgGradH = H;
  }
  // 阶段背景切换状态机（按游戏状态 + 波次选底图）
  const target = currentBgKey();
  if (target !== _bgKey) {
    _bgPrevKey = _bgKey;
    _bgKey = target;
    _bgFade = 0;
  }
  if (_bgFade < 1) _bgFade = Math.min(1, _bgFade + 1 / 30); // ~30 帧交叉淡入
  // 底层始终绘制径向渐变（精灵缺失时的可靠回退）
  ctx.fillStyle = _bgGradCache;
  ctx.fillRect(0, 0, W, H);
  // 上一阶段背景淡出（交叉淡入）
  if (_bgFade < 1 && _bgPrevKey) {
    drawPixelEntity(ctx, _bgPrevKey, W / 2, H / 2, W, H, null, 0, 1 - _bgFade);
  }
  // 当前阶段背景淡入（精灵可用则绘制，否则保持渐变回退）
  drawPixelEntity(ctx, _bgKey, W / 2, H / 2, W, H, null, 0, _bgFade);
}


function drawBackgroundParticles() {
  for (const p of bgParticles) {
    p.pulse += p.pulseSpeed;
    const glow = 0.5 + Math.sin(p.pulse) * 0.5;
    const alpha = p.alpha * glow;
    ctx.fillStyle = `hsla(${p.hue}, 60%, 75%, ${alpha})`;
    ctx.shadowColor = `hsla(${p.hue}, 50%, 65%, ${alpha * 0.6})`;
    ctx.shadowBlur = Math.round(p.size * 4 * UI_SCALE);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0; // iGEM Perf: Single reset after loop instead of per-particle
  // v420: 绘制浮游孢子背景粒子 — 柔和光晕
  for (const sp of sporeBgParticles) {
    sp.pulse += sp.pulseSpeed;
    const glow = 0.5 + Math.sin(sp.pulse) * 0.5;
    const alpha = sp.alpha * glow;
    ctx.fillStyle = sp.color;
    ctx.globalAlpha = alpha;
    ctx.shadowColor = sp.color;
    ctx.shadowBlur = Math.round(sp.size * 2 * UI_SCALE);
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1; // iGEM Perf: Single reset after loop
}

initBgParticles();
AudioEngine.init();
loadDifficulty();

// ---- 按钮辅助函数 ----

// R2: 有效结合荧光迸发（识别信号命中且受体匹配时触发；表达 Expression 的视觉反馈）
// 与 spawnKillParticles（中和/击杀语义）并列；render/vfx 仅消费，不决策。
function spawnBindParticles(x, y, receptorColor) {
  // ==== P3: 动态粒子限制 ====
  const maxParticles = currentFPS < 30 ? 150 : 300;
  if (activeParticleCount > maxParticles || window._skipNewParticles) return;

  const col = receptorColor || '#B4FFC8';

  // 柔和外环（荧光扩散）
  const ring = ringShockPool.acquire();
  if (ring) {
    ring.x = x; ring.y = y;
    ring.maxRadius = 70; ring.radius = 0;
    ring.alpha = 0.6; ring.color = col;
    ring.lineWidth = 2;
    ring.maxLife = 60; ring.life = 60; // v440: 3x speed ~5s 可见
    ring.shrinkPhase = false; ring.shrinkTarget = 0;
    ring.alive = true;
  }

  const count = 12;
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 / count) * i + Math.random() * 0.4;
    const speed = Math.random() * 2 + 1.5;
    const p = killParticlesPool.acquire();
    if (p) {
      p.x = x; p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.life = 80 + Math.floor(Math.random() * 40);
      p.maxLife = p.life;
      p.size = Math.random() * Math.round(3 * ENTITY_SCALE) + Math.round(2 * ENTITY_SCALE);
      p.color = col;
      p.rot = Math.random() * Math.PI * 2;
      p.rotSpeed = (Math.random() - 0.5) * 0.2;
      p.alive = true;
      activeParticleCount++; // ==== P3: 粒子计数 ====
    }
  }
}

function spawnKillParticles(x, y, virusType, isChain, isLyase) {
  // ==== P3: 动态粒子限制 ====
  const maxParticles = currentFPS < 30 ? 150 : 300;
  if (activeParticleCount > maxParticles || window._skipNewParticles) return;

  // v485 (手感)：击杀微震 —— 普通击杀也有轻微打击感；连杀每 5 层 +1.5 强度（上限 5），
  // 累积连杀时屏幕反馈更强，建立「越打越爽」的正反馈。中枢化于此，所有击杀路径（小兵/病毒撞玩家/Boss）统一受益。
  if (typeof triggerShake === 'function') {
    const _ks = (typeof killStreak !== 'undefined') ? (killStreak | 0) : 0;
    triggerShake(Math.min(1.5 + Math.floor(_ks / 5) * 1.5, 5), 4);
  }

  // v420: 病毒类型颜色映射
  const virusColorMap = {
    influenza: '#A5D6A7', rhinovirus: '#90CAF9', adenovirus: '#80DEEA',
    coronavirus: '#FFF9C4', rsv: '#CE93D8',
    H1N1: '#A5D6A7', H3N2: '#FFE0B2', H5N1: '#FFCDD2',
  };
  const killColor = virusColorMap[virusType] || '#A5D6A7';

  if (isLyase) {
    // v420: Lyase kill (A3 gene) - orange ring shockwave (200px) + hex fragments
    const ring = ringShockPool.acquire();
    if (ring) {
      ring.x = x; ring.y = y;
      ring.maxRadius = 200; ring.radius = 0;
      ring.alpha = 0.7; ring.color = COL.orange;
      ring.lineWidth = 3;
      ring.maxLife = 90; ring.life = 90; // v440: 3x speed 5s visible
      ring.shrinkPhase = false; ring.shrinkTarget = 0;
      ring.alive = true;
    }
    const count = 20;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 / count) * i + Math.random() * 0.3;
      const speed = Math.random() * 3 + 2;
      const p = killParticlesPool.acquire();
      if (p) {
        p.x = x; p.y = y;
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed;
        p.life = 113 + Math.floor(Math.random() * 60);
        p.maxLife = p.life;
        p.size = Math.random() * Math.round(4 * ENTITY_SCALE) + Math.round(3 * ENTITY_SCALE);
        p.color = COL.orange;
        p.type = 'hex';
        p.isHex = true;
        p.rot = Math.random() * Math.PI * 2;
        p.rotSpeed = (Math.random() - 0.5) * 0.15;
        p.alive = true;
        activeParticleCount++;
      }
    }
    return;
  }

  if (isChain) {
    // v420: Chain kill - purple ring shockwave with shrink-back
    const ring = ringShockPool.acquire();
    if (ring) {
      ring.x = x; ring.y = y;
      ring.maxRadius = 150; ring.radius = 0;
      ring.alpha = 0.8; ring.color = COL.purple;
      ring.lineWidth = 3;
      ring.maxLife = 90; ring.life = 90; // v440: 3x speed 5s visible
      ring.shrinkPhase = true; ring.shrinkTarget = 50;
      ring.alive = true;
    }
    const count = 20;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 / count) * i + Math.random() * 0.5;
      const speed = Math.random() * 3 + 2;
      const p = killParticlesPool.acquire();
      if (p) {
        p.x = x; p.y = y;
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed;
        p.life = 113 + Math.floor(Math.random() * 60);
        p.maxLife = p.life;
        p.size = Math.random() * Math.round(4 * ENTITY_SCALE) + Math.round(3 * ENTITY_SCALE);
        p.color = COL.purple;
        p.rot = Math.random() * Math.PI * 2;
        p.rotSpeed = (Math.random() - 0.5) * 0.2;
        p.alive = true;
        activeParticleCount++;
      }
    }
    return;
  }

  // v420: Default kill - colored ring shockwave (150px, 400ms) + 20 fragment particles
  const ring = ringShockPool.acquire();
  if (ring) {
    ring.x = x; ring.y = y;
    ring.maxRadius = 150; ring.radius = 0;
    ring.alpha = 0.7; ring.color = killColor;
    ring.lineWidth = 2;
    ring.maxLife = 90; ring.life = 90; // v440: 3x speed 5s visible
    ring.shrinkPhase = false; ring.shrinkTarget = 0;
    ring.alive = true;
  }

  const count = 20;
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 / count) * i + Math.random() * 0.5;
    const speed = Math.random() * 3 + 2;
    const p = killParticlesPool.acquire();
    if (p) {
      p.x = x; p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.life = 113 + Math.floor(Math.random() * 60);
      p.maxLife = p.life;
      p.size = Math.random() * Math.round(4 * ENTITY_SCALE) + Math.round(3 * ENTITY_SCALE);
      p.color = killColor;
      p.rot = Math.random() * Math.PI * 2;
      p.rotSpeed = (Math.random() - 0.5) * 0.2;
      p.alive = true;
      activeParticleCount++; // ==== P3: 粒子计数 ====
    }
  }
}

// iGEM Layout Strategy: Hit glow — green/gold radial particles replace white damage numbers
// for a soft, organic visual feedback matching the healing bio-creature aesthetic.

function spawnHitGlow(x, y, isCrit, isPierce, virusType, isWeak) {
  // Normal hit: 8-10 short-range particles + ring shockwave
  const count = isCrit ? 6 : 8;
  const baseRadius = isCrit ? 14 : 8;
  const color = isCrit ? '#FFD700' : (isWeak ? '#CE93D8' : (virusType === 'rhinovirus' ? '#90CAF9' : '#A5D6A7'));
  const life = isCrit ? 94 : 75; // v440: 3x speed ~5s visible

  // v420: Ring shockwave
  if (isCrit) {
    const ring = ringShockPool.acquire();
    if (ring) {
      ring.x = x; ring.y = y;
      ring.maxRadius = 60; ring.radius = 0;
      ring.alpha = 0.8; ring.color = '#FFD700';
      ring.lineWidth = 3;
      ring.maxLife = 68; ring.life = 68; // v440: 3x speed ~5s visible
      ring.shrinkPhase = false; ring.shrinkTarget = 0;
      ring.alive = true;
    }
    // v440: 闪屏已移除，保留环形冲击波
  } else {
    const ring = ringShockPool.acquire();
    if (ring) {
      ring.x = x; ring.y = y;
      ring.maxRadius = 60; ring.radius = 0;
      ring.alpha = 0.8; ring.color = color;
      ring.lineWidth = 2;
      ring.maxLife = 68; ring.life = 68; // v440: 3x speed ~5s visible
      ring.shrinkPhase = false; ring.shrinkTarget = 0;
      ring.alive = true;
    }
  }

  // v420: Pierce hit mark
  if (isPierce) {
    if (hitMarks.length >= PARTICLE_LIMITS.hitMarks) return;
    hitMarks.push({
      x1: x - 15, y1: y - 15,
      x2: x + 15, y2: y + 15,
      alpha: 1, life: 45, maxLife: 45, // v440: 3x speed ~5s visible
    });
  }

  for (let i = 0; i < count; i++) {
    const p = killParticlesPool.acquire();
    if (!p) continue;
    // Star-shaped spread
    const angle = (Math.PI * 2 / count) * i + Math.random() * 0.3;
    const speed = isCrit ? (Math.random() * 2 + 1.5) : (Math.random() * 1.5 + 0.5);
    p.x = x + (Math.random() - 0.5) * 10;
    p.y = y + (Math.random() - 0.5) * 10;
    p.vx = Math.cos(angle) * speed;
    p.vy = Math.sin(angle) * speed;
    p.life = life;
    p.maxLife = life;
    p.size = isCrit ? (Math.random() * 3 + 2) : (Math.random() * 2.5 + 1.5);
    p.color = isCrit ? '#FFD700' : color;
    p.type = isCrit ? 'star' : 'spark';
    p.rot = Math.random() * Math.PI * 2;
    p.rotSpeed = (Math.random() - 0.5) * 0.2;
    p.alive = true;
    activeParticleCount++; // ==== P3: 粒子计数 ====
  }
}

// iGEM Layout Strategy: Boss peel — outward fragments at HP thresholds to visualize
// progressive structural damage of the viral capsid.

// v485 (手感·P0)：有效结合爆发 —— 当玩家用「正确受体」命中病毒时，给出强而明确的视觉确认：
// 明亮白闪 + 大号白色扩散环 + 白色星形粒子迸发。让玩家立即感知「做对了」，建立受体识别的条件反射。
// 由 systems.js 有效结合首次接触路径调用（非每帧，避免粒子过载）。
function spawnEffectiveBindBurst(x, y, color) {
  if (window._skipNewParticles) return;
  // 大号白色扩散环（比普通命中环更亮更大，明确「命中且有效」）
  const ring = ringShockPool.acquire();
  if (ring) {
    ring.x = x; ring.y = y;
    ring.maxRadius = 110; ring.radius = 0;
    ring.alpha = 0.95; ring.color = '#FFFFFF';
    ring.lineWidth = 4;
    ring.maxLife = 60; ring.life = 60; // v440: 3x speed ~5s visible
    ring.shrinkPhase = false; ring.shrinkTarget = 0;
    ring.alive = true;
  }
  // 中心白闪（快速淡出，强调「正解」）
  const flash = killParticlesPool.acquire();
  if (flash) {
    flash.x = x; flash.y = y;
    flash.vx = 0; flash.vy = 0;
    flash.life = 36; flash.maxLife = 36;
    flash.size = Math.round(10 * ENTITY_SCALE);
    flash.color = 'rgba(255,255,255,0.9)';
    flash.type = 'glow';
    flash.alive = true;
    activeParticleCount++;
  }
  // 白色星形粒子迸发
  const count = 12;
  for (let i = 0; i < count; i++) {
    const p = killParticlesPool.acquire();
    if (!p) continue;
    const angle = (Math.PI * 2 / count) * i + Math.random() * 0.3;
    const speed = Math.random() * 3 + 2;
    p.x = x + (Math.random() - 0.5) * 8;
    p.y = y + (Math.random() - 0.5) * 8;
    p.vx = Math.cos(angle) * speed;
    p.vy = Math.sin(angle) * speed;
    p.life = 75;
    p.maxLife = 75;
    p.size = Math.random() * 3 + 2;
    p.color = '#FFFFFF';
    p.type = 'star';
    p.rot = Math.random() * Math.PI * 2;
    p.rotSpeed = (Math.random() - 0.5) * 0.2;
    p.alive = true;
    activeParticleCount++;
  }
}

function spawnBossPeel(boss, hpPercent) {
  const count = hpPercent === 0 ? 14 : 8;
  for (let i = 0; i < count; i++) {
    const p = killParticlesPool.acquire();
    if (!p) continue;
    const angle = Math.random() * Math.PI * 2;
    const speed = 2 + Math.random() * 3;
    p.x = boss.x + boss.w / 2;
    p.y = boss.y + boss.h / 2;
    p.vx = Math.cos(angle) * speed;
    p.vy = Math.sin(angle) * speed;
    p.life = 225; // v440: 3x speed ~5s visible
    p.maxLife = 225;
    p.radius = 3 + Math.random() * 4;
    p.color = boss.type === 'H1N1' ? '#A5D6A7' : boss.type === 'H3N2' ? '#FFE0B2' : '#FFCDD2';
    p.type = 'peel';
    p.alive = true;
    activeParticleCount++; // ==== P3: 粒子计数 ====
  }
}

// iGEM Layout Strategy: Viral load aura — dynamic radial ring under the yeast cell,
// color-shifting from green→yellow→red as load increases, replacing the top bar.

function renderViralLoadAura() {
  if (!player || !player.alive) return;
  const vl = viralLoad;
  const maxVL = getViralLoadMax();
  const ratio = Math.min(1, vl / maxVL);

  const radius = 20 + ratio * 60;

  let r, g, b;
  if (ratio < 0.5) {
    const t = ratio / 0.5;
    r = Math.round(76 + t * 179);
    g = Math.round(175 + t * 18);
    b = Math.round(80 - t * 73);
  } else {
    const t = (ratio - 0.5) / 0.5;
    r = 255;
    g = Math.round(193 - t * 119);
    b = Math.round(7 - t * 7);
  }

  const alpha = 0.2 + ratio * 0.3;

  const cx = player.x + player.w / 2;
  const cy = player.y + player.h / 2;

  ctx.save();
  ctx.globalAlpha = alpha;

  const glowGrad = ctx.createRadialGradient(cx, cy, radius * 0.6, cx, cy, radius);
  glowGrad.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',0)');
  glowGrad.addColorStop(0.7, 'rgba(' + r + ',' + g + ',' + b + ',0.3)');
  glowGrad.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
  ctx.fillStyle = glowGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(' + r + ',' + g + ',' + b + ',' + (0.5 + ratio * 0.5) + ')';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  // iGEM Layout Strategy: Flowing ripples on aura surface — 5 semi-transparent
  // arcs with phase-offset animation to convey "viral load pressure" visually.
  const rippleCount = 5;
  const rippleAlpha = 0.15 + ratio * 0.15;
  for (let i = 0; i < rippleCount; i++) {
    const arcAngle = (gameTime * 0.02 + i * (Math.PI * 2 / rippleCount)) % (Math.PI * 2);
    const arcSpan = Math.PI * 0.35;
    ctx.strokeStyle = 'rgba(' + r + ',' + g + ',' + b + ',' + rippleAlpha + ')';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, arcAngle, arcAngle + arcSpan);
    ctx.stroke();
  }

  // iGEM Layout Strategy: High-load pulse — when viralLoad > 80% max,
  // emit red ring shockwaves from center at increasing frequency.
  if (ratio > 0.8) {
    const pulseInterval = Math.max(12, Math.round(30 - (ratio - 0.8) / 0.2 * 18)); // 0.5s→0.2s
    if (gameTime - _lastViralPulseFrame >= pulseInterval) {
      _lastViralPulseFrame = gameTime;
      const ring = ringShockPool.acquire();
      if (ring) {
        ring.x = cx; ring.y = cy;
        ring.maxRadius = radius + 30; ring.radius = 0;
        ring.alpha = 0.5; ring.color = COL.danger;
        ring.lineWidth = 2;
        ring.maxLife = 68; ring.life = 68; // v440: 3x speed ~5s visible
        ring.shrinkPhase = false; ring.shrinkTarget = 0;
        ring.alive = true;
      }
    }
  }

  ctx.restore();
}

// iGEM Layout Strategy: Gene buds — replace top HUD gene slots with visual buds
// attached to the yeast surface, reinforcing the "organism engineering" narrative.
// v420: 记录每个基因芽孢的出生时间，用于成长动画

function renderBossWarning() {
  if ((waveNumber + 1) % 5 === 0 && waveNumber > 0 && !boss) {
    const alpha = (Math.sin(gameTime / 18) + 1) / 2;
    ctx.save();
    ctx.globalAlpha = 0.3 + alpha * 0.7;
    ctx.fillStyle = '#E57373';
    ctx.font = `bold ${FS.header(24)}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.fillText(t('ui.vfx.warning'), W / 2, 80);
    ctx.restore();
  }
}


function updateParticles() {
  killParticlesPool.forEach(p => {
    // v420: 加速度处理（波次聚集粒子等）
    if (p.ax !== undefined && p.ax !== 0) p.vx += p.ax;
    if (p.ay !== undefined && p.ay !== 0) p.vy += p.ay;
    // v420: 虚弱期治疗粒子 - 飘向boss
    if (p._weaknessHeal && boss && boss.alive) {
      const dx = p.targetX - p.x;
      const dy = p.targetY - p.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const speed = 1.5;
      p.vx += (dx / dist) * speed * 0.1;
      p.vy += (dy / dist) * speed * 0.1;
      p.vx *= 0.95;
      p.vy *= 0.95;
    }
    p.x += p.vx;
    p.y += p.vy;
    p.life--;
    // v420: 处理旋转（hex/star/glassShard类型）
    if (p.rot !== undefined && p.rotSpeed !== undefined) {
      p.rot += p.rotSpeed;
    }
    // v420: 处理重力
    if (p.gravity) {
      p.vy += p.gravity;
    }
    if (p.life <= 0) {
      p.alive = false;
      activeParticleCount = Math.max(0, activeParticleCount - 1); // ==== P3: 粒子计数递减 ====
      // v420: 发酵火焰粒子计数递减
      if (p._fermentFlame) {
        _fermentFlameCount = Math.max(0, _fermentFlameCount - 1);
      }
      // v420: 发酵火花粒子计数递减
      if (p._fermentSpark) {
        _fermentSparkCount = Math.max(0, _fermentSparkCount - 1);
      }
      // v420: 乙醇燃烧火花计数递减
      if (p._ethanolBurn) {
        _ethanolBurnCount = Math.max(0, _ethanolBurnCount - 1);
      }
      // v420: 虚弱期治疗粒子计数递减
      if (p._weaknessHeal && boss) {
        boss._weaknessHealCount = Math.max(0, (boss._weaknessHealCount || 0) - 1);
      }
    }
  });
}

// v420: 环形冲击波更新

function updateRingShocks() {
  ringShockPool.forEach(r => {
    if (r.life > 0) r.life--;
    if (r.shrinkPhase) {
      r.radius = r.shrinkTarget + (r.maxRadius - r.shrinkTarget) * (r.life / r.maxLife);
      r.alpha = r.alpha * 0.95;
      if (r.life <= 0) r.alive = false;
    } else {
      const progress = (r.maxLife - r.life) / r.maxLife;
      r.radius = r.maxRadius * progress;
      r.alpha = r.alpha * 0.95;
      if (r.life <= 0) r.alive = false;
    }
  });
}

// v485 (手感·P1/P2)：通用浮动文字推送 —— 统一门控 PARTICLE_LIMITS.floatingTexts，避免溢出；
// 供发酵失败提示、基因/奖励数值提升提示等复用。opts: {vy, life, scale, strokeColor, size}
function spawnFloatText(x, y, text, color, opts) {
  if (typeof floatingTexts === 'undefined') return;
  const LIMIT = (typeof PARTICLE_LIMITS !== 'undefined' && PARTICLE_LIMITS.floatingTexts) || 15;
  if (floatingTexts.length >= LIMIT) return;
  const o = opts || {};
  floatingTexts.push({
    x: x, y: y,
    text: text,
    alpha: 1,
    scale: o.scale || 1.0,
    vy: (o.vy !== undefined) ? o.vy : -2.0,
    life: o.life || 72,
    maxLife: o.life || 72,
    color: color || '#FFFFFF',
    strokeColor: (o.strokeColor !== undefined) ? o.strokeColor : '#000',
    size: o.size || 18,
  });
}

// v420: 浮动文字更新

function updateFloatingTexts() {
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const ft = floatingTexts[i];
    ft.life--;
    ft.y += ft.vy;
    ft.alpha = Math.max(0, ft.life / ft.maxLife);
    if (ft.scale !== undefined) {
      ft.scale = 1.0 + (1.3 - 1.0) * (1 - ft.life / ft.maxLife);
    }
    if (ft.life <= 0) { floatingTexts[i] = floatingTexts[floatingTexts.length - 1]; floatingTexts.pop(); }
  }
}

// v420: 穿透划痕更新

function updateHitMarks() {
  for (let i = hitMarks.length - 1; i >= 0; i--) {
    hitMarks[i].life--;
    hitMarks[i].alpha = Math.max(0, hitMarks[i].life / hitMarks[i].maxLife);
    if (hitMarks[i].life <= 0) { hitMarks[i] = hitMarks[hitMarks.length - 1]; hitMarks.pop(); }
  }
}


function drawParticles() {
  killParticlesPool.forEach(p => {
    // iGEM Layout Strategy: Glow particles for hit feedback — radial gradient for soft organic feel.
    if (p.type === 'glow') {
      const alpha = Math.max(0, p.life / p.maxLife);
      const radius = p.radius * alpha;
      const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
      grad.addColorStop(0, p.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();
      return; // skip normal particle rendering for glow particles
    }
    // iGEM Layout Strategy: Boss peel particles — directional outward fragments to show structural damage.
    if (p.type === 'peel') {
      const alpha = p.life / p.maxLife;
      ctx.fillStyle = p.color.replace(')', `,${alpha})`);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    // v420: Hex fragment particles (lyase kill)
    if (p.type === 'hex') {
      const alpha = p.life / p.maxLife;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot || 0);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.strokeColor || 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 3) * i - Math.PI / 6;
        const px = Math.cos(angle) * p.size;
        const py = Math.sin(angle) * p.size;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }
    // v420: Star fragment particles (crit/combo)
    if (p.type === 'star') {
      const alpha = p.life / p.maxLife;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot || 0);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const outerAngle = (Math.PI * 2 / 5) * i - Math.PI / 2;
        const innerAngle = outerAngle + Math.PI / 5;
        const outerR = p.size;
        const innerR = p.size * 0.4;
        if (i === 0) ctx.moveTo(Math.cos(outerAngle) * outerR, Math.sin(outerAngle) * outerR);
        else ctx.lineTo(Math.cos(outerAngle) * outerR, Math.sin(outerAngle) * outerR);
        ctx.lineTo(Math.cos(innerAngle) * innerR, Math.sin(innerAngle) * innerR);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }
    // v420: Glass shard particles (shield break)
    if (p.type === 'glassShard') {
      const alpha = p.life / p.maxLife;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot || 0);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(0, -p.size);
      ctx.lineTo(p.size * 0.5, p.size * 0.3);
      ctx.lineTo(-p.size * 0.5, p.size * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }
    // v420: Spark particles (combo/boss effects)
    if (p.type === 'spark') {
      const alpha = p.life / p.maxLife;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 4;
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }
    const alpha = p.life / p.maxLife;
    ctx.shadowColor = `rgba(201,166,107,${alpha * 0.6})`;
    ctx.shadowBlur = Math.round(4 * UI_SCALE);
    ctx.fillStyle = `rgba(255,248,225,${alpha * 0.8})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  });
}

// v420: 环形冲击波渲染

function drawRingShocks() {
  ringShockPool.forEach(r => {
    ctx.save();
    ctx.globalAlpha = r.alpha;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = r.lineWidth;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  });
}

// v420: 穿透划痕渲染

function drawHitMarks() {
  for (const hm of hitMarks) {
    ctx.save();
    ctx.globalAlpha = hm.alpha;
    ctx.strokeStyle = '#FFD700';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#FFD700';
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.moveTo(hm.x1, hm.y1);
    ctx.lineTo(hm.x2, hm.y2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.restore();
  }
}

// v420: 浮动文字渲染

function drawFloatingTexts() {
  for (const ft of floatingTexts) {
    ctx.save();
    ctx.globalAlpha = ft.alpha;
    const sc = ft.scale || 1.0;
    ctx.translate(ft.x, ft.y);
    ctx.scale(sc, sc);
    // v485: 支持每文字自定义字号（基因/奖励数值提示用更大字号突出）
    const fz = Math.round((ft.size ? ft.size : 18) * UI_SCALE);
    // 描边
    if (ft.strokeColor) {
      ctx.strokeStyle = ft.strokeColor;
      ctx.lineWidth = 3;
      ctx.font = `bold ${fz}px ${TYPO.fontFamily}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeText(ft.text, 0, 0);
    }
    ctx.fillStyle = ft.color;
    ctx.font = `bold ${fz}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ft.text, 0, 0);
    ctx.restore();
  }
}

// v420: 全屏闪帧渲染

function drawScreenFlash() {
  // v440: 闪屏特效已移除 — 保留函数签名避免调用错误
  if (redFlashTimer > 0) redFlashTimer = 0;
}

// v420: 组合技特效渲染

function drawComboEffect() {
  if (!comboEffect.active) return;
  comboEffect.timer--;
  if (comboEffect.timer <= 0) {
    comboEffect.active = false;
    comboEffect.particles.length = 0;
    return;
  }
  // 金色横幅
  const bannerAlpha = Math.min(1, comboEffect.timer / 113); // v440: last 2s fade
  ctx.save();
  ctx.globalAlpha = bannerAlpha;
  ctx.fillStyle = 'rgba(212, 168, 75, 0.25)'; // v450: More transparent
  ctx.fillRect(0, H * 0.35, W, 60);
  ctx.fillStyle = '#FFD54F'; // v450: Brighter text for contrast
  ctx.font = `bold ${Math.round(24 * UI_SCALE)}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(comboEffect.name + t('ui.vfx.activate'), W / 2, H * 0.35 + 30);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)'; // v450: Text outline for contrast
  ctx.lineWidth = 3;
  ctx.strokeText(comboEffect.name + t('ui.vfx.activate'), W / 2, H * 0.35 + 30);
  ctx.restore();
  // 金色粒子
  for (const cp of comboEffect.particles) {
    cp.life--;
    cp.x += cp.vx;
    cp.y += cp.vy;
    if (cp.life <= 0) continue;
    const alpha = cp.life / cp.maxLife;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = cp.color;
    ctx.beginPath();
    ctx.arc(cp.x, cp.y, cp.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // 清理过期粒子
  comboEffect.particles = comboEffect.particles.filter(cp => cp.life > 0);
}

// v420: 基因-道具联动激活特效渲染

function drawGeneLinkActivation() {
  if (!geneLinkActivation.active) return;
  const alpha = geneLinkActivation.timer > 318
    ? (338 - geneLinkActivation.timer) / 20
    : geneLinkActivation.timer < 75
    ? geneLinkActivation.timer / 75
    : 1;

  // 绘制流光线
  for (let i = 0; i < geneLinkActivation.lines.length; i++) {
    const line = geneLinkActivation.lines[i];
    const midX = (line.x1 + line.x2) / 2;
    const midY = Math.min(line.y1, line.y2) - 30; // 弧形上凸
    ctx.save();
    ctx.globalAlpha = alpha * 0.5;
    ctx.strokeStyle = line.budColor;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(line.x1, line.y1);
    ctx.quadraticCurveTo(midX, midY, line.x2, line.y2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 绘制流动光点
  for (let i = geneLinkActivation.dots.length - 1; i >= 0; i--) {
    const dot = geneLinkActivation.dots[i];
    if (dot.lineIdx >= geneLinkActivation.lines.length) {
      geneLinkActivation.dots[i] = geneLinkActivation.dots[geneLinkActivation.dots.length - 1];
      geneLinkActivation.dots.pop();
      continue;
    }
    dot.t += dot.speed;
    dot.life--;
    if (dot.life <= 0 || dot.t >= 1) {
      geneLinkActivation.dots[i] = geneLinkActivation.dots[geneLinkActivation.dots.length - 1];
      geneLinkActivation.dots.pop();
      continue;
    }
    const line = geneLinkActivation.lines[dot.lineIdx];
    const midX = (line.x1 + line.x2) / 2;
    const midY = Math.min(line.y1, line.y2) - 30;
    const t = dot.t;
    const px = (1 - t) * (1 - t) * line.x1 + 2 * (1 - t) * t * midX + t * t * line.x2;
    const py = (1 - t) * (1 - t) * line.y1 + 2 * (1 - t) * t * midY + t * t * line.y2;
    const dotAlpha = alpha * (dot.life / dot.maxLife);
    // 渐变颜色从bud到item
    const colorRatio = dot.t;
    ctx.save();
    ctx.globalAlpha = dotAlpha;
    ctx.fillStyle = line.budColor;
    ctx.shadowColor = line.itemColor;
    ctx.shadowBlur = Math.round(4 * UI_SCALE);
    ctx.beginPath();
    ctx.arc(px, py, Math.round(2.5 * ENTITY_SCALE), 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  // 绘制 t('ui.vfx.link_activate') 金色文字
  const textAlpha = alpha * 0.8;
  ctx.save();
  ctx.globalAlpha = textAlpha;
  ctx.fillStyle = '#D4A84B';
  ctx.shadowColor = '#D4A84B';
  ctx.shadowBlur = Math.round(10 * UI_SCALE);
  ctx.font = `bold ${Math.round(22 * UI_SCALE)}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(t('ui.vfx.link_activate'), W / 2, Math.round(60 * UI_SCALE));
  ctx.shadowBlur = 0;
  ctx.restore();
}

function drawHexagon(cx, cy, r) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = Math.PI / 3 * i - Math.PI / 6;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}


function drawStatusBarBg() {
  const panelY = LAYOUT.statusPanelY;
  const barGrad = ctx.createLinearGradient(0, panelY, 0, H);
  barGrad.addColorStop(0, 'rgba(1, 6, 15, 0)');
  barGrad.addColorStop(0.2, 'rgba(1, 6, 15, 0.7)');
  barGrad.addColorStop(1, 'rgba(1, 6, 15, 0.95)');
  ctx.fillStyle = barGrad;
  ctx.fillRect(0, panelY, W, H - panelY);
}


function triggerShake(intensity, duration) {
  shakeIntensity = Math.max(shakeIntensity, intensity);
}

function updateShake() {

  if (shakeIntensity > 0.1) {
    shakeX = (Math.random() - 0.5) * shakeIntensity * 2;
    shakeY = (Math.random() - 0.5) * shakeIntensity * 2;
    shakeIntensity *= 0.85;
  } else {
    shakeX = 0; shakeY = 0; shakeIntensity = 0;
  }
}

// ---- 命中停顿 ----

function triggerHitstop(frames) {
  hitstopFrames = Math.max(hitstopFrames, frames);
}
