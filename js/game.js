// ============================================================
// game.js — Main game loop and UI
// ============================================================

// PIXEL-ENG-01: 像素网格取整工具（全局）。按 PIXEL_SCALE 步长对齐坐标，
// 避免半像素位移导致的模糊抖动。所有像素实体绘制前应经此取整。
function pixelRound(n) { return Math.round(n / PIXEL_SCALE) * PIXEL_SCALE; }
function pixelFloor(n) { return Math.floor(n / PIXEL_SCALE) * PIXEL_SCALE; }

// v490: 全局状态切换（此前遗漏定义，导致所有 setGameState 调用在浏览器中抛 ReferenceError、
// 尤其 W20→ending 转换失效）。帧级 prevGameState 差异检测（game.js:2624）依赖直接赋值，无需回调。
function setGameState(s) { gameState = s; }

function renderStartScreen() {
  drawBackground();
  updateBgParticles();
  drawBackgroundParticles();

  // 标题光晕
  const titleY = H * 0.18;
  ctx.shadowColor = COL.accentBright;
  ctx.shadowBlur = Math.round(24 * UI_SCALE) + Math.sin(Date.now() / 1500) * 8;
  ctx.fillStyle = COL.accentBright;
  ctx.font = `bold ${UISpec.startScreen.titleSize()}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PAGER-Yeast', W / 2, titleY);
  ctx.shadowBlur = 0;

  // v467 §G: 信息区文字压在背景粒子之上，加黑色描影提升可读性（绘制后复位）
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = Math.round(4 * UI_SCALE);

  ctx.fillStyle = COL.accent;
  ctx.font = `${TYPO.size.button()}px ${TYPO.fontFamily}`;
  ctx.fillText('Engineered Biosensor for Influenza A Detection', W / 2, titleY + Math.round(44 * UI_SCALE));

  ctx.fillStyle = COL.textDim;
  ctx.font = `${TYPO.size.caption()}px ${TYPO.fontFamily}`;
  ctx.fillText(t('ui.start.unlock'), W / 2, titleY + Math.round(76 * UI_SCALE));

  // IP 形象 — 大号酵母细胞 + 呼吸动画
  const ipY = H * 0.46;
  const time = Date.now() / 1000;
  const scale = 1 + Math.sin(time * 2.5) * 0.06;
  ctx.save();
  ctx.translate(W / 2, ipY);
  ctx.scale(scale, scale);

  // IP 形象：优先像素精灵 player_yeast_idle（呼吸缩放），否则矢量酵母
  if (pixelSpriteReady('player_yeast_idle')) {
    ctx.shadowBlur = 0;
    // 精灵原生约 80×80 逻辑；放大到与矢量一致的 ~120 见方，居中于 (0,0)
    drawPixelSprite('player_yeast_idle', -60, -60, 120, 120, COL.accent);
  } else {
    // 外发光 (healing gold)
    ctx.shadowColor = COL.accent;
    ctx.shadowBlur = Math.round(35*UI_SCALE);

    // 主体 (healing warm cream)
    const ipGrad = ctx.createRadialGradient(0, -Math.round(5 * 1.5), Math.round(5 * 1.5), 0, 0, Math.round(40 * 1.5));
    ipGrad.addColorStop(0, '#FFFEF5');
    ipGrad.addColorStop(0.5, '#E8C97A');
    ipGrad.addColorStop(1, '#C9A66B');
    ctx.fillStyle = ipGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.round(40 * 1.5), Math.round(35 * 1.5), 0, 0, Math.PI * 2);
    ctx.fill();

    // 内层
    ctx.fillStyle = 'rgba(255,248,225,0.5)';
    ctx.beginPath();
    ctx.ellipse(0, Math.round(-5 * 1.5), Math.round(22 * 1.5), Math.round(18 * 1.5), 0, 0, Math.PI * 2);
    ctx.fill();

    // 出芽
    ctx.fillStyle = '#D4A84B';
    ctx.beginPath();
    ctx.arc(Math.round(30 * 1.5), Math.round(-25 * 1.5), Math.round(7 * 1.5) + Math.sin(time * 4) * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.shadowBlur = 0;
  ctx.restore();

  // 标签（团队 + 操作说明，合并相同 font/fillStyle 以减少 state 切换）
  const isTouch = 'ontouchstart' in window;
  ctx.fillStyle = COL.textDim;
  ctx.font = `${TYPO.size.small()}px ${TYPO.fontFamily}`;
  ctx.fillText(t('ui.start.team'), W / 2, ipY + Math.round(68 * UI_SCALE));
  if (!devPanelOpen) {
    if (isTouch) {
      ctx.fillText(t('ui.start.hint_touch'), W / 2, H * 0.92);
    } else {
      ctx.fillText(t('ui.start.hint_desktop'), W / 2, H * 0.92);
    }
  }

  // v467 §G: 信息区描影绘制完毕，复位以免影响后续 UI（难度 chip / 滑块）
  ctx.shadowBlur = 0;

  // 游戏速度滑块
  drawGameSpeedSlider();

  // 难度选择器
  const diffLabelY = H * 0.58;
  ctx.fillStyle = COL.textDim;
  ctx.font = `bold ${FS.body()}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.fillText(t('ui.start.difficulty'), W / 2, diffLabelY);

  const diffBtnW = Math.round(124 * UI_SCALE);
  const diffBtnH = Math.round(40 * UI_SCALE);
  const diffBtnY = diffLabelY + Math.round(30 * UI_SCALE);
  const diffGap = Math.round(12 * UI_SCALE);
  const totalDiffW = diffBtnW * 3 + diffGap * 2;
  const diffStartX = W / 2 - totalDiffW / 2;
  const diffs = [
    { key: 'easy', label: t('ui.diff.easy.label'), sub: t('ui.diff.easy.sub') },
    { key: 'normal', label: t('ui.diff.normal.label'), sub: t('ui.diff.normal.sub') },
    { key: 'hard', label: t('ui.diff.hard.label'), sub: t('ui.diff.hard.sub') },
  ];
  diffs.forEach((d, i) => {
    const bx = diffStartX + i * (diffBtnW + diffGap);
    const isActive = difficulty === d.key;
    const isHover = mouseX >= bx && mouseX <= bx + diffBtnW && mouseY >= diffBtnY && mouseY <= diffBtnY + diffBtnH;
    const bgColor = isActive ? COL.accent : (isHover ? 'rgba(201,166,107,0.2)' : 'rgba(255,255,255,0.06)');
    const borderColor = isActive ? COL.accent : COL.cardBorder;
    const textColor = isActive ? COL.bg : '#fff';

    ctx.fillStyle = bgColor;
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = COL.cardBorderWidth();
    ctx.beginPath();
    ctx.roundRect(bx, diffBtnY, diffBtnW, diffBtnH, COL.cardRadius());
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.font = `bold ${TYPO.size.caption()}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(d.label, bx + diffBtnW / 2, diffBtnY + diffBtnH / 2);

    if (d.sub) {
      ctx.fillStyle = COL.textDim;
      ctx.font = `${TYPO.size.small()}px ${TYPO.fontFamily}`;
      ctx.fillText(d.sub, bx + diffBtnW / 2, diffBtnY + diffBtnH + Math.round(14 * UI_SCALE));
    }
  });

  // 开始按钮
  drawButton(W / 2 - Math.round(120 * UI_SCALE), H * 0.72, Math.round(240 * UI_SCALE), Math.round(56 * UI_SCALE), t('ui.start.start'), COL.accent, 'btn_start');

  // 音频按钮（右上角）
  const muteBtnX = W - Math.round(60 * UI_SCALE);
  const muteBtnY = Math.round(20 * UI_SCALE);
  const muteBtnS = Math.round(40 * UI_SCALE);
  const muteHover = mouseX >= muteBtnX && mouseX <= muteBtnX + muteBtnS && mouseY >= muteBtnY && mouseY <= muteBtnY + muteBtnS;
  ctx.fillStyle = muteHover ? 'rgba(255,255,255,0.15)' : 'rgba(255,255,255,0.05)';
  ctx.strokeStyle = muteHover ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.1)';
  ctx.lineWidth = Math.round(1.5 * UI_SCALE);
  ctx.beginPath();
  ctx.roundRect(muteBtnX, muteBtnY, muteBtnS, muteBtnS, UISpec.button.radius());
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = `${FS.hud()}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // iGEM Icon Strategy: ♫(U+266B) and ✕(U+2715) are Unicode symbols, cross-platform consistent vs emoji speaker icons
  ctx.fillText(AudioEngine.muted ? '✕' : '♫', muteBtnX + muteBtnS / 2, muteBtnY + muteBtnS / 2);

  // ===== v490 开发者模式：左上角入口图标（与右上音乐图标同尺寸/同风格）=====
  if (devMsgTimer > 0) devMsgTimer--;
  const devR = getDevPanelRects();
  // 入口图标（常驻，点击展开/收起完整面板）
  const devIconHover = devPointInRect(mouseX, mouseY, { x: devR.iconX, y: devR.iconY, w: devR.iconS, h: devR.iconS });
  ctx.fillStyle = devIconHover ? 'rgba(255,255,255,0.15)' : 'rgba(255,255,255,0.05)';
  ctx.strokeStyle = devModeUnlocked
    ? 'rgba(120,200,160,0.6)'
    : (devIconHover ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.1)');
  ctx.lineWidth = Math.round(1.5 * UI_SCALE);
  ctx.beginPath();
  ctx.roundRect(devR.iconX, devR.iconY, devR.iconS, devR.iconS, UISpec.button.radius());
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = devModeUnlocked ? '#8FE388' : '#fff';
  ctx.font = `${Math.round(15 * UI_SCALE)}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(devPanelOpen ? '×' : 'DEV', devR.iconX + devR.iconS / 2, devR.iconY + devR.iconS / 2);

  // 面板仅在展开时绘制（收起时仅留左上角小图标）
  if (devPanelOpen) {
    // 面板背景
    ctx.fillStyle = 'rgba(18,26,40,0.74)';
    ctx.strokeStyle = devModeUnlocked ? 'rgba(120,200,160,0.55)' : 'rgba(120,160,220,0.5)';
    ctx.lineWidth = Math.round(1.5 * UI_SCALE);
    ctx.beginPath();
    ctx.roundRect(devR.panelX, devR.panelY, devR.panelW, devR.panelH, Math.round(12 * UI_SCALE));
    ctx.fill(); ctx.stroke();
    // 标题
    ctx.fillStyle = 'rgba(180,200,240,0.92)';
    ctx.font = `bold ${TYPO.size.caption()}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('开发者模式', W / 2, devR.panelY + Math.round(20 * UI_SCALE));
    // 密码框
    const fieldFocus = devPasswordFocused;
    ctx.fillStyle = fieldFocus ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.05)';
    ctx.strokeStyle = fieldFocus ? COL.accent : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = Math.round(2 * UI_SCALE);
    ctx.beginPath();
    ctx.roundRect(devR.fieldX, devR.fieldY, devR.fieldW, devR.fieldH, Math.round(8 * UI_SCALE));
    ctx.fill(); ctx.stroke();
    // 掩码显示（输入长度以圆点呈现，未输入显示占位）
    const masked = devPasswordInput.length > 0 ? '●'.repeat(devPasswordInput.length) : '';
    ctx.fillStyle = devPasswordInput.length > 0 ? '#fff' : 'rgba(255,255,255,0.4)';
    ctx.font = `${TYPO.size.body()}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(masked || '输入密码', devR.fieldX + Math.round(14 * UI_SCALE), devR.fieldY + devR.fieldH / 2);
    // 确认按钮
    drawButton(devR.confirmX, devR.confirmY, devR.confirmW, devR.confirmH, '确认', COL.accent, 'dev-confirm');
    // 提示信息
    if (devMsgTimer > 0) {
      ctx.fillStyle = devModeUnlocked ? '#8FE388' : '#FF8A80';
      ctx.font = `${TYPO.size.small()}px ${TYPO.fontFamily}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(devMsg, W / 2, devR.fieldY + devR.fieldH + Math.round(16 * UI_SCALE));
    }
    // 解锁后：波次选择 + 从指定波次开始
    if (devModeUnlocked) {
      ctx.fillStyle = COL.textDim;
      ctx.font = `${TYPO.size.caption()}px ${TYPO.fontFamily}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('从指定波次开始（范围 1–20）', W / 2, devR.stepY - Math.round(16 * UI_SCALE));
      drawButton(devR.minusX, devR.stepY, devR.stepBtnW, devR.stepBtnH, '−', COL.accent, 'dev-minus');
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${TYPO.size.button()}px ${TYPO.fontFamily}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(devTargetWave), devR.numX + devR.numW / 2, devR.stepY + devR.stepBtnH / 2);
      drawButton(devR.plusX, devR.stepY, devR.stepBtnW, devR.stepBtnH, '+', COL.accent, 'dev-plus');
      drawButton(devR.startBtnX, devR.startBtnY, devR.startBtnW, devR.startBtnH, '从 第 ' + devTargetWave + ' 波 开始', COL.accent, 'dev-start');
    }
  }

  // 处理点击（命中检测统一走 hitTestReg，rect 与绘制共用 UI_BUTTONS，消除坐标双写）
  if (mouseClicked) {
    if (hitTestReg(mouseX, mouseY, 'btn-start')) {
      if (typeof echoIntroShown !== 'undefined') echoIntroShown = false; // 每局重开都重播 ECHO 开场对话
      initGame();
      AudioEngine.ensureContext();
      if (gameState !== 'dialogue') setGameState('playing');
    }

    // ===== v490 开发者模式：左上角入口图标点击 → 展开/收起 =====
    {
      const dr = getDevPanelRects();
      // 点击入口图标：切换面板展开/收起（并失焦密码框）
      if (devPointInRect(mouseX, mouseY, { x: dr.iconX, y: dr.iconY, w: dr.iconS, h: dr.iconS })) {
        devPanelOpen = !devPanelOpen;
        devPasswordFocused = false;
        mouseClicked = false;
        return;
      }
      // 面板内交互仅在展开时生效
      if (devPanelOpen) {
        if (devModeUnlocked) {
          if (devPointInRect(mouseX, mouseY, { x: dr.minusX, y: dr.stepY, w: dr.stepBtnW, h: dr.stepBtnH })) {
            devTargetWave = Math.max(1, Math.min(20, devTargetWave - 1)); mouseClicked = false; return;
          }
          if (devPointInRect(mouseX, mouseY, { x: dr.plusX, y: dr.stepY, w: dr.stepBtnW, h: dr.stepBtnH })) {
            devTargetWave = Math.max(1, Math.min(20, devTargetWave + 1)); mouseClicked = false; return;
          }
          if (devPointInRect(mouseX, mouseY, { x: dr.startBtnX, y: dr.startBtnY, w: dr.startBtnW, h: dr.startBtnH })) {
            devJumpToWave(devTargetWave); mouseClicked = false; return;
          }
        }
        if (devPointInRect(mouseX, mouseY, { x: dr.fieldX, y: dr.fieldY, w: dr.fieldW, h: dr.fieldH })) {
          devPasswordFocused = true; mouseClicked = false; return;
        } else if (devPointInRect(mouseX, mouseY, { x: dr.confirmX, y: dr.confirmY, w: dr.confirmW, h: dr.confirmH })) {
          devTryUnlock(); mouseClicked = false; return;
        } else if (devPasswordFocused) {
          devPasswordFocused = false; // 点击面板外区域 → 取消密码框焦点
        }
      }
    }

    // 难度选择点击检测
    for (const d of diffs) {
      if (hitTestReg(mouseX, mouseY, 'btn-diff-' + d.key)) {
        difficulty = d.key;
        localStorage.setItem('yeastDifficulty', d.key);
        mouseClicked = false;
        return;
      }
    }
    mouseClicked = false;
  }
}

// ===== v490 开发者模式 =====
// 通用命中辅助（与绘制共用同一份矩形，单一真相源）
function devPointInRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

// 开发者面板各控件矩形（绘制与点击检测共用，避免坐标双写）
function getDevPanelRects() {
  const s = UI_SCALE;
  // 左上角入口图标（与右上音乐图标同尺寸）
  const iconS = Math.round(40 * s);
  const iconX = Math.round(20 * s);
  const iconY = Math.round(20 * s);
  const panelW = Math.round(380 * s);
  const panelX = W / 2 - panelW / 2;
  const panelY = H * 0.785;
  const panelH = devModeUnlocked ? Math.round(196 * s) : Math.round(104 * s);
  const fieldH = Math.round(44 * s);
  const fieldW = Math.round(216 * s);
  const fieldX = W / 2 - Math.round(168 * s);
  const fieldY = panelY + Math.round(48 * s);
  const confirmW = Math.round(96 * s);
  const confirmX = fieldX + fieldW + Math.round(14 * s);
  const confirmY = fieldY;
  const stepY = fieldY + fieldH + Math.round(22 * s);
  const stepBtnW = Math.round(52 * s);
  const stepBtnH = Math.round(44 * s);
  const minusX = W / 2 - Math.round(118 * s);
  const numW = Math.round(56 * s);
  const numX = minusX + stepBtnW + Math.round(12 * s);
  const plusX = numX + numW + Math.round(12 * s);
  const startBtnW = Math.round(248 * s);
  const startBtnX = W / 2 - startBtnW / 2;
  const startBtnY = stepY + stepBtnH + Math.round(18 * s);
  const startBtnH = Math.round(48 * s);
  return {
    iconX, iconY, iconS,
    panelX, panelY, panelW, panelH,
    fieldX, fieldY, fieldW, fieldH,
    confirmX, confirmY, confirmW, confirmH: fieldH,
    stepY, stepBtnW, stepBtnH, minusX, numX, numW, plusX,
    startBtnX, startBtnY, startBtnW, startBtnH,
  };
}

// 密码验证：正确才解锁，错误给出提示
function devTryUnlock() {
  if (devPasswordInput === DEV_PASSWORD) {
    devModeUnlocked = true;
    devMsg = '开发者模式已开启';
  } else {
    devModeUnlocked = false;
    devMsg = '密码错误';
  }
  devMsgTimer = 150;
  devPasswordInput = '';        // 验证后清空，避免明文残留
  devPasswordFocused = false;
}

// 从指定波次开始（n 强制夹在 1–20）
function devJumpToWave(n) {
  n = Math.max(1, Math.min(20, Math.floor(n || 1)));
  devTargetWave = n;
  // 跳过开场 ECHO 引路对话（dev 不重复触发），结束后恢复原标志
  const _echoWasShown = (typeof echoIntroShown !== 'undefined') ? echoIntroShown : true;
  if (typeof echoIntroShown !== 'undefined') echoIntroShown = true;
  initGame();
  if (typeof echoIntroShown !== 'undefined') echoIntroShown = _echoWasShown;
  // 直接定位到第 n 波
  waveNumber = n;
  waveTimer = 0; waveElapsed = 0; waveElapsedTime = 0; waveStartFrame = gameTime;
  if (typeof setupNextWave === 'function') setupNextWave();
  if (typeof cleared !== 'undefined') cleared = n - 1;            // 成长保底与波次一致
  if (typeof recomputeGrowth === 'function') recomputeGrowth();
  // W11 起解锁 ENV/PIC 受体（与普通流程一致）
  if (n >= 11 && typeof receptorUnlocked !== 'undefined') {
    receptorUnlocked.R_ENV = true; receptorUnlocked.R_PIC = true;
    if (typeof receptorUnlockShown !== 'undefined') receptorUnlockShown = true;
  }
  // 进入该波（等价于 resolveIntermission 的开波动作，跳过过场对话）
  breatherPhase = false; intermissionKind = null; currentTip = null;
  miniBoss = null; miniBossSpores = []; enemySpores = [];
  if (waveNumber % 5 === 0) {
    bossPhase = true;
    if (typeof triggerBossWarning === 'function') triggerBossWarning();
    if (typeof spawnBoss === 'function') spawnBoss();
  } else {
    if (typeof MINI_BOSS_SLOT_TABLE !== 'undefined' && MINI_BOSS_SLOT_TABLE[waveNumber] !== undefined && typeof spawnMiniBoss === 'function') {
      spawnMiniBoss(MINI_BOSS_SLOT_TABLE[waveNumber]);
    }
    if (typeof triggerWaveTransition === 'function') triggerWaveTransition('WAVE ' + waveNumber);
    if (typeof AudioEngine !== 'undefined' && AudioEngine.playWaveStart) AudioEngine.playWaveStart();
  }
  setGameState('playing');
}

// ---- 拖拽输入 (鼠标 + 触控统一) ----

function updateGameSpeedForStart(x) {
  const sliderX = W / 2 - Math.round(100 * UI_SCALE), sliderW = Math.round(200 * UI_SCALE);
  const ratio = Math.max(0, Math.min(1, (x - sliderX) / sliderW));
  gameSpeed = Math.round((1.0 + ratio * 9.0) * 10) / 10; // 1.0 ~ 10.0，步进0.1（测试期可拉满加速）
}

// ---- 代谢超频 ----

// v460: Phase name mapping
function getPhaseName(waveNumber) {
  if (waveNumber <= 5) return t('system.phase.p1');
  if (waveNumber <= 10) return t('system.phase.p2');
  if (waveNumber <= 15) return t('system.phase.p3');
  if (waveNumber <= 20) return t('system.phase.p4');
  return t('system.phase.p5');
}

// iGEM Perf: 渐变缓存 — 避免每帧创建 LinearGradient 对象
var _hudGradCache = null;
var _hudGradH = 0;

// iGEM Perf: HUD 进度/能量/血条渐变缓存 —— 坐标仅由 W / pad / UISpec 推导（运行期恒定），
// 可跨帧复用，避免每渲染帧 createLinearGradient 分配（零成本微优化）。
var _hudBarGrads = null;
var _hudBarGradsSig = '';
function getCachedHudBarGrads() {
  const sig = W + '|' + UI_SCALE;
  if (_hudBarGrads && _hudBarGradsSig === sig) return _hudBarGrads;
  const pad = LAYOUT.sidePad;
  const atpBarW = UISpec.hud.atpBarW();
  const atpBarX = W - pad - atpBarW;
  const bossBarW = Math.round(280 * UI_SCALE);
  const bossBarX = W / 2 - bossBarW / 2;
  const prog = ctx.createLinearGradient(0, 0, W, 0);
  prog.addColorStop(0, COL.accent);
  prog.addColorStop(1, COL.gold);
  const atp = ctx.createLinearGradient(atpBarX, 0, atpBarX + atpBarW, 0);
  atp.addColorStop(0, '#2962FF');
  atp.addColorStop(0.5, '#448AFF');
  atp.addColorStop(1, '#82B1FF');
  const boss = ctx.createLinearGradient(bossBarX, 0, bossBarX + bossBarW, 0);
  boss.addColorStop(0, '#C62828');
  boss.addColorStop(0.5, '#E57373');
  boss.addColorStop(1, '#EF9A9A');
  _hudBarGrads = { prog: prog, atp: atp, boss: boss };
  _hudBarGradsSig = sig;
  return _hudBarGrads;
}

// v494→v496: Boss 名字+血条+威胁读数，独立函数，在 render 中 Boss 图层之后调用
// 确保大型 Boss（如 W20 IAV 椭球体）不会覆盖 HUD 文字与血条。
// v496: 加粗血条(22*UI_SCALE) + 加深暗底 + HP数字用对比色，确保在任意 Boss 背景上可见
function drawBossBar() {
  if (!(bossPhase && boss && boss.alive)) return;
  const hudH = LAYOUT.topHudH;
  const bossBarW = Math.round(320 * UI_SCALE);
  const bossBarH = Math.round(22 * UI_SCALE);  // v496: 14→22，更易见
  const bossBarX = W / 2 - bossBarW / 2;
  const bossBarY = hudH + Math.round(38 * UI_SCALE);

  const bossNames = { H1N1: t('system.boss.H1N1'), H3N2: t('system.boss.H3N2'), H5N1: t('system.boss.H5N1'), H1N2: t('system.boss.H1N2'), H5N6: t('system.boss.H5N6'), H7N9: t('system.boss.H7N9'), IAV: '甲流病毒·终末株' };
  let bossName = boss.displayName || bossNames[boss.type] || boss.type;
  if (bossName.length > 10) {
    bossName = bossName.replace('HA抗原风暴', 'HA风暴');
  }
  ctx.save();
  // v496: 加深加高暗底衬（80px 高），确保名字+血条+百分比+威胁读数全部可读
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, hudH, W, Math.round(80 * UI_SCALE));
  // Boss 名字（加大字号）
  ctx.fillStyle = COL.danger;
  ctx.font = `bold ${Math.round(TYPO.size.h3() * 1.1)}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(bossName, W / 2, hudH + Math.round(18 * UI_SCALE));

  // 血条（加粗 + 外描边增强可见性）
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.lineWidth = Math.max(2, Math.round(2 * UI_SCALE));
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.beginPath();
  ctx.roundRect(bossBarX, bossBarY, bossBarW, bossBarH, 8);
  ctx.fill();
  ctx.stroke();

  const hpRatio = Math.max(0, boss.hp / boss.maxHp);
  ctx.fillStyle = getCachedHudBarGrads().boss; // v501: _hbg 仅存在于 drawHUD 局部作用域，此处改用缓存获取，修复 Boss 血条每帧 _hbg is not defined 报错
  ctx.beginPath();
  ctx.roundRect(bossBarX + 2, bossBarY + 2, (bossBarW - 4) * hpRatio, bossBarH - 4, 6);
  ctx.fill();

  // HP 百分比（白色粗体 + 文字阴影）
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = Math.round(4 * UI_SCALE);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `bold ${Math.round(TYPO.size.small() * 1.15)}px ${TYPO.fontFamily}`;
  ctx.fillText(`${Math.ceil(hpRatio * 100)}%`, W / 2, bossBarY + bossBarH + Math.round(18 * UI_SCALE));
  ctx.restore();

  // v477: Boss 威胁读数
  if (typeof bossThreat !== 'undefined') {
    ctx.fillStyle = COL.textDim;
    ctx.font = `${TYPO.size.small()}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`Boss威胁：孢子 ${bossThreat.count} · 载量 ${bossThreat.damage}`, W / 2, bossBarY + bossBarH + Math.round(38 * UI_SCALE));
  }
  ctx.restore();
}

function drawHUD() {
  // v489 B2.5：开发期 Boss 状态调试文本（默认关；SHOW_DEBUG_BOSS_HUD=true 时显示 boss 类型/y/hp/无敌/退场状态）
  if (typeof SHOW_DEBUG_BOSS_HUD !== 'undefined' && SHOW_DEBUG_BOSS_HUD) {
    ctx.save();
    ctx.fillStyle = '#39FF14';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    let _dbg = 'no-boss';
    if (typeof boss !== 'undefined' && boss) {
      _dbg = boss.type + ' y' + Math.round(boss.y) + ' hp' + Math.round(boss.hp) +
             (boss._spawnInvuln ? ' INV' : '') + (boss._deathAnim > 0 ? ' DEATH' + boss._deathAnim : '');
    } else if (typeof bossSecondary !== 'undefined' && bossSecondary) {
      _dbg = '2nd:' + bossSecondary.type + ' y' + Math.round(bossSecondary.y) + ' hp' + Math.round(bossSecondary.hp);
    }
    ctx.fillText(_dbg, 12, 12);
    ctx.restore();
  }
  const hudH = LAYOUT.topHudH;
  const _hbg = getCachedHudBarGrads(); // iGEM Perf: 缓存的 HUD 渐变（prog/atp/boss）
  // iGEM Perf: 缓存 HUD 背景渐变，仅在 resize 时重建
  if (!_hudGradCache || _hudGradH !== hudH) {
    _hudGradCache = ctx.createLinearGradient(0, 0, 0, hudH);
    _hudGradCache.addColorStop(0, 'rgba(26,21,32,0.92)');
    _hudGradCache.addColorStop(1, 'rgba(26,21,32,0)');
    _hudGradH = hudH;
  }
  ctx.fillStyle = _hudGradCache;
  ctx.fillRect(0, 0, W, hudH);

  // 波次进度细线（顶部，40s 平滑填充）
  const waveProgress = Math.min(1, waveTimer / 2400); // 40s * 60fps = 2400 frames
  const progBarH = Math.round(3 * UI_SCALE);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, 0, W, progBarH);
  ctx.fillStyle = _hbg.prog;
  ctx.fillRect(0, 0, W * waveProgress, progBarH);
  // 进度条前端高亮
  if (waveProgress > 0 && waveProgress < 1) {
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fillRect(W * waveProgress - 2, 0, 4, progBarH);
  }

  const pad = LAYOUT.sidePad;
  // v467 §A/§H.2: 命名字号键替代 FS.header(N) 魔法数，统一层级
  const sPhase = TYPO.size.h2();        // 阶段名 30
  const sHero = TYPO.size.hudHero();    // 抗原结合数 32（HUD 英雄指标）
  const sHud = TYPO.size.hud();         // 耗时/荧光信号值 24
  const sLabel = TYPO.size.hudLabel();  // 标签 16
  const sVal = TYPO.size.statValue();   // ATK 值 20

  // 时间（v494: 统一用 gameTime 真实帧数，不受 gameSpeed 缩放影响）
  const seconds = Math.floor(gameTime / 60);
  const minutes = Math.floor(seconds / 60);
  const sec = seconds % 60;
  const timeStr = `${minutes}:${sec.toString().padStart(2, '0')}`;

  ctx.textBaseline = 'middle';

  // v467 §G: HUD 文字压在游戏背景上，统一黑描影；文字与几何（条/按钮）交替时显式开关
  const hudShadowOn = () => { ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = Math.round(4 * UI_SCALE); };
  const hudShadowOff = () => { ctx.shadowBlur = 0; };
  hudShadowOn();

  // ===== 第一行：阶段 / 抗原结合数 / GTP 能量 =====
  const row1Y = Math.round(56 * UI_SCALE);

  // 左：实验阶段（紧凑标签，避免截断）
  ctx.textAlign = 'left';
  ctx.fillStyle = COL.gold;
  ctx.font = `bold ${sPhase}px ${TYPO.fontFamily}`;
  ctx.fillText(getPhaseName(waveNumber), pad, row1Y);

  // 中：抗原结合事件数（主指标）
  ctx.textAlign = 'center';
  ctx.fillStyle = COL.accentBright;
  ctx.font = `bold ${sHero}px ${TYPO.fontFamily}`;
  ctx.fillText(`${killCount}`, W / 2, row1Y);
  ctx.fillStyle = COL.textDim;
  ctx.font = `${sLabel}px ${TYPO.fontFamily}`;
  ctx.fillText(t('ui.hud.antigen_bind'), W / 2, row1Y + Math.round(24 * UI_SCALE));

  // 右：GTP 能量条（数值内置，杜绝右侧出血）
  const atpBarW = UISpec.hud.atpBarW();
  const atpBarH = UISpec.hud.atpBarH();
  const atpBarX = W - pad - atpBarW;
  const atpBarY = row1Y - atpBarH / 2;
  const atpCap = getAtpCap();
  const atpRatio = Math.max(0, Math.min(1, atp / atpCap));
  // GTP 标签（条上方，小字暗色，避免与数值重叠）
  ctx.textAlign = 'right';
  ctx.fillStyle = COL.textDim;
  ctx.font = `${sLabel}px ${TYPO.fontFamily}`;
  ctx.fillText(t('ui.hud.gtp'), atpBarX - Math.round(8 * UI_SCALE), atpBarY - Math.round(12 * UI_SCALE));
  // 轨道（无描影）
  hudShadowOff();
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.roundRect(atpBarX, atpBarY, atpBarW, atpBarH, 4);
  ctx.fill();
  // 填充
  const atpFillW = Math.max(2, atpRatio * atpBarW);
  ctx.fillStyle = _hbg.atp;
  ctx.beginPath();
  ctx.roundRect(atpBarX, atpBarY, atpFillW, atpBarH, 4);
  ctx.fill();
  // 数值内置（白字居中，不出血）
  hudShadowOn();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = `bold ${sLabel}px ${TYPO.fontFamily}`;
  ctx.fillText(Math.floor(atp) + '/' + atpCap, atpBarX + atpBarW / 2, atpBarY + atpBarH / 2);
  // 满额静态金边（去除闪烁/流光噪点）
  hudShadowOff();
  if (atp >= atpCap) {
    ctx.strokeStyle = COL.gold;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(atpBarX - 2, atpBarY - 2, atpBarW + 4, atpBarH + 4, 6);
    ctx.stroke();
  }
  hudShadowOn();

  // ===== 第二行：耗时 / 荧光信号 / ATK =====
  const row2Y = Math.round(134 * UI_SCALE);
  // 左：耗时
  ctx.textAlign = 'left';
  ctx.fillStyle = COL.textDim;
  ctx.font = `${sLabel}px ${TYPO.fontFamily}`;
  ctx.fillText(t('ui.hud.time'), pad, row2Y - Math.round(22 * UI_SCALE));
  ctx.fillStyle = COL.text;
  ctx.font = `bold ${sHud}px ${TYPO.fontFamily}`;
  ctx.fillText(timeStr, pad, row2Y);
  // 中：荧光信号 (AU)
  ctx.textAlign = 'center';
  ctx.fillStyle = COL.textDim;
  ctx.font = `${sLabel}px ${TYPO.fontFamily}`;
  ctx.fillText(t('ui.hud.fluorescence'), W / 2, row2Y + Math.round(22 * UI_SCALE));
  ctx.fillStyle = COL.text;
  ctx.font = `bold ${sHud}px ${TYPO.fontFamily}`;
  ctx.fillText(`${glucose}`, W / 2, row2Y);
  // 右：ATK
  ctx.textAlign = 'right';
  ctx.fillStyle = COL.textDim;
  ctx.font = `${sLabel}px ${TYPO.fontFamily}`;
  ctx.fillText(t('ui.hud.atk'), atpBarX + atpBarW, row2Y - Math.round(22 * UI_SCALE));
    ctx.fillStyle = COL.orange;
    ctx.font = `bold ${sHud}px ${TYPO.fontFamily}`;
    ctx.fillText(sporeDamage.toFixed(1), atpBarX + atpBarW, row2Y);

  // 连击（仅 ≥5 时作为情境提示，置于底栏右侧，与 buff 横带同行不重叠）
  if (maxCombo >= 5) {
    ctx.textAlign = 'right';
    ctx.fillStyle = COL.orange;
    ctx.font = `${sLabel}px ${TYPO.fontFamily}`;
    ctx.fillText(t('ui.hud.combo') + maxCombo, atpBarX + atpBarW, 210);
  }

  // v494: Boss 名字+血条+威胁读数 移到 drawBossBar()（render 中在 Boss 图层之后调用，确保不被大型 Boss 覆盖）
  // 复位描影，避免泄漏到暂停按钮 / buff 横带
  hudShadowOff();

  // 暂停按钮（右上）
  const pauseBtnSize = UISpec.hud.pauseBtnSize();
  const pauseBtnX = W - pauseBtnSize - UISpec.hud.pad();
  const pauseBtnY = UISpec.hud.pad();
  const isHoverPause = mouseX >= pauseBtnX && mouseX <= pauseBtnX + pauseBtnSize &&
                       mouseY >= pauseBtnY && mouseY <= pauseBtnY + pauseBtnSize;
  ctx.fillStyle = isHoverPause ? 'rgba(124, 77, 255, 0.25)' : 'rgba(15, 25, 50, 0.9)';
  ctx.strokeStyle = COL.purple;
  ctx.lineWidth = Math.round(1.5 * UI_SCALE);
  ctx.beginPath();
  ctx.roundRect(pauseBtnX, pauseBtnY, pauseBtnSize, pauseBtnSize, UISpec.button.radius());
  ctx.fill();
  ctx.stroke();
  // 暂停图标：优先像素精灵 icon_pause，否则矢量 "II"
  const barCenterX = pauseBtnX + pauseBtnSize / 2;
  const barCenterY = pauseBtnY + pauseBtnSize / 2;
  if (pixelSpriteReady('icon_pause')) {
    drawPixelSprite('icon_pause', pauseBtnX, pauseBtnY, pauseBtnSize, pauseBtnSize, COL.purple);
  } else {
    ctx.fillStyle = isHoverPause ? '#AB47BC' : COL.purple;
    const barW = Math.round(5 * UI_SCALE), barH = Math.round(20 * UI_SCALE), gap = Math.round(6 * UI_SCALE);
    ctx.fillRect(barCenterX - gap / 2 - barW, barCenterY - barH / 2, barW, barH);
    ctx.fillRect(barCenterX + gap / 2, barCenterY - barH / 2, barW, barH);
  }

  // ===== 活跃道具横带（情境层：置于 HUD 内最底，不侵入战斗区）=====
  const buffMaxX = W - UISpec.hud.pauseBtnSize() - UISpec.hud.pad() - Math.round(8 * UI_SCALE);
  drawActiveBuffChips(pad, 280, buffMaxX);

  // pace-boss-ending v1.1 §3.2/§3.4：当前 Boss/Mini 招式名（HUD 顶部居中）+ 连杀徽章（右侧）
  {
    ctx.textBaseline = 'middle';
    if (currentBossMoveName && currentBossMoveTimer > 0 && (bossPhase || (miniBoss && miniBoss.alive))) {
      ctx.textAlign = 'center';
      ctx.fillStyle = COL.gold;
      ctx.font = `bold ${TYPO.size.h3()}px ${TYPO.fontFamily}`;
      ctx.fillText(t('ui.hud.boss_move_prefix') + currentBossMoveName, W / 2, hudH + Math.round(60 * UI_SCALE));
    }
    if (killStreak >= 2) {
      ctx.textAlign = 'right';
      ctx.fillStyle = COL.orange;
      ctx.font = `bold ${TYPO.size.hudLabel()}px ${TYPO.fontFamily}`;
      ctx.fillText(t('ui.hud.kill_streak') + killStreak, W - pad, Math.round(252 * UI_SCALE));
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  // QA gap G1: 常驻精英面板（GDD §C.3）—— 仅展示 eliteBonusMods，不改任何平衡/数学
  drawEliteBonusPanel();

  // iGEM Layout Strategy: Gene slots replaced by gene buds on yeast surface — see renderGeneBuds()
  // drawGeneSlots();
}


// ===== QA gap G1: 常驻精英面板（GDD §C.3）=====
// 仅读取 eliteBonusMods 做展示，不改任何平衡/数学；无精英加成时整块跳过，早期保持面板空。
// 与 HUD 顶部状态行同级门控（随 drawHUD 在 gameState !== 'start' 时绘制）。
function drawEliteBonusPanel() {
  const e = eliteBonusMods;
  const atkPct = Math.round((e.atkMul - 1) * 100);
  const firePct = Math.round((1 / e.fireRateMul - 1) * 100); // 射速=间隔倒数，×0.94 → +6% 射速
  const movePct = Math.round((e.moveSpeedMul - 1) * 100);
  const pierce = e.pierce | 0;
  // 仅展示非默认加成（mul != 1.0 / pierce != 0），跳过仍为默认的项，保持面板精简
  const parts = [];
  if (atkPct !== 0) parts.push('攻+' + atkPct + '%');
  if (firePct !== 0) parts.push('射+' + firePct + '%');
  if (movePct !== 0) parts.push('速+' + movePct + '%');
  if (pierce > 0) parts.push('穿+' + pierce);
  if (parts.length === 0) return; // 早期无精英加成 → 不绘制

  const text = '精英 ' + parts.join(' ');
  const s = TYPO.size.hudLabel();
  ctx.font = `bold ${s}px ${TYPO.fontFamily}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const padX = Math.round(10 * UI_SCALE);
  const boxH = Math.round(30 * UI_SCALE);
  const boxY = Math.round(202 * UI_SCALE);
  const boxW = ctx.measureText(text).width + padX * 2;
  const boxX = LAYOUT.sidePad;

  // 半透明暗底 + 紫金描边（与 DPS/连击条一致风格），压住繁忙背景提升可读
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = Math.round(4 * UI_SCALE);
  ctx.fillStyle = 'rgba(1, 6, 15, 0.78)';
  ctx.beginPath();
  ctx.roundRect(boxX, boxY - boxH / 2, boxW, boxH, Math.round(8 * UI_SCALE));
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = COL.purple;
  ctx.lineWidth = Math.round(1.5 * UI_SCALE);
  ctx.stroke();

  ctx.fillStyle = COL.gold;
  ctx.fillText(text, boxX + padX, boxY);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function drawStatusBar() {
  const panelY = LAYOUT.statusPanelY;
  const panelH = LAYOUT.statusPanelH + (LAYOUT.crowdLineY - panelY - LAYOUT.statusPanelH);
  const pad = LAYOUT.sidePad;

  // ===== 信号累积条（SignalBar：填补原进度条删除留下的幽灵间隙）=====
  const fermentBtn = getFermentButtonRect();

  // Layout B §3.4 ① PAGER-Yeast 进度细条（指挥条最顶，全宽分段）
  const pagerX = pad;
  const pagerW = W - pad * 2;
  const pagerY = panelY + 4;
  const pagerH = Math.round(10 * UI_SCALE);
  const pagerRatio = Math.max(0, Math.min(1, waveNumber / 20));
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(pagerX, pagerY, pagerW, pagerH);
  ctx.fillStyle = COL.accent;
  ctx.fillRect(pagerX, pagerY, Math.max(2, pagerW * pagerRatio), pagerH);

  // 病毒载量条从中段起（装备槽已移除，按原 3 槽占位宽度计算 VL 条起点，UI 布局不变）
  const el = getEquipSlotLayout();
  const equipBarEnd = el.baseX + 3 * el.slotS + 2 * el.gap;
  const vlLabelY = panelY + Math.round(18 * UI_SCALE);
  const vlBarY = panelY + Math.round(34 * UI_SCALE);
  const vlBarH = Math.round(18 * UI_SCALE);
  const vlBarX = equipBarEnd + Math.round(16);
  const vlBarW = fermentBtn.x - vlBarX - Math.round(14 * UI_SCALE);

  // v481: HUD 进度以「真实上限 getViralLoadMax()」为分母，避免 hard 上限仅 75 时进度条 75% 就失败（看起来像 80% 挂）
  const vlMax = (typeof getViralLoadMax === 'function') ? getViralLoadMax() : 100;
  const vlRatio = Math.max(0, Math.min(1, viralLoad / vlMax));
  let vlColor;
  if (vlRatio < 0.3) vlColor = '#66BB6A';
  else if (vlRatio < 0.6) vlColor = '#D4A84B';
  else if (vlRatio < 0.8) vlColor = '#FFA726';
  else vlColor = '#E57373';

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COL.textDim;
  ctx.font = `bold ${TYPO.size.body()}px ${TYPO.fontFamily}`;
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = Math.round(4 * UI_SCALE);
  ctx.fillText(t('ui.hud.unneutralized'), W / 2, vlLabelY);
  ctx.shadowBlur = 0;

  // 高危脉动（功能性告警，非装饰噪点）— 相对真实上限
  if (vlRatio > 0.7) {
    const pulse = Math.sin(gameTime / 18) * 4 + 8;
    ctx.shadowColor = '#E57373';
    ctx.shadowBlur = pulse;
  }
  // 轨道
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.beginPath();
  ctx.roundRect(vlBarX, vlBarY, vlBarW, vlBarH, 8);
  ctx.fill();
  // 填充（流式荧光强度标：色彩按载量分级）
  ctx.fillStyle = vlColor;
  ctx.beginPath();
  ctx.roundRect(vlBarX, vlBarY, Math.max(2, vlRatio * vlBarW), vlBarH, 8);
  ctx.fill();
  ctx.shadowBlur = 0;
  // 数值（内置，避免与装备槽重叠）— 以真实上限为分母
  ctx.fillStyle = '#fff';
  ctx.font = `bold ${TYPO.size.hud()}px ${TYPO.fontFamily}`;
  ctx.textBaseline = 'middle';
  ctx.fillText((vlRatio * 100).toFixed(0) + '%', W / 2, vlBarY + vlBarH / 2);

  // 左下角角色标识 + 版本号（用于确认浏览器加载的是最新代码）
  ctx.textAlign = 'left';
  ctx.fillStyle = COL.textDim;
  ctx.font = `${FS.caption()}px ${TYPO.fontFamily}`;
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = Math.round(4 * UI_SCALE);
  ctx.fillText('PAGER-Yeast', pad, panelY + panelH - 28);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillText(GAME_VERSION, pad + ctx.measureText('PAGER-Yeast').width + 16, panelY + panelH - 28);
  ctx.shadowBlur = 0;

  // 代谢超频按钮（DCZ 诱导，右下角）
  const isFermentHover = mouseX >= fermentBtn.x && mouseX <= fermentBtn.x + fermentBtn.w &&
                         mouseY >= fermentBtn.y && mouseY <= fermentBtn.y + fermentBtn.h;
  const canFerment = fermentCooldown <= 0 && atp >= 25;
  const btnColor = canFerment ? '#FFA726' : '#555';
  if (canFerment) {
    ctx.shadowColor = '#FFA726';
    ctx.shadowBlur = Math.round(6 * UI_SCALE);
  }
  ctx.fillStyle = isFermentHover && canFerment ? '#FFA726' : btnColor;
  ctx.strokeStyle = canFerment ? '#FFA726' : '#444';
  ctx.lineWidth = Math.round(2 * UI_SCALE);
  ctx.beginPath();
  ctx.roundRect(fermentBtn.x, fermentBtn.y, fermentBtn.w, fermentBtn.h, Math.round(12 * UI_SCALE));
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff';
  ctx.font = `bold ${TYPO.size.caption()}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (fermentCooldown > 0) {
    ctx.fillText(Math.ceil(fermentCooldown / 60) + 's', fermentBtn.x + fermentBtn.w / 2, fermentBtn.y + fermentBtn.h / 2);
  } else {
    ctx.fillText(t('ui.status.dcz'), fermentBtn.x + fermentBtn.w / 2, fermentBtn.y + fermentBtn.h / 2);
  }
  if (fermentTimer > 0 && (typeof SHOW_GUIDES === 'undefined' || SHOW_GUIDES)) {
    ctx.fillStyle = '#FFA726';
    ctx.font = `bold ${TYPO.size.small()}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'right';
    ctx.fillText(t('ui.status.dcz_timer') + Math.ceil(fermentTimer / 60) + 's', fermentBtn.x + fermentBtn.w, fermentBtn.y - Math.round(14 * UI_SCALE));
    ctx.textAlign = 'center';
  }
  // R2 核心动词：识别受体指示条（render 仅消费 RECEPTOR_DEFS / activeReceptor / suggestedReceptor）
  if (gameState === 'playing' && typeof drawReceptorIndicator !== 'undefined') drawReceptorIndicator();
  // v485 (手感·P1)：交互式受体引导（高亮 NK 格 + 箭头，W1/W2 裸核病毒来袭时）
  if (gameState === 'playing' && typeof drawReceptorGuide !== 'undefined') drawReceptorGuide();
  // v473：锁定受体反馈提示（点击/数字键命中锁定受体时短暂显示「已锁定」）
  if (gameState === 'playing' && receptorLockToast > 0 && typeof drawReceptorLockToast !== 'undefined') drawReceptorLockToast();

  // v472: 受体引导 · W1 开局一次性引导卡（指向底部受体面板）
  if (gameState === 'playing' && isTutorialEnabled() && waveNumber === 1 && typeof receptorOnboardShown !== 'undefined' && !receptorOnboardShown) {
    receptorOnboardShown = true;
    receptorOnboardTimer = 360; // ~6s @60fps
  }
  if (typeof receptorOnboardTimer !== 'undefined' && receptorOnboardTimer > 0 && gameState === 'playing') {
    receptorOnboardTimer--;
    if (typeof drawReceptorOnboarding !== 'undefined') drawReceptorOnboarding();
  }
  // v2 §4.2：W11 解锁卡（与 W1 开场卡共用 drawReceptorOnboarding，按 receptorUnlockTimer 走解锁文案）
  if (typeof receptorUnlockTimer !== 'undefined' && receptorUnlockTimer > 0 && gameState === 'playing') {
    receptorUnlockTimer--;
    if (typeof drawReceptorOnboarding !== 'undefined') drawReceptorOnboarding();
  }
  // v474：首次 naked 遭遇提示卡（与 W1/W11 引导卡共用 drawReceptorOnboarding，按 receptorNakedTimer 走 nakedTip 文案）
  if (typeof receptorNakedTimer !== 'undefined' && receptorNakedTimer > 0 && gameState === 'playing') {
    receptorNakedTimer--;
    if (typeof drawReceptorOnboarding !== 'undefined') drawReceptorOnboarding();
  }
  // v472 §6.4：精英入场横幅（与 W1 引导卡并行的独立计时）
  if (typeof receptorEliteTimer !== 'undefined' && receptorEliteTimer > 0 && gameState === 'playing') {
    receptorEliteTimer--;
    if (typeof drawEliteReceptorWarn !== 'undefined') drawEliteReceptorWarn();
  }
}

// 活跃道具横带（情境层）：在 HUD 底部以紧凑 chip 形式横排展示当前增益，
// 替代原右侧竖向图标列，避免入侵战斗区与人群区。
function drawActiveBuffChips(startX, y, maxX) {
  const chipH = Math.round(34 * UI_SCALE);
  const chipGap = Math.round(10 * UI_SCALE);
  const labelSize = FS.caption();
  const buffs = [];
  if (freezeTimer > 0) buffs.push({ label: t('system.buff.freeze'), bg: '#26C6DA', fg: '#06343b', info: Math.ceil(freezeTimer / 60) + 's' });
  if (player.invincible) buffs.push({ label: t('system.buff.shield'), bg: '#2196F3', fg: '#fff', info: '' });
  if (damageCount > 0) buffs.push({ label: t('system.buff.strong'), bg: '#E57373', fg: '#fff', info: 'x' + damageCount });
  if (multiCount > 0) buffs.push({ label: t('system.buff.split'), bg: '#AB47BC', fg: '#fff', info: 'x' + multiCount });
  if (rapidCount > 0) buffs.push({ label: t('system.buff.speed'), bg: '#FFB300', fg: '#3a2a00', info: 'x' + rapidCount });
  if (clusterTimer > 0) buffs.push({ label: t('system.buff.crit'), bg: '#AB47BC', fg: '#fff', info: Math.ceil(clusterTimer / 60) + 's' });
  if (chainCount > 0) buffs.push({ label: t('system.buff.chain'), bg: '#FFA726', fg: '#3a2a00', info: 'x' + chainCount });

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  let x = startX;
  for (const b of buffs) {
    ctx.font = `bold ${labelSize}px ${TYPO.fontFamily}`;
    const infoW = b.info ? ctx.measureText(b.info).width + Math.round(8 * UI_SCALE) : 0;
    const chipW = Math.round(34 * UI_SCALE) + infoW + Math.round(12 * UI_SCALE);
    if (x + chipW > maxX) break; // 超出右边界则停止，避免溢出屏幕
    ctx.fillStyle = b.bg;
    ctx.beginPath();
    ctx.roundRect(x, y - chipH / 2, chipW, chipH, Math.round(8 * UI_SCALE));
    ctx.fill();
    ctx.fillStyle = b.fg;
    ctx.textAlign = 'left';
    ctx.fillText(b.label, x + Math.round(10 * UI_SCALE), y);
    if (b.info) {
      ctx.fillText(b.info, x + Math.round(34 * UI_SCALE) + Math.round(4 * UI_SCALE), y);
    }
    x += chipW + chipGap;
  }
}

function initGame() {
  // PIXEL-ENG-01: 关闭图像平滑 → 像素素材硬边（覆盖全量绘制）
  ctx.imageSmoothingEnabled = false;
  ctx.mozImageSmoothingEnabled = false;
  ctx.webkitImageSmoothingEnabled = false;
  ctx.msImageSmoothingEnabled = false;
  // 预热 P0 像素精灵预加载框架（缺失素材由 drawPixelSprite 占位色块兜底）
  if (typeof spritePixelPreloaded !== 'undefined' && !spritePixelPreloaded) {
    preloadSprites();
    spritePixelPreloaded = true;
  }
  // PIXEL-ENG-02: 像素字体预热（受控：离线/CDN 失败不阻塞启动，见 design/art/font-integration.md）
  loadPixelFonts();
  resetStats();
  // v463: 重置 Boss / 无尽模式状态（防止上一局残留影响新局）
  boss = null; bossSecondary = null; bossSpores = []; bossSecondarySpores = []; bossPhase = false;
  // pace-boss-ending v1.1：Mini-Boss / 侵染弹 / 结局 / 连杀状态重置（防跨局污染）
  miniBoss = null; miniBossSpores = []; miniBossName = '';
  enemySpores = [];
  activeBossSpores = []; bossEnrage = false; endlessMode = false;
  endingPhase = ''; pendingEndingAfterReward = false; endingCastIndex = -1; endingCastTimer = 0; _w20FinaleAfterGene = false;
  currentBossMoveName = ''; currentBossMoveTimer = 0;
  killStreak = 0; killStreakPeak = 0; killStreakTimer = 0;
  initPlayer();
  // ==== P3: 重置情境快照 ====
  contextSnapshots = [];
  // ==== P3: 重置粒子计数 ====
  frameCount = 0; fpsTimer = 0; currentFPS = 60; activeParticleCount = 0;
  frameSkipCollision = false; // iGEM Perf: Reset collision skip flag
  initSpores();
  initViruses();
  initCrowd();
  initBgParticles();
  // ==== P2: 重置道具副作用状态 ====
  playerSpeed = 6;
  // 重置新手引导
  tutorialTips = { firstKill: false, firstItem: false, firstBoss: false, firstCombo: false, firstGeneLink: false };
  tutorialTipText = '';
  tutorialTipTimer = 0;
  // v472: 受体引导状态重置（每局重新展示 W1 引导卡）
  if (typeof receptorOnboardShown !== 'undefined') receptorOnboardShown = false;
  if (typeof receptorOnboardTimer !== 'undefined') receptorOnboardTimer = 0;
  // v2 §8.1/§8.5：每局重置受体解锁状态与 W11 解锁卡状态，确保本局重新触发
  if (typeof receptorUnlocked !== 'undefined') receptorUnlocked = { R_HA: true, R_NAKED: true, R_ENV: false, R_PIC: false };
  if (typeof receptorUnlockShown !== 'undefined') receptorUnlockShown = false;
  if (typeof receptorUnlockTimer !== 'undefined') receptorUnlockTimer = 0;
  if (typeof receptorEliteTimer !== 'undefined') receptorEliteTimer = 0;
  if (typeof receptorEliteRecId !== 'undefined') receptorEliteRecId = null;
  // v474：每局重置首次 naked 遭遇提示卡状态，确保本局重新触发
  if (typeof receptorNakedShown !== 'undefined') receptorNakedShown = false;
  if (typeof receptorNakedTimer !== 'undefined') receptorNakedTimer = 0;
  killParticlesPool.releaseAll();
  ringShockPool.releaseAll();
  // v420: 重置所有特效状态
  floatingTexts.length = 0;
  screenFlash.alpha = 0; screenFlash.timer = 0;
  redFlashTimer = 0;
  hitMarks.length = 0;
  sporeBgParticles.length = 0;
  comboEffect.active = false; comboEffect.name = ''; comboEffect.timer = 0; comboEffect.particles.length = 0;
  geneLinkParticles.length = 0;
  _prevComboNames = [];
  _prevGeneLinks = [];
  _prevFermentTimer = 0;
  geneLinkActivation.active = false; geneLinkActivation.timer = 0; geneLinkActivation.lines.length = 0; geneLinkActivation.dots.length = 0;
  gameOverStartTime = 0;
  gameOverFragments = [];
  coughParticles = [];
  coughTimer = 0;
  viralLoad = 0;
  atp = 0;
  fermentTimer = 0;
  fermentCooldown = 0;
  _fermentFlameCount = 0;
  _fermentSparkCount = 0;
  _ethanolBurnCount = 0;
  _lastViralPulseFrame = 0;
  geneBudBornTimes = {};
  ethanolTrails = [];
  gameTime = 0; worldTime = 0;
  // pace-boss-ending v1.1 §2.3/§4.2：每局重置大结局与连杀状态，防止上一局残留导致提前进结局
  pendingEndingAfterReward = false;
  endingPhase = ''; endingStartTime = 0; endingCastIndex = -1; endingCastTimer = 0;
  killStreak = 0; killStreakPeak = 0; killStreakTimer = 0;
  killCount = 0;
  glucose = 0;
  displayScore = 0;
  mutationCount = 0;
  killCounts = { influenza: 0, rhinovirus: 0, adenovirus: 0, coronavirus: 0, rsv: 0 };
  comboCount = 0; comboTimer = 0; comboBreakTimer = 0; lastKillTime = 0;
  window._comboLastCount = 0; // v420: 连击阈值追踪重置
  waveTransition = { active: false, text: '', scale: 2.5, alpha: 1, timer: 0 };
  waveTransitionParticles = [];
  bossWarning = { active: false, timer: 0 };
  shakeX = 0; shakeY = 0; shakeIntensity = 0;
  hitstopFrames = 0;
  waveKillCount = 0;
  totalKills = 0;
  totalBosses = 0;
  unlockedAchievements = {};
  collectedTypes = new Set();
  noHitWave = 0;
  speedWave = 0;
  waveHitTaken = false;
  waveStartFrame = 0;
  GeneRegistry.setStat('viralLoadReduction', 0);
  GeneRegistry.setStat('atpRegenBoost', 0);
  // 重置基因系统
  activeGenes = { attack: null, defense: null, special: null, utility: null, sustain: null, control: null };
  playerGenes = {};
  geneAcquireOrder = [];
  activeSynergies = [];
  geneLevels = {};
  geneSelectionActive = false;
  geneOptions = [];
  geneSelectionTimer = 0;
  geneFlashAlpha = 0;
  geneSelectionLog = [];
  geneArchetypePickCount = { attack: 0, defense: 0, special: 0, utility: 0, sustain: 0, control: 0 };
  // 使用 GeneRegistry 重置所有基因和组合进化状态
  GeneRegistry.clear();
  // 重置新基因效果状态
  GeneRegistry.setTimer('freezeTimer', 0); GeneRegistry.setTimer('freezeActive', 0); GeneRegistry.setTimer('frostSlowTimer', 0);
  GeneRegistry.setTimer('autophagyTimer', 0); GeneRegistry.setTimer('biofilmShields', 0); GeneRegistry.setTimer('biofilmShieldTimer', 0);

  // ENG-NARR-001: 每局重置叙事状态，防止上一局已播阶段过渡导致本局卡关
  if (typeof phaseTransitionShown !== 'undefined') phaseTransitionShown = {};
  if (typeof narrativeFlags !== 'undefined') narrativeFlags = {};
  if (typeof narrativeShown !== 'undefined') narrativeShown = {};
  // 注：ECHO 开场标志 echoIntroShown 不在 initGame 内重置——开发者「从指定波次开始」
  // (devJumpToWave) 依赖临时置 true 来抑制开场对话；其重置改在各「新游戏」入口
  // （开始按钮 / 重试 / 再来一局）进行，见下方对应调用点。
  // R2 核心动词（recognize-combine-report）：每局重置激活受体 / 结合统计 / assist 状态
  if (typeof activeReceptor !== 'undefined') activeReceptor = 'R_HA';
  // v2 §8.1：每局重置受体解锁状态为 Phase A 默认（ENV/PIC 锁到 W11）
  if (typeof receptorUnlocked !== 'undefined') {
    receptorUnlocked.R_HA = true; receptorUnlocked.R_NAKED = true;
    receptorUnlocked.R_ENV = false; receptorUnlocked.R_PIC = false;
  }
  if (typeof bindMatchCount !== 'undefined') bindMatchCount = 0;
  if (typeof bindTotalCount !== 'undefined') bindTotalCount = 0;
  if (typeof seenFamilies !== 'undefined') seenFamilies = {};
  if (typeof suggestedReceptor !== 'undefined') suggestedReceptor = null;
  if (typeof assistEnabled !== 'undefined') assistEnabled = (typeof difficulty !== 'undefined' && difficulty !== 'hard');
  // ENG-NARR-001: ECHO 开场引路（从开始界面 / 失败重试 / 通关再来一局 进入时触发；
  // 开发者「从指定波次开始」devJumpToWave 会在调用前临时置 echoIntroShown=true 抑制，不受影响）。
  // v491: 困难模式完全跳过 EchoYeast 对话（无任何指引）；easy/normal 保留对话作为教学入口，且每局都重播。
  if (typeof echoIntroShown !== 'undefined' && !echoIntroShown && (gameState === 'start' || gameState === 'gameover' || gameState === 'ending') && difficulty !== 'hard') {
    setGameState('dialogue');
    startDialogue('echo_intro_p1');
  }
}


function update() {
  // v463: 若本帧内状态已切换为 victory/gameover（如击败 Boss 触发胜利），
  // 立即停止后续逻辑，避免对 null Boss 解引用或二次状态覆盖。
  if (gameState !== 'playing') return;

  // v466: Boss 战后卡死兜底 —— 若当前是 Boss 波（5/10/15/20）且主/次级 Boss 均已死亡，
  // 但 wave 仍未推进，强制完成本波。这是第三重保险（Boss 死亡处理 / updateViruses 分支 / update 顶层）。
  // v501: 修正「Boss 波被安全网误跳」——预-Boss 喘息阶段(waveVirusRemaining 波动到 0 时)
  // 安全网会在 Boss 尚未生成前误触 forceCompleteWave 直接推进到下一波，导致 W5/10/15 的 Boss 战整段消失。
  // 喘息阶段是合法的「等待 Boss 入场」窗口，必须排除：!breatherPhase。
  if (waveNumber % 5 === 0 && !boss && !bossSecondary && !breatherPhase && !(waveVirusRemaining > 0 && !bossPhase) && !geneSelectionActive && !pendingBossWaveAdvance) {
    forceCompleteWave();
    if (gameState !== 'playing') return;
  }

  // ==== P3: 帧率计算 ====
  frameCount++;
  fpsTimer++;
  if (fpsTimer >= 60) {
    currentFPS = Math.round(frameCount * 60 / fpsTimer);
    frameCount = 0;
    fpsTimer = 0;
  }
  if (hitstopFrames > 0) {
    hitstopFrames--;
    if (hitstopFrames > 0) return;
  }
  // ==== P3: 性能保护 - 低帧率时降低粒子上限 ====
  const _lowPerfMode = currentFPS < 30;
  const _maxActiveParticles = _lowPerfMode ? 150 : 250;
  // 如果活跃粒子数超过上限，跳过新粒子生成
  if (activeParticleCount > _maxActiveParticles) {
    window._skipNewParticles = true;
  } else {
    window._skipNewParticles = false;
  }
  // iGEM Perf: Skip collision every other frame when FPS < 30
  if (_lowPerfMode) {
    frameSkipCollision = !frameSkipCollision;
  } else {
    frameSkipCollision = false;
  }
  updateShake();
  updateCombo();
  if (currentBossMoveTimer > 0) currentBossMoveTimer--; // pace-boss-ending §3.2：招式名 HUD 残留
  updateBgParticles();
  updatePlayer();
  updateSpores();
  updateViruses();
  updateBoss();
  updateBossSecondary();
  // pace-boss-ending v1.1 §2.3：精英波 Mini-Boss 更新。
  // 修复（任务 A 根因）：真实击杀路径 handleBulletBoss→hitBossWithSpores(miniBoss,false)
  // 仅置 miniBoss.alive=false（systems.js:1242）而不置 null；旧守卫 `miniBoss.alive` 会跳过
  // updateMiniBoss，其死亡安全网（boss.js:335）永不执行 → miniBoss 永久残留 →
  // checkWaveComplete 因 miniBoss 非空早退 → 精英波（W2 起）卡死。故在 hp<=0 时仍须调用，
  // 让死亡安全网置 null + 结算精英奖励。
  if (miniBoss && (miniBoss.alive || miniBoss.hp <= 0)) updateMiniBoss();
  updateBossSpores();
  updateParticles();
  updateRingShocks();   // v420: 环形冲击波更新
  updateFloatingTexts(); // v420: 浮动文字更新
  updateHitMarks();      // v420: 穿透划痕更新
  updateCoughParticles(); // v420: 咳嗽粒子更新
  GeneRegistry.tickAll(gameCtx);
  if (gameState === 'playing') {
    // 基因-道具联动：全局
    const glUpdate = getGeneLinkContext();
    // D2 rework (B6): 衰减基础值由 D2 的 decayRate 状态驱动（onApply/onRemove 设置 0.10/0.14，默认 0.05）
    const baseDecay = GeneRegistry.getStat('decayRate') || 0.002;
    const decayRate = baseDecay * glUpdate.decayMultiplier * stageRewardMods.vlDecayMul;
    viralLoad = Math.max(0, viralLoad - decayRate);
    // B4: 阶段奖励 自适应修复 — 每秒微量回复病毒载量缓冲
    if (stageRewardMods.vlRegen) {
      viralLoad = Math.max(0, viralLoad - 1.5 / 60);
    }
    // iGEM Layout Strategy: H5N1 organ strike — blocks ATP regeneration for 3 seconds
    if (player._atpBlocked > 0) {
      player._atpBlocked--;
    } else if (fermentTimer <= 0) {
      const waveAtpBonus = Math.floor(waveNumber / 10) * 0.01;
      atp = Math.min(getAtpCap(), atp + (ATP_NATURAL_REGEN * getAtpGainMultiplier()) * (1 - atp / getAtpCap()) * (1 + GeneRegistry.getStat('atpRegenBoost') + waveAtpBonus) * getDifficultyMultipliers().atpGain * stageRewardMods.gtRegenMul);
    }
    // U2联动: ATP合酶×低温孵育 - 减速期间ATP恢复+50%
    if (glUpdate.hasU2 && glUpdate.atpRegenOnFreeze > 0 && freezeTimer > 0 && player._atpBlocked <= 0 && fermentTimer <= 0) {
      atp = Math.min(getAtpCap(), atp + (ATP_NATURAL_REGEN * getAtpGainMultiplier()) * glUpdate.atpRegenOnFreeze * (1 - atp / getAtpCap()) * stageRewardMods.gtRegenMul);
    }
    // ==== P2: ATP溢出转临时护盾 ====
    const atpCap = getAtpCap();
    if (atp >= atpCap) {
      if (!player._atpShield) player._atpShield = 0;
      player._atpShield = Math.min(5, player._atpShield + 0.5);
    }
    // B4: 阶段奖励 应激缓冲液 — 每 30s 自动获得 1 次护盾
    if (stageRewardMods.autoShield) {
      autoShieldTimer--;
      if (autoShieldTimer <= 0) {
        player._atpShield = Math.min(5, (player._atpShield || 0) + 1);
        autoShieldTimer = 1800; // 30s @60fps
      }
    }
    // v420: 发酵激活检测
    if (_prevFermentTimer === 0 && fermentTimer > 0) {
      // 橙色能量波从玩家爆发
      const fermentRing = ringShockPool.acquire();
      if (fermentRing) {
        const fcx = player.x + player.w / 2;
        const fcy = player.y + player.h / 2;
        fermentRing.x = fcx; fermentRing.y = fcy;
        fermentRing.maxRadius = player.w * 1.5; fermentRing.radius = 0;
        fermentRing.alpha = 0.5; fermentRing.color = '#FFA726';
        fermentRing.lineWidth = 3;
        fermentRing.maxLife = 90; fermentRing.life = 90; // v440: 3x speed ~5s visible
        fermentRing.shrinkPhase = false; fermentRing.shrinkTarget = 0;
        fermentRing.alive = true;
      }
      // v440: 闪屏已移除，保留发酵能量环
    }
    _prevFermentTimer = fermentTimer;
    if (fermentTimer > 0) fermentTimer--;
    if (fermentCooldown > 0) fermentCooldown--;
    // 乙醇残留物生成
    if (fermentTimer > 0) {
      if (ethanolTrails.length < PARTICLE_LIMITS.ethanolTrails) {
      ethanolTrails.push({
        x: player.x + player.w / 2 + (Math.random() - 0.5) * 20,
        y: player.y + player.h / 2 + (Math.random() - 0.5) * 10,
        size: Math.round(12 * ENTITY_SCALE),
        life: GeneRegistry.isActive('S1') ? 300 : 180,
        maxLife: GeneRegistry.isActive('S1') ? 300 : 180,
      });
      }
      // v420: 发酵火焰粒子 — orange flame particles floating upward, max 10
      if (_fermentFlameCount < 10 && !window._skipNewParticles) {
        const spawnCount = Math.min(3, 10 - _fermentFlameCount);
        for (let f = 0; f < spawnCount; f++) {
          const p = effectsPool.acquire();
          if (p) {
            p.x = player.x + player.w / 2 + (Math.random() - 0.5) * 30;
            p.y = player.y + player.h / 2 - Math.random() * 10;
            p.vx = (Math.random() - 0.5) * 0.5;
            p.vy = -1.5 - Math.random() * 1.5;
            p.size = Math.round((2 + Math.random() * 3) * ENTITY_SCALE);
            p.life = 113; p.maxLife = 113; // v440: 3x speed ~5s visible
            p.color = '#FFA726';
            p.type = 'spark';
            p._fermentFlame = true;
            p.alpha = 0.9;
            p.alive = true;
            p.rot = 0; p.rotSpeed = 0;
            p.gravity = 0;
            p.targetX = 0; p.targetY = 0; p.t = 0;
            _fermentFlameCount++;
            activeParticleCount++;
          }
        }
      }
      // v420: 持续发酵火花 - 2-3 orange sparks per frame, max 30
      if (_fermentSparkCount < 30 && !window._skipNewParticles) {
        const sparkCount = Math.min(3, 30 - _fermentSparkCount);
        for (let s = 0; s < sparkCount; s++) {
          const sp = effectsPool.acquire();
          if (sp) {
            sp.x = player.x + player.w / 2 + (Math.random() - 0.5) * 60;
            sp.y = player.y + player.h / 2 + (Math.random() - 0.5) * 40;
            sp.vx = (Math.random() - 0.5) * 2;
            sp.vy = (Math.random() - 0.5) * 2 - 1;
            sp.size = Math.round((1 + Math.random() * 2) * ENTITY_SCALE);
            sp.life = 113; sp.maxLife = 113; // v440: 3x speed ~5s visible
            sp.color = '#FFA726';
            sp.type = 'spark';
            sp._fermentSpark = true;
            sp.alpha = 0.8;
            sp.alive = true;
            sp.rot = 0; sp.rotSpeed = 0;
            sp.gravity = 0;
            sp.targetX = 0; sp.targetY = 0; sp.t = 0;
            _fermentSparkCount++;
            activeParticleCount++;
          }
        }
      }
    }
    // 乙醇残留物更新
    for (const et of ethanolTrails) {
      et.life--;
      et.size *= 0.97;
    }
    ethanolTrails = ethanolTrails.filter(et => et.life > 0);
    // 成就检查
    checkAchievements({
      killCount, waveNumber, maxCombo, glucose,
      totalFermentTriggers, bossesKilled, totalEquipmentCollected,
      collectedTypes: collectedTypes.size,
      totalKills, totalBosses,
      noHitWave, speedWave,
      allAchievementsDone: false,
    });
    // iGEM Layout Strategy: Synergy card timer — decrement each frame
    if (synergyCard && synergyCard.timer > 0) synergyCard.timer--;
    // C2: 群体感应抑制剂 - 周期性冻结
    if (GeneRegistry.isActive('C2')) {
      if (GeneRegistry.getTimer('freezeTimer') === 0) GeneRegistry.setTimer('freezeTimer', 0);
      GeneRegistry.setTimer('freezeTimer', GeneRegistry.getTimer('freezeTimer') + 1);
      const freezeInterval = GeneRegistry.getLevel('C2') === 2 ? 1200 : 1800; // 20秒/30秒 → 帧
      const freezeDuration = GeneRegistry.getLevel('C2') === 2 ? 90 : 60; // 1.5秒/1秒 → 帧
      if (GeneRegistry.getTimer('freezeTimer') >= freezeInterval) {
        GeneRegistry.setTimer('freezeTimer', 0);
        GeneRegistry.setTimer('freezeActive', freezeDuration);
        // SYN9: 冰封战场 - 冻结后设置减速计时器
        if (GeneRegistry.isSynergyActive('frostBattlefield')) {
          GeneRegistry.setTimer('frostSlowTimer', 180); // 3秒
        }
      }
    }
    if (GeneRegistry.getTimer('freezeActive') > 0) {
      GeneRegistry.setTimer('freezeActive', GeneRegistry.getTimer('freezeActive') - 1);
    }
    if (GeneRegistry.getTimer('frostSlowTimer') > 0) {
      GeneRegistry.setTimer('frostSlowTimer', GeneRegistry.getTimer('frostSlowTimer') - 1);
    }
    // H1: 自噬激活 - 周期性清除病毒载量
    if (GeneRegistry.isActive('H1')) {
      if (GeneRegistry.getTimer('autophagyTimer') === 0) GeneRegistry.setTimer('autophagyTimer', 0);
      GeneRegistry.setTimer('autophagyTimer', GeneRegistry.getTimer('autophagyTimer') + 1);
      const autophagyInterval = GeneRegistry.getLevel('H1') === 2 ? 2700 : 3600; // 45秒/60秒 → 帧
      const clearPercent = GeneRegistry.getLevel('H1') === 2 ? 0.25 : 0.20;
      if (GeneRegistry.getTimer('autophagyTimer') >= autophagyInterval) {
        GeneRegistry.setTimer('autophagyTimer', 0);
        const cleared = viralLoad * clearPercent;
        viralLoad = Math.max(0, viralLoad - cleared);
        // SYN8: 代谢引擎 - 自噬清除时额外获得ATP
        if (GeneRegistry.isSynergyActive('metabolicEngine')) {
          atp = Math.min(getAtpCap(), atp + 15);
        }
      }
    }
    // D5 rework (B5): 外排泵 - 周期性清除病毒载量（clearInterval 帧周期，clearPercent 比例）
    if (GeneRegistry.isActive('D5')) {
      const d5lv = GeneRegistry.getLevel('D5');
      const d5p = GENE_CONFIG.D5[d5lv === 2 ? 'lv2Params' : 'baseParams'];
      GeneRegistry.setTimer('d5ClearTimer', GeneRegistry.getTimer('d5ClearTimer') + 1);
      if (GeneRegistry.getTimer('d5ClearTimer') >= d5p.clearInterval) {
        GeneRegistry.setTimer('d5ClearTimer', 0);
        viralLoad = Math.max(0, viralLoad - viralLoad * d5p.clearPercent);
      }
    }
    // H4: 生物膜护盾计时器
    if (GeneRegistry.getTimer('biofilmShieldTimer') > 0) {
      GeneRegistry.setTimer('biofilmShieldTimer', GeneRegistry.getTimer('biofilmShieldTimer') - 1);
      if (GeneRegistry.getTimer('biofilmShieldTimer') <= 0) {
        GeneRegistry.setTimer('biofilmShields', 0);
      }
    }
    // 新手引导：首次激活道具组合技
    if (isTutorialEnabled() && !tutorialTips.firstCombo && getActiveCombos().length > 0) {
      tutorialTips.firstCombo = true;
      showTutorialTip(TUTORIAL_TIPS.firstCombo);
    }
    // 新手引导：首次激活基因-道具联动
    if (isTutorialEnabled() && !tutorialTips.firstGeneLink && getActiveGeneLinks().length > 0) {
      tutorialTips.firstGeneLink = true;
      showTutorialTip(TUTORIAL_TIPS.firstGeneLink);
    }
    // v420: 基因-道具联动激活检测
    const currentGeneLinks = getActiveGeneLinks();
    const currentLinkIds = currentGeneLinks.map(l => l.geneId + '_' + l.item);
    const prevLinkIds = _prevGeneLinks.map(l => l.geneId + '_' + l.item);
    if (currentLinkIds.length > 0 && prevLinkIds.length === 0) {
      // 新激活联动：设置联动特效
      geneLinkActivation.active = true;
      geneLinkActivation.timer = 338; // v440: 3x speed ~5s visible
      // 构建连线数据
      geneLinkActivation.lines.length = 0;
      geneLinkActivation.dots.length = 0;
      const buds = getGeneBuds();
      // 获取HUD图标位置
      const iconSize = Math.round(32 * UI_SCALE);
      const iconGap = Math.round(40 * UI_SCALE);
      const iconX = W - LAYOUT.sidePad;
      let iconY = LAYOUT.gameplayTop + 8;
      const hudIconPositions = {};
      if (freezeTimer > 0) { hudIconPositions['freeze'] = { x: iconX - iconSize / 2, y: iconY + iconSize / 2 }; }
      iconY = LAYOUT.gameplayTop + 8;
      if (freezeTimer > 0) iconY += iconGap;
      if (player.invincible) iconY += iconGap;
      if (damageCount > 0) { hudIconPositions['damage'] = { x: iconX - iconSize / 2, y: iconY + iconSize / 2 }; iconY += iconGap; }
      if (multiCount > 0) { hudIconPositions['multi'] = { x: iconX - iconSize / 2, y: iconY + iconSize / 2 }; iconY += iconGap; }
      if (rapidCount > 0) { hudIconPositions['rapid'] = { x: iconX - iconSize / 2, y: iconY + iconSize / 2 }; iconY += iconGap; }
      if (clusterTimer > 0) { hudIconPositions['cluster'] = { x: iconX - iconSize / 2, y: iconY + iconSize / 2 }; iconY += iconGap; }
      if (chainCount > 0) { hudIconPositions['chain'] = { x: iconX - iconSize / 2, y: iconY + iconSize / 2 }; }
      // 添加bomb/shield_crowd的默认位置
      hudIconPositions['bomb'] = { x: iconX - iconSize / 2, y: iconY + iconSize / 2 + iconGap };
      hudIconPositions['shield_crowd'] = { x: iconX - iconSize / 2, y: iconY + iconSize / 2 + iconGap * 2 };
      
      const playerCX = player.x + player.w / 2;
      const playerCY = player.y + player.h / 2;
      let lineCount = 0;
      for (const link of currentGeneLinks) {
        if (lineCount >= 6) break;
        // 找到对应基因芽
        const bud = buds.find(b => b.geneId === link.geneId);
        if (!bud) continue;
        const budX = playerCX + bud.pos.dx;
        const budY = playerCY + bud.pos.dy;
        const hudPos = hudIconPositions[link.item];
        if (!hudPos) continue;
        const budColor = bud.color || '#C9A66B';
        const itemColorMap = { bomb: '#E57373', rapid: '#FFD54F', damage: '#EF5350', multi: '#CE93D8', shield_crowd: '#90CAF9', freeze: '#80DEEA', cluster: '#AB47BC', chain: '#FFA726' };
        const itemColor = itemColorMap[link.item] || '#C9A66B';
        if (geneLinkActivation.lines.length < 20) {
          geneLinkActivation.lines.push({
            x1: budX, y1: budY,
            x2: hudPos.x, y2: hudPos.y,
            budColor, itemColor,
            life: 90, maxLife: 90,
          });
          // 生成流动光点
          for (let d = 0; d < 3; d++) {
            if (geneLinkActivation.dots.length >= PARTICLE_LIMITS.geneLinkActivationDots) break;
            geneLinkActivation.dots.push({
              lineIdx: lineCount,
              t: d / 3,
              speed: 0.015 + Math.random() * 0.01,
              life: 90, maxLife: 90,
            });
          }
          lineCount++;
        }
    }
    }
    // 更新联动特效计时器
    if (geneLinkActivation.active) {
      geneLinkActivation.timer--;
      if (geneLinkActivation.timer <= 0) {
        geneLinkActivation.active = false;
        geneLinkActivation.lines.length = 0;
        geneLinkActivation.dots.length = 0;
      }
    }
    _prevGeneLinks = currentGeneLinks;
  }
}


function drawGameSpeedSlider() {
  const sliderX = W / 2 - Math.round(100 * UI_SCALE);
  const sliderY = H * 0.58 + Math.round(120 * UI_SCALE);
  const sliderW = Math.round(200 * UI_SCALE);
  const sliderH = Math.round(14 * UI_SCALE);
  const ratio = (gameSpeed - 1.0) / 9.0;

  ctx.fillStyle = COL.textDim;
  ctx.font = `bold ${FS.body()}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(t('ui.slider.speed'), W / 2, sliderY - Math.round(14 * UI_SCALE * 1.12));

  // 背景条
  ctx.fillStyle = 'rgba(62,39,35,0.06)';
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = Math.round(1 * UI_SCALE);
  ctx.beginPath();
  ctx.roundRect(sliderX, sliderY, sliderW, sliderH, 6);
  ctx.fill();
  ctx.stroke();

  // 填充条（橙色渐变）
  const fillW = sliderW * ratio;
  if (fillW > 0) {
    const fillGrad = ctx.createLinearGradient(sliderX, 0, sliderX + sliderW, 0);
    fillGrad.addColorStop(0, '#FFA726');
    fillGrad.addColorStop(1, '#FFA726');
    ctx.fillStyle = fillGrad;
    ctx.beginPath();
    ctx.roundRect(sliderX, sliderY, fillW, sliderH, 6);
    ctx.fill();
  }

  // 滑块手柄
  const thumbX = sliderX + fillW;
  const thumbY = sliderY + sliderH / 2;
  ctx.fillStyle = '#fff';
  ctx.shadowColor = '#FFA726';
  ctx.shadowBlur = Math.round(8 * UI_SCALE);
  ctx.beginPath();
  ctx.arc(thumbX, thumbY, Math.round(8 * UI_SCALE * 1.12), 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // 速度值
  ctx.fillStyle = '#FFA726';
  ctx.font = `bold ${TYPO.size.statValue()}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'left';
  ctx.fillText(gameSpeed.toFixed(1) + 'x', sliderX + sliderW + 16, sliderY + sliderH / 2);
}


function drawTouchHints() {
  if (!('ontouchstart' in window)) return;
  const hintY = LAYOUT.playerY + LAYOUT.playerH + 6;
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, hintY, W, LAYOUT.statusPanelY - hintY);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.font = `${FS.body()}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(t('ui.slider.drag'), W / 2, hintY + (LAYOUT.statusPanelY - hintY) / 2);
}

// ===== 基因选择UI =====

function collision() {
  handleBulletVirus();
  handleVirusPlayer();
  if (gameState === 'gameover') return;
  handleVirusCrowd();
  if (gameState === 'gameover') return;
  handleBulletBoss();
  handleBossSporePlayer();
  if (gameState === 'gameover') return;
  handleEthanolVirus();
  // 统一分发所有事件
  EffectDispatcher.dispatchAll(gameEvents);
}

// ===== 基因槽位HUD =====
// ===== 基因槽位HUD（通用槽位版） =====

function render() {
  // iGEM Layout Strategy: Ordered render pipeline — background → game entities → effects → UI,
  // with screen-space UI (HUD, flash overlays) outside the shake transform for stability.
  drawBackground();

  ctx.save();
  ctx.translate(shakeX, shakeY);

  drawBackgroundParticles();
  renderViralLoadAura();
  // iGEM Perf: Early exit — skip entity draws when no entities exist
  if (viruses.length > 0) drawViruses();
  if (capsidDebris.length > 0) drawCapsidDebris();
  // v489 B2.3：主/次级 Boss 改至 HUD 之后绘制（下方专门块），避免被 HUD 遮挡而「见不到 Boss」
  if (miniBoss && miniBoss.alive) { drawMiniBoss(); drawSporeArray(miniBossSpores); } // pace-boss-ending v1.1 §2.3
  drawSporeArray(enemySpores); // pace-boss-ending v1.1 §3.3：侵染/减速弹（全程可见）
  drawSpores();
  drawParticles();
  drawRingShocks();
  drawEthanolTrails();
  drawHitMarks();
  drawFloatingTexts();
  drawComboEffect();
  drawGeneLinkActivation();
  drawStatusBarBg();
  drawCrowd();
  drawCoughParticles();
  drawPlayer();
  // ==== P3: 玩家头顶 DPS 显示 ====
  if (gameState === 'playing') {
    const dps = Math.round(sporeDamage * (60 / Math.max(1, sporeInterval)) * (1 + multiCount));
    const dpsText = t('ui.dps') + dps;
    const dpsX = player.x + player.w / 2;
    const dpsY = player.y - Math.round(32 * UI_SCALE);
    const dpsPad = Math.round(10 * UI_SCALE);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `bold ${TYPO.size.hudLabel()}px ${TYPO.fontFamily}`;
    const dpsW = ctx.measureText(dpsText).width + dpsPad * 2;
    const dpsH = Math.round(26 * UI_SCALE);
    const dpsRx = dpsX - dpsW / 2;
    const dpsRy = dpsY - dpsH / 2;

    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = Math.round(4 * UI_SCALE);
    ctx.fillStyle = 'rgba(1, 6, 15, 0.75)';
    ctx.beginPath();
    ctx.roundRect(dpsRx, dpsRy, dpsW, dpsH, Math.round(8 * UI_SCALE));
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#FFD54F';
    ctx.fillText(dpsText, dpsRx + dpsPad, dpsY);
  }
  renderGeneBuds();

  ctx.restore();

  // ==== 屏幕空间 UI（不受 shake 影响）====
  // iGEM Perf: drawScreenFlash removed — function body empty since v440
  // iGEM Perf: Skip HUD/status/touch hints during start screen
  if (gameState !== 'start') {
    drawHUD();
    drawStatusBar();
    drawTouchHints();
    drawStageRewardSlots();
  }
  // v489 B2.3：主/次级 Boss 在 HUD 之上绘制（入场已下移出顶栏 + 渲染层级修正，彻底解决「见不到 Boss」）
  ctx.save();
  ctx.translate(shakeX, shakeY);
  if (boss && (boss.alive || boss._deathAnim > 0)) drawBoss();
  if (bossSecondary && (bossSecondary.alive || bossSecondary._deathAnim > 0)) drawBossSecondary();
  if ((boss && (boss.alive || boss._deathAnim > 0)) || (bossSecondary && (bossSecondary.alive || bossSecondary._deathAnim > 0))) drawBossSpores();
  ctx.restore();
  // v494: Boss 名字+血条 在 Boss 图层之上绘制（大型 Boss 不会覆盖 HUD 文字）
  drawBossBar();
  // pace-boss-ending v1.1 §3.2：Boss/Mini 招式名预警已由 drawHUD 顶部居中绘制（line 471-476），无需额外调用
  // v450: 波次间喘息画面（覆盖在HUD之上）
  renderBreatherScreen();
  // ==== P3: 横向 BUFF 条 - 显示激活的组合技 ====
  if (gameState === 'playing') {
    const combos = getActiveCombos();
    if (combos.length > 0) {
      const buffBarY = 10;
      const buffIconSize = 22;
      const buffGap = 8;
      const startX = W / 2 - (combos.length * (buffIconSize + buffGap)) / 2;
      
      for (let i = 0; i < combos.length; i++) {
        const combo = combos[i];
        const bx = startX + i * (buffIconSize + buffGap);
        const by = buffBarY;
        
        ctx.fillStyle = 'rgba(1, 6, 15, 0.75)';
        ctx.strokeStyle = 'rgba(255, 215, 0, 0.6)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(bx, by, buffIconSize, buffIconSize, 4);
        ctx.fill();
        ctx.stroke();
        
        ctx.fillStyle = '#FFD54F';
        ctx.font = `bold ${FS.small()}px ${TYPO.fontFamily}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const abbr = combo.name.charAt(0) + combo.name.charAt(1);
        ctx.fillText(abbr, bx + buffIconSize / 2, by + buffIconSize / 2);
      }
    }
  }
  drawWaveTransition();
  drawCombo();
  // v460/v481: 负荷感知 — 信号累积>80%真实上限时屏幕边缘泛红警告（hard 上限仅 75，须按真实上限算，否则永不告警）
  // v485 (手感·P2)：增强红晕 —— 更高峰值 alpha（0.25→0.5）+ 更宽边缘 + 随载量脉动，让「危险」更有压迫感。
  if (gameState === 'playing') {
    const _vlMax = (typeof getViralLoadMax === 'function') ? getViralLoadMax() : 100;
    const _vlRatio = viralLoad / _vlMax;
    if (_vlRatio > 0.8) {
      const _pulse = 0.82 + 0.18 * Math.sin(gameTime * 0.18);
      const edgeAlpha = Math.min(0.5, (_vlRatio - 0.8) / 0.2 * 0.5) * _pulse;
      const edgeWidth = Math.round(48 * UI_SCALE);
      // Top edge
      const edgeGradTop = ctx.createLinearGradient(0, 0, 0, edgeWidth);
      edgeGradTop.addColorStop(0, `rgba(229, 57, 53, ${edgeAlpha})`);
      edgeGradTop.addColorStop(1, 'rgba(229, 57, 53, 0)');
      ctx.fillStyle = edgeGradTop;
      ctx.fillRect(0, 0, W, edgeWidth);
      // Bottom edge
      const edgeGradBottom = ctx.createLinearGradient(0, H - edgeWidth, 0, H);
      edgeGradBottom.addColorStop(0, 'rgba(229, 57, 53, 0)');
      edgeGradBottom.addColorStop(1, `rgba(229, 57, 53, ${edgeAlpha})`);
      ctx.fillStyle = edgeGradBottom;
      ctx.fillRect(0, H - edgeWidth, W, edgeWidth);
      // Left edge
      const edgeGradLeft = ctx.createLinearGradient(0, 0, edgeWidth, 0);
      edgeGradLeft.addColorStop(0, `rgba(229, 57, 53, ${edgeAlpha})`);
      edgeGradLeft.addColorStop(1, 'rgba(229, 57, 53, 0)');
      ctx.fillStyle = edgeGradLeft;
      ctx.fillRect(0, 0, edgeWidth, H);
      // Right edge
      const edgeGradRight = ctx.createLinearGradient(W - edgeWidth, 0, W, 0);
      edgeGradRight.addColorStop(0, 'rgba(229, 57, 53, 0)');
      edgeGradRight.addColorStop(1, `rgba(229, 57, 53, ${edgeAlpha})`);
      ctx.fillStyle = edgeGradRight;
      ctx.fillRect(W - edgeWidth, 0, edgeWidth, H);
    }
  }
  renderGeneSelection();
  renderBossWarning();
  renderSynergyCard();

  // Boss 击败全屏金色闪光
  if (bossFlashAlpha > 0) {
    bossFlashAlpha = Math.max(0, bossFlashAlpha - 0.016); // 衰减移至渲染层，确保暂停时也能消退
    ctx.fillStyle = `rgba(255, 215, 0, ${bossFlashAlpha})`;
    ctx.fillRect(0, 0, W, H);
  }
  // iGEM Layout Strategy: Gene combo selection flash — golden pulse to highlight the gene mutation moment.
  if (geneFlashAlpha > 0) {
    ctx.fillStyle = `rgba(255, 215, 0, ${geneFlashAlpha})`;
    ctx.fillRect(0, 0, W, H);
  }

  // 新手引导提示卡
  if (tutorialTipTimer > 0 && tutorialTipText) {
    tutorialTipTimer--;
    const tipAlpha = Math.min(1, tutorialTipTimer / 120); // 淡出从最后2秒开始
    const tipW = Math.min(W * 0.85, Math.round(620 * UI_SCALE));
    const tipX = (W - tipW) / 2;
    const tipY = LAYOUT.topHudH + Math.round(24 * UI_SCALE);

    ctx.save();
    ctx.globalAlpha = tipAlpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold ${TYPO.size.h3()}px ${TYPO.fontFamily}`;
    const tipTextLines = wrapText(ctx, tutorialTipText, tipW - Math.round(48 * UI_SCALE));
    const lineH = Math.round(TYPO.size.h3() * TYPO.lineHeight.normal);
    const tipPadY = Math.round(20 * UI_SCALE);
    const tipH = Math.max(Math.round(80 * UI_SCALE), tipPadY * 2 + tipTextLines.length * lineH);

    // 卡片背景（统一卡片化规范）
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = Math.round(8 * UI_SCALE);
    ctx.fillStyle = COL.cardBg;
    ctx.strokeStyle = COL.gold;
    ctx.lineWidth = COL.cardBorderWidth();
    ctx.beginPath();
    ctx.roundRect(tipX, tipY, tipW, tipH, COL.cardRadius());
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // 金色提示文字
    ctx.fillStyle = COL.gold;
    if (tipTextLines.length === 1) {
      ctx.fillText(tipTextLines[0], tipX + tipW / 2, tipY + tipH / 2);
    } else {
      const startY = tipY + tipPadY + lineH / 2;
      for (let tl = 0; tl < Math.min(tipTextLines.length, 3); tl++) {
        ctx.fillText(tipTextLines[tl], tipX + tipW / 2, startY + tl * lineH);
      }
    }
    ctx.restore();
  }
}

// ---- 成就画廊界面 ----

function renderAchievementGallery() {
  drawBackground();
  updateBgParticles();
  drawBackgroundParticles();
  
  ctx.fillStyle = COL.text;
  ctx.font = TEXT_STYLE.boldFont(TEXT_STYLE.fontSize.h2());
  ctx.textAlign = 'center';
  ctx.fillText(t('ui.achievement.title'), W / 2, Math.round(60 * UI_SCALE));
  
  const cols = 4;
  const iconSize = Math.round(60 * UI_SCALE);
  const gap = Math.round(12 * UI_SCALE);
  const startX = W / 2 - (cols * (iconSize + gap) - gap) / 2;
  const startY = Math.round(110 * UI_SCALE);
  
  for (let i = 0; i < ACHIEVEMENTS.length; i++) {
    const ach = ACHIEVEMENTS[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const ax = startX + col * (iconSize + gap);
    const ay = startY + row * (iconSize + gap);
    const unlocked = !!unlockedAchievements[ach.id];
    
    ctx.fillStyle = unlocked ? 'rgba(255, 215, 79, 0.15)' : 'rgba(255, 255, 255, 0.04)';
    ctx.strokeStyle = unlocked ? COL.gold : 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = Math.round(1.5 * UI_SCALE);
    ctx.beginPath();
    ctx.roundRect(ax, ay, iconSize, iconSize, 8);
    ctx.fill();
    ctx.stroke();
    
    ctx.fillStyle = unlocked ? '#fff' : '#555';
    ctx.font = `${FS.header(24)}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.fillText(ach.icon, ax + iconSize / 2, ay + iconSize / 2 + 4);
    
    ctx.fillStyle = unlocked ? COL.textDim : '#555';
    ctx.font = TEXT_STYLE.font(TEXT_STYLE.fontSize.small());
    ctx.fillText(ach.name, ax + iconSize / 2, ay + iconSize + Math.round(14 * UI_SCALE));
  }
  
  // Back button
  const backBtnW = Math.round(200 * UI_SCALE);
  const backBtnH = Math.round(44 * UI_SCALE);
  const backBtnX = W / 2 - backBtnW / 2;
  const backBtnY = startY + Math.ceil(ACHIEVEMENTS.length / cols) * (iconSize + gap) + Math.round(20 * UI_SCALE);
  drawButton(backBtnX, backBtnY, backBtnW, backBtnH, t('ui.ending.home'), 'rgba(255,255,255,0.2)', 'btn-ach-back');
  registerButton('btn-ach-back', backBtnX, backBtnY, backBtnW, backBtnH, 'ach_back'); // v489 A2：动态布局按钮登记
  
  if (mouseClicked) {
    if (hitTestReg(mouseX, mouseY, 'btn-ach-back')) {
      screenState = 'main';
    }
    mouseClicked = false;
  }
}


function onGameOver() {
  // v463.BOSS-REWORK 实验数据：死因分布计数（deathCause 由 boss.js 在死亡前赋值）
  if (deathCause) deathCauseCounts[deathCause] = (deathCauseCounts[deathCause] || 0) + 1;
  const finalScore = calculateFinalScore();
  const now = new Date();
  const dateStr = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
  saveHighScore(finalScore, waveNumber, maxCombo, dateStr);
  checkNewMaxCombo();
  // v420: 游戏结束动画初始化
  gameOverStartTime = gameTime;
  gameOverFragments = [];
  // 生成30个屏幕碎片
  for (let i = 0; i < 30; i++) {
    const edge = Math.floor(Math.random() * 4); // 0=top, 1=right, 2=bottom, 3=left
    let fx, fy;
    const fw = 30 + Math.random() * 80;
    const fh = 20 + Math.random() * 50;
    if (edge === 0) { fx = Math.random() * W; fy = -fh; }
    else if (edge === 1) { fx = W; fy = Math.random() * H; }
    else if (edge === 2) { fx = Math.random() * W; fy = H; }
    else { fx = -fw; fy = Math.random() * H; }
    if (gameOverFragments.length >= PARTICLE_LIMITS.gameOverFragments) break;
    gameOverFragments.push({
      x: fx, y: fy, w: fw, h: fh,
      vx: (Math.random() - 0.5) * 4,
      vy: 1 + Math.random() * 3,
      rot: (Math.random() - 0.5) * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.05,
      color: `rgba(26,21,32,${0.3 + Math.random() * 0.5})`,
      life: 180, maxLife: 180,
    });
  }
}


function renderGameOver() {
  // v420: 黑白渐变淡入 - 2s alpha 0→1
  const fadeElapsed = gameTime - gameOverStartTime;
  const fadeAlpha = Math.min(1, fadeElapsed / 120);
  // 暗色遮罩
  ctx.fillStyle = `rgba(26,21,32,${0.88 * fadeAlpha})`;
  ctx.fillRect(0, 0, W, H);

  // v420: 屏幕碎片动画
  for (let i = gameOverFragments.length - 1; i >= 0; i--) {
    const frag = gameOverFragments[i];
    frag.x += frag.vx;
    frag.y += frag.vy;
    frag.rot += frag.rotSpeed;
    frag.life--;
    if (frag.life <= 0) {
      gameOverFragments[i] = gameOverFragments[gameOverFragments.length - 1];
      gameOverFragments.pop();
      continue;
    }
    const fragAlpha = frag.life / frag.maxLife;
    ctx.save();
    ctx.globalAlpha = fragAlpha * fadeAlpha;
    ctx.translate(frag.x + frag.w / 2, frag.y + frag.h / 2);
    ctx.rotate(frag.rot);
    ctx.fillStyle = frag.color;
    ctx.fillRect(-frag.w / 2, -frag.h / 2, frag.w, frag.h);
    ctx.restore();
  }

  // 分数计数动画
  if (displayScore < glucose) {
    displayScore = Math.min(glucose, displayScore + Math.max(1, Math.ceil(glucose / 48)));
  }

  // v494: gameOver 画面时间用 gameTime（每真实秒+1，轻微增长可接受）
  const seconds = Math.floor(gameTime / 60);
  const minutes = Math.floor(seconds / 60);
  const sec = Math.min(59, seconds % 60);  // 钳制防溢出
  const timeStr = `${minutes}${t('ui.time.min')}${sec}${t('ui.time.sec')}`;
  const isNewRecord = (typeof bestTime !== 'undefined') && (gameTime >= bestTime && bestTime > 0);

  // 选择最多击杀的病毒类型
  let topType = 'influenza';
  let maxKills = 0;
  for (const [type, count] of Object.entries(killCounts)) {
    if (count > maxKills) { maxKills = count; topType = type; }
  }
  const defeatMsg = DEFEAT_MESSAGES[topType] || DEFEAT_MESSAGES.influenza;

  // === 第一层：主导分数（视觉锚点）===
  const scoreFontSize = FS.score();
  const scoreY = 180;
  ctx.fillStyle = COL.accentBright;
  ctx.shadowColor = COL.accentBright;
  ctx.shadowBlur = Math.round(20 * UI_SCALE);
  ctx.font = `bold ${scoreFontSize}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${displayScore}`, W / 2, scoreY);
  ctx.shadowBlur = 0;

  // 分数标签
  ctx.fillStyle = COL.textDim;
  ctx.font = `${FS.body()}px ${TYPO.fontFamily}`;
  ctx.fillText(t('ui.hud.fluorescence'), W / 2, scoreY + Math.round(36 * UI_SCALE * 1.12));

  // 新纪录
  if (isNewRecord) {
    ctx.fillStyle = COL.gold;
    ctx.shadowColor = COL.gold;
    ctx.shadowBlur = Math.round(12 * UI_SCALE);
    ctx.font = `bold ${FS.body()}px ${TYPO.fontFamily}`;
    ctx.fillText(t('ui.gameover.new_record'), W / 2, scoreY + Math.round(60 * UI_SCALE * 1.12));
    ctx.shadowBlur = 0;
  }

  // === 第二层：战败标题 ===
  const titleY = scoreY + Math.round(140 * UI_SCALE * 1.12);
  ctx.fillStyle = COL.danger;
  ctx.shadowColor = COL.danger;
  ctx.shadowBlur = Math.round(16 * UI_SCALE);
  ctx.font = `bold ${TYPO.size.h1()}px ${TYPO.fontFamily}`;
  ctx.fillText(defeatMsg.title, W / 2, titleY);
  ctx.shadowBlur = 0;

  // v460: 实验标题（自动生成）— 使用 safeDrawText 防止溢出
  const topVirusName = VIRUS_CATALOG.viruses.find(v => v.type === topType);
  const topVirusLabel = topVirusName ? topVirusName.nameCn : topType;
  const experimentTitle = `${t('ui.gameover.exp_prefix')}${topVirusLabel}${t('ui.gameover.exp_suffix')}`;
  const expTitleY = titleY + Math.round(36 * UI_SCALE * 1.12);
  ctx.fillStyle = COL.textDim;
  ctx.font = `${FS.body()}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  var expMaxW = W - Math.round(120 * UI_SCALE);
  if (ctx.measureText(experimentTitle).width > expMaxW) {
    safeDrawText(ctx, experimentTitle, W / 2 - expMaxW / 2, expTitleY, expMaxW, FS.body() * TYPO.lineHeight.normal, 2);
  } else {
    ctx.fillText(experimentTitle, W / 2, expTitleY);
  }

  // === 第三层：统计三列（水平排列，去卡片化）===
  const statsY = titleY + Math.round(100 * UI_SCALE * 1.12);
  const colW = Math.round(180 * UI_SCALE);
  const stats = [
    { label: t('ui.gameover.stat_time'), value: timeStr },
    { label: t('ui.gameover.stat_bind'), value: killCount },
    { label: t('ui.detail.phase'), value: getPhaseName(waveNumber) },
  ];
  const totalColsW = 3 * colW;
  const statsStartX = W / 2 - totalColsW / 2;

  stats.forEach((s, i) => {
    const cx = statsStartX + i * colW + colW / 2;
    // 标签
    ctx.fillStyle = COL.textDim;
    ctx.font = `${FS.small()}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.fillText(s.label, cx, statsY);
    // 数值
    ctx.fillStyle = COL.text;
    ctx.font = `bold ${FS.statValue()}px ${TYPO.fontFamily}`;
    ctx.fillText(String(s.value), cx, statsY + Math.round(28 * UI_SCALE * 1.12));
  });

  // 分隔线
  const sepY = statsY + Math.round(70 * UI_SCALE * 1.12);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(Math.round(80 * UI_SCALE * 1.12), sepY);
  ctx.lineTo(W - Math.round(80 * UI_SCALE * 1.12), sepY);
  ctx.stroke();

  // === 第四层：医学摘要（打字机效果，2段，更大行距）===
  const medY = sepY + Math.round(30 * UI_SCALE * 1.12);
  const medFontSize = FS.body();
  const medLH = Math.round(30 * UI_SCALE * 1.12);
  const medPad = Math.round(50 * UI_SCALE * 1.12);
  const medMaxW = W - medPad * 2;

  ctx.fillStyle = COL.textDim;
  ctx.font = `${medFontSize}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'left';

  // v420: 打字机效果 - 逐字显示, 0.05s/字 (3帧/字)
  const charsPerFrame = 3;
  const totalChars = Math.floor(fadeElapsed / charsPerFrame);
  let charCount = 0;
  let medLineY = medY;
  for (let si = 0; si < defeatMsg.sections.length; si++) {
    const lines = wrapText(ctx, defeatMsg.sections[si], medMaxW);
    for (const l of lines) {
      let displayText = '';
      for (let ci = 0; ci < l.length; ci++) {
        charCount++;
        if (charCount <= totalChars) {
          displayText += l[ci];
        } else {
          break;
        }
      }
      if (displayText.length > 0) {
        // 软光晕
        ctx.save();
        ctx.shadowColor = 'rgba(255,255,255,0.3)';
        ctx.shadowBlur = 2;
        ctx.fillText(displayText, medPad, medLineY);
        ctx.shadowBlur = 0;
        ctx.restore();
      }
      medLineY += medLH;
    }
    // 段间额外间距
    if (si === 0) medLineY += Math.round(8 * UI_SCALE * 1.12);
  }

  // === 第4.5层：详细统计面板 ===
  const detailStatsY = medLineY + Math.round(20 * UI_SCALE * 1.12);
  const finalScore = calculateFinalScore();
  const detailStats = [
    [t('ui.detail.phase'), waveNumber], [t('ui.detail.combo'), maxCombo],
    [t('ui.detail.bind'), killCount], [t('ui.detail.boss'), bossesKilled],
    [t('ui.detail.hitrate'), getHitRate() + '%'],
    [t('ui.detail.dcz'), totalFermentTriggers], [t('ui.detail.strength'), finalScore],
  ];
  const dColW = Math.round(200 * UI_SCALE);
  const dRowH = Math.round(28 * UI_SCALE);
  const dStartX = W / 2 - dColW - Math.round(10 * UI_SCALE);
  
  if (isNewHighScore) {
    ctx.fillStyle = COL.gold;
    ctx.shadowColor = COL.gold;
    ctx.shadowBlur = Math.round(12 * UI_SCALE);
    ctx.font = `bold ${TYPO.size.statValue()}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.fillText(t('ui.gameover.new_high'), W / 2, detailStatsY - 10);
    ctx.shadowBlur = 0;
  }
  if (isNewMaxCombo) {
    ctx.fillStyle = '#FFA726';
    ctx.font = `bold ${TYPO.size.statValue()}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.fillText(t('ui.gameover.new_combo'), W / 2, detailStatsY + (isNewHighScore ? 20 : 0));
  }

  const dStartRowY = detailStatsY + (isNewHighScore ? 22 : 0) + (isNewMaxCombo ? 22 : 0) + 10;
  for (let i = 0; i < detailStats.length; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const dx = dStartX + col * (dColW + Math.round(20 * UI_SCALE));
    const dy = dStartRowY + row * dRowH;
    
    ctx.fillStyle = COL.textDim;
    ctx.font = `${FS.small()}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'left';
    ctx.fillText(detailStats[i][0], dx, dy + 12);
    
    ctx.fillStyle = COL.text;
    ctx.font = `bold ${TYPO.size.statValue()}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'right';
    ctx.fillText(String(detailStats[i][1]), dx + dColW - Math.round(40 * UI_SCALE), dy + 12);
  }

  const totalDetailRows = Math.ceil(detailStats.length / 2);
  const btnY = dStartRowY + totalDetailRows * dRowH + SP.wide();

  // v460: 检测结论（失败画面始终显示失败文案，避免与 defeat 状态矛盾）
  const conclusionY = dStartRowY + totalDetailRows * dRowH + Math.round(16 * UI_SCALE);
  const conclusionText = t('ui.gameover.conclusion_fail');
  const conclusionColor = '#FFA726';
  ctx.fillStyle = conclusionColor;
  ctx.font = `bold ${TYPO.size.button()}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.fillText(conclusionText, W / 2, conclusionY);

  // === 第五层：按钮 ===
  const btnW = Math.round(220 * UI_SCALE);
  const btnH = Math.round(50 * UI_SCALE);
  const btnGap = 30;
  const actualBtnY = conclusionY + Math.round(40 * UI_SCALE);
  drawButton(W / 2 - btnW - btnGap / 2, actualBtnY, btnW, btnH, t('ui.gameover.retry'), COL.accent, 'btn-result-retry');
  drawButton(W / 2 + btnGap / 2, actualBtnY, btnW, btnH, t('ui.victory.home'), 'rgba(255,255,255,0.2)', 'btn-result-home');
  registerButton('btn-result-retry', W / 2 - btnW - btnGap / 2, actualBtnY, btnW, btnH, 'result_retry'); // v489 A2：动态布局按钮登记
  registerButton('btn-result-home', W / 2 + btnGap / 2, actualBtnY, btnW, btnH, 'result_home');

  if (mouseClicked) {
    if (hitTestReg(mouseX, mouseY, 'btn-result-retry')) {
      if (typeof echoIntroShown !== 'undefined') echoIntroShown = false; // 失败后重试也重播 ECHO 开场对话
      initGame();
      AudioEngine.ensureContext();
      if (gameState !== 'dialogue') setGameState('playing');
    } else if (hitTestReg(mouseX, mouseY, 'btn-result-home')) {
      setGameState('start');
    }
    mouseClicked = false;
  }
}

// v463: 胜利结算画面（击败 Wave20 H7N9 → 可进入无尽模式 / 返回主页）
function renderVictory() {
  const fadeElapsed = gameTime - victoryStartTime;
  const fadeAlpha = Math.min(1, fadeElapsed / 120);

  ctx.fillStyle = `rgba(8, 20, 16, ${0.9 * fadeAlpha})`;
  ctx.fillRect(0, 0, W, H);

  // 分数计数动画
  if (displayScore < glucose) {
    displayScore = Math.min(glucose, displayScore + Math.max(1, Math.ceil(glucose / 48)));
  }
  // v494: victory 画面时间用 gameTime（轻微增长可接受，非最终结算）
  const seconds = Math.floor(gameTime / 60);
  const minutes = Math.floor(seconds / 60);
  const sec = Math.min(59, seconds % 60);  // 钳制防溢出
  const timeStr = `${minutes}${t('ui.time.min')}${sec}${t('ui.time.sec')}`;

  // === 第一层：主导分数（视觉锚点）===
  const scoreFontSize = FS.score();
  const scoreY = 180;
  ctx.fillStyle = '#7CFC9B';
  ctx.shadowColor = '#7CFC9B';
  ctx.shadowBlur = Math.round(20 * UI_SCALE);
  ctx.font = `bold ${scoreFontSize}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${displayScore}`, W / 2, scoreY);
  ctx.shadowBlur = 0;

  ctx.fillStyle = COL.textDim;
  ctx.font = `${FS.body()}px ${TYPO.fontFamily}`;
  ctx.fillText(t('ui.hud.fluorescence'), W / 2, scoreY + Math.round(36 * UI_SCALE * 1.12));

  // === 第二层：胜利标题 ===
  const titleY = scoreY + Math.round(140 * UI_SCALE * 1.12);
  ctx.fillStyle = '#7CFC9B';
  ctx.shadowColor = '#7CFC9B';
  ctx.shadowBlur = Math.round(16 * UI_SCALE);
  ctx.font = `bold ${TYPO.size.h1()}px ${TYPO.fontFamily}`;
  ctx.fillText(t('ui.victory.success'), W / 2, titleY);
  ctx.shadowBlur = 0;

  const expTitle = t('ui.victory.exp_title_short');
  const expTitleY = titleY + Math.round(36 * UI_SCALE * 1.12);
  ctx.fillStyle = COL.textDim;
  ctx.font = `${FS.body()}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  if (ctx.measureText(expTitle).width > W - Math.round(120 * UI_SCALE)) {
    safeDrawText(ctx, expTitle, Math.round(60 * UI_SCALE), expTitleY, W - Math.round(120 * UI_SCALE), FS.body() * TYPO.lineHeight.normal, 2);
  } else {
    ctx.fillText(expTitle, W / 2, expTitleY);
  }

  // === 第三层：统计三列 ===
  const statsY = titleY + Math.round(100 * UI_SCALE * 1.12);
  const colW = Math.round(180 * UI_SCALE);
  const stats = [
    { label: t('ui.gameover.stat_time'), value: timeStr },
    { label: t('ui.gameover.stat_bind'), value: killCount },
    { label: t('ui.detail.phase'), value: getPhaseName(waveNumber) },
  ];
  const totalColsW = 3 * colW;
  const statsStartX = W / 2 - totalColsW / 2;
  stats.forEach((s, i) => {
    const cx = statsStartX + i * colW + colW / 2;
    ctx.fillStyle = COL.textDim;
    ctx.font = `${FS.small()}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.fillText(s.label, cx, statsY);
    ctx.fillStyle = COL.text;
    ctx.font = `bold ${FS.statValue()}px ${TYPO.fontFamily}`;
    ctx.fillText(String(s.value), cx, statsY + Math.round(28 * UI_SCALE * 1.12));
  });

  // 分隔线
  const sepY = statsY + Math.round(70 * UI_SCALE * 1.12);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(Math.round(80 * UI_SCALE * 1.12), sepY);
  ctx.lineTo(W - Math.round(80 * UI_SCALE * 1.12), sepY);
  ctx.stroke();

  // === 第四层：胜利医学摘要 ===
  const medY = sepY + Math.round(30 * UI_SCALE * 1.12);
  const medFontSize = FS.body();
  const medLH = Math.round(30 * UI_SCALE * 1.12);
  const medPad = Math.round(50 * UI_SCALE * 1.12);
  const medMaxW = W - medPad * 2;
  ctx.fillStyle = COL.text;
  ctx.font = `${medFontSize}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'left';
  const victoryMsg = t('ui.victory.msg');
  const medLines = wrapText(ctx, victoryMsg, medMaxW);
  let medLineY = medY;
  for (const l of medLines) {
    ctx.fillText(l, medPad, medLineY);
    medLineY += medLH;
  }

  // === 第4.5层：详细统计 ===
  const detailStatsY = medLineY + Math.round(20 * UI_SCALE * 1.12);
  const finalScore = calculateFinalScore();
  const detailStats = [
    [t('ui.detail.phase'), waveNumber], [t('ui.detail.combo'), maxCombo],
    [t('ui.detail.bind'), killCount], [t('ui.detail.boss'), bossesKilled],
    [t('ui.detail.hitrate'), getHitRate() + '%'],
    [t('ui.detail.dcz'), totalFermentTriggers], [t('ui.detail.strength'), finalScore],
  ];
  const dColW = Math.round(200 * UI_SCALE);
  const dRowH = Math.round(28 * UI_SCALE);
  const dStartX = W / 2 - dColW - Math.round(10 * UI_SCALE);
  for (let i = 0; i < detailStats.length; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const dx = dStartX + col * (dColW + Math.round(20 * UI_SCALE));
    const dy = detailStatsY + row * dRowH;
    ctx.fillStyle = COL.textDim;
    ctx.font = `${FS.small()}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'left';
    ctx.fillText(detailStats[i][0], dx, dy + 12);
    ctx.fillStyle = COL.text;
    ctx.font = `bold ${TYPO.size.statValue()}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'right';
    ctx.fillText(String(detailStats[i][1]), dx + dColW - Math.round(40 * UI_SCALE), dy + 12);
  }
  const totalDetailRows = Math.ceil(detailStats.length / 2);
  const btnY = detailStatsY + totalDetailRows * dRowH + SP.wide();

  // === 第五层：按钮（进入无尽模式 / 返回主页）===
  const btnW = Math.round(220 * UI_SCALE);
  const btnH = Math.round(50 * UI_SCALE);
  const btnGap = 30;
  const actualBtnY = btnY;
  drawButton(W / 2 - btnW - btnGap / 2, actualBtnY, btnW, btnH, t('ui.victory.endless'), COL.accent, 'btn-victory-endless');
  drawButton(W / 2 + btnGap / 2, actualBtnY, btnW, btnH, t('ui.victory.home'), 'rgba(255,255,255,0.2)', 'btn-victory-home');
  registerButton('btn-victory-endless', W / 2 - btnW - btnGap / 2, actualBtnY, btnW, btnH, 'victory_endless'); // v489 A2：动态布局按钮登记（命中仍由 victoryContinueBtn/victoryMenuBtn 全局矩形处理）
  registerButton('btn-victory-home', W / 2 + btnGap / 2, actualBtnY, btnW, btnH, 'victory_home');
  victoryContinueBtn = { x: W / 2 - btnW - btnGap / 2, y: actualBtnY, w: btnW, h: btnH };
  victoryMenuBtn = { x: W / 2 + btnGap / 2, y: actualBtnY, w: btnW, h: btnH };

  if (mouseClicked) {
    if (mouseY >= actualBtnY && mouseY <= actualBtnY + btnH) {
      if (mouseX >= victoryContinueBtn.x && mouseX <= victoryContinueBtn.x + victoryContinueBtn.w) {
        continueEndless();
      } else if (mouseX >= victoryMenuBtn.x && mouseX <= victoryMenuBtn.x + victoryMenuBtn.w) {
        setGameState('start');
      }
    }
    mouseClicked = false;
  }
  // v463.BOSS-REWORK + §6.3 方案A：实验数据遥测三区块，startY 由上一区块（按钮）底边动态推算，确保可见
  renderBossReworkTelemetry(actualBtnY + btnH + Math.round(20 * UI_SCALE));
}

// pace-boss-ending v1.1 §4.2/§4.4：结局结算屏 + 子状态机演出（collapse/purify/cast/project/result）
// 触发：W20 清场 → 第 4 次阶段奖励领奖后 startEnding() 置 gameState='ending'。主循环 ending 分支冻结战斗模拟，
// 仅推进 worldTime（1/frame）驱动本演出。音频节点由 ending-and-feedback-audio §2.1 R1 挂接（决策 A 已落）。
function renderEnding() {
  const ef = gameTime - endingStartFrame; // v482: 演出帧计数改用 gameTime，ending 期间 worldTime 冻结
  const fadeAlpha = Math.min(1, ef / 120);

  // ---- 子状态机相位推导（collapse 0–150 / purify 150–360 / cast 360–1560 / project 1560–1740 / result ≥1740）----
  const COLLAPSE_END = 150, PURIFY_END = 360, CAST_END = 1560, PROJECT_END = 1740, CAST_SEG = 240;
  const CAST_CHARS = ['echo', 'taixi', 'jipa', 'erfa', 'fusi']; // 角色铃音顺序（对应 endingLines 前 5 条）
  let phase;
  if (ef < COLLAPSE_END) phase = 'collapse';
  else if (ef < PURIFY_END) phase = 'purify';
  else if (ef < CAST_END) phase = 'cast';
  else if (ef < PROJECT_END) phase = 'project';
  else phase = 'result';

  // ---- 阶段进入 one-shot 音频守卫 ----
  if (phase !== endingPhase) {
    endingPhase = phase;
    if (phase === 'collapse') {
      AudioEngine.playEndingSting();
      AudioEngine.duck(0.5, 800);
      // 视觉：Boss 衣壳剥落 + 屏震（复用 vfx 既有实现，仅进入时触发一次）
      spawnBossPeel({ x: W / 2, y: H * 0.34, w: 220, h: 220, type: 'H1N1' }, 0);
      triggerShake(14, 30);
    } else if (phase === 'purify') {
      AudioEngine.playPurify();
    } else if (phase === 'project') {
      AudioEngine.playProjectSwell();
    }
    // result：BGM 床已由 startEnding 起，无需额外节点
  }

  // ---- cast 角色铃音 one-shot（按段触发，echo→taixi→jipa→erfa→fusi）----
  let curSeg;
  if (phase === 'cast') curSeg = Math.min(4, Math.floor((ef - PURIFY_END) / CAST_SEG));
  else if (phase === 'project' || phase === 'result') curSeg = 5;
  else curSeg = -1;
  if (curSeg !== endingCastIndex) {
    if (curSeg >= 0 && curSeg <= 4 && curSeg > endingCastIndex) {
      for (let i = Math.max(0, endingCastIndex + 1); i <= curSeg; i++) AudioEngine.playCastChime(CAST_CHARS[i]);
    } else if (curSeg === 5 && endingCastIndex < 5) {
      for (let i = Math.max(0, endingCastIndex + 1); i <= 4; i++) AudioEngine.playCastChime(CAST_CHARS[i]);
    }
    endingCastIndex = curSeg;
  }

  // ---- 背景（collapse 暗紫 → purify lerp → 暖金）----
  let bgR, bgG, bgB;
  if (phase === 'collapse') { bgR = 18; bgG = 8; bgB = 28; }
  else if (phase === 'purify') {
    const t = (ef - COLLAPSE_END) / (PURIFY_END - COLLAPSE_END);
    bgR = Math.round(18 + (70 - 18) * t);
    bgG = Math.round(8 + (50 - 8) * t);
    bgB = Math.round(28 + (20 - 28) * t);
  } else { bgR = 70; bgG = 50; bgB = 20; }
  ctx.fillStyle = `rgba(${bgR}, ${bgG}, ${bgB}, ${0.92 * fadeAlpha})`;
  ctx.fillRect(0, 0, W, H);

  // 本地：演出覆盖层（collapse/purify 专用；函数声明提升，可前置调用）
  function drawCine(big, sub, color, alpha) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = Math.round(20 * UI_SCALE);
    ctx.font = `bold ${Math.round(72 * UI_SCALE)}px ${TYPO.fontFamily}`;
    ctx.fillText(big, W / 2, H * 0.40);
    ctx.shadowBlur = 0;
    ctx.fillStyle = COL.textDim;
    ctx.font = `${FS.body()}px ${TYPO.fontFamily}`;
    ctx.fillText(sub, W / 2, H * 0.40 + Math.round(60 * UI_SCALE));
    ctx.globalAlpha = 1;
    ctx.textBaseline = 'alphabetic';
  }

  // ---- collapse / purify：仅演出覆盖层，不画结算面板 ----
  if (phase === 'collapse') {
    drawCine(t('ui.ending.collapse'), t('ui.ending.capsid'), '#FF6B6B', fadeAlpha);
    mouseClicked = false;
    return;
  }
  if (phase === 'purify') {
    drawCine(t('ui.ending.purify'), t('ui.ending.zero'), '#7CFC9B', 1);
    // 病毒载量条归零动画（纯演出：viralLoad 已在 startEnding 清零）
    const pt = (ef - COLLAPSE_END) / (PURIFY_END - COLLAPSE_END);
    const barW = Math.round(600 * UI_SCALE);
    const barX = W / 2 - barW / 2;
    const barY = Math.round(H * 0.55);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(barX, barY, barW, Math.round(14 * UI_SCALE));
    ctx.fillStyle = '#7CFC9B';
    ctx.fillRect(barX, barY, barW * (1 - pt), Math.round(14 * UI_SCALE));
    mouseClicked = false;
    return;
  }

  // ---- cast / project / result：结算面板（复用 victory 排版，换点题文案）----

  // 分数计数动画
  if (displayScore < glucose) {
    displayScore = Math.min(glucose, displayScore + Math.max(1, Math.ceil(glucose / 48)));
  }
  // v494: 实验耗时用 endingStartFrame（进入 ending 时定格的 gameTime 快照）
  // 绝不用 live gameTime（ending 状态下 advanceClock 仍在递增 gameTime，会导致时间继续走）
  const finalSeconds = Math.floor(endingStartFrame / 60);
  const finalMinutes = Math.floor(finalSeconds / 60);
  const finalSec = Math.min(59, finalSeconds % 60);  // 钳制防溢出
  const timeStr = `${finalMinutes}${t('ui.time.min')}${finalSec}${t('ui.time.sec')}`;

  // === 第一层：主导分数（视觉锚点）===
  const scoreFontSize = FS.score();
  const scoreY = 150;
  ctx.fillStyle = '#7CFC9B';
  ctx.shadowColor = '#7CFC9B';
  ctx.shadowBlur = Math.round(20 * UI_SCALE);
  ctx.font = `bold ${scoreFontSize}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${displayScore}`, W / 2, scoreY);
  ctx.shadowBlur = 0;

  ctx.fillStyle = COL.textDim;
  ctx.font = `${FS.body()}px ${TYPO.fontFamily}`;
  ctx.fillText(t('ui.hud.fluorescence'), W / 2, scoreY + Math.round(36 * UI_SCALE * 1.12));

  // === 第二层：结局标题 ===
  const titleY = scoreY + Math.round(120 * UI_SCALE * 1.12);
  ctx.fillStyle = '#7CFC9B';
  ctx.shadowColor = '#7CFC9B';
  ctx.shadowBlur = Math.round(16 * UI_SCALE);
  ctx.font = `bold ${TYPO.size.h1()}px ${TYPO.fontFamily}`;
  ctx.fillText(t('ui.ending.pipeline'), W / 2, titleY);
  ctx.shadowBlur = 0;

  const expTitle = t('ui.victory.exp_title');
  const expTitleY = titleY + Math.round(36 * UI_SCALE * 1.12);
  ctx.fillStyle = COL.textDim;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  // v486: 单行自适应，绝不换行（超出可用宽度则等比缩字号）
  const expAvail = W - Math.round(40 * UI_SCALE);
  let expSize = FS.body();
  ctx.font = `${expSize}px ${TYPO.fontFamily}`;
  if (ctx.measureText(expTitle).width > expAvail) {
    expSize = Math.max(16, Math.floor(expSize * expAvail / ctx.measureText(expTitle).width));
    ctx.font = `${expSize}px ${TYPO.fontFamily}`;
  }
  ctx.fillText(expTitle, W / 2, expTitleY);

  // === 第三层：统计三列 ===
  const statsY = titleY + Math.round(90 * UI_SCALE * 1.12);
  const colW = Math.round(180 * UI_SCALE);
  const stats = [
    { label: t('ui.gameover.stat_time'), value: timeStr },
    { label: t('ui.gameover.stat_bind'), value: killCount },
    { label: t('ui.detail.phase'), value: getPhaseName(waveNumber) },
  ];
  const totalColsW = 3 * colW;
  const statsStartX = W / 2 - totalColsW / 2;
  stats.forEach((s, i) => {
    const cx = statsStartX + i * colW + colW / 2;
    ctx.fillStyle = COL.textDim;
    ctx.font = `${FS.small()}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.fillText(s.label, cx, statsY);
    ctx.fillStyle = COL.text;
    ctx.font = `bold ${FS.statValue()}px ${TYPO.fontFamily}`;
    ctx.fillText(String(s.value), cx, statsY + Math.round(28 * UI_SCALE * 1.12));
  });

  // 分隔线
  const sepY = statsY + Math.round(70 * UI_SCALE * 1.12);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(Math.round(80 * UI_SCALE * 1.12), sepY);
  ctx.lineTo(W - Math.round(80 * UI_SCALE * 1.12), sepY);
  ctx.stroke();

  // === 第四层：全宽总结面板（v491: 删除 EchoYeast 立绘节省空间，确保按钮可点击）===
  const endingLines = [
    t('ui.ending.line0'),
    t('ui.ending.line1'),
    t('ui.ending.line2'),
    t('ui.ending.line3'),
    t('ui.ending.line4'),
    t('ui.ending.line5'),
  ];
  // cast：逐段显示前 showCount 条（每段 1 条）；project/result：显示全部 6 条（含项目一句话）
  const showCount = (phase === 'cast') ? (curSeg + 1) : 6;

  // v493: 最终胜利提示（击败终末 Boss 后的结算文案，区别于 W19→W20 前的引导对话）
  const victoryHint = '🎉 恭喜！甲流病毒·终末株已被成功中和！';

  // 总结面板（全宽暗卡底，直接跟在分隔线下方）
  const panelX = Math.round(40 * UI_SCALE);
  const panelW = W - panelX * 2;
  const panelY = sepY + Math.round(20 * UI_SCALE * 1.12);
  const panelPad = Math.round(20 * UI_SCALE);
  const bodyX = panelX + panelPad;
  const bodyMaxW = panelW - panelPad * 2;
  const bodySize = FS.body();
  const bodyLH = Math.round(28 * UI_SCALE * 1.12);
  ctx.fillStyle = COL.text;
  ctx.font = `${bodySize}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  // 先按可见条数预算换行（含胜利提示行），确定面板高度后绘底卡，再绘正文
  const visibleLines = [];
  // v493: 首行添加最终胜利提示
  visibleLines.push(victoryHint);
  for (let i = 0; i < showCount && i < endingLines.length; i++) {
    const wl = wrapText(ctx, endingLines[i], bodyMaxW);
    for (const ln of wl) visibleLines.push(ln);
  }
  const panelH = visibleLines.length * bodyLH + Math.round(40 * UI_SCALE);
  drawNarrPanel(panelX, panelY, panelW, panelH);
  let bodyY = panelY + Math.round(20 * UI_SCALE);
  // v493: 胜利提示用庆祝色
  ctx.fillStyle = '#7CFC9B';  // 绿色胜利
  ctx.font = `bold ${bodySize}px ${TYPO.fontFamily}`;
  ctx.fillText(visibleLines[0], bodyX, bodyY);
  bodyY += bodyLH;
  // 其余正文恢复常规色
  ctx.fillStyle = COL.text;
  ctx.font = `${bodySize}px ${TYPO.fontFamily}`;
  for (let i = 1; i < visibleLines.length; i++) {
    ctx.fillText(visibleLines[i], bodyX, bodyY);
    bodyY += bodyLH;
  }
  const panelBottom = panelY + panelH;

  // === 第五层：按钮（重玩 / 返回主菜单）— 仅 result 阶段可交互 ===
  if (phase === 'result') {
    const btnW = Math.round(220 * UI_SCALE);
    const btnH = Math.round(50 * UI_SCALE);
    const btnGap = 30;
    const actualBtnY = panelBottom + Math.round(24 * UI_SCALE);
    drawButton(W / 2 - btnW - btnGap / 2, actualBtnY, btnW, btnH, t('ui.ending.replay'), COL.accent, 'btn-ending-replay');
    drawButton(W / 2 + btnGap / 2, actualBtnY, btnW, btnH, t('ui.ending.home'), 'rgba(255,255,255,0.2)', 'btn-ending-home');
    registerButton('btn-ending-replay', W / 2 - btnW - btnGap / 2, actualBtnY, btnW, btnH, 'ending_replay'); // v489 A2：动态布局按钮登记（命中仍由 endingReplayBtn/endingHomeBtn 全局矩形处理）
    registerButton('btn-ending-home', W / 2 + btnGap / 2, actualBtnY, btnW, btnH, 'ending_home');
    endingReplayBtn = { x: W / 2 - btnW - btnGap / 2, y: actualBtnY, w: btnW, h: btnH };
    endingHomeBtn = { x: W / 2 + btnGap / 2, y: actualBtnY, w: btnW, h: btnH };

    if (mouseClicked) {
      if (mouseY >= actualBtnY && mouseY <= actualBtnY + btnH) {
        if (mouseX >= endingReplayBtn.x && mouseX <= endingReplayBtn.x + endingReplayBtn.w) {
          AudioEngine.stopBGM(); // §4.3：重玩须停 BGM，避免振荡器泄漏
          if (typeof echoIntroShown !== 'undefined') echoIntroShown = false; // 通关后「再来一局」也重播 ECHO 开场对话
          initGame();
          AudioEngine.ensureContext();
          if (gameState !== 'dialogue') setGameState('playing');
        } else if (mouseX >= endingHomeBtn.x && mouseX <= endingHomeBtn.x + endingHomeBtn.w) {
          AudioEngine.stopBGM(); // §4.3：返回主菜单须停 BGM
          setGameState('start');
        }
      }
      mouseClicked = false;
    }

  }
}

// v463: 胜利后进入无尽模式（Boss 走 ENDLESS_BOSS_CYCLE 6 循环，H1N2/H5N6 入池）
function continueEndless() {
  endlessMode = true;
  pendingEndingAfterReward = false; // 防止 W20 结局标记泄漏到无尽模式
  setGameState('playing');
  isPaused = false;
  geneSelectionActive = false;
  boss = null; bossSecondary = null; bossSpores = []; bossSecondarySpores = []; bossPhase = false;
  activeBossSpores = []; bossEnrage = false;
  viralLoad = 0;
  player.invincible = true; player.invincibleTimer = Math.round(2 * 60);
  viruses = [];
  capsidDebris = [];
  waveNumber = 21;
  waveTimer = 0; waveElapsed = 0; waveKillCount = 0;
  setupNextWave();
  breatherPhase = true; breatherTimer = 100; breatherDuration = 100;
  freezeTimer = 100;
  AudioEngine.ensureContext();
}

// v482: 结算遥测精简为「传感器报告 + 平衡校准 + 选取率」，移除无数据的 Boss 战报黑盒
function renderBossReworkTelemetry(startY) {
  if (!ctx) return startY;
  const cardW = Math.round(460 * UI_SCALE);
  const cardX = W / 2 - cardW / 2;
  const pad = Math.round(14 * UI_SCALE);
  const rowH = Math.round(26 * UI_SCALE);
  const headerH = Math.round(28 * UI_SCALE);
  const bottomW = Math.round(40 * UI_SCALE);
  let y = startY;

  // §6.3 方案A：荧光信号 AU 作"你的传感器报告"主视觉置顶强调（Expression 支柱落点）
  const auValue = Math.round(peakViralLoad);
  ctx.textAlign = 'left';
  ctx.fillStyle = COL.accent;
  ctx.font = `bold ${Math.round(22 * UI_SCALE)}px ${TYPO.fontFamily}`;
  ctx.fillText(t('ui.telemetry.report_title'), cardX + pad, y + Math.round(24 * UI_SCALE));
  ctx.fillStyle = COL.text;
  ctx.font = `bold ${Math.round(34 * UI_SCALE)}px ${TYPO.fontFamily}`;
  ctx.fillText(`${t('ui.telemetry.au')} ${auValue}`, cardX + pad, y + Math.round(62 * UI_SCALE));
  y += Math.round(84 * UI_SCALE);

  // v482: 自动装配的最终模块（W20 不再弹无意义选择面板，直接随机应用一项 P4 奖励）
  if (finaleRewardId) {
    const finH = headerH + Math.round(8 * UI_SCALE) + rowH;
    ctx.fillStyle = COL.cardBg;
    ctx.strokeStyle = COL.cardBorder;
    ctx.lineWidth = COL.cardBorderWidth();
    ctx.beginPath();
    ctx.roundRect(cardX, y, cardW, finH, Math.round(10 * UI_SCALE));
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = COL.textDim;
    ctx.font = `bold ${TYPO.size.statValue()}px ${TYPO.fontFamily}`;
    ctx.textAlign = 'left';
    ctx.fillText(t('ui.telemetry.final_module') || '最终模块', cardX + pad, y + Math.round(20 * UI_SCALE));
    ctx.fillStyle = COL.accentBright;
    ctx.font = `${TYPO.size.small()}px ${TYPO.fontFamily}`;
    ctx.fillText(finaleRewardName + ' — ' + finaleRewardDesc, cardX + pad, y + headerH + Math.round(14 * UI_SCALE));
    y += finH + Math.round(14 * UI_SCALE);
  }

  // ---- 区块一：平衡校准 ----
  const calItems = [
    [t('ui.telemetry.cal_signal_cap'), Math.round(getViralLoadMax())],
    [t('ui.telemetry.cal_peak_signal'), Math.round(peakViralLoad)],
    [t('ui.telemetry.cal_boss'), bossesKilled],
    [t('ui.telemetry.cal_stage'), stageRewardTakenCount],
  ];
  const calH = headerH + Math.round(8 * UI_SCALE) + calItems.length * rowH;
  ctx.fillStyle = COL.cardBg;
  ctx.strokeStyle = COL.cardBorder;
  ctx.lineWidth = COL.cardBorderWidth();
  ctx.beginPath();
  ctx.roundRect(cardX, y, cardW, calH, Math.round(10 * UI_SCALE));
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = COL.textDim;
  ctx.font = `bold ${TYPO.size.statValue()}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'left';
  ctx.fillText(t('ui.telemetry.balance'), cardX + pad, y + Math.round(20 * UI_SCALE));
  let cy = y + headerH + Math.round(6 * UI_SCALE);
  for (const it of calItems) {
    ctx.fillStyle = COL.textDim;
    ctx.font = TYPO.size.small() + 'px ' + TYPO.fontFamily;
    ctx.fillText(it[0], cardX + pad, cy + 12);
    ctx.fillStyle = COL.text;
    ctx.font = `bold ${TYPO.size.statValue()}px ${TYPO.fontFamily}`;
    ctx.fillText(String(it[1]), cardX + cardW - pad - bottomW, cy + 12);
    cy += rowH;
  }
  y += calH + Math.round(14 * UI_SCALE);

  // ---- 区块三：选取率 / 装备触发 ----
  const geneIds = Object.keys(geneAcquireCount);
  const equipIds = Object.keys(equipUsedCount);
  const pickCount = geneIds.length + equipIds.length;
  const pickH = headerH + Math.round(8 * UI_SCALE) + Math.max(1, pickCount) * rowH;
  ctx.fillStyle = COL.cardBg;
  ctx.strokeStyle = COL.cardBorder;
  ctx.lineWidth = COL.cardBorderWidth();
  ctx.beginPath();
  ctx.roundRect(cardX, y, cardW, pickH, Math.round(10 * UI_SCALE));
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = COL.textDim;
  ctx.font = `bold ${TYPO.size.statValue()}px ${TYPO.fontFamily}`;
  ctx.textAlign = 'left';
  ctx.fillText(t('ui.telemetry.pick_rate'), cardX + pad, y + Math.round(20 * UI_SCALE));
  let py = y + headerH + Math.round(6 * UI_SCALE);
  if (pickCount === 0) {
    ctx.fillStyle = COL.textDim;
    ctx.font = FS.body() + 'px ' + TYPO.fontFamily;
    ctx.fillText(t('ui.telemetry.no_pick'), cardX + pad, py + 12);
    py += rowH;
  } else {
    for (const g of geneIds) {
      ctx.fillStyle = COL.text;
      ctx.font = TYPO.size.small() + 'px ' + TYPO.fontFamily;
      ctx.fillText(`${t('ui.telemetry.gene')}${g} ×${geneAcquireCount[g]}`, cardX + pad, py + 12);
      py += rowH;
    }
    for (const e of equipIds) {
      ctx.fillStyle = COL.text;
      ctx.font = TYPO.size.small() + 'px ' + TYPO.fontFamily;
      ctx.fillText(`${t('ui.telemetry.equip')}${e} ×${equipUsedCount[e]}`, cardX + pad, py + 12);
      py += rowH;
    }
  }
  y += pickH + Math.round(14 * UI_SCALE);
  return y;
}


// P0 重构：固定步长主循环所需的累加器与时钟（见 REFACTOR_PLAN §2.2）
var SIM_HZ = 60;            // 固定逻辑步频
var MAX_FRAME_DT = 0.25;    // 切后台/长卡顿保护（秒）
var loopLastTs = 0;         // 上一帧时间戳（performance.now）
var loopAccumulator = 0;    // 固定步长累加器
var loadingProgress = 0;    // 启动预加载进度 0~1

// P0 重构：启动加载屏（矢量绘制，无需任何 PNG，避免首屏缺图闪烁）
function renderLoadingScreen() {
  ctx.fillStyle = '#1A1520';
  ctx.fillRect(0, 0, W, H);
  const cx = W / 2, cy = H / 2;
  ctx.fillStyle = '#ffd54f';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold ' + Math.round(64 * UI_SCALE) + 'px ' + (typeof TYPO !== 'undefined' ? TYPO.fontFamily : 'sans-serif');
  ctx.fillText('酵母卫士', cx, cy - Math.round(80 * UI_SCALE));
  ctx.fillStyle = '#cfc6d8';
  ctx.font = 'bold ' + Math.round(28 * UI_SCALE) + 'px ' + (typeof TYPO !== 'undefined' ? TYPO.fontFamily : 'sans-serif');
  ctx.fillText('资源加载中… ' + Math.round(loadingProgress * 100) + '%', cx, cy - Math.round(20 * UI_SCALE));
  const bw = Math.round(520 * UI_SCALE), bh = Math.round(24 * UI_SCALE);
  const bx = cx - bw / 2, by = cy + Math.round(30 * UI_SCALE);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(bx, by, bw, bh);
  ctx.fillStyle = '#ffd54f';
  ctx.fillRect(bx, by, bw * Math.max(0, Math.min(1, loadingProgress)), bh);
}

function gameLoop() {
  // === P0 固定步长：以真实时间驱动逻辑步，与刷新率/掉帧无关 ===
  const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  let frameDt;
  if (loopLastTs === 0) frameDt = 1 / SIM_HZ;
  else {
    frameDt = (now - loopLastTs) / 1000;
    if (frameDt > MAX_FRAME_DT) frameDt = MAX_FRAME_DT;
    if (frameDt < 0) frameDt = 0;
  }
  loopLastTs = now;

  // 检测状态切换，重置点击状态防止跨状态泄漏；切换时清空步长累加器
  if (gameState !== prevGameState) {
    mouseClicked = false;
    loopAccumulator = 0;
    prevGameState = gameState;
  }
  // 非 playing 态的帧时钟按真实时间匀速推进（与刷新率无关）
  const advanceClock = function () {
    loopAccumulator += frameDt * SIM_HZ;
    let s = 0;
    while (loopAccumulator >= 1.0 && s < 20) { gameTime++; loopAccumulator -= 1.0; s++; }
  };
  // v473：锁定受体反馈提示计时（按帧递减，≈1.5s @60fps）
  if (receptorLockToast > 0) receptorLockToast--;
  // ==== P3: 仅在 UI_SCALE 或画布尺寸变化时清除 TextCache ====
  if (gameState === 'start' && (UI_SCALE !== lastUI_SCALE || W !== lastCanvasW || H !== lastCanvasH)) {
    TextCache.clear();
    lastUI_SCALE = UI_SCALE;
    lastCanvasW = W;
    lastCanvasH = H;
  }
  
  // v460: 面板过渡动画目标值更新
  panelTransition.pause.targetAlpha = (isPaused && gameState === 'playing') ? 1 : 0;

  // v460: 每帧插值更新面板过渡 alpha 与 scale
  for (var ptKey in panelTransition) {
    var pt = panelTransition[ptKey];
    pt.alpha += (pt.targetAlpha - pt.alpha) * TRANSITION_SPEED;
    if (Math.abs(pt.targetAlpha - pt.alpha) < 0.005) pt.alpha = pt.targetAlpha;
    pt.scale = 0.94 + pt.alpha * 0.06; // 从 0.94 缩放至 1.0
  }

  // 渲染：逻辑坐标 1080×1980 → 物理像素 1080×1980
  // v463.ENG: 防冻屏——rAF 回调外层 try/catch。任何单帧异常都被捕获并继续调度下一帧，
  // 不再因未捕获异常中断 requestAnimationFrame 导致游戏冻屏（根因修复见 boss.js / constants.js）。
  ctx.save();
  try {
    ctx.scale(SCALE, SCALE);

    if (gameState === 'loading') {
      renderLoadingScreen();
    } else if (gameState === 'start') {
      renderStartScreen();
    } else if (gameState === 'playing') {
      updateGeneSelection();
      // v451: Per-frame UI timers (not affected by gameSpeed)
      updateWaveTransition();
      updateAchievementPopup();
      if (!isPaused) {
        // v465: 波次切换（喘息阶段）不再冻结游戏逻辑 —— 仅显示横幅，update/collision 照常运行
        updateBreather();
        // P0 固定步长：按真实时间累加逻辑步，gameSpeed 仅放大每秒步数，与刷新率无关
        loopAccumulator += frameDt * SIM_HZ * gameSpeed;
        let steps = 0;
        while (loopAccumulator >= 1.0 && steps < 20) {
          update();
          if (gameState !== 'playing') { loopAccumulator = 0; break; }
          if (!frameSkipCollision) collision();
          if (gameState !== 'playing') { loopAccumulator = 0; break; }
          gameTime++;
          worldTime += gameSpeed;
          loopAccumulator -= 1.0;
          steps++;
          if (isPaused || geneSelectionActive) { loopAccumulator = 0; break; }
        }
        if (loopAccumulator > 20.0) loopAccumulator = 0; // 防螺旋死亡
      }
      render();
      if (isPaused && !geneSelectionActive) {
        drawPauseMenu();
      }
      drawAchievementPopup();
    } else if (gameState === 'gameover') {
      advanceClock();
      renderGameOver();
    } else if (gameState === 'victory') {
      advanceClock();
      renderVictory();
    } else if (gameState === 'ending') {
      // pace-boss-ending v1.1 §4.2：冻结战斗模拟，仅推进结局演出时钟 + 渲染结算屏（不卡死）
      // v482: 结局期间完全冻结 worldTime（实验耗时在最终敌人死亡时即定格）。
      // 演出帧计数已改用 gameTime - endingStartFrame（见 stage-reward.js startEnding）。
      advanceClock();       // 兼容 gameTime 驱动的动画相位
      renderEnding();
    } else if (gameState === 'dialogue') {
      renderDialogue();
    } else if (gameState === 'stage_reward') {
      drawStageRewardPanel();
    }

    if (!(isPaused && gameState === 'playing') && panelTransition.pause.alpha > 0.001) {
      drawPauseMenu();
    }
  } catch (e) {
    // 保底：记录异常但保持渲染循环运行，避免冻屏
    if (typeof console !== 'undefined' && console.error) console.error('[gameLoop] recovered from error (loop continues):', e);
  } finally {
    ctx.restore();
  }
  requestAnimationFrame(gameLoop);
}

// ---- 鼠标位置 ----
canvas.addEventListener('mousemove', (e) => {
  // iGEM Perf: Early exit — skip coordinate transformation when game is idle
  if (gameState !== 'playing' && gameState !== 'start' && gameState !== 'stage_reward' && gameState !== 'ending') return;
  const pos = canvasToGame(e.clientX, e.clientY);
  mouseX = pos.x;
  mouseY = pos.y;
});

canvas.addEventListener('click', (e) => {
  const pos = canvasToGame(e.clientX, e.clientY);
  mouseX = pos.x;
  mouseY = pos.y;
  if (isPaused) {
    handlePauseClick(mouseX, mouseY);
    return;
  }
  // ENG-NARR-001: 叙事硬暂停态由 pointerdown 接管，click 不再置 mouseClicked，避免幽灵点击
  if (gameState === 'dialogue') return;
  mouseClicked = true;
});

canvas.addEventListener('wheel', (e) => {
}, { passive: false });

// ---- 拖拽输入 (鼠标 + 触控统一) ----
canvas.addEventListener('pointerdown', (e) => {
  const pos = canvasToGame(e.clientX, e.clientY);

  // ENG-NARR-001: 叙事硬暂停态优先接管指针（对话推进/选项）
  if (gameState === 'dialogue') { handleDialoguePointerDown(pos.x, pos.y); return; }
  if (gameState === 'stage_reward') { handleStageRewardPointerDown(pos.x, pos.y); return; }

  if (geneSelectionActive) {
    if (handleGeneClick(pos.x, pos.y)) return;
  }

  // 静音按钮（开局界面）—— 命中检测走 hitTestReg（rect 与绘制共用 UI_BUTTONS）
  if (gameState === 'start' && hitTestReg(pos.x, pos.y, 'btn-mute')) {
    AudioEngine.toggle();
    return;
  }

  // 游戏速度滑块检测（开局界面）—— 与 drawGameSpeedSlider 完全一致
  const gsSliderX = W / 2 - Math.round(100 * UI_SCALE);
  const gsSliderY = H * 0.58 + Math.round(120 * UI_SCALE); // v451: 与 draw 端 120*UI_SCALE 对齐（原来 100，导致点拖把处未命中）
  const gsSliderW = Math.round(200 * UI_SCALE);
  const gsSliderH = Math.round(14 * UI_SCALE);
  if (gameState === 'start' &&
      pos.x >= gsSliderX - 10 && pos.x <= gsSliderX + gsSliderW + 10 &&
      pos.y >= gsSliderY - 14 && pos.y <= gsSliderY + gsSliderH + 14) {
    gameSpeedDragging = true;
    updateGameSpeedForStart(pos.x);
    canvas.setPointerCapture(e.pointerId);
    return;
  }

  // 暂停按钮检测（HUD右上角）—— 命中检测走 hitTestReg
  if (gameState === 'playing' && !geneSelectionActive && hitTestReg(pos.x, pos.y, 'btn-hud-pause')) {
    togglePause();
    return;
  }

  // v472: 开局引导卡「点屏跳过」（§5.1）— 任意点击先消卡，再正常处理后续交互
  if (typeof receptorOnboardTimer !== 'undefined' && receptorOnboardTimer > 0) {
    receptorOnboardTimer = 0;
    return;
  }
  // v2 §4.2：W11 解锁卡同样支持点屏跳过
  if (typeof receptorUnlockTimer !== 'undefined' && receptorUnlockTimer > 0) {
    receptorUnlockTimer = 0;
    return;
  }
  // v472 §6.4：精英入场横幅同样支持点屏跳过
  if (typeof receptorEliteTimer !== 'undefined' && receptorEliteTimer > 0) {
    receptorEliteTimer = 0;
    return;
  }

  // R2 核心动词：识别受体切换（点选受体格；命中后提前 return，避免与拖拽/按钮冲突）
  if (gameState === 'playing' && typeof getReceptorIndicatorRects !== 'undefined'
      && typeof RECEPTOR_DEFS !== 'undefined' && typeof activeReceptor !== 'undefined') {
    const _rects = getReceptorIndicatorRects();
    for (let _i = 0; _i < _rects.length; _i++) {
      const _r = _rects[_i];
      if (pos.x >= _r.x && pos.x <= _r.x + _r.w && pos.y >= _r.y && pos.y <= _r.y + _r.h) {
        // v473：点击锁定受体也给反馈（不切 activeReceptor）
        if (typeof receptorUnlocked !== 'undefined' && !receptorUnlocked[RECEPTOR_DEFS[_i].id]) triggerReceptorLockFeedback(RECEPTOR_DEFS[_i].id, '');
        // v2 §8.3：locked 受体不响应点击（不切 activeReceptor）
        if (typeof receptorUnlocked !== 'undefined' && !receptorUnlocked[RECEPTOR_DEFS[_i].id]) return;
        activeReceptor = RECEPTOR_DEFS[_i].id;
        return;
      }
    }
  }

  // 代谢超频按钮检测（优先）—— 命中检测走 hitTestReg（rect 由 getFermentButtonRect 登记）
  if (gameState === 'playing' && hitTestReg(pos.x, pos.y, 'btn-dcz-ferment')) {
    triggerFermentation();
    return;
  }

  // 暂停菜单中不启动拖拽，让 click 事件正常触发 handlePauseClick
  if (isPaused && gameState === 'playing') {
    mouseX = pos.x;
    mouseY = pos.y;
    mouseClicked = true;
    return;
  }

  // 玩家区域及下方 → 启动拖拽
  if (gameState === 'playing' && pos.y >= LAYOUT.touchDragMinY) {
    isDragging = true;
    prevTouchX = pos.x;
    canvas.setPointerCapture(e.pointerId);
  } else {
    mouseX = pos.x;
    mouseY = pos.y;
    mouseClicked = true;
  }
});

canvas.addEventListener('pointermove', (e) => {
  const pos = canvasToGame(e.clientX, e.clientY);

  if (gameSpeedDragging) {
    updateGameSpeedForStart(pos.x);
  } else if (isDragging) {
    let deltaX = pos.x - prevTouchX;
    // v460/v481: 负荷感知 — 信号累积 60%-80% 真实上限时移速降低 10%（按真实上限算）
    const _vlMax2 = (typeof getViralLoadMax === 'function') ? getViralLoadMax() : 100;
    const _vlR = viralLoad / _vlMax2;
    if (_vlR > 0.6 && _vlR <= 0.8) {
      deltaX *= 0.9;
    }
    let newX = player.x + deltaX;
    newX = Math.max(0, Math.min(W - player.w, newX));
    player.x = newX;
    prevTouchX = pos.x;
  } else {
    mouseX = pos.x;
    mouseY = pos.y;
  }
});

canvas.addEventListener('pointerup', (e) => {
  if (gameSpeedDragging) {
    gameSpeedDragging = false;
    canvas.releasePointerCapture(e.pointerId);
  } else if (isDragging) {
    isDragging = false;
    canvas.releasePointerCapture(e.pointerId);
  }
});

canvas.addEventListener('pointercancel', (e) => {
  if (gameSpeedDragging) {
    gameSpeedDragging = false;
  }
  if (isDragging) {
    isDragging = false;
    canvas.releasePointerCapture(e.pointerId);
  }
});

// v473 (eng-lead)：锁定受体被点击/按数字键时触发「已锁定」视觉+音效反馈。
// 不切换 activeReceptor —— 仅提升可用性感知（原行为对锁定键静默无响应，玩家误以为切换失效）。
function triggerReceptorLockFeedback(id, key) {
  receptorLockFeedbackCount++;
  receptorLockToast = 90; // ≈1.5s @60fps
  if (key) receptorLockLastKey = key;
  if (id) receptorLockLastId = id;
  try { if (typeof AudioEngine !== 'undefined' && AudioEngine.playReceptorLock) AudioEngine.playReceptorLock(); } catch (e) {}
}

// ---- 键盘输入 ----
window.addEventListener('keydown', (e) => {
  // v450: 喘息阶段空格键跳过
  if (breatherPhase && e.key === ' ') {
    e.preventDefault();
    skipBreather();
    return;
  }
  if (geneSelectionActive) {
    if (e.key === '1') { selectGene(0); return; }
    if (e.key === '2') { selectGene(1); return; }
    if (e.key === '3') { selectGene(2); return; }
    if (e.key === '4') { selectGene(3); return; }
    return;
  }
  if (gameState === 'stage_reward') {
    if (e.key === '1') { selectStageReward(0); return; }
    if (e.key === '2') { selectStageReward(1); return; }
    if (e.key === '3') { selectStageReward(2); return; }
    if (e.key === '4') { selectStageReward(3); return; }
    return;
  }
  // R2 核心动词：playing 态用 1-4 切换激活受体（顺序与 RECEPTOR_DEFS 一致：HA/ENV/NK/PIC）
  if (gameState === 'playing' && typeof RECEPTOR_DEFS !== 'undefined' && typeof activeReceptor !== 'undefined') {
    const _ridx = { '1': 0, '2': 1, '3': 2, '4': 3 }[e.key];
    if (_ridx !== undefined && _ridx < RECEPTOR_DEFS.length) {
      // v473：数字键命中锁定受体 → 「已锁定」反馈（不切 activeReceptor）
      if (typeof receptorUnlocked !== 'undefined' && !receptorUnlocked[RECEPTOR_DEFS[_ridx].id]) triggerReceptorLockFeedback(RECEPTOR_DEFS[_ridx].id, e.key);
      // v2 §8.4：locked 受体不响应数字键（不切 activeReceptor、不拦截默认行为）
      if (typeof receptorUnlocked !== 'undefined' && !receptorUnlocked[RECEPTOR_DEFS[_ridx].id]) return;
      activeReceptor = RECEPTOR_DEFS[_ridx].id;
      e.preventDefault();
      return;
    }
  }
  // v490: 开发者模式密码输入（仅在首页且面板展开、密码框聚焦时捕获键盘，避免泄露到游戏按键）
  if (gameState === 'start' && devPanelOpen && devPasswordFocused) {
    if (e.key === 'Enter') { devTryUnlock(); e.preventDefault(); return; }
    if (e.key === 'Backspace') { devPasswordInput = devPasswordInput.slice(0, -1); e.preventDefault(); return; }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (devPasswordInput.length < 16) { devPasswordInput += e.key; e.preventDefault(); return; }
    }
  }

  keys[e.key] = true;
  if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
    e.preventDefault();
    togglePause();
    return;
  }
  if (e.key === ' ') {
    e.preventDefault();
    triggerFermentation();
    return;
  }
  if (['ArrowLeft', 'ArrowRight', 'a', 'A', 'd', 'D'].includes(e.key)) {
    e.preventDefault();
  }
});
window.addEventListener('keyup', (e) => { keys[e.key] = false; });

// P0 重构：启动引导——先异步预加载精灵（带 decode），完成后再进入 'start'
function bootstrap() {
  loopLastTs = 0;
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    // 纯 Node 无头 harness：跳过预加载，直接就绪
    spritePixelPreloaded = true;
    if (gameState === 'loading') setGameState('start');
    gameLoop();
    return;
  }
  preloadSpritesAsync(function (p) { loadingProgress = p; }).then(function () {
    spritePixelPreloaded = true;
    if (gameState === 'loading') setGameState('start');
  }).catch(function () {
    spritePixelPreloaded = true;
    if (gameState === 'loading') setGameState('start');
  });
  gameLoop();
}
bootstrap();
