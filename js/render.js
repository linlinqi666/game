// ============================================================
// render.js — Common rendering utility functions
// ============================================================
// iGEM Layout Strategy: Centralized rendering primitives for
// button, texture, and panel drawing. All functions use global
// `var` declarations matching the project convention.
// Depends on: constants.js (TYPO, COL, FS, SP, UI_SCALE, UISpec)
// ============================================================

// ============================================================
// PIXEL-ENG-01: 像素精灵接入骨架
// 独立像素精灵缓存（pixelSpriteCache），不复用 core.js 旧 spriteCache，避免同名键冲突；
// 由 SPRITE_MANIFEST 驱动 P0 精灵预加载框架 + drawPixelSprite 占位回落。
// 所有像素素材缺失时自动回落到占位色块，确保游戏永远可玩。
// ============================================================

// 预加载是否已触发（防止 initGame 多次调用时重复建图）
var spritePixelPreloaded = false;

// PIXEL-ENG-01: 独立的像素精灵缓存。不复用 core.js 的全局 spriteCache，
// 因 SPRITE_MAP 已占用 virus_*/boss_*/spore/crowd_* 等同名键；复用会在批量替换阶段
// 被 preloadSprites 的 "if (spriteCache[key]) continue" 跳过，导致 drawPixelSprite 静默绘制旧 webp。
var pixelSpriteCache = {};

// P0 精灵清单（像素化工程第一阶段必须先做的资产，见 pixel-art-bible §7）。
// key 与引擎查询键一致；src 指向 sprites/ 子目录（命名见 sprites/README.md）。
// 未到位素材：drawPixelSprite 用 fallbackColor 占位，不阻塞游戏。
var SPRITE_MANIFEST = [
  // 玩家酵母（P0：idle 单帧 + 2 帧精灵表）
  { key: 'player_yeast_idle',  src: 'sprites/player/player_yeast_idle.png' },
  { key: 'player_yeast_sheet', src: 'sprites/player/player_yeast_idle_sheet.png' },
  // 15 种普通病毒（P0 单帧 base）
  { key: 'virus_influenza',    src: 'sprites/viruses/virus_influenza.png' },
  { key: 'virus_rhinovirus',   src: 'sprites/viruses/virus_rhinovirus.png' },
  { key: 'virus_adenovirus',   src: 'sprites/viruses/virus_adenovirus.png' },
  { key: 'virus_coronavirus',  src: 'sprites/viruses/virus_coronavirus.png' },
  { key: 'virus_rsv',          src: 'sprites/viruses/virus_rsv.png' },
  { key: 'virus_influenzab',   src: 'sprites/viruses/virus_influenzab.png' },
  { key: 'virus_influenzac',   src: 'sprites/viruses/virus_influenzac.png' },
  { key: 'virus_parainfluenza3', src: 'sprites/viruses/virus_parainfluenza3.png' },
  { key: 'virus_hmpv',         src: 'sprites/viruses/virus_hmpv.png' },
  { key: 'virus_bocavirus',    src: 'sprites/viruses/virus_bocavirus.png' },
  { key: 'virus_evd68',        src: 'sprites/viruses/virus_evd68.png' },
  { key: 'virus_hpev',         src: 'sprites/viruses/virus_hpev.png' },
  { key: 'virus_reovirus',     src: 'sprites/viruses/virus_reovirus.png' },
  { key: 'virus_measles',      src: 'sprites/viruses/virus_measles.png' },
  { key: 'virus_mumps',        src: 'sprites/viruses/virus_mumps.png' },
  // 6 种 Boss（P0 idle 单帧）
  { key: 'boss_h1n1', src: 'sprites/bosses/boss_h1n1_idle.png' },
  { key: 'boss_h3n2', src: 'sprites/bosses/boss_h3n2_idle.png' },
  { key: 'boss_h5n1', src: 'sprites/bosses/boss_h5n1_idle.png' },
  { key: 'boss_h1n2', src: 'sprites/bosses/boss_h1n2_idle.png' },
  { key: 'boss_h5n6', src: 'sprites/bosses/boss_h5n6_idle.png' },
  { key: 'boss_h7n9', src: 'sprites/bosses/boss_h7n9_idle.png' },
  // NPC 立绘（P0：对话用）— 任务 C：引路人统一为单一 echoyeast（移除 npc_echo/npc_taiqi/jipa/erfa/fusi）
  { key: 'npc_echoyeast',        src: 'sprites/npcs/npc_echoyeast.png' },
  { key: 'npc_echoyeast_idle',    src: 'sprites/npcs/npc_echoyeast_idle.png' },
  { key: 'npc_echoyeast_happy',   src: 'sprites/npcs/npc_echoyeast_happy.png' },
  { key: 'npc_echoyeast_curious', src: 'sprites/npcs/npc_echoyeast_curious.png' },
  { key: 'npc_echoyeast_thinking', src: 'sprites/npcs/npc_echoyeast_thinking.png' },
  // UI 基础件（P0）
  { key: 'ui_atp',    src: 'sprites/ui/icon_atp.png' },
  { key: 'ui_button', src: 'sprites/ui/button_default.png' },
  { key: 'ui_panel',  src: 'sprites/ui/panel_border.png' },
  // 背景（P0：培养皿微观世界）
  { key: 'bg_petri', src: 'sprites/bg/bg_petri_dish.png' },

  // 玩家酵母状态变体（P1：发酵 / 辉光 / 受击）
  { key: 'player_yeast_ferment', src: 'sprites/player/player_yeast_ferment.png' },
  { key: 'player_yeast_glow',    src: 'sprites/player/player_yeast_glow.png' },
  { key: 'player_yeast_hit',     src: 'sprites/player/player_yeast_hit.png' },

  // 人群（6 人，对话/背景用）
  { key: 'crowd_0', src: 'sprites/npcs/crowd_0.png' },
  { key: 'crowd_1', src: 'sprites/npcs/crowd_1.png' },
  { key: 'crowd_2', src: 'sprites/npcs/crowd_2.png' },
  { key: 'crowd_3', src: 'sprites/npcs/crowd_3.png' },
  { key: 'crowd_4', src: 'sprites/npcs/crowd_4.png' },
  { key: 'crowd_5', src: 'sprites/npcs/crowd_5.png' },

  // 道具 / 战术装备图标（拾取物）
  { key: 'item_bomb',           src: 'sprites/ui/item_bomb.png' },
  { key: 'item_rapid',          src: 'sprites/ui/item_rapid.png' },
  { key: 'item_damage',         src: 'sprites/ui/item_damage.png' },
  { key: 'item_multi',          src: 'sprites/ui/item_multi.png' },
  { key: 'item_shield_crowd',   src: 'sprites/ui/item_shield_crowd.png' },
  { key: 'item_freeze',         src: 'sprites/ui/item_freeze.png' },
  { key: 'item_cluster',        src: 'sprites/ui/item_cluster.png' },
  { key: 'item_chain',          src: 'sprites/ui/item_chain.png' },

  // 基因图标（a / c / d 子集）
  { key: 'gene_a1', src: 'sprites/ui/gene_a1.png' },
  { key: 'gene_a2', src: 'sprites/ui/gene_a2.png' },
  { key: 'gene_a3', src: 'sprites/ui/gene_a3.png' },
  { key: 'gene_a4', src: 'sprites/ui/gene_a4.png' },
  { key: 'gene_a5', src: 'sprites/ui/gene_a5.png' },
  { key: 'gene_a6', src: 'sprites/ui/gene_a6.png' },
  { key: 'gene_c1', src: 'sprites/ui/gene_c1.png' },
  { key: 'gene_c2', src: 'sprites/ui/gene_c2.png' },
  { key: 'gene_c3', src: 'sprites/ui/gene_c3.png' },
  { key: 'gene_c4', src: 'sprites/ui/gene_c4.png' },
  { key: 'gene_d1', src: 'sprites/ui/gene_d1.png' },
  { key: 'gene_d2', src: 'sprites/ui/gene_d2.png' },

  // UI 图标 / 控件
  { key: 'icon_health',     src: 'sprites/ui/icon_health.png' },
  { key: 'icon_wave',       src: 'sprites/ui/icon_wave.png' },
  { key: 'icon_boss_alert', src: 'sprites/ui/icon_boss_alert.png' },
  { key: 'icon_pause',      src: 'sprites/ui/icon_pause.png' },
  { key: 'icon_gene',       src: 'sprites/ui/icon_gene.png' },
  { key: 'button_pressed',  src: 'sprites/ui/button_pressed.png' },
  { key: 'panel_bg',        src: 'sprites/ui/panel_bg.png' },
  { key: 'cursor',          src: 'sprites/ui/cursor.png' },
  { key: 'logo',            src: 'sprites/ui/logo.png' },

  // 背景（按游戏状态 / 阶段切换）
  { key: 'bg_start',    src: 'sprites/bg/bg_start.png' },
  { key: 'bg_stage1',   src: 'sprites/bg/bg_stage1.png' },
  { key: 'bg_stage2',   src: 'sprites/bg/bg_stage2.png' },
  { key: 'bg_stage3',   src: 'sprites/bg/bg_stage3.png' },
  { key: 'bg_stage4',   src: 'sprites/bg/bg_stage4.png' },
  { key: 'bg_gameover', src: 'sprites/bg/bg_gameover.png' },

  // 特效粒子
  { key: 'spore',    src: 'sprites/effects/spore.png' },
  { key: 'phage',    src: 'sprites/effects/phage.png' },
  { key: 'particle', src: 'sprites/effects/particle.png' },
  { key: 'hit',      src: 'sprites/effects/hit.png' },
  { key: 'kill',     src: 'sprites/effects/kill.png' },
  { key: 'heal',     src: 'sprites/effects/heal.png' },

  // Boss 攻击 / 受击帧
  { key: 'boss_h1n1_attack', src: 'sprites/bosses/boss_h1n1_attack.png' },
  { key: 'boss_h1n1_hurt',   src: 'sprites/bosses/boss_h1n1_hurt.png' },
  { key: 'boss_h3n2_attack', src: 'sprites/bosses/boss_h3n2_attack.png' },
  { key: 'boss_h3n2_hurt',   src: 'sprites/bosses/boss_h3n2_hurt.png' },
  { key: 'boss_h5n1_attack', src: 'sprites/bosses/boss_h5n1_attack.png' },
  { key: 'boss_h5n1_hurt',   src: 'sprites/bosses/boss_h5n1_hurt.png' },
  { key: 'boss_h1n2_attack', src: 'sprites/bosses/boss_h1n2_attack.png' },
  { key: 'boss_h1n2_hurt',   src: 'sprites/bosses/boss_h1n2_hurt.png' },
  { key: 'boss_h5n6_attack', src: 'sprites/bosses/boss_h5n6_attack.png' },
  { key: 'boss_h5n6_hurt',   src: 'sprites/bosses/boss_h5n6_hurt.png' },
  { key: 'boss_h7n9_attack', src: 'sprites/bosses/boss_h7n9_attack.png' },
  { key: 'boss_h7n9_hurt',   src: 'sprites/bosses/boss_h7n9_hurt.png' },

  // 精英波 Mini-Boss 像素精灵（lin-art elite-sprites-spec.md §4；8 族 × 3 态 = 24 张）。
  // key 与 drawMiniBoss 查询键一致（'elite_<family>' / '_hurt' / '_attack'），素材缺失时回落程序化绘制。
  { key: 'elite_adeno',        src: 'sprites/elites/elite_adeno_idle.png' },
  { key: 'elite_adeno_hurt',   src: 'sprites/elites/elite_adeno_hurt.png' },
  { key: 'elite_adeno_attack', src: 'sprites/elites/elite_adeno_attack.png' },
  { key: 'elite_influenzab',        src: 'sprites/elites/elite_influenzab_idle.png' },
  { key: 'elite_influenzab_hurt',   src: 'sprites/elites/elite_influenzab_hurt.png' },
  { key: 'elite_influenzab_attack', src: 'sprites/elites/elite_influenzab_attack.png' },
  { key: 'elite_hmpv',        src: 'sprites/elites/elite_hmpv_idle.png' },
  { key: 'elite_hmpv_hurt',   src: 'sprites/elites/elite_hmpv_hurt.png' },
  { key: 'elite_hmpv_attack', src: 'sprites/elites/elite_hmpv_attack.png' },
  { key: 'elite_boca',        src: 'sprites/elites/elite_boca_idle.png' },
  { key: 'elite_boca_hurt',   src: 'sprites/elites/elite_boca_hurt.png' },
  { key: 'elite_boca_attack', src: 'sprites/elites/elite_boca_attack.png' },
  { key: 'elite_rsv',        src: 'sprites/elites/elite_rsv_idle.png' },
  { key: 'elite_rsv_hurt',   src: 'sprites/elites/elite_rsv_hurt.png' },
  { key: 'elite_rsv_attack', src: 'sprites/elites/elite_rsv_attack.png' },
  { key: 'elite_measles',        src: 'sprites/elites/elite_measles_idle.png' },
  { key: 'elite_measles_hurt',   src: 'sprites/elites/elite_measles_hurt.png' },
  { key: 'elite_measles_attack', src: 'sprites/elites/elite_measles_attack.png' },
  { key: 'elite_mumps',        src: 'sprites/elites/elite_mumps_idle.png' },
  { key: 'elite_mumps_hurt',   src: 'sprites/elites/elite_mumps_hurt.png' },
  { key: 'elite_mumps_attack', src: 'sprites/elites/elite_mumps_attack.png' },
  { key: 'elite_mixed',        src: 'sprites/elites/elite_mixed_idle.png' },
  { key: 'elite_mixed_hurt',   src: 'sprites/elites/elite_mixed_hurt.png' },
  { key: 'elite_mixed_attack', src: 'sprites/elites/elite_mixed_attack.png' },
];

// PIXEL-ENG-01: 异步预加载 P0 精灵到独立像素缓存。
// 仅创建 Image 并赋值 src（追加版本戳强制刷新旧缓存）；加载失败由 drawPixelSprite 的
// fallbackColor 兜底（占位色块）。不阻塞游戏启动。
// 版本戳：每次像素素材变更 bump，避免用户浏览器加载到旧的占位/缓存图。
// P0 重构：版本戳派生自 constants.js 的 BUILD_VERSION（单一来源，消除脱节）
var SPRITE_VERSION = (typeof BUILD_VERSION !== 'undefined') ? BUILD_VERSION : '490';
var spritePixelPreloadProgress = 0; // 0~1，供 loading 屏显示
// P0 重构：异步预加载并用 img.decode() 确保首帧拿到已解码位图，避免同步解码卡顿与首屏缺图。
// 缺失素材仍由 drawPixelSprite 占位色块兜底，不阻塞游戏。onProgress(p) 回调进度 0~1。
function preloadSpritesAsync(onProgress) {
  if (typeof Image === 'undefined' || typeof document === 'undefined') {
    spritePixelPreloadProgress = 1; if (onProgress) onProgress(1); return Promise.resolve();
  }
  const entries = SPRITE_MANIFEST;
  const total = entries.length; let done = 0;
  if (total === 0) { spritePixelPreloadProgress = 1; if (onProgress) onProgress(1); return Promise.resolve(); }
  return Promise.all(entries.map(function (entry) {
    return new Promise(function (resolve) {
      if (pixelSpriteCache[entry.key]) { done++; if (onProgress) onProgress(done / total); return resolve(); }
      const img = new Image();
      img.src = entry.src + (entry.src.indexOf('?') >= 0 ? '&' : '?') + 'v=' + SPRITE_VERSION;
      const finish = function () {
        pixelSpriteCache[entry.key] = img; done++;
        spritePixelPreloadProgress = done / total;
        if (onProgress) onProgress(spritePixelPreloadProgress);
        resolve();
      };
      // decode 优先（返回 Promise），不可用则退化为 onload/onerror
      if (typeof img.decode === 'function') {
        img.decode().then(finish, function () { img.onload = finish; img.onerror = finish; });
      } else {
        img.onload = finish; img.onerror = finish;
      }
    });
  })).then(function () { spritePixelPreloaded = true; });
}
// 向后兼容：initGame 内仍可调此同步触发（进度不回调）
function preloadSprites() { preloadSpritesAsync(null); }

// PIXEL-ENG-01: 绘制像素精灵；未加载/缺失时回落占位色块。
// 坐标/尺寸经 pixelRound 对齐像素网格；绘制前强制关闭图像平滑以保持硬边。
function drawPixelSprite(imgKey, x, y, w, h, fallbackColor) {
  const img = pixelSpriteCache[imgKey];
  const rx = pixelRound(x), ry = pixelRound(y), rw = pixelRound(w), rh = pixelRound(h);
  if (img && img.complete && img.naturalWidth > 0) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, rx, ry, rw, rh);
  } else {
    ctx.fillStyle = fallbackColor || COL.accent;
    ctx.fillRect(rx, ry, rw, rh);
  }
}

// 判断像素精灵是否已加载就绪（供 drawPlayer 等调用方做"有则绘精灵 / 无则矢量 fallback"分支）
function pixelSpriteReady(imgKey) {
  const img = pixelSpriteCache[imgKey];
  return !!(img && img.complete && img.naturalWidth > 0);
}

// PIXEL-ENG-03: drawEntity 的像素化等价物 —— 读取 pixelSpriteCache（新 manifest PNG），
// 就绪时绘像素精灵（硬边），缺失时回落 vector fallbackFn。与 core.js 旧 drawEntity 调用约定一致，
// 仅替换底层精灵源；游戏永远可玩。视角/旋转/透明度语义保留（背景交叉淡入 alpha）。
function drawPixelEntity(ctx, spriteKey, cx, cy, w, h, fallbackFn, angle, alpha) {
  const img = pixelSpriteCache[spriteKey];
  if (img && img.complete && img.naturalWidth > 0) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (alpha !== undefined && alpha < 1) ctx.globalAlpha = alpha;
    if (angle) { ctx.translate(cx, cy); ctx.rotate(angle); ctx.translate(-cx, -cy); }
    drawPixelSprite(spriteKey, cx - w / 2, cy - h / 2, w, h, COL.accent);
    ctx.restore();
    return true;
  }
  if (fallbackFn) fallbackFn();
  return false;
}

// PIXEL-ENG-02: 像素字体加载（受控，绝不阻塞启动）
// TYPO.fontFamily 已含像素字体栈；本函数仅负责把字体异步加载进 document.fonts。
// 任意失败（离线 / CDN 不可达 / 头less harness 无 FontFace）→ 静默回退系统字体。
var PIXEL_FONT_READY = false;
function loadPixelFonts() {
  // 头less harness / 无 document.fonts / 无 FontFace 构造器 → 直接回退系统字体
  if (typeof document === 'undefined' || !document.fonts || typeof FontFace === 'undefined') return;
  try {
    const latin = new FontFace('Pixelify Sans',
      "url(fonts/pixelify-sans-400.woff2?v=" + SPRITE_VERSION + ") format('woff2')",
      { weight: '400' });
    const latinBold = new FontFace('Pixelify Sans',
      "url(fonts/pixelify-sans-700.woff2?v=" + SPRITE_VERSION + ") format('woff2')",
      { weight: '700' });
    const zh = new FontFace('Zpix',
      "url(fonts/zpix.ttf?v=" + SPRITE_VERSION + ") format('truetype')");
    Promise.all([latin.load(), latinBold.load(), zh.load()])
      .then(() => {
        document.fonts.add(latin);
        document.fonts.add(latinBold);
        document.fonts.add(zh);
        PIXEL_FONT_READY = true;
      })
      .catch(() => { /* 任何失败 → 系统字体回退 */ });
    // 等浏览器字体子系统就绪（纯保险，不阻塞游戏）
    if (document.fonts.ready && document.fonts.ready.catch) document.fonts.ready.catch(() => {});
  } catch (e) {
    console.warn('[font] pixel webfont load failed, using system fallback', e);
  }
}

/**
 * iGEM Layout Strategy: 按钮三态动画系统 — 正常/悬停/按压，通过 lerp 平滑过渡与弹性缩放提升交互反馈品质。
 * 当传入 id 参数时启用动画状态追踪；省略 id 时回退至原始二态行为以保持向后兼容。
 */

/**
 * 将颜色提亮指定百分比（向白色混合）。
 * 支持 hex (#RRGGBB / #RGB) 和 rgba() 格式。
 * @param {string} color - 原始颜色值
 * @param {number} amount - 提亮比例 0-1
 * @returns {string} 提亮后的颜色值
 */
function brightenColor(color, amount) {
  if (!amount || amount <= 0) return color;
  // 处理 hex 颜色
  if (color[0] === '#') {
    var r, g, b;
    if (color.length === 7) {
      r = parseInt(color.slice(1, 3), 16);
      g = parseInt(color.slice(3, 5), 16);
      b = parseInt(color.slice(5, 7), 16);
    } else if (color.length === 4) {
      r = parseInt(color[1] + color[1], 16);
      g = parseInt(color[2] + color[2], 16);
      b = parseInt(color[3] + color[3], 16);
    }
    r = Math.min(255, Math.round(r + (255 - r) * amount));
    g = Math.min(255, Math.round(g + (255 - g) * amount));
    b = Math.min(255, Math.round(b + (255 - b) * amount));
    return '#' + [r, g, b].map(function(c) { return c.toString(16).padStart(2, '0'); }).join('');
  }
  // 处理 rgba 颜色
  var match = color.match(/rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/);
  if (match) {
    var r2 = parseInt(match[1]), g2 = parseInt(match[2]), b2 = parseInt(match[3]);
    var a = parseFloat(match[4]);
    r2 = Math.min(255, Math.round(r2 + (255 - r2) * amount));
    g2 = Math.min(255, Math.round(g2 + (255 - g2) * amount));
    b2 = Math.min(255, Math.round(b2 + (255 - b2) * amount));
    return 'rgba(' + r2 + ',' + g2 + ',' + b2 + ',' + a + ')';
  }
  return color;
}

/**
 * Draw a button with three-state animation (normal / hover / press).
 * @param {number} x - Left edge
 * @param {number} y - Top edge
 * @param {number} w - Width
 * @param {number} h - Height
 * @param {string} text - Button label
 * @param {string} color - Accent color for hover state
 * @param {string} [id] - Optional unique identifier for animation tracking
 */
function drawButton(x, y, w, h, text, color, id) {
  var anim = null;
  var isHover = false;
  var isPress = false;

  if (id) {
    if (!buttonAnimations[id]) {
      buttonAnimations[id] = { state: 'normal', pressTimer: 0, hoverAlpha: 0 };
    }
    anim = buttonAnimations[id];

    isHover = mouseX >= x && mouseX <= x + w && mouseY >= y && mouseY <= y + h;

    // 悬停平滑过渡 (~200ms lerp)
    var targetHover = isHover ? 1 : 0;
    if (anim.pressTimer <= 0) {
      anim.hoverAlpha += (targetHover - anim.hoverAlpha) * 0.1;
      // 当 alpha 接近目标值时直接对齐，避免浮点抖动
      if (Math.abs(targetHover - anim.hoverAlpha) < 0.005) {
        anim.hoverAlpha = targetHover;
      }
    }

    // 按压状态：点击时触发，持续 6 帧（100ms @ 60fps）
    if (isHover && mouseClicked && anim.pressTimer <= 0) {
      anim.pressTimer = 6;
      anim.state = 'press';
      // 清除其他按钮的悬停状态
      if (lastButtonHover && lastButtonHover !== id && buttonAnimations[lastButtonHover]) {
        buttonAnimations[lastButtonHover].hoverAlpha = 0;
      }
    }

    if (anim.pressTimer > 0) {
      anim.pressTimer--;
      isPress = true;
      if (anim.pressTimer === 0) {
        anim.state = isHover ? 'hover' : 'normal';
      }
    }

    if (isHover) {
      lastButtonHover = id;
    }
  } else {
    // 无 id 时回退至原始二态行为（向后兼容）
    isHover = mouseX >= x && mouseX <= x + w && mouseY >= y && mouseY <= y + h;
  }

  // 计算缩放：按压时缩至 95%，然后 ease-out cubic 弹回
  var scale = 1;
  if (anim && isPress) {
    var t = 1 - anim.pressTimer / 6; // 0→1 进度
    // ease-out cubic: 快速弹回后缓慢归位
    var eased = 1 - Math.pow(1 - t, 3);
    scale = 0.95 + 0.05 * eased;
  }

  // 计算颜色：悬停时提亮 15%
  var hoverAlpha = anim ? anim.hoverAlpha : (isHover ? 1 : 0);
  var brightenedColor = brightenColor(color, 0.15 * hoverAlpha);

  var bgColor = hoverAlpha > 0.01 ? brightenedColor : 'rgba(201,166,107,0.12)';
  var borderColor = hoverAlpha > 0.01 ? '#FFF8E1' : color;

  ctx.save();

  if (scale !== 1) {
    var cx = x + w / 2;
    var cy = y + h / 2;
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.translate(-cx, -cy);
  }

  var shadowOn = hoverAlpha > 0.3 || isPress;
  ctx.shadowColor = shadowOn ? brightenedColor : 'transparent';
  ctx.shadowBlur = shadowOn ? Math.round(15 * UI_SCALE) : 0;

  ctx.fillStyle = bgColor;
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = Math.round(2 * UI_SCALE);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, UISpec.button.radius());
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.fillStyle = hoverAlpha > 0.5 ? COL.bg : COL.text;
  TYPO.apply(ctx, 'button', { weight: 'bold', align: 'center', baseline: 'middle' });
  ctx.fillText(text, x + w / 2, y + h / 2);

  ctx.restore();
}

/**
 * Draw a grid texture overlay — useful for scientific/lab aesthetic backgrounds.
 * @param {number} x - Left edge
 * @param {number} y - Top edge
 * @param {number} w - Width
 * @param {number} h - Height
 * @param {number} [alpha=0.1] - Grid line opacity
 */
function drawGridTexture(x, y, w, h, alpha) {
  if (alpha === undefined) alpha = 0.1;
  var spacing = 15;
  ctx.strokeStyle = 'rgba(255,255,255,' + alpha + ')';
  ctx.lineWidth = 0.5;
  for (var gx = x; gx <= x + w; gx += spacing) {
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx, y + h);
    ctx.stroke();
  }
  for (var gy = y; gy <= y + h; gy += spacing) {
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x + w, gy);
    ctx.stroke();
  }
}

/**
 * Draw a paper/aged texture overlay — deterministic noise for warmth.
 * @param {number} x - Left edge
 * @param {number} y - Top edge
 * @param {number} w - Width
 * @param {number} h - Height
 * @param {number} [alpha=0.05] - Noise dot opacity
 */
function drawPaperTexture(x, y, w, h, alpha) {
  if (alpha === undefined) alpha = 0.05;
  var seed = 42;
  ctx.fillStyle = 'rgba(139,119,90,' + alpha + ')';
  for (var i = 0; i < w * h * 0.003; i++) {
    var px = x + ((i * 7919 + seed) % w);
    var py = y + ((i * 6271 + seed * 7) % h);
    ctx.fillRect(px, py, 1, 1);
  }
}

// ============================================================
// iGEM Layout Strategy: 响应式布局工具集 — 统一管理跨界面
// 流式布局、安全文本绘制、溢出检测，消除硬编码坐标。
// ============================================================

/**
 * 垂直流式布局：自动计算每个 item 的 Y 位置，返回总高度。
 * 每个 item 需提供 `h` 属性，可选 `gap` 覆盖默认间距。
 * @param {Array} items - [{h: number, gap?: number}] 或纯数字数组
 * @param {number} startY - 起始 Y 坐标
 * @param {number} [defaultGap] - 默认间距
 * @returns {{positions: Array, totalH: number}} 每个 item 的 Y 位置和总高度
 */
function flowLayoutY(items, startY, defaultGap) {
  if (defaultGap === undefined) defaultGap = UISpec.layout.rowGap();
  var positions = [];
  var curY = startY;
  for (var i = 0; i < items.length; i++) {
    var item = items[i];
    var h = typeof item === 'number' ? item : (item.h || 0);
    var gap = (item && item.gap !== undefined) ? item.gap : defaultGap;
    positions.push({ y: curY, h: h });
    curY += h + gap;
  }
  return { positions: positions, totalH: curY - startY - defaultGap };
}

/**
 * 安全文本绘制：自动换行 + 溢出截断（…）。
 * 绘制文本前需先设置 ctx.font 和 ctx.fillStyle。
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} text - 要绘制的文本
 * @param {number} x - X 坐标
 * @param {number} y - Y 坐标（首行基线）
 * @param {number} maxWidth - 最大宽度
 * @param {number} lineHeight - 行高
 * @param {number} [maxLines=3] - 最大行数，超出截断
 * @returns {number} 实际绘制的行数
 */
function safeDrawText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  if (maxLines === undefined) maxLines = UISpec.layout.maxLinesBody;
  var lines = wrapText(ctx, text, maxWidth);
  var count = Math.min(lines.length, maxLines);
  for (var i = 0; i < count; i++) {
    var line = lines[i];
    // 最后一行超出时截断加省略号
    if (i === count - 1 && count < lines.length) {
      // 截断到能容纳 "…" 的宽度
      var ellipsis = '…';
      while (ctx.measureText(line + ellipsis).width > maxWidth && line.length > 0) {
        line = line.slice(0, -1);
      }
      line += ellipsis;
    }
    ctx.fillText(line, x, y + i * lineHeight);
  }
  return count;
}

/**
 * v467 §G: 黑色描影文字 helper（不改变 TYPO 既有签名）。
 * 用于压在繁忙游戏背景上的文字（HUD、开始界面信息区），提升可读性。
 * 绘制前设 shadowColor/shadowBlur，绘制后复位 shadowBlur，避免污染边框/精灵。
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} text
 * @param {number} x
 * @param {number} y
 * @param {string} level - TYPO.size 键名
 * @param {Object} [options] - 透传给 TYPO.draw 的 options（align/baseline/weight...）
 * @param {Object} [shadow] - { color?:'rgba(0,0,0,0.5)', blur?:number } 覆盖默认描影
 */
function drawTextShadowed(ctx, text, x, y, level, options, shadow) {
  options = options || {};
  options.shadow = shadow || { color: 'rgba(0,0,0,0.5)', blur: Math.round(4 * UI_SCALE) };
  TYPO.draw(ctx, text, x, y, level, options);
}

/**
 * 计算文本渲染后的总高度（不实际绘制）。
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} text
 * @param {number} maxWidth
 * @param {number} lineHeight
 * @param {number} [maxLines]
 * @returns {number} 总高度
 */
function measureTextHeight(ctx, text, maxWidth, lineHeight, maxLines) {
  if (maxLines === undefined) maxLines = UISpec.layout.maxLinesBody;
  var lines = wrapText(ctx, text, maxWidth);
  var count = Math.min(lines.length, maxLines);
  return count * lineHeight;
}

// R2: HUD 受体指示器几何（draw 与点击命中复用同一份，避免漂移）
// v472: 受体引导 — 面板从屏幕顶部移至底部玩家附近易达区（逻辑分辨率 1080x1980，
// 玩家上移后底部指令带：面板 y≈1600，状态条 y≈1724；竖屏触屏 4 格横排）
function getReceptorIndicatorRects() {
  if (typeof RECEPTOR_DEFS === 'undefined' || !RECEPTOR_DEFS.length) return [];
  const n = RECEPTOR_DEFS.length;
  // v472: 受体引导 UX 规范 §2.2 — 触控热区 ≥200×90 逻辑；置于状态条上方、玩家正下方的底部指令带。
  // ENG-CONFIRM-1 安全替代：规格建议 y≈1852 并需重排装备槽/超频键；经核验其推荐重排会与代谢超频键重叠，
  // 故本实现将面板放在状态条上方（y≈1620），避免改动装备/超频系统、零回归风险（详见 CHANGELOG）。
  const cellW = Math.round(112 * UI_SCALE); // 逻辑 ≈200
  const cellH = Math.round(50 * UI_SCALE);  // 逻辑 =90
  const gap = Math.round(13 * UI_SCALE);    // 逻辑 ≈24
  const totalW = n * cellW + (n - 1) * gap;
  const startX = (W - totalW) / 2;
  const y = 1620; // 逻辑 y（底部指令带：状态条上方、玩家正下方，thumb 可达）
  const rects = [];
  for (let i = 0; i < n; i++) rects.push({ x: startX + i * (cellW + gap), y, w: cellW, h: cellH });
  return rects;
}

// R2: HUD 受体指示器（仅消费 activeReceptor / RECEPTOR_DEFS / suggestedReceptor / assistEnabled；不决策）
// 4 个受体格：激活者高亮；assist 命中的「建议受体」带脉冲外框 + “建议”标。
function drawReceptorIndicator() {
  // v491: 受体指示器是常驻 HUD（非弹窗指引），始终显示
  const rects = getReceptorIndicatorRects();
  if (!rects.length) return;
  const y = rects[0].y;
  const cellH = rects[0].h;

  for (let i = 0; i < rects.length; i++) {
    const def = RECEPTOR_DEFS[i];
    const r = rects[i];
    const x = r.x, cellW = r.w;
    const active = (typeof activeReceptor !== 'undefined' && def.id === activeReceptor);
    const suggested = (typeof assistEnabled !== 'undefined' && assistEnabled &&
                       typeof suggestedReceptor !== 'undefined' && suggestedReceptor === def.id);

    // v2 §8.2：locked 受体（Phase A 的 ENV/PIC）——灰显 + 🔒 + 「第 11 波解锁」，不画激活/建议样式
    if (typeof receptorUnlocked !== 'undefined' && !receptorUnlocked[def.id]) {
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.beginPath(); ctx.roundRect(x, y, cellW, cellH, Math.round(10 * UI_SCALE)); ctx.fill();
      ctx.lineWidth = Math.round(2 * UI_SCALE); ctx.strokeStyle = def.color + '40'; // v480: 锁定格也显示受体色边框（低透明度）
      ctx.beginPath(); ctx.roundRect(x, y, cellW, cellH, Math.round(10 * UI_SCALE)); ctx.stroke();
      // 🔒 图标（格中心偏上）
      ctx.font = `${Math.round(cellH * 0.4)}px ${TYPO.fontFamily}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('🔒', x + cellW / 2, y + cellH * 0.36);
      // short 暗显（保留数字映射 1=HA·2=NK·3=ENV·4=PIC，供预习）
      ctx.fillStyle = COL.textDim;
      ctx.font = `bold ${Math.round(26 * UI_SCALE)}px ${TYPO.fontFamily}`;
      ctx.fillText(def.short, x + cellW / 2, y + cellH * 0.78);
      // 数字角标 暗显
      ctx.textAlign = 'right'; ctx.textBaseline = 'top';
      ctx.font = `bold ${Math.round(20 * UI_SCALE)}px ${TYPO.fontFamily}`;
      ctx.fillText(String(i + 1), x + cellW - Math.round(18 * UI_SCALE), y + Math.round(16 * UI_SCALE));
      // 解锁提示
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.font = `${Math.round(15 * UI_SCALE)}px ${TYPO.fontFamily}`;
      ctx.fillText(t('ui.receptor.locked'), x + cellW / 2, y + cellH + Math.round(6 * UI_SCALE));
      continue;
    }

    // 底
    ctx.fillStyle = active ? def.color : 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.roundRect(x, y, cellW, cellH, Math.round(10 * UI_SCALE));
    ctx.fill();
    // 边框
    ctx.lineWidth = active ? Math.round(3 * UI_SCALE) : Math.round(2 * UI_SCALE);
    ctx.strokeStyle = active ? COL.gold : def.color; // v480: 未选中格显示受体专属色边框
    ctx.beginPath();
    ctx.roundRect(x, y, cellW, cellH, Math.round(10 * UI_SCALE));
    ctx.stroke();

    // 短标签
    ctx.fillStyle = active ? '#1a1206' : COL.text;
    ctx.font = `bold ${Math.round(26 * UI_SCALE)}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.short, x + cellW / 2, y + cellH / 2);

    // v472: 数字角标（1-4 键 / 点选切换提示）— 右上角；§3 字号 20、位置 x+cellW-18/y+16
    ctx.fillStyle = active ? 'rgba(26,18,6,0.85)' : COL.textDim;
    ctx.font = `bold ${Math.round(20 * UI_SCALE)}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(String(i + 1), x + cellW - Math.round(18 * UI_SCALE), y + Math.round(16 * UI_SCALE));

    // assist 脉冲外框 + “建议”
    if (suggested) {
      const pulse = 0.4 + 0.3 * Math.sin(gameTime * 0.15);
      ctx.lineWidth = Math.round(3 * UI_SCALE);
      ctx.strokeStyle = 'rgba(255,255,255,' + pulse.toFixed(3) + ')';
      ctx.beginPath();
      ctx.roundRect(x - 3, y - 3, cellW + 6, cellH + 6, Math.round(12 * UI_SCALE));
      ctx.stroke();
      ctx.fillStyle = COL.gold;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `${Math.round(14 * UI_SCALE)}px ${TYPO.fontFamily}`;
      ctx.fillText(t('ui.hud.assist'), x + cellW / 2, y - Math.round(10 * UI_SCALE));
    }
  }

  // 标签（v472：面板上方，避让状态条；明确「点 + 键」双通道，§3）
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COL.textDim;
  ctx.font = `${Math.round(15 * UI_SCALE)}px ${TYPO.fontFamily}`;
  ctx.fillText(t('ui.hud.receptorHint'), W / 2, y - Math.round(28 * UI_SCALE));
  // v474 (§6.2)：常驻数字键映射图例（1=HA 2=NK 3=ENV 4=PIC），附于提示语下方，强化「切法可见」
  ctx.fillStyle = COL.textDim;
  ctx.font = `${Math.round(14 * UI_SCALE)}px ${TYPO.fontFamily}`;
  ctx.fillText(t('ui.receptor.keyLegend'), W / 2, y - Math.round(8 * UI_SCALE));
}

// v485 (手感·P1)：交互式受体引导 —— W1/W2 首次出现「裸核病毒（需 NK 受体）」且当前受体非 R_NAKED 时，
// 高亮 NK 受体格（脉冲金边）+ 向下箭头 + 「按 2 → NK 切换受体！」引导，把抽象的受体机制转成明确操作指令。
// 切到正确受体后播一次确认音并清除（非硬阻塞，避免破坏进程闸门/实测节奏；改用强引导而非卡关）。
var receptorGuideShown = false;
function drawReceptorGuide() {
  if (typeof SHOW_GUIDES !== 'undefined' && !SHOW_GUIDES) return;
  if (typeof gameState === 'undefined' || gameState !== 'playing') return;
  if (typeof waveNumber === 'undefined' || waveNumber > 2) return;
  // 已切到正确受体 → 若刚纠正则播一次确认音，并复位引导态
  if (typeof activeReceptor === 'undefined' || activeReceptor === 'R_NAKED') {
    if (receptorGuideShown) {
      receptorGuideShown = false;
      try { if (typeof AudioEngine !== 'undefined' && AudioEngine.playBind) AudioEngine.playBind(); } catch (e) {}
    }
    return;
  }
  // 是否存在 naked 病毒在场（需要 NK 受体）
  let _hasNaked = false;
  if (typeof viruses !== 'undefined') {
    for (const v of viruses) {
      if (!v.alive) continue;
      const _req = (typeof FAMILY_RECEPTOR !== 'undefined' && VIRUS_FAMILY && FAMILY_RECEPTOR[VIRUS_FAMILY[v.type]]) || null;
      if (_req === 'R_NAKED') { _hasNaked = true; break; }
    }
  }
  if (!_hasNaked) return;
  receptorGuideShown = true;
  const _rects = (typeof getReceptorIndicatorRects !== 'undefined') ? getReceptorIndicatorRects() : [];
  if (!_rects.length || !_rects[1]) return; // _rects[1] = R_NAKED（键 2）
  const _r = _rects[1];
  const _pulse = 0.5 + 0.5 * Math.sin(gameTime * 0.15);
  const _cx = _r.x + _r.w / 2;
  // 高亮 NK 格（脉冲金边 + 辉光）
  ctx.save();
  ctx.lineWidth = Math.round(3 * UI_SCALE);
  ctx.strokeStyle = `rgba(255, 213, 79, ${0.5 + 0.5 * _pulse})`;
  ctx.shadowColor = '#FFD54F';
  ctx.shadowBlur = Math.round(12 * UI_SCALE);
  ctx.beginPath();
  ctx.roundRect(_r.x - 3, _r.y - 3, _r.w + 6, _r.h + 6, Math.round(12 * UI_SCALE));
  ctx.stroke();
  ctx.restore();
  // 引导文字 + 向下箭头
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const _ty = _r.y - Math.round(40 * UI_SCALE) - (0.5 + 0.5 * _pulse) * Math.round(6 * UI_SCALE);
  ctx.font = `bold ${Math.round(22 * UI_SCALE)}px ${TYPO.fontFamily}`;
  ctx.fillStyle = '#FFD54F';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = Math.round(4 * UI_SCALE);
  ctx.fillText('按 2 → NK 切换受体！', _cx, _ty);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#FFD54F';
  const _ay = _ty + Math.round(20 * UI_SCALE);
  ctx.beginPath();
  ctx.moveTo(_cx, _ay + Math.round(14 * UI_SCALE));
  ctx.lineTo(_cx - Math.round(10 * UI_SCALE), _ay);
  ctx.lineTo(_cx + Math.round(10 * UI_SCALE), _ay);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// v473 (eng-lead)：锁定受体反馈提示 —— 点击/数字键命中锁定受体时短暂显示「已锁定」气泡。
// 仅视觉提示；不消费任何游戏状态（receptorLockToast 由 game.js gameLoop 递减）。
function drawReceptorLockToast() {
  const id = receptorLockLastId;
  const def = (typeof RECEPTOR_DEFS !== 'undefined') && RECEPTOR_DEFS.find(d => d.id === id);
  const short = def ? def.short : '?';
  const color = def ? def.color : '#9E9E9E';
  const label = '🔒 ' + short + ' ' + t('ui.receptor.locked');
  ctx.save();
  ctx.font = `bold ${Math.round(22 * UI_SCALE)}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(label).width;
  const padX = Math.round(18 * UI_SCALE), padY = Math.round(12 * UI_SCALE);
  const pillW = tw + padX * 2;
  const pillH = Math.round(46 * UI_SCALE);
  // 置于受体指示条正上方（避免遮挡状态条/玩家区）
  const rects = (typeof getReceptorIndicatorRects !== 'undefined') ? getReceptorIndicatorRects() : [];
  const baseY = rects.length ? rects[0].y : 1620;
  const px = W / 2 - pillW / 2;
  const py = baseY - pillH - Math.round(16 * UI_SCALE);
  ctx.fillStyle = 'rgba(20,20,28,0.82)';
  ctx.beginPath();
  ctx.roundRect(px, py, pillW, pillH, Math.round(14 * UI_SCALE));
  ctx.fill();
  ctx.lineWidth = Math.round(2 * UI_SCALE);
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.roundRect(px, py, pillW, pillH, Math.round(14 * UI_SCALE));
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(label, W / 2, py + pillH / 2);
  ctx.restore();
}

// v474 (eng-lead, 受体标记简化)：病毒/Boss 头顶「字母药丸」（颜色+字母 双通道，色盲友好）
// 仅画一个彩色圆角矩形 + 居中深字字母（def.short）；无外环、无形状符号（design/gdd/receptor-ui-simplification.md §3.1）
// recId: 受体 id（RECEPTOR_DEFS.id）；null/未知/mixed → 灰色「?」
// 函数签名 (cx, cy, recId, r) 与 _tagY 锚点保持不变；r 仅作尺寸参考（本实现用固定逻辑字号，兼容旧调用点）。
function drawReceptorTag(cx, cy, recId, r) {
  if (typeof ctx === 'undefined') return;
  const def = (typeof RECEPTOR_DEFS !== 'undefined') && RECEPTOR_DEFS.find(d => d.id === recId);
  const short = def ? def.short : '?';
  const color = def ? def.color : '#9E9E9E';
  const fs = Math.round(22 * UI_SCALE);
  ctx.save();
  ctx.font = `bold ${fs}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // 药丸尺寸：自适应字母宽，最小 48 逻辑；高 28 逻辑；圆角 14 逻辑
  const Wb = Math.max(Math.round(48 * UI_SCALE), ctx.measureText(short).width + Math.round(16 * UI_SCALE));
  const Hb = Math.round(28 * UI_SCALE);
  const x0 = cx - Wb / 2, y0 = cy - Hb / 2;
  const rad = Math.round(14 * UI_SCALE);
  // 彩色填充（颜色身份）
  ctx.globalAlpha = 0.96;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x0, y0, Wb, Hb, rad);
  ctx.fill();
  ctx.globalAlpha = 1;
  // v485 (手感·P2)：受体匹配视觉确认 —— 头顶标签直接反映「当前受体 vs 所需受体」：
  // 匹配 → 金色辉光粗边（一眼看到「打对了」）；不匹配且受体已解锁 → 暗红边（提示「切一下」）；
  // 不匹配且受体未解锁（如 Phase A 的 ENV/PIC）→ 不加打扰边框。
  const _matched = (typeof activeReceptor !== 'undefined' && activeReceptor === recId);
  const _canSwitch = (typeof receptorUnlocked !== 'undefined') ? (!!receptorUnlocked[recId]) : true;
  if (_matched) {
    ctx.save();
    ctx.shadowColor = '#FFD54F';
    ctx.shadowBlur = Math.round(14 * UI_SCALE);
    ctx.lineWidth = Math.round(3 * UI_SCALE);
    ctx.strokeStyle = '#FFD54F';
    ctx.beginPath();
    ctx.roundRect(x0 - 2, y0 - 2, Wb + 4, Hb + 4, rad + 2);
    ctx.stroke();
    ctx.restore();
  } else if (_canSwitch) {
    ctx.lineWidth = Math.round(2 * UI_SCALE);
    ctx.strokeStyle = 'rgba(229,57,53,0.85)';
    ctx.beginPath();
    ctx.roundRect(x0, y0, Wb, Hb, rad);
    ctx.stroke();
  }
  // 1px 暗描边（与杂乱背景分离）
  ctx.lineWidth = Math.max(1, Math.round(1 * UI_SCALE));
  ctx.strokeStyle = 'rgba(0,0,0,0.40)';
  ctx.beginPath();
  ctx.roundRect(x0, y0, Wb, Hb, rad);
  ctx.stroke();
  // 字母（深棕黑，在 4 种亮色填充上对比均达标，含 PIC 紫）
  ctx.fillStyle = '#1a1206';
  ctx.fillText(short, cx, cy);
  ctx.restore();
}

// v472: W1 开局一次性受体引导卡（指向底部受体面板；~10s 后淡出，可点屏跳过；§5.1/§6.1）
function drawReceptorOnboarding() {
  if (typeof SHOW_GUIDES !== 'undefined' && !SHOW_GUIDES) return;
  // v2 §4.2：同一横幅机制承载 W1 开场卡 / W11 解锁卡 / v474 首次 naked 遭遇卡（按活跃计时器切换文案）
  const _unlock = (typeof receptorUnlockTimer !== 'undefined' && receptorUnlockTimer > 0);
  const _onboard = (typeof receptorOnboardTimer !== 'undefined' && receptorOnboardTimer > 0);
  const _naked = (typeof receptorNakedTimer !== 'undefined' && receptorNakedTimer > 0);
  if (!_unlock && !_onboard && !_naked) return;
  let _timer, _titleKey, _bodyKey, _legendKey;
  if (_unlock) {
    _timer = receptorUnlockTimer; _titleKey = 'ui.receptor.unlock.title'; _bodyKey = 'ui.receptor.unlock.body'; _legendKey = 'ui.receptor.shapeLegend';
  } else if (_naked) {
    _timer = receptorNakedTimer; _titleKey = 'ui.receptor.nakedTip.title'; _bodyKey = 'ui.receptor.nakedTip.body'; _legendKey = 'ui.receptor.onboardLegend';
  } else {
    _timer = receptorOnboardTimer; _titleKey = 'ui.receptor.onboard.title'; _bodyKey = 'ui.receptor.onboard.body'; _legendKey = 'ui.receptor.onboardLegend';
  }
  const a = Math.min(1, _timer / 120); // 最后 2 秒淡出
  const cardW = Math.min(W * 0.92, Math.round(680 * UI_SCALE));
  const cardX = (W - cardW) / 2;
  const pad = Math.round(28 * UI_SCALE);
  const titleSize = TYPO.size.h3();
  const bodySize = TYPO.size.body();
  const titleLH = Math.round(titleSize * TYPO.lineHeight.normal);
  const bodyLH = Math.round(bodySize * TYPO.lineHeight.normal);
  const legendSize = Math.round(18 * UI_SCALE);
  const title = t(_titleKey);
  // 正文按 \n 分段（①/②）再各自换行，保留规范 §6.1 结构
  const bodyParts = String(t(_bodyKey)).split('\n');
  let bodyLines = [];
  for (const p of bodyParts) bodyLines = bodyLines.concat(wrapText(ctx, p, cardW - pad * 2));
  const legend = t(_legendKey);
  const cardH = Math.round(26 * UI_SCALE) * 2 + titleLH + Math.round(12 * UI_SCALE) + bodyLines.length * bodyLH + Math.round(16 * UI_SCALE) + legendSize;
  const cardY = 560; // 逻辑 y（上中部，避开顶栏与底部面板）
  ctx.save();
  ctx.globalAlpha = a;
  // 背景
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = Math.round(10 * UI_SCALE);
  ctx.fillStyle = COL.cardBg;
  ctx.strokeStyle = COL.gold;
  ctx.lineWidth = COL.cardBorderWidth();
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, COL.cardRadius());
  ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;
  // 标题
  ctx.fillStyle = COL.gold;
  ctx.font = `bold ${titleSize}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, W / 2, cardY + Math.round(26 * UI_SCALE) + titleLH / 2);
  // 正文
  ctx.fillStyle = COL.text;
  ctx.font = `${bodySize}px ${TYPO.fontFamily}`;
  const bodyStartY = cardY + Math.round(26 * UI_SCALE) + titleLH + Math.round(12 * UI_SCALE) + bodyLH / 2;
  for (let i = 0; i < bodyLines.length; i++) {
    ctx.fillText(bodyLines[i], W / 2, bodyStartY + i * bodyLH);
  }
  // 形状图例（色盲友好，§8.4.3）
  ctx.fillStyle = COL.textDim;
  ctx.font = `bold ${legendSize}px ${TYPO.fontFamily}`;
  ctx.fillText(legend, W / 2, cardY + cardH - Math.round(14 * UI_SCALE) - legendSize / 2);
  ctx.restore();
}

// v472 §6.4：精英波 Mini-Boss 入场一次性横幅（复用 W1 引导卡横幅机制；参数化文案）
// 文案见 ui.receptor.minibossWarn（{short}→受体短名、{name}→受体中文名，由 receptorEliteRecId 解析）
function drawEliteReceptorWarn() {
  if (typeof SHOW_GUIDES !== 'undefined' && !SHOW_GUIDES) return;
  if (typeof receptorEliteTimer === 'undefined' || receptorEliteTimer <= 0) return;
  if (typeof ctx === 'undefined') return;
  const def = (typeof RECEPTOR_DEFS !== 'undefined') && RECEPTOR_DEFS.find(d => d.id === receptorEliteRecId);
  const short = def ? def.short : '?';
  const nameCn = def ? def.nameCn : '';
  let copy = String(t('ui.receptor.minibossWarn'));
  copy = copy.replace('{short}', short).replace('{name}', nameCn);
  const a = Math.min(1, receptorEliteTimer / 90); // 末 1.5s 淡出
  const cardW = Math.min(W * 0.94, Math.round(720 * UI_SCALE));
  const cardX = (W - cardW) / 2;
  const pad = Math.round(28 * UI_SCALE);
  const titleSize = TYPO.size.h3();
  const bodySize = TYPO.size.body();
  const titleLH = Math.round(titleSize * TYPO.lineHeight.normal);
  const bodyLH = Math.round(bodySize * TYPO.lineHeight.normal);
  const title = '⚠ ' + (typeof t === 'function' ? t('ui.receptor.onboard.title') : '识别受体');
  const bodyLines = wrapText(ctx, copy, cardW - pad * 2);
  const cardH = Math.round(26 * UI_SCALE) * 2 + titleLH + Math.round(12 * UI_SCALE) + bodyLines.length * bodyLH;
  const cardY = 560; // 与 W1 引导卡同位（上中部，避让顶栏与底部面板）
  ctx.save();
  ctx.globalAlpha = a;
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = Math.round(10 * UI_SCALE);
  ctx.fillStyle = COL.cardBg;
  ctx.strokeStyle = '#FF5252'; // 警示红，区别于 W1 金色
  ctx.lineWidth = COL.cardBorderWidth();
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, COL.cardRadius());
  ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;
  // 标题（警示色）
  ctx.fillStyle = '#FF8A80';
  ctx.font = `bold ${titleSize}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, W / 2, cardY + Math.round(26 * UI_SCALE) + titleLH / 2);
  // 正文
  ctx.fillStyle = COL.text;
  ctx.font = `${bodySize}px ${TYPO.fontFamily}`;
  const bodyStartY = cardY + Math.round(26 * UI_SCALE) + titleLH + Math.round(12 * UI_SCALE) + bodyLH / 2;
  for (let i = 0; i < bodyLines.length; i++) {
    ctx.fillText(bodyLines[i], W / 2, bodyStartY + i * bodyLH);
  }
  ctx.restore();
}