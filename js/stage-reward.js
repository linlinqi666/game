// ============================================================
// stage-reward.js — 阶段奖励系统（Epic B · B2-B7）
// 每阶段末（清完 W5/W10/W15/W20）弹「四选一」纯被动常驻强化。
//
// 设计依据：design/gdd/content-optimization-plan.md §5
//   - 替代原装备掉落拾取系统；奖励常驻写入 stageRewardMods
//   - 4 阶段 × 4 项 = 16 个被动；保留 DCZ 为唯一主动大招
//   - 触发点：waveNumber ∈ {6,11,16,21}（清完 W5/W10/W15/W20 后）
//
// 本文件为经典 <script>，与 game.js / systems.js 等同处全局作用域。
// 纯 additive：定义全局变量与函数，不改动任何既有常量/数值。
// 坐标均为 1080×1980 逻辑像素（位置/卡片尺寸用逻辑值，字号/线宽/内边距 ×UI_SCALE）。
// ============================================================

// ===== 结局挂钩（pace-boss-ending v1.1 §4.2）=====
// 注：pendingEndingAfterReward 已在 constants.js:681 预声明（全局作用域，load 早于本文件）。
// 此处显式声明以明确本文件对该全局的依赖；W20 清场后 tryVictory 置 true，applyStageReward 消费后置 false。
var pendingEndingAfterReward = false;

// ===== 常驻强化倍率注册表（默认全 1 / false / 0）=====
// 消费点（B4）在 entities.js / systems.js / game.js 读取并乘入既有属性计算。
var stageRewardMods = {
  moveSpeedMul: 1,      // P1 运动纤毛：玩家移速
  atkMul: 1,            // P2 裂解弹头：孢子伤害
  fireRateMul: 1,       // P2 识别酶：孢子发射间隔（越小越快）
  rangeMul: 1,          // P3 信号放大：孢子射程
  accuracyMul: 1,       // P3 精准校准：弹道散射角缩放（<1 更准）
  gtRegenMul: 1,        // P1 营养储备：GTP 自然回复
  atpCapMul: 1,         // P1 营养储备：ATP 上限
  dcCooldownMul: 1,     // P4 代谢超频：DCZ 冷却（越小越短）
  dcDurationMul: 1,     // P4 代谢超频：DCZ 持续（越大越久）
  vlDecayMul: 1,        // P4 稳态缓冲：病毒载量自然衰减（越大越快）
  vlResistMul: 1,       // （备用）病毒载量累积抵抗
  invincibleFrameMod: 1,// P1 细胞壁：受击无敌帧（叠加难度系数相乘）
  geneLinkMul: 1,       // P4 协同表达：基因联动增益
  bossDmgMul: 1,        // P2 靶向富集：Boss/精英伤害
  splash: false,        // P2 广谱中和：孢子命中溅射 AoE
  pierce: 0,            // P3 穿透载玻片：孢子穿透目标数
  splitShot: false,     // P3 群体感应：孢子分裂为 2 道
  autoShield: false,    // P1 应激缓冲液：每 30s 自动护盾
  vlRegen: false,       // P4 自适应修复：每秒回复微量病毒载量缓冲
};

// ===== 运行态（全部新增全局，不触碰既有全局）=====
var stageRewardsTaken = [false, false, false, false]; // P1-P4 各 1（0-based）
var stageRewardSelected = 0;     // 当前选中卡索引（UI 高亮）
var stageRewardPhase = 0;        // 当前奖励阶段 1-4（UI）
var pendingStageRewardPhase = -1;// decideIntermission 设，finishDialogue 读（0-based 奖励阶段）
var stageRewardCardRects = [];   // 4 卡命中矩形（供指针事件复用）
var stageRewardShownTip = false; // B6：首次阶段奖励前 ECHO 引导只播一次
var autoShieldTimer = 1800;     // B4：应激缓冲液自动护盾计时（30s @60fps）
var stageRewardTakenCount = 0;    // B7：本局已领取阶段奖励数

// v482: W20 最终奖励不再让玩家做无意义选择（选完即结局），改为自动装配并记录，用于结算展示
var finaleRewardId = null;
var finaleRewardName = '';
var finaleRewardDesc = '';

// ===== 阶段名（与 getPhaseName 对齐）=====
var STAGE_REWARD_PHASE_NAMES = {
  1: t('system.phase.p1'),
  2: t('system.phase.p2'),
  3: t('system.phase.p3'),
  4: t('system.phase.p4'),
};

// ===== 16 个奖励定义（4 阶段 × 4 项）=====
// 每项：{ id, name, theme, icon, desc, apply }；apply 写入 stageRewardMods（B4 消费点在别处挂载）。
var STAGE_REWARD_DATA = {
  1: [
    { id: 'p1_move',    name: t('reward.p1_move.name'), theme: t('reward.p1_move.theme'), icon: '🦠', desc: t('reward.p1_move.desc'),                          apply: function () { stageRewardMods.moveSpeedMul = 1.2; } },
    { id: 'p1_wall',    name: t('reward.p1_wall.name'),   theme: t('reward.p1_move.theme'), icon: '🛡', desc: t('reward.p1_wall.desc'),                        apply: function () { stageRewardMods.invincibleFrameMod = 1.4; } },
    { id: 'p1_buffer',  name: t('reward.p1_buffer.name'),   theme: t('reward.p1_move.theme'), icon: '💧', desc: t('reward.p1_buffer.desc'),              apply: function () { stageRewardMods.autoShield = true; } },
    { id: 'p1_nutri',   name: t('reward.p1_nutri.name'),     theme: t('reward.p1_move.theme'), icon: '⚡', desc: t('reward.p1_nutri.desc'),          apply: function () { stageRewardMods.gtRegenMul = 1.25; stageRewardMods.atpCapMul = 1.2; } },
  ],
  2: [
    { id: 'p2_enzyme',  name: t('reward.p2_enzyme.name'),   theme: t('reward.p2_broad.theme'), icon: '🔍', desc: t('reward.p2_enzyme.desc'),                              apply: function () { stageRewardMods.fireRateMul = 1.25; } },
    { id: 'p2_lysis',   name: t('reward.p2_lysis.name'),     theme: t('reward.p2_broad.theme'), icon: '💥', desc: t('reward.p2_lysis.desc'),                          apply: function () { stageRewardMods.atkMul = 1.2; } },
    { id: 'p2_broad',   name: t('reward.p2_broad.name'),     theme: t('reward.p2_broad.theme'), icon: '🌐', desc: t('reward.p2_broad.desc'),                  apply: function () { stageRewardMods.splash = true; } },
    { id: 'p2_target',  name: t('reward.p2_target.name'),     theme: t('reward.p2_broad.theme'), icon: '🎯', desc: t('reward.p2_target.desc'),                     apply: function () { stageRewardMods.bossDmgMul = 1.3; } },
  ],
  3: [
    { id: 'p3_signal',  name: t('reward.p3_signal.name'), theme: t('reward.p3_pierce.theme'), icon: '📡', desc: t('reward.p3_signal.desc'),                          apply: function () { stageRewardMods.rangeMul = 1.3; } },
    { id: 'p3_precise', name: t('reward.p3_precise.name'),     theme: t('reward.p3_pierce.theme'), icon: '🎯', desc: t('reward.p3_precise.desc'),                          apply: function () { stageRewardMods.accuracyMul = 0.5; } },
    { id: 'p3_quorum',  name: t('reward.p3_quorum.name'),     theme: t('reward.p3_pierce.theme'), icon: '🔀', desc: t('reward.p3_quorum.desc'),                        apply: function () { stageRewardMods.splitShot = true; } },
    { id: 'p3_pierce',  name: t('reward.p3_pierce.name'),   theme: t('reward.p3_pierce.theme'), icon: '➰', desc: t('reward.p3_pierce.desc'),                       apply: function () { stageRewardMods.pierce = 1; } },
  ],
  4: [
    { id: 'p4_metabo',  name: t('reward.p4_metabo.name'), theme: t('reward.p4_metabo.theme'), icon: '🔥', desc: t('reward.p4_metabo.desc'),              apply: function () { stageRewardMods.dcCooldownMul = 0.7; stageRewardMods.dcDurationMul = 1.2; } },
    { id: 'p4_repair',  name: t('reward.p4_repair.name'),   theme: t('reward.p4_metabo.theme'), icon: '🔧', desc: t('reward.p4_repair.desc'),              apply: function () { stageRewardMods.vlRegen = true; } },
    { id: 'p4_synergy', name: t('reward.p4_synergy.name'),     theme: t('reward.p4_metabo.theme'), icon: '🔗', desc: t('reward.p4_synergy.desc'),                     apply: function () { stageRewardMods.geneLinkMul = 1.3; } },
    { id: 'p4_steady',  name: t('reward.p4_steady.name'),     theme: t('reward.p4_metabo.theme'), icon: '⚖', desc: t('reward.p4_steady.desc'),                  apply: function () { stageRewardMods.vlDecayMul = 1.25; } },
  ],
};

// ===== 状态机接口（由 narrative-director.js 调用）=====

// 打开阶段奖励面板（硬暂停：gameState 不在 'playing' 分支，主循环不 update）
function openStageReward(phase) { // phase: 奖励阶段 1-4
  stageRewardPhase = phase;
  stageRewardSelected = 0;
  setGameState('stage_reward');
  // B6：首次阶段奖励前解说（阶段过渡对话已先于本面板播放，这里补一条常驻提示）
  if (!stageRewardShownTip) {
    stageRewardShownTip = true;
    if (typeof showTutorialTip === 'function') {
      showTutorialTip(t('system.stage_reward.tip'));
    }
  }
}

// 应用某项奖励并关闭面板、开下一波（或进入结局）
function applyStageReward(phase, index) { // phase 1-4, index 0-3
  var arr = STAGE_REWARD_DATA[phase];
  if (!arr || !arr[index]) return;
  arr[index].apply();
  AudioEngine.playRewardSelect(); // §4.3 F4：阶段奖励选中确认音
  // v485 (手感·P2)：阶段奖励拾取提示 —— 玩家上方弹出「装配 + 奖励名 + 效果」，让局内成长可见。
  if (typeof player !== 'undefined' && player && typeof spawnFloatText === 'function') {
    const _px = player.x + player.w / 2;
    const _py = player.y - Math.round(60 * UI_SCALE);
    spawnFloatText(_px, _py, '装配 · ' + arr[index].name, '#FFD54F', { size: 18, life: 110, vy: -1.4, scale: 1.05 });
    if (arr[index].desc) {
      const _d = String(arr[index].desc).length > 14 ? String(arr[index].desc).substring(0, 14) : arr[index].desc;
      spawnFloatText(_px, _py + Math.round(20 * UI_SCALE), _d, '#FFF8E1', { size: 14, life: 110, vy: -1.0 });
    }
  }
  stageRewardsTaken[phase - 1] = true;
  stageRewardTakenCount++; // B7：遥测计数
  // pace-boss-ending v1.1 §4.2：若本次为 W20 清场触发的第 4 次奖励，领奖后进入结局；否则照旧开下一波。
  if (pendingEndingAfterReward) {
    pendingEndingAfterReward = false;
    startEnding();
  } else {
    resolveIntermission(); // 定义在 narrative-director.js
  }
}

// v482: W20 最终奖励自动装配（不再让玩家在结局前做无意义选择）
// 随机选一项 P4 奖励应用，并记录到 finaleReward* 供结算展示。
function autoApplyFinalStageReward() {
  var phase = 4;
  var arr = STAGE_REWARD_DATA[phase];
  if (!arr || !arr.length) return;
  var idx = Math.floor(Math.random() * arr.length);
  var reward = arr[idx];
  reward.apply();
  finaleRewardId = reward.id;
  finaleRewardName = reward.name || reward.id;
  finaleRewardDesc = reward.desc || '';
  stageRewardsTaken[phase - 1] = true;
  stageRewardTakenCount++;
  // v485 (手感·P2)：W20 自动装配也给出成长提示
  if (typeof player !== 'undefined' && player && typeof spawnFloatText === 'function') {
    const _px = player.x + player.w / 2;
    const _py = player.y - Math.round(60 * UI_SCALE);
    spawnFloatText(_px, _py, '最终装配 · ' + reward.name, '#FFD54F', { size: 18, life: 120, vy: -1.4, scale: 1.05 });
  }
  if (typeof AudioEngine !== 'undefined' && AudioEngine.playRewardSelect) {
    AudioEngine.playRewardSelect();
  }
}

// pace-boss-ending v1.1 §4.2：进入结局状态机（W20 清场 + 第 4 次阶段奖励已领取）
// 净化动画标记：清空残留威胁，置 ending 演出起点。主循环 'ending' 分支冻结战斗模拟（同 'victory'）。
function startEnding() {
  setGameState('ending');
  AudioEngine.startBGM('ending'); // §4.3：进结局即起 BGM 床（core.js AudioEngine；重玩/主菜单处 stopBGM）
  endingStartTime = worldTime;   // 演出计时基准（与 constants.js:680 注释一致）
  endingStartFrame = gameTime;   // v482: 演出帧计数改用 gameTime，ending 期间冻结 worldTime
  endingPhase = '';              // 子状态机由 renderEnding 按 gameTime-endingStartFrame 推导；'' 确保 collapse 进入守卫触发
  endingCastIndex = -1;          // 角色铃音 one-shot 守卫：-1 表示尚未触发任何角色段
  endingCastTimer = 0;
  // 净化：清空场上全部威胁，进入「酵母净化病原体」收尾（不再刷怪）
  viruses = [];
  enemySpores = [];
  bossSpores = [];
  bossSecondarySpores = [];
  miniBossSpores = [];
  capsidDebris = [];
  viralLoad = 0;
}

// 键盘 1-4 选择
function selectStageReward(i) {
  if (i < 0 || i > 3) return;
  applyStageReward(stageRewardPhase, i);
}

// ===== 面板渲染（gameState === 'stage_reward' 时由 gameLoop 调用）=====
function drawStageRewardPanel() {
  ctx.save();
  // 背景 + 暗化遮罩（复用 dialogue 同款硬暂停遮罩语义）
  ctx.fillStyle = COL.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(10,6,16,0.70)';
  ctx.fillRect(0, 0, W, H);

  var panelX = 36;
  var panelW = W - 72;          // 1008 逻辑
  var panelY = 280;             // 逻辑
  var panelH = 1380;            // 逻辑（280+1380=1660 < 1980）

  // 面板底
  ctx.fillStyle = COL.dialogueBg;
  ctx.beginPath();
  ctx.roundRect(panelX, panelY, panelW, panelH, Math.round(18 * UI_SCALE));
  ctx.fill();
  ctx.strokeStyle = COL.cardBorder;
  ctx.lineWidth = Math.max(1, Math.round(1.5 * UI_SCALE));
  ctx.beginPath();
  ctx.roundRect(panelX, panelY, panelW, panelH, Math.round(18 * UI_SCALE));
  ctx.stroke();

  // 标题
  var pname = STAGE_REWARD_PHASE_NAMES[stageRewardPhase] || ('P' + stageRewardPhase);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COL.accentBright;
  ctx.font = 'bold ' + Math.round(42 * UI_SCALE) + 'px ' + TYPO.fontFamily;
  ctx.fillText(t('expression_module.title') + ' · ' + pname, W / 2, panelY + Math.round(64 * UI_SCALE));

  // 副标
  ctx.fillStyle = COL.textDim;
  ctx.font = Math.round(26 * UI_SCALE) + 'px ' + TYPO.fontFamily;
  ctx.fillText(t('expression_module.subtitle'), W / 2, panelY + Math.round(116 * UI_SCALE));

  // 2×2 卡片
  var arr = STAGE_REWARD_DATA[stageRewardPhase] || [];
  var gap = Math.round(28 * UI_SCALE);
  var cardW = (panelW - gap) / 2;
  var cardH = (panelH - gap - Math.round(220 * UI_SCALE)) / 2;
  var gridX = panelX + Math.round(20 * UI_SCALE);
  var gridY = panelY + Math.round(170 * UI_SCALE);
  stageRewardCardRects = [];
  for (var i = 0; i < arr.length; i++) {
    var col = i % 2;
    var row = Math.floor(i / 2);
    var cx = gridX + col * (cardW + gap);
    var cy = gridY + row * (cardH + gap);
    var r = { x: cx, y: cy, w: cardW, h: cardH };
    stageRewardCardRects.push(r);
    var hovered = mouseX >= r.x && mouseX <= r.x + r.w && mouseY >= r.y && mouseY <= r.y + r.h;
    var item = arr[i];

    // 卡片底
    ctx.fillStyle = hovered ? 'rgba(201,166,107,0.14)' : 'rgba(255,248,240,0.05)';
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, Math.round(14 * UI_SCALE));
    ctx.fill();
    ctx.strokeStyle = hovered ? COL.accent : 'rgba(255,255,255,0.16)';
    ctx.lineWidth = hovered ? 2 : 1;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, Math.round(14 * UI_SCALE));
    ctx.stroke();

    // 图标
    ctx.textAlign = 'center';
    ctx.fillStyle = COL.text;
    ctx.font = Math.round(72 * UI_SCALE) + 'px ' + TYPO.fontFamily;
    ctx.fillText(item.icon, r.x + r.w / 2, r.y + Math.round(96 * UI_SCALE));

    // 名称
    ctx.fillStyle = COL.accentBright;
    ctx.font = 'bold ' + Math.round(34 * UI_SCALE) + 'px ' + TYPO.fontFamily;
    ctx.fillText(item.name, r.x + r.w / 2, r.y + Math.round(190 * UI_SCALE));

    // 主题标签
    ctx.fillStyle = COL.textDim;
    ctx.font = Math.round(20 * UI_SCALE) + 'px ' + TYPO.fontFamily;
    ctx.fillText('【' + item.theme + '】', r.x + r.w / 2, r.y + Math.round(228 * UI_SCALE));

    // 描述（可换行）
    ctx.fillStyle = COL.text;
    ctx.font = Math.round(24 * UI_SCALE) + 'px ' + TYPO.fontFamily;
    var descLines = wrapText(ctx, item.desc, r.w - Math.round(48 * UI_SCALE));
    var dlh = Math.round(24 * UI_SCALE) * 1.4;
    var dy = r.y + Math.round(290 * UI_SCALE);
    for (var d = 0; d < descLines.length; d++) {
      ctx.fillText(descLines[d], r.x + r.w / 2, dy);
      dy += dlh;
    }
  }

  // 底部提示
  ctx.fillStyle = COL.accentBright;
  ctx.font = Math.round(24 * UI_SCALE) + 'px ' + TYPO.fontFamily;
  ctx.fillText(t('expression_module.hint'), W / 2, panelY + panelH - Math.round(40 * UI_SCALE));

  ctx.restore();
}

// ===== 底部 4 阶段槽（点亮语义：已领取则亮，否则暗）=====
// 画在屏幕底部留白带（crowdLineY=1860 之下，不碰战斗区/底部指挥条）。
function drawStageRewardSlots() {
  ctx.save();
  var n = 4;
  var slotS = 40;                 // 逻辑尺寸
  var gap = 12;                  // 逻辑间隙
  var totalW = n * slotS + (n - 1) * gap;
  var startX = (W - totalW) / 2; // 居中
  var y = H - 60;                // 屏幕底部留白带（1860 之下）
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold ' + Math.round(20 * UI_SCALE) + 'px ' + TYPO.fontFamily;
  for (var i = 0; i < n; i++) {
    var x = startX + i * (slotS + gap);
    var taken = stageRewardsTaken[i];
    ctx.fillStyle = taken ? COL.accent : 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    ctx.roundRect(x, y, slotS, slotS, Math.round(8 * UI_SCALE));
    ctx.fill();
    ctx.strokeStyle = taken ? COL.accentBright : 'rgba(255,255,255,0.20)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = taken ? '#1a1206' : COL.textDim;
    ctx.fillText('P' + (i + 1), x + slotS / 2, y + slotS / 2);
  }
  ctx.restore();
}

// ===== 指针事件入口（由 game.js 的 pointerdown 分支调用）=====
function handleStageRewardPointerDown(x, y) {
  for (var i = 0; i < stageRewardCardRects.length; i++) {
    var r = stageRewardCardRects[i];
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
      selectStageReward(i);
      return;
    }
  }
}
