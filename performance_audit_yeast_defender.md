# 酵母卫士（Yeast Defender）JavaScript 性能评估报告

> 评估视角：资深前端高级工程师，聚焦 JS 层面性能瓶颈。
> 评估对象：`f:/IGEM/game` 原生 JS + Canvas 2D 游戏（无引擎/无打包/无 TS）。
> 方法：并行代码审计（主循环 / 渲染 / 碰撞与内存 / 事件与动画），全部结论附 `file:line` 证据。
> 基线：当前版本 `BUILD_VERSION = v499`；画布 1080×1980；`SIM_HZ=60`，`gameSpeed` 最高 10×，每渲染帧最多 **20 个 sim step**（`game.js:2750`）。

## Executive Summary

游戏在现代浏览器的架构基础是健康的：**单 rAF 循环、绘制路径零 DOM 写、事件监听器单例注册无泄漏、spores/particles/ringShock 已对象池化、长数组原地压缩（O(1) 删除）**。主要性能债务集中在两类：**（1）每帧重复分配对象与重复计算**——最严重的是 `getDifficultyMultipliers()`、`getGeneLinkContext()` 在碰撞热路径被反复调用并每次返回新对象，叠加 10× 速下 ×20 sim step 放大；**（2）即时模式全量重绘 + 每帧重建渐变**——Boss 每帧 15–26 个 `createRadialGradient`、玩家/病毒 glow 额外渐变、叠加 `Math.sin` 驱动的脉动（每帧 200–400+ 次 sin）。这些在后期高实体密度的波次/10× 速下会直接引发掉帧尖刺与 GC 锯齿。

## 1. 影响程度排序（Top 10 问题）

| 优先级 | 问题 | 位置 | 严重度 | 每帧影响估计 |
|--------|------|------|--------|--------------|
| P0 | `getDifficultyMultipliers()` 每命中返回新对象，热路径大量重复调用 | `systems.js:309`（定义）/ 935/1129/1172/1256/2675；`entities.js:255/287/896` | 严重 | 每帧 600+ 次对象分配 + switch 分支 |
| P0 | `getGeneLinkContext()` ~50 字段新对象，碰撞内每病毒/每命中重建 | `config.js:793` / `systems.js:968/1040/1174/1396/1461/1480/1610/1643/1716/2621` | 严重 | 每帧 200–1000 次大对象分配 → GC 锯齿第一嫌疑 |
| P0 | 溅射 AoE 三重循环 `spores × viruses × viruses` | `systems.js:992-1005` | 严重 | 开启 splash 时 ~720k 距离计算/step |
| P0 | `createRadialGradient` 每帧每实体重复创建（Boss 15–26、玩家 2、病毒 glow、边缘告警 4） | `boss.js:411/419/1012/1043/1126/1178+；entities.js:140/173/1533；game.js:1662-1684` | 严重 | 每帧 0.3–1.5 ms 纯 JS 分配 + GC |
| P1 | `shadowBlur` 滥用（背景粒子 ≤150、粒子默认分支每粒子） | `vfx.js:139-166/806-811` | 高 | GPU 杀手，密集粒子时数十 ms 级 |
| P1 | 主碰撞 `spores × viruses` 无空间划分（仅 Y 过滤） | `systems.js:896-913` | 高 | ~12k 比较/step，×20 step=240k/帧 |
| P1 | `bossSpores` 未池化（每发 `makeBossSpore` new） | `boss.js:682-696` / `554-675` | 高 | Boss 战核心 GC 来源 |
| P1 | `viruses` 未池化 + spawn 每发 new 大对象 + new `weighted` 数组 | `entities.js:290-295/314-339/402` | 高 | 10× 速下每帧 0.6–1 大对象 + 数组 |
| P1 | `Math.sin` 驱动的脉动/呼吸（含病毒外观 `sin(i)` 几何常数） | `entities.js:123-133/958/994/998/1008`；`systems.js/render.js/vfx.js` 多处 | 高 | 每帧 200–400+ 次 sin，约 1–4 ms（6–24% 帧预算） |
| P2 | `getReceptorColor` 线性 `.find`、病毒受体查询每帧；`mousemove`+`pointermove` 双通道 | `config.js:509/479-501`；`game.js:2799&2920` | 中 | HUD 每帧 find；鼠标移动事件 2× 处理 |

## 2. 维度逐项发现

### 2.1 帧率波动（Frame Rate Fluctuation）
根因在固定步长累加器：`game.js:2748` `loopAccumulator += frameDt * SIM_HZ * gameSpeed`，`game.js:2750-2760` 每帧最多 20 步 `update()+collision()`。稳态 120Hz+10× 速约 5 步/帧，但长卡顿（`MAX_FRAME_DT=0.25`，`game.js:2658`）会一次性补 20 步 → 单帧 15–40ms，把 120Hz 拖成 30Hz 且帧时间剧烈跳变。叠加 §2.4 的每步大量对象分配，GC 锯齿进一步放大波动。（子代理 A §1）

### 2.2 主线程阻塞（Main-Thread Blocking）
未发现循环内 JSON.parse/stringify 或每帧 localStorage 读写（存档仅在结算/暂停触发）。真正阻塞点在：Boss 战每帧 15–26 个渐变创建、10× 速下 20 步碰撞的 `spores×viruses×viruses` 三重循环、以及每步的 `getDifficultyMultipliers`/`getGeneLinkContext` 大对象分配。均为主线程同步 CPU 工作。（A §5；B §1；C §1.1–1.3）

### 2.3 内存占用（Memory）与 GC 压力
- **泄漏风险：低**。团队已有良好池化 + 原地压缩 + 事件清空意识（`viruses` 原地压缩 `entities.js:729-733`；`bossSpores` 有 `BOSS_SPORE_CAP=600` `boss.js:1749`；`gameEvents` 消费后 `length=0` `systems.js:4444`）。唯一轻微项：`bossBattleLog`/`_gradCache` 只增不清（低风险，建议关卡切换时 `clear()`）。
- **GC 压力：高**。未池化来源三巨头：`viruses`、`bossSpores`、`floatingTexts`（每次 `push({...})`）；加上 `getDifficultyMultipliers`/`getGeneLinkContext`/`getActiveGeneLinks`+`.map` 在热路径每帧数百~上千次对象分配。10× 速 ×20 step 放大后，单帧分配量级可达数千对象 → GC 锯齿是帧率波动的主因。（C §2–3；A §2）

### 2.4 事件监听器数量（Event Listeners）
**健康（低）**。运行时共 11 处 `addEventListener`（`core.js:299-300`、`game.js:2799-3032`），均为顶层脚本一次性注册，`initGame()` 重开不重复注册，目标为长生命周期 `window`/`canvas`，无泄漏、无每帧注册。轻微建议：统一用 Pointer Events 以去除 `mousemove`(2799) 与 `pointermove`(2920) 的双通道重复处理（现代浏览器鼠标移动会同时触发两者）；并改匿名函数为命名引用便于测试隔离。（D §1）

### 2.5 DOM 操作频率（DOM Ops）
**达标（OK）**。绘制热路径内 0 个 DOM 写。`getElementById`/`canvas.style.*` 仅出现在 `resizeCanvas`（`core.js:289/294-295`），非每帧。游戏循环完全在 Canvas 2D 上下文内，无 `innerHTML`/每帧 `style`/每帧 `createElement`。（B §4；D §2）

### 2.6 动画循环效率（Animation Loop）
- 单 `requestAnimationFrame` 循环（`game.js:2683`→`2795`），无多 rAF 叠加，`try/catch` 包裹防冻屏，真实时间驱动逻辑步——架构正确。（D §5）
- **低效点**：`Math.sin/Math.cos` 全仓 137+ 处，热路径每帧 200–400+ 次。其中 `entities.js:958/994/998/1008` 的 `Math.sin(i*1.7)`/`sin(i*2.1)` 是**与帧无关、与游戏时间无关的几何常数**却被每帧每病毒重复计算（约 13 次/病毒）；玩家 `shadowBlur` 脉动 `entities.js:123-133` 每帧 4 次 sin；HUD/粒子脉动 `render.js:660/716`、`vfx.js:142/155/572`。合计约占帧预算 6–24%。（D §3）
- 视锥剔除缺失：`drawViruses`（`entities.js:1418`）无边界判断，屏外实体仍执行 `drawImage`/渐变/glow。（B §5）

## 3. 优化建议与合并简化方案（按 ROI）

### P0（最高优先级，低成本高收益）
1. **帧首缓存 `diff` / `geneCtx` / `atpCap`**：在 `gameLoop` 的 playing 分支调用一次，挂到模块级引用（`_diff`/`_frameGeneCtx`），所有 update/collision/draw 读引用。消除 90%+ 的 §2.3 分配。对应 `getDifficultyMultipliers`（`systems.js:309`）与 `getGeneLinkContext`（`config.js:793`）改为"缓存 + 仅状态变化时失效"。
2. **`getActiveGeneLinks` 加 dirty flag**：仅在基因激活状态变化时重建（`config.js:777`），`.map` 字符串比较改为长度/哈希或 `Set`（`game.js:1376-1377`）。
3. **溅射 AoE 改空间哈希**：`systems.js:992-1005` 用 cell≈100px 均匀网格对 viruses 分桶，溅射只查邻格，O(v²)→O(邻格数)。
4. **Boss 渐变离线化**：Boss 形状固定，按归一化坐标在 `resizeCanvas`/实体创建时建一次 `createRadialGradient`，绘制用 `ctx.translate/scale` 复用（`core.js:18` 已有先例）。玩家渐变（`entities.js:140/173`）缓存为模块级、仅在 `player.w` 变化时重建。边缘告警 4 个 linear gradient（`game.js:1662-1684`）缓存为坐标依赖的单一渐变 + 改 `globalAlpha`。

### P1（高收益，中等工作量）
5. **静态层 OffscreenCanvas 缓存**：背景渐变 + 边框 + HUD 背景衬底预渲染到离屏 canvas，仅 `resizeCanvas`/UI_SCALE 变化时重建，`render()` 改为单次 `drawImage`（HUD 渐变 `_hudGradCache`/`_bgGradCache` 已缓存，扩展即可）。
6. **空间哈希主碰撞**：`systems.js:896-913` 在现有 Y 过滤基础上引入 2D 网格，spores 只比同格/邻格病毒，~12k 比较→数百次。
7. **池化 `bossSpores` 与 `viruses`**：新增 `bossSporePool`（>600）、`virusPool`（~256），`makeBossSpore`/`spawnVirus` 改 `acquire()`+`Object.assign` 重置；`spawnVirus` 内 `weighted` 数组（`entities.js:290-295`）改为模块级复用（`length=0`）。
8. **sin 相位表（fastSin LUT）**：预计算 1024/2048 项 sin 表，`Math.sin(gameTime*k)` 全部改为 `fastSin((gameTime*k)%TAU)`；病毒外观 `sin(i)` 改为生成时预存 `v._spikeOffsets[]`/`v._petalOffsets[]`（`entities.js:958/994`）。可削 80%+ sin 开销。
9. **收敛 `shadowBlur`**：背景粒子/默认粒子（`vfx.js:139-166/806-811`）的 shadowBlur 改为预渲染光晕 sprite 模拟，仅对少量关键粒子（Boss 受击）启用。

### P2（稳健性/小收益）
10. **视锥剔除**：`drawViruses` 循环顶部加 AABB 判断跳过屏外实体（`entities.js:1418`）。
11. **`floatingTexts` 池化** + `emitEvent` 用预分配/轮换对象（`systems.js:1084/1136` / `982-990`）。
12. **合并双指针通道**：`game.js:2799 mousemove` 与 `2920 pointermove` 统一为 Pointer Events。
13. **`getReceptorColor` 改字典**（`RECEPTOR_COLOR_MAP`，`config.js:509`）；病毒受体查询缓存到 `v.receptorId`。
14. **逻辑步上限自适应**：`game.js:2750` 的 `steps<20` 改为按实测帧预算（滚动 FPS）动态收缩，超预算即 `break`，比硬 20 更抗卡顿尖刺。
15. **清理**`_gradCache`/`bossBattleLog`：关卡切换时 `clear()`（防长局增长）。

### 已达标的项（勿改）
- 事件监听器单例（D §1）、绘制路径零 DOM 写（B §4/D §2）、单 rAF 循环（D §5）、`spores`/`particles`/`ringShock` 对象池且满了不 spawn（B §3.1/C §3）、`viruses`/`bossSpores`/`gameEvents` 原地压缩与上限（C §4）。

## 4. 合并简化示例（关键重构片段）

### 缓存 difficulty / gene context（消除 P0 头号分配源）
```js
// 在 gameLoop playing 分支或 initGame 时计算一次；难度/基因变化才失效
var _frameDiff = null;          // 单局恒定，initGame 时赋值
var _frameGeneCtx = null;       // 仅激活基因变化时重建
function invalidateFrameCaches() { _frameGeneCtx = getGeneLinkContext(); }

// 热路径（原 systems.js:935/1129/1172/1256/2675 等）全部改读：
//   _frameDiff.viralLoadMult / _frameDiff.mismatchMul / _frameDiff.atpGain
//   _frameGeneCtx.shieldResistBonus / ...
```

### 病毒外观 sin 预存（消除每帧每病毒 13 次冗余 sin）
```js
// spawnVirus 内（entities.js:314）：生成时算一次几何偏移
v._spikeOffsets = [];
for (let i = 0; i < 8; i++) v._spikeOffsets.push(Math.sin(i*1.7)); // 与帧无关
// drawViruses 内改为读数组，不再 Math.sin(i*1.7)
```

### 全局 sin LUT
```js
var SIN_LUT = new Float32Array(2048);
for (var i=0;i<2048;i++) SIN_LUT[i] = Math.sin(i/2048*Math.PI*2);
var SIN_TAU = Math.PI*2;
function fastSin(phase){ return SIN_LUT[((phase%SIN_TAU)/SIN_TAU*2048|0)%2048]; }
```

## 5. 落地路线图（建议顺序，基于本审计）

| 阶段 | 内容 | 预期收益 | 风险 |
|------|------|----------|------|
| P0 | 帧首缓存 diff/geneCtx；getActiveGeneLinks dirty flag；溅射 AoE 空间哈希；Boss/玩家渐变离线化 | 削平 GC 锯齿 + 0.3–1.5 ms/帧 | 低（纯读路径重构） |
| P1 | 静态层 OffscreenCanvas；主碰撞空间哈希；bossSpores/viruses 池化；sin LUT + 几何预存；shadowBlur 收敛 | 后期波次/10× 速帧率提升最显著 | 中（碰撞/渲染路径改动需浏览器回归） |
| P2 | 视锥剔除；floatingTexts 池化；双指针通道合并；受体色字典；逻辑步自适应 | 渐进收益、稳健性 | 低 |

## 6. Limitations
- 本次为**静态代码审计**，无运行时 profiler（Chrome DevTools Performance / FPS meter）数据；影响估计基于 2D Canvas 已知开销模型与代码量级推算，建议后续用真实设备 + DevTools 量化验证（尤其 §2.6 sin 占比、§2.3 GC 锯齿）。
- 部分严重度判定依赖高峰期实体数量估算（病毒 60–100、孢子 100–300、Boss 弹幕逼近 600），实际收益随波次/基因 build 浮动。
- 已与既有 `research_report_yeast_defender.md` / `REFACTOR_PLAN_yeast_defender.md` 的架构结论交叉印证（即时模式全量重绘、O(n²) 碰撞、无池化、全局污染等），本审计在其基础上聚焦 JS 运行期开销并给出可落地的缓存/池化/LUT/空间哈希方案。

## References
- [js/game.js — 主循环/渲染/事件监听器](f:/IGEM/game/js/game.js)（gameLoop:2683, 累加器:2748-2760, render:1539-1696, getActiveGeneLinks:1375-1377, atp计算:1191, ethanolTrails.filter:1298, 边缘告警渐变:1662-1684, 监听器:2799-3032）
- [js/systems.js — 碰撞/难度/事件](f:/IGEM/game/js/systems.js)（getDifficultyMultipliers:309, 溅射三重循环:992-1005, spores×viruses:896-913, 每命中分配:982-990/1084/1136, 碰撞热路径:935/1129/1172/1256/2675）
- [js/boss.js — Boss 渐变/弹幕](f:/IGEM/game/js/boss.js)（createRadialGradient:411/419/1012/1043/1126/1178+, makeBossSpore:682-696, executeBossMove:554-675, BOSS_SPORE_CAP:7/1749）
- [js/entities.js — 病毒 spawn/绘制](f:/IGEM/game/js/entities.js)（spawnVirus:286-402, 原地压缩:729-733/886-891, drawViruses:1418, sin脉动:123-133/958/994, isColliding:2995-2999）
- [js/vfx.js — 粒子系统](f:/IGEM/game/js/vfx.js)（背景渐变缓存:88-118, 背景粒子shadowBlur:139-166, 对象池:185/200/239, 每粒子gradient:705, drawParticles:699-813）
- [js/config.js — 基因上下文/受体色](f:/IGEM/game/js/config.js)（getActiveGeneLinks:777, getGeneLinkContext:793, getReceptorColor:509, 受体查询:479-501）
- [js/core.js — GeneRegistry/ObjectPool](f:/IGEM/game/js/core.js)（GeneRegistry:171-231, ObjectPool:52-156, sporesPool:120, getActive每调new:98, compactAlive:28）
- [js/render.js — drawPixelSprite/SPRITE_MANIFEST](f:/IGEM/game/js/render.js)（drawPixelSprite:215, HUD脉动sin:660/716）
- [js/narrative-director.js — 对话浮动](f:/IGEM/game/js/narrative-director.js)（idle浮动sin:774）
