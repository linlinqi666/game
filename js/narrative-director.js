// ============================================================
// narrative-director.js — RPG / 剧情化叙事层（MVP 实现）
// 《酵母卫士》v463.5 之上的叙事导演：对话系统 + 阶段过渡 NPC 演出 + ECHO 开场引路
//
// 设计蓝本（实现依据，不自行改设计）：
//   design/gdd/narrative-dialogue-system.md
//   design/gdd/dialogue-data-schema.md
//   design/gdd/phase1-echo-script.md
//   design/art/narrative-ui-direction.md
//
// 硬性约束（来自主理人核实）：
//   1. 不改动任何战斗/经济/数值/平衡常量；VIRUS_CATALOG 的
//      mechanics/desc/bioDesc 原文一字不改（纯 additive，不新增数据字段）。
//   2. dialogueMode 固定 'flavor' —— 忽略所有 effects / unlockPhase / modifyStat
//      （仅 onComplete.markShown/setFlags 用于防重复触发，trigger 用于衔接）。
//   3. 复用现有 drawButton / wrapText / truncateToWidth / TYPO / COL / AudioEngine，不重复造轮子。
//   4. 「暂停」用新的 gameState 值（'dialogue'）在 gameLoop 中
//      跳过 update()/collision()，绝不依赖 breatherPhase（v465 起 breather 不再冻结）。
//   5. 立绘资源未产出时 fallback 软团块，工程可独立交付，不阻塞。
//
// 本文件为经典 <script>，与 game.js / constants.js 等同处全局作用域，
// 顶部 const / var / function 声明对其它脚本可见（浏览器与 harness 一致）。
// ============================================================

// ===== 全局可配置开关（主理人可直接翻）=====
const TYPEWRITER_CPS = 38;           // 打字机速度（字/秒）
const ECHO_INTRO_TRIGGER = 'start';  // ECHO 开场后衔接：当前固定 'start'（直接开打）
const REDUCE_MOTION = false;         // 减少动态效果开关（true=飘落瞬移/关 idle/即时补完）；亦自动遵循 prefers-reduced-motion

// ===== 叙事层运行态（全部新增全局变量，不触碰既有全局）=====
var echoIntroShown = false;          // ECHO 开场是否已播（防重复；onComplete.setFlags 置位）
var phaseTransitionShown = {};       // { 2:true, 3:true, ... } 阶段过渡是否已播（R3 防重复）
var narrativeFlags = {};             // onComplete.setFlags 集合
var narrativeShown = {};             // onComplete.markShown 集合
var intermissionKind = null;         // 'standard' | 'phase_transition' | null
var currentDialogue = null;          // 当前对话对象
var currentDialogueId = null;        // 当前对话 id
var currentNodeId = null;            // 当前节点 id
var typewriterDone = false;          // 当前节点正文是否已打完
var typewriterStart = 0;             // 当前节点打字机起点（ms）
var portraitFallStart = 0;           // NPC 立绘飘落动画起点（ms）
var optionRects = [];                // 当前对话选项命中矩形（供指针事件复用）

// 阶段过渡对话映射（phase → dialogueId）
var PHASE_TRANSITION_DIALOGUE = {
  2: 'phase_trans_p1_p2',
  3: 'phase_trans_p2_p3',
  4: 'phase_trans_p3_p4',
  5: 'phase_trans_p4_p5',
};

// ===== 对话数据（NARRATIVE_DATA）=====
// schemaVersion / dialogueMode 见 dialogue-data-schema.md。
// echo_intro_p1 与 phase_trans_p1_p2 为设计稿原文照搬；
// phase1_tip_w3 来自 phase1-echo-script.md；
// 全部 5 段对话（echo_intro_p1 + 4 段阶段过渡）均按 ECHO Yeast PPTX 原理重做稿（DS-NARR-004）逐字写入；任务 C 后统一由单一讲者 echoyeast 讲述（原 4 独立 NPC npc_vector/cas/alpha/fus1 已合并）。
var NARRATIVE_DATA = {
  schemaVersion: '1.0',
  dialogueMode: 'flavor',
  // 任务 C：引路人统一为单一 echoyeast 讲者。原 echo + 4 阶段 NPC（npc_vector/cas/alpha/fus1）合并为 echoyeast；
  // 4 段阶段过渡对话内容保持不变，仅节点 speaker 全部改为 echoyeast。name/portrait 见 i18n 与 SPRITE_MANIFEST。
  speakers: {
    echoyeast: { name: t('dialogue.speakers.echoyeast.name'), portrait: 'npc_echoyeast', position: 'left', expressions: ['idle','happy','curious','thinking'], fallbackGlyph: 'E' },
    player: { name: t('dialogue.speakers.player.name'), portrait: null, position: 'left', fallbackGlyph: t('dialogue.speakers.player.name') },
    narrator: { name: '', portrait: null, position: 'center', fallbackGlyph: '' },
  },
  dialogues: {
    // ---- (a) ECHO 开场引路（schema 示例 a 原文照搬）----
    echo_intro_p1: {
      id: 'echo_intro_p1',
      kind: 'echo_intro',
      trigger: { type: 'game_start' },
      entry: 'n1',
      nodes: {
        n1: {
          speaker: 'echoyeast', expression: 'happy',
          text: t('dialogue.dialogues.echo_intro_p1.n1.text'),
          next: 'n2',
        },
        n2: {
          speaker: 'echoyeast', expression: 'curious',
          text: t('dialogue.dialogues.echo_intro_p1.n2.text'),
          choices: [
            { text: t('dialogue.dialogues.echo_intro_p1.n2.choices.0'), next: 'n3a' },
            { text: t('dialogue.dialogues.echo_intro_p1.n2.choices.1'), next: 'n3b' },
          ],
        },
        n3a: {
          speaker: 'echoyeast', expression: 'thinking',
          text: t('dialogue.dialogues.echo_intro_p1.n3a.text'),
          next: 'n4',
        },
        n3b: {
          speaker: 'echoyeast', expression: 'happy',
          text: t('dialogue.dialogues.echo_intro_p1.n3b.text'),
          next: 'n4',
        },
        n4: {
          speaker: 'echoyeast', expression: 'curious',
          text: t('dialogue.dialogues.echo_intro_p1.n4.text'),
          next: 'n5',
        },
        n5: {
          speaker: 'echoyeast', expression: 'idle',
          text: t('dialogue.dialogues.echo_intro_p1.n5.text'),
          choices: [
            { text: t('dialogue.dialogues.echo_intro_p1.n5.choices.0'), next: 'n6_yes' },
            { text: t('dialogue.dialogues.echo_intro_p1.n5.choices.1'), next: 'n6_more' },
          ],
        },
        n6_more: {
          speaker: 'echoyeast', expression: 'thinking',
          text: t('dialogue.dialogues.echo_intro_p1.n6_more.text'),
          next: 'n6_yes',
        },
        n6_yes: {
          speaker: 'echoyeast', expression: 'happy',
          text: t('dialogue.dialogues.echo_intro_p1.n6_yes.text'),
          next: 'END',
        },
      },
      onComplete: { setFlags: ['echoIntroShown'], trigger: 'start' },
    },

    // ---- (c-R2) 受体配对教学（统一讲者 echoyeast；Wave 4 首现新家族时由 decideIntermission 触发）----
    tutorial_receptor: {
      id: 'tutorial_receptor',
      kind: 'tutorial',
      trigger: { type: 'manual' },
      entry: 'r1',
      nodes: {
        r1: {
          speaker: 'echoyeast', expression: 'thinking',
          text: t('dialogue.dialogues.tutorial_receptor.r1.text'),
          next: 'r2',
        },
        r2: {
          speaker: 'echoyeast', expression: 'happy',
          text: t('dialogue.dialogues.tutorial_receptor.r2.text'),
          next: 'r3',
        },
        r3: {
          speaker: 'echoyeast', expression: 'curious',
          text: t('dialogue.dialogues.tutorial_receptor.r3.text'),
          choices: [
            { text: t('dialogue.dialogues.tutorial_receptor.r3.choices.0'), next: 'r4a' },
            { text: t('dialogue.dialogues.tutorial_receptor.r3.choices.1'), next: 'r4b' },
          ],
        },
        r4a: {
          speaker: 'echoyeast', expression: 'idle',
          text: t('dialogue.dialogues.tutorial_receptor.r4a.text'),
          next: 'r5',
        },
        r4b: {
          speaker: 'echoyeast', expression: 'thinking',
          text: t('dialogue.dialogues.tutorial_receptor.r4b.text'),
          next: 'r5',
        },
        r5: {
          speaker: 'echoyeast', expression: 'happy',
          text: t('dialogue.dialogues.tutorial_receptor.r5.text'),
          next: 'END',
        },
      },
      onComplete: { markShown: 'receptor_tip', trigger: 'start' },
    },

    // ---- (b) P1→P2 阶段过渡（schema 示例 b 原文照搬）----
    phase_trans_p1_p2: {
      id: 'phase_trans_p1_p2',
      kind: 'phase_transition',
      trigger: { type: 'phase_boundary', fromPhase: 1, toPhase: 2 },
      entry: 't1',
      nodes: {
        t1: {
          speaker: 'echoyeast', expression: 'happy',
          text: t('dialogue.dialogues.phase_trans_p1_p2.t1.text'),
          next: 't2',
        },
        t2: {
          speaker: 'echoyeast', expression: 'thinking',
          text: t('dialogue.dialogues.phase_trans_p1_p2.t2.text'),
          choices: [
            { text: t('dialogue.dialogues.phase_trans_p1_p2.t2.choices.0'), next: 't3a' },
            { text: t('dialogue.dialogues.phase_trans_p1_p2.t2.choices.1'), next: 't3b' },
          ],
        },
        t3a: {
          speaker: 'echoyeast', expression: 'idle',
          text: t('dialogue.dialogues.phase_trans_p1_p2.t3a.text'),
          next: 't4',
        },
        t3b: {
          speaker: 'echoyeast', expression: 'curious',
          text: t('dialogue.dialogues.phase_trans_p1_p2.t3b.text'),
          next: 't4',
        },
        t4: {
          speaker: 'echoyeast', expression: 'happy',
          text: t('dialogue.dialogues.phase_trans_p1_p2.t4.text'),
          next: 'END',
        },
      },
      onComplete: { setFlags: ['phase_intro_2'], unlockPhase: 2, markShown: 'phase_intro_2', trigger: 'start' },
    },

    // ---- (d) Phase 1 阶段内 flavor 小贴士（phase1 剧本 S2，占位，可关）----
    phase1_tip_w3: {
      id: 'phase1_tip_w3',
      kind: 'tutorial',
      trigger: { type: 'wave_start', wave: 3 },
      entry: 'w3',
      nodes: {
        w3: {
          speaker: 'echoyeast', expression: 'happy',
          text: t('dialogue.dialogues.phase1_tip_w3.w3.text'),
          next: 'END',
        },
      },
      onComplete: { trigger: 'start' },
    },

    // ---- (e) P2→P3 过渡（统一讲者 echoyeast）----
    phase_trans_p2_p3: {
      id: 'phase_trans_p2_p3',
      kind: 'phase_transition',
      trigger: { type: 'phase_boundary', fromPhase: 2, toPhase: 3 },
      entry: 'k1',
      nodes: {
        k1: {
          speaker: 'echoyeast', expression: 'happy',
          text: t('dialogue.dialogues.phase_trans_p2_p3.k1.text'),
          next: 'k2',
        },
        k2: {
          speaker: 'echoyeast', expression: 'thinking',
          text: t('dialogue.dialogues.phase_trans_p2_p3.k2.text'),
          choices: [
            { text: t('dialogue.dialogues.phase_trans_p2_p3.k2.choices.0'), next: 'k3a' },
            { text: t('dialogue.dialogues.phase_trans_p2_p3.k2.choices.1'), next: 'k3b' },
          ],
        },
        k3a: {
          speaker: 'echoyeast', expression: 'curious',
          text: t('dialogue.dialogues.phase_trans_p2_p3.k3a.text'),
          next: 'k4',
        },
        k3b: {
          speaker: 'echoyeast', expression: 'idle',
          text: t('dialogue.dialogues.phase_trans_p2_p3.k3b.text'),
          next: 'k4',
        },
        k4: {
          speaker: 'echoyeast', expression: 'happy',
          text: t('dialogue.dialogues.phase_trans_p2_p3.k4.text'),
          next: 'END',
        },
      },
      onComplete: { setFlags: ['phase_intro_3'], unlockPhase: 3, markShown: 'phase_intro_3', trigger: 'start' },
    },

    // ---- (f) P3→P4 过渡（统一讲者 echoyeast）----
    phase_trans_p3_p4: {
      id: 'phase_trans_p3_p4',
      kind: 'phase_transition',
      trigger: { type: 'phase_boundary', fromPhase: 3, toPhase: 4 },
      entry: 'e1',
      nodes: {
        e1: {
          speaker: 'echoyeast', expression: 'happy',
          text: t('dialogue.dialogues.phase_trans_p3_p4.e1.text'),
          next: 'e2',
        },
        e2: {
          speaker: 'echoyeast', expression: 'thinking',
          text: t('dialogue.dialogues.phase_trans_p3_p4.e2.text'),
          choices: [
            { text: t('dialogue.dialogues.phase_trans_p3_p4.e2.choices.0'), next: 'e3a' },
            { text: t('dialogue.dialogues.phase_trans_p3_p4.e2.choices.1'), next: 'e3b' },
          ],
        },
        e3a: {
          speaker: 'echoyeast', expression: 'idle',
          text: t('dialogue.dialogues.phase_trans_p3_p4.e3a.text'),
          next: 'e4',
        },
        e3b: {
          speaker: 'echoyeast', expression: 'curious',
          text: t('dialogue.dialogues.phase_trans_p3_p4.e3b.text'),
          next: 'e4',
        },
        e4: {
          speaker: 'echoyeast', expression: 'happy',
          text: t('dialogue.dialogues.phase_trans_p3_p4.e4.text'),
          next: 'END',
        },
      },
      onComplete: { setFlags: ['phase_intro_4'], unlockPhase: 4, markShown: 'phase_intro_4', trigger: 'start' },
    },

    // ---- (g) P4→P5 引子（统一讲者 echoyeast；Wave 21 无新病毒，直接开打）----
    phase_trans_p4_p5: {
      id: 'phase_trans_p4_p5',
      kind: 'phase_transition',
      trigger: { type: 'phase_boundary', fromPhase: 4, toPhase: 5 },
      entry: 'f1',
      nodes: {
        f1: {
          speaker: 'echoyeast', expression: 'happy',
          text: t('dialogue.dialogues.phase_trans_p4_p5.f1.text'),
          next: 'f2',
        },
        f2: {
          speaker: 'echoyeast', expression: 'thinking',
          text: t('dialogue.dialogues.phase_trans_p4_p5.f2.text'),
          choices: [
            { text: t('dialogue.dialogues.phase_trans_p4_p5.f2.choices.0'), next: 'f3a' },
            { text: t('dialogue.dialogues.phase_trans_p4_p5.f2.choices.1'), next: 'f3b' },
          ],
        },
        f3a: {
          speaker: 'echoyeast', expression: 'idle',
          text: t('dialogue.dialogues.phase_trans_p4_p5.f3a.text'),
          next: 'f4',
        },
        f3b: {
          speaker: 'echoyeast', expression: 'curious',
          text: t('dialogue.dialogues.phase_trans_p4_p5.f3b.text'),
          next: 'f4',
        },
        f4: {
          speaker: 'echoyeast', expression: 'happy',
          text: t('dialogue.dialogues.phase_trans_p4_p5.f4.text'),
          next: 'END',
        },
      },
      onComplete: { setFlags: ['phase_intro_5'], unlockPhase: 5, markShown: 'phase_intro_5', trigger: 'start' },
    },

    // ---- (g) W20 最终 Boss 前引路（EchoYeast 引导进入终末战）----
    pre_boss_final: {
      id: 'pre_boss_final',
      kind: 'pre_boss',
      trigger: { type: 'pre_boss', wave: 20 },
      entry: 'p1',
      nodes: {
        p1: {
          speaker: 'echoyeast', expression: 'thinking',
          text: t('dialogue.dialogues.pre_boss_final.p1.text'),
          next: 'p2',
        },
        p2: {
          speaker: 'echoyeast', expression: 'curious',
          text: t('dialogue.dialogues.pre_boss_final.p2.text'),
          choices: [
            { text: t('dialogue.dialogues.pre_boss_final.p2.choices.0'), next: 'END' },
          ],
        },
      },
      onComplete: { trigger: 'start_boss' },
    },
  },
};

// ===== 工具函数 =====

// 当前时间（ms），兼容 harness（performance 已 mock）
function nowMs() {
  try { return performance.now(); } catch (e) { return Date.now(); }
}

// easeOutBack 缓动（带轻微回弹）
function easeOutBack(t) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  var c1 = 1.70158, c3 = c1 + 1;
  var p = t - 1;
  return 1 + c3 * p * p * p + c1 * p * p;
}

// 是否遵循「减少动态」
function prefersReducedMotion() {
  if (REDUCE_MOTION) return true;
  try {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  } catch (e) { return false; }
}

// 命中矩形（含可选 padding 宽松命中）
function hitRect(r, x, y, pad) {
  if (!r) return false;
  pad = pad || 0;
  return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
}

// ===== 阶段 派生（纯函数，无状态，可单测）=====

// 阶段映射：<=5→1, <=10→2, <=15→3, <=20→4, >20→5（与 getPhaseName 边界一致）
function phaseOf(w) {
  if (w <= 5) return 1;
  if (w <= 10) return 2;
  if (w <= 15) return 3;
  if (w <= 20) return 4;
  return 5;
}

// 是否跨阶段边界（首波进入新阶段的波次：6 / 11 / 16 / 21）
function crossesPhaseBoundary(w) {
  return phaseOf(w) !== phaseOf(w - 1);
}


// ===== 间歇决策（状态机核心，由 entities.js 波次完成块调用）=====
// 所有分支都依赖 entities.js 已先 setupNextWave()（下一波已配好待 resolve）。
function decideIntermission(nextWave) {
  intermissionKind = null;

  // v487: W20 最终 Boss 已实装为「甲流病毒·终末株」(IAV)，走常规 Boss 波流程（resolveIntermission 内 spawnBoss）。
  // v493: W20 前插入 EchoYeast 引导对话（pre_boss_final），由玩家确认后才进 Boss 战；硬核模式跳过。

  // R2: Wave 4 首现新家族 → 受体配对教学（仅一次，硬暂停）
  // v491: 困难模式跳过所有 EchoYeast 对话
  if (nextWave === 4 && !narrativeShown['receptor_tip'] && isTutorialEnabled() && difficulty !== 'hard') {
    intermissionKind = 'dialogue';
    startDialogue('tutorial_receptor');
    return;
  }

  // v493: W20 最终 Boss 前 → EchoYeast 引导对话（非硬核模式）
  if (nextWave === 20 && difficulty !== 'hard') {
    intermissionKind = 'dialogue';
    startDialogue('pre_boss_final');
    return;
  }

  var phase = phaseOf(nextWave);

  // 1) 阶段边界且未展示过 → 飘落对话（硬暂停）
  // v491: 困难模式跳过所有 EchoYeast 对话（无指引）
  if (crossesPhaseBoundary(nextWave) && !phaseTransitionShown[phase] && difficulty !== 'hard') {
    intermissionKind = 'phase_transition';
    breatherPhase = false; // 交给我们自己的暂停态，防双重触发
    pendingStageRewardPhase = phase - 1; // 1-based 奖励阶段（P1-P4）；finishDialogue 读取
    startDialogue(PHASE_TRANSITION_DIALOGUE[phase] || 'phase_trans_p1_p2');
    return;
  }

  // 2) standard：维持现有 breather 横幅自动开始行为（v465 起不冻结）
  intermissionKind = 'standard';
  breatherPhase = true;
  breatherTimer = breatherDuration;
  setGameState('playing');
}

// ===== 波次开始（复用 systems.js updateBreather 末尾逻辑的单源实现）=====
// 被 updateBreather（standard 分支）与 finishDialogue（transition 衔接）共同调用。
function resolveIntermission() {
  breatherPhase = false;
  freezeTimer = 0;
  currentTip = null;
  // pace-boss-ending v1.1 §2.3：开波前清空上一波残留的 Mini-Boss 与弹幕（避免跨波残留）
  miniBoss = null;
  miniBossSpores = [];
  enemySpores = []; // §3.3：侵染弹清空
  // v2 §8.5：进入 W11（对话结束后，由 resolveIntermission 触发）解锁 R_ENV/R_PIC 并弹出解锁知识卡
  if (waveNumber === 11 && typeof receptorUnlockShown !== 'undefined' && !receptorUnlockShown) {
    if (typeof receptorUnlocked !== 'undefined') {
      receptorUnlocked.R_ENV = true;
      receptorUnlocked.R_PIC = true;
    }
    receptorUnlockShown = true;
    // 受体解锁为硬机制（硬核也生效）；仅「解锁知识卡」教学卡面按难度门控
    if (isTutorialEnabled()) receptorUnlockTimer = 600; // ~10s @60fps
  }
  if (waveNumber % 5 === 0) {
    bossPhase = true;
    triggerBossWarning();
    // pace-boss-ending v1.1 §2.3「Boss 波不清除上一波残留」：
    // 故意保留上一波存活的普通病毒作为残留威胁，进 Boss 波前不再清空（yan-qa 协作确认）。
    // Mini-Boss/弹幕清理由上方 :378–381 负责，仅防跨波软锁，与本规则不冲突。
    // v477: milestone waves spawn ONLY the real Boss; elites are blocked by the spawnMiniBoss guard
    spawnBoss();
  } else {
    // 精英波：注入轻量 Mini-Boss（8 个精英波 {2,4,7,9,12,14,17,19}）
      if (typeof MINI_BOSS_SLOT_TABLE !== 'undefined' && MINI_BOSS_SLOT_TABLE[waveNumber] !== undefined) {
        spawnMiniBoss(MINI_BOSS_SLOT_TABLE[waveNumber]);
        // v472 §6.4：精英入场一次性横幅（复用 W1 引导卡横幅机制；参数化文案）
        if (typeof miniBoss !== 'undefined' && miniBoss && typeof receptorEliteTimer !== 'undefined' && isTutorialEnabled()) {
          receptorEliteRecId = miniBoss.requiredReceptor || null;
          receptorEliteTimer = 480; // ~8s @60fps
        }
      }
    triggerWaveTransition('WAVE ' + waveNumber);
    AudioEngine.playWaveStart();
  }
  setGameState('playing');
  intermissionKind = null;
}

// ===== 对话运行时 =====

function startDialogue(id) {
  var d = NARRATIVE_DATA.dialogues[id];
  currentDialogueId = id;
  bossFlashAlpha = 0; // NARR-ENG-01: 清除残留 Boss 白闪，避免渗入对话界面
  if (!d) { resolveIntermission(); return; } // 数据缺失则直接开波，不阻塞
  currentDialogue = d;
  currentNodeId = d.entry;
  intermissionKind = 'dialogue';
  breatherPhase = false;
  typewriterDone = false;
  typewriterStart = nowMs();
  portraitFallStart = nowMs();
  setGameState('dialogue');
}

function goToNode(next) {
  currentNodeId = next;
  typewriterDone = false;
  typewriterStart = nowMs();
}

// 点击空白处：打字机未完→补全；完→进 next 或到 END 调 finishDialogue()
function advanceDialogue() {
  if (!currentDialogue) { finishDialogue(); return; }
  var node = currentDialogue.nodes[currentNodeId];
  if (!typewriterDone) { typewriterDone = true; return; } // 先补完
  var next = node ? node.next : null;
  if (!next || next === 'END') { finishDialogue(); return; }
  goToNode(next);
}

// 点击选项：进 choice.next（可多轮，最终汇合主线）
function chooseOption(i) {
  if (!currentDialogue) return;
  var node = currentDialogue.nodes[currentNodeId];
  if (!node || !node.choices || !node.choices[i]) return;
  if (!typewriterDone) { typewriterDone = true; return; } // 先补完
  var next = node.choices[i].next;
  if (!next || next === 'END') { finishDialogue(); return; }
  goToNode(next);
}

// 对话结束：执行 onComplete（flavor 模式忽略 effects，仅处理流程钩子）
function finishDialogue() {
  var d = currentDialogue;
  var oc = d && d.onComplete;
  if (oc) {
    if (oc.setFlags) {
      for (var i = 0; i < oc.setFlags.length; i++) {
        narrativeFlags[oc.setFlags[i]] = true;
        if (oc.setFlags[i] === 'echoIntroShown') echoIntroShown = true; // 防 ECHO 开场重复
      }
    }
    if (oc.markShown) narrativeShown[oc.markShown] = true;
    if (oc.unlockPhase) phaseTransitionShown[oc.unlockPhase] = true; // R3 防阶段过渡重复
    // trigger 衔接：'start'→直接开波 / 'start_boss'→进 Boss 战 / 其它 id→链另一对话
    // ECHO 开场特例：全局 ECHO_INTRO_TRIGGER 可覆盖 onComplete.trigger
    var trigger = oc.trigger;
    if (currentDialogueId === 'echo_intro_p1') trigger = ECHO_INTRO_TRIGGER;
    if (trigger === 'start') {
      // 阶段过渡对话结束后：若本阶段奖励尚未领取 → 弹阶段奖励面板（B2），否则直接开波
      if (intermissionKind === 'phase_transition' && pendingStageRewardPhase >= 1 && !stageRewardsTaken[pendingStageRewardPhase - 1]) {
        var rp = pendingStageRewardPhase; // 已是 1-based 奖励阶段
        pendingStageRewardPhase = -1;
        openStageReward(rp);
      } else {
        resolveIntermission();
      }
    } else if (trigger === 'start_boss') {
      // v493: W20 前 Boss 引导对话结束 → 直接开波（resolveIntermission 内 spawnBoss）
      resolveIntermission();
    } else if (trigger) {
      startDialogue(trigger);
    } else {
      resolveIntermission();
    }
  } else {
    resolveIntermission();
  }
  currentDialogue = null;
  currentDialogueId = null;
  currentNodeId = null;
}

// ===== 指针事件入口（由 game.js 的 pointerdown 分支调用）=====

function handleDialoguePointerDown(x, y) {
  if (!currentDialogue) { advanceDialogue(); return; }
  var node = currentDialogue.nodes[currentNodeId];
  if (node && node.choices && node.choices.length) {
    if (!typewriterDone) { typewriterDone = true; return; } // 先补完
    var pad = 12; // 宽松命中（无障碍，UI_SCALE=1.8 下补热区）
    for (var i = 0; i < node.choices.length; i++) {
      if (hitRect(optionRects[i], x, y, pad)) { chooseOption(i); return; }
    }
    return; // 点在选项外：必须选一项，不推进
  }
  advanceDialogue();
}

// ===== 渲染：对话框（renderDialogue）=====
// 美术规格见 design/art/narrative-ui-direction.md §2。
// 坐标均为 1080×1980 逻辑像素（已含 UI_SCALE=1.8 的最终值）。

var NARR_PANEL = {
  margin: 36,   // 20 × 1.8
  pad: 29,      // 16 × 1.8
  y: 1184,
  h: 760,
  x: 36,
  w: 1008,      // W - 2*margin
};
var NARR_NAMEPLATE = { w: 260, h: 60 };
var NARR_SLOT = { w: 240, h: 420 };

function drawNarrPanel(x, y, w, h) {
  ctx.save();
  var g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, COL.dialogueBg);
  g.addColorStop(1, COL.dialogueBgDark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, COL.cardRadius());
  ctx.fill();
  // 顶部金线
  ctx.strokeStyle = 'rgba(201,166,107,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 20, y + 6);
  ctx.lineTo(x + w - 20, y + 6);
  ctx.stroke();
  // 外描边（v467 §E：统一 cardBorder + cardRadius）
  ctx.strokeStyle = COL.cardBorder;
  ctx.lineWidth = Math.max(1, Math.round(1.5 * UI_SCALE));
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, COL.cardRadius());
  ctx.stroke();
  ctx.restore();
}

function drawNameplate(x, y, w, h, name) {
  ctx.save();
  ctx.fillStyle = COL.dialogueNameplate; // #5B2A6B 深紫铭牌
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.fillStyle = COL.accentBright;      // 金，醒目统一
  ctx.font = 'bold ' + TYPO.size.button() + 'px ' + TYPO.fontFamily;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  // v491: 名字过长时截断加省略号，绝不溢出铭牌
  const displayName = truncateToWidth(ctx, String(name), w - Math.round(32));
  ctx.fillText(displayName, x + Math.round(16), y + h / 2);
  ctx.restore();
}

// 占位立绘：柔光剪影软团块（无美术资源时的 fallback，不阻塞）
function drawFallbackPortrait(cx, cy, r, speaker) {
  var colorMap = {
    echoyeast: COL.purple,
    player: COL.accentBright, narrator: COL.textDim,
  };
  var color = colorMap[speaker.id] || COL.purple;
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = Math.round(30 * UI_SCALE);
  var g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.4, color);
  g.addColorStop(1, 'rgba(0,0,0,0.25)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  var glyph = speaker.fallbackGlyph || '';
  if (glyph) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold ' + Math.round(r * 0.9) + 'px ' + TYPO.fontFamily;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(glyph, cx, cy);
  }
}

function drawPortraitSlot(x, y, w, h, speaker, expression) {
  ctx.save();
  var g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#241A30');
  g.addColorStop(1, '#15101C');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.round(16));
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // 内侧金色细左条
  ctx.strokeStyle = COL.accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 4, y + 10);
  ctx.lineTo(x + 4, y + h - 10);
  ctx.stroke();
  ctx.restore();
  // 立绘优先：像素精灵已就绪则绘立绘（硬边，drawPixelSprite 内部已关闭平滑），
  // 支持 expression 后缀（npc_echoyeast_happy/curious/thinking），找不到则回落基础 key。
  var portraitKey = speaker.portrait;
  if (portraitKey && expression && typeof expression === 'string') {
    var exprKey = portraitKey + '_' + expression;
    if (pixelSpriteReady(exprKey)) portraitKey = exprKey;
  }
  if (portraitKey && pixelSpriteReady(portraitKey)) {
    var pad = Math.round(10);
    drawPixelSprite(portraitKey, x + pad, y + pad, w - 2 * pad, h - 2 * pad, COL.accent);
  } else {
    drawFallbackPortrait(x + w / 2, y + h / 2, Math.min(w, h) * 0.34, speaker);
  }
}

// 选项按钮（复用 drawButton 三态色语言：默认暗 / 悬停金调+▸ / 选中留 ✓ 由 advance 即时推进）
function drawDialogueOption(r, text, hovered) {
  ctx.save();
  var bg = hovered ? 'rgba(201,166,107,0.18)' : 'rgba(255,248,240,0.06)';
  var border = hovered ? COL.accent : 'rgba(255,255,255,0.18)';
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, Math.round(14));
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = hovered ? 2 : 1;
  ctx.stroke();
  if (hovered) {
    ctx.fillStyle = COL.accent;
    ctx.fillRect(r.x + 4, r.y + 8, 4, r.h - 16);
  }
  ctx.fillStyle = COL.text;
  ctx.font = TYPO.size.body() + 'px ' + TYPO.fontFamily;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  var prefix = hovered ? '▸ ' : '';
  var avail = r.w - Math.round(56);
  var shown = truncateToWidth(ctx, prefix + text, avail);
  ctx.fillText(shown, r.x + Math.round(28), r.y + r.h / 2);
  ctx.restore();
}

function renderDialogue() {
  // 背景：深紫玻璃 + 暗化遮罩（避免残留帧透出）
  ctx.fillStyle = COL.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(10,6,16,0.55)';
  ctx.fillRect(0, 0, W, H);

  drawNarrPanel(NARR_PANEL.x, NARR_PANEL.y, NARR_PANEL.w, NARR_PANEL.h);

  var d = currentDialogue;
  if (!d) return;
  var node = d.nodes[currentNodeId];
  if (!node) return;
  var speaker = NARRATIVE_DATA.speakers[node.speaker] || NARRATIVE_DATA.speakers.echoyeast;

  // 立绘/头像槽 + 飘落动画
  var slotX = NARR_PANEL.x + NARR_PANEL.pad;
  var slotY = NARR_PANEL.y + NARR_PANEL.pad;
  var portraitY = slotY;
  var fallDur = 600;
  var fallT = prefersReducedMotion() ? 1 : Math.min(1, (nowMs() - portraitFallStart) / fallDur);
  var eased = easeOutBack(fallT);
  var startY = -NARR_SLOT.h;
  portraitY = startY + (slotY - startY) * eased;
  if (fallT >= 1) portraitY += Math.sin(nowMs() / 2600 * Math.PI * 2) * 8; // idle ±8px 浮动
  drawPortraitSlot(slotX, portraitY, NARR_SLOT.w, NARR_SLOT.h, speaker, node.expression);

  // 姓名铭牌（上沿超出面板顶 ~30px）
  drawNameplate(NARR_PANEL.x + NARR_PANEL.pad, NARR_PANEL.y - 30 - NARR_NAMEPLATE.h, NARR_NAMEPLATE.w, NARR_NAMEPLATE.h, speaker.name);

  // 右列正文 / 选项
  var rightX = slotX + NARR_SLOT.w + Math.round(32);
  var rightW = (NARR_PANEL.x + NARR_PANEL.w - NARR_PANEL.pad) - rightX;

  var text = node.text || '';
  var msPerChar = 1000 / TYPEWRITER_CPS;
  var autoShown = Math.min(text.length, Math.floor((nowMs() - typewriterStart) / msPerChar));
  var shown = typewriterDone ? text.length : autoShown;
  typewriterDone = typewriterDone || (autoShown >= text.length);
  var cursor = typewriterDone ? '' : '█';
  var shownText = text.slice(0, shown) + cursor;

  var bodyX = rightX + Math.round(8);
  var bodyW = rightW - Math.round(16);
  ctx.fillStyle = COL.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  var bodySize = TYPO.size.body(); // v467 §H.3: FS.header(18)→body(19)
  ctx.font = bodySize + 'px ' + TYPO.fontFamily;
  var lines = wrapText(ctx, shownText, bodyW);
  var lh = bodySize * TYPO.lineHeight.normal;
  // v491: 计算正文可用高度，限制最大行数防止溢出面板底部（与选项/继续提示重叠）
  var textAreaBottom = NARR_PANEL.y + NARR_PANEL.h - NARR_PANEL.pad;
  if (node.choices && node.choices.length) {
    var optH = Math.round(92), optGap = Math.round(16);
    var totalOptH = optH * node.choices.length + optGap * (node.choices.length - 1);
    textAreaBottom -= totalOptH + Math.round(12); // 选项区上方留间距
  } else {
    textAreaBottom -= Math.round(36); // 继续提示上方留间距
  }
  var by = NARR_PANEL.y + NARR_PANEL.pad + Math.round(8);
  var maxLines = Math.max(1, Math.floor((textAreaBottom - by) / lh));
  if (lines.length > maxLines) lines.length = maxLines; // 截断超出行
  for (var i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], bodyX, by);
    by += lh;
  }

  // 选项 or 继续提示
  optionRects = [];
  if (node.choices && node.choices.length) {
    var optH = Math.round(92);
    var optGap = Math.round(16);
    var totalH = optH * node.choices.length + optGap * (node.choices.length - 1);
    var oy = NARR_PANEL.y + NARR_PANEL.h - NARR_PANEL.pad - totalH;
    for (var c = 0; c < node.choices.length; c++) {
      var r = { x: rightX, y: oy, w: rightW, h: optH };
      optionRects.push(r);
      var hovered = mouseX >= r.x && mouseX <= r.x + r.w && mouseY >= r.y && mouseY <= r.y + r.h;
      drawDialogueOption(r, node.choices[c].text, hovered);
      oy += optH + optGap;
    }
  } else if (typewriterDone) {
    ctx.fillStyle = COL.accentBright;
    ctx.font = TYPO.size.hudLabel() + 'px ' + TYPO.fontFamily;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(t('ui.narrative.continue'), NARR_PANEL.x + NARR_PANEL.w - NARR_PANEL.pad, NARR_PANEL.y + NARR_PANEL.h - NARR_PANEL.pad);
    ctx.textAlign = 'left';
  }
}

