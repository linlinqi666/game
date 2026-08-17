# 酵母卫士 (Yeast Defender) 系统性重构技术文档

> 版本：v1.0 ｜ 日期：2026-08-17 ｜ 适用项目：f:/IGEM/game
> 定位：iGEM 深圳职业技术学院参赛展示型单机 H5 游戏
> 目标：在不推翻现有可玩版本的前提下，按"绞杀者模式"增量重构，消除全局污染、God Object、帧率依赖、GC 压力与排行榜篡改等系统性隐患，并建立可持续的工程化基础。

---

## 0. 文档范围与现状前提

### 0.1 现状关键证据（来自源码审查）

| 问题域 | 当前事实 | 证据 |
|---|---|---|
| 全局污染 | canvas/ctx/W/H/UI_SCALE/ENTITY_SCALE/PIXEL_SCALE 等以 `var` 挂全局；约 60+ 全局可变状态 | js/constants.js:3033-3041、3036-3173+ |
| God Object | game.js 单文件约 116KB，含主循环、碰撞、输入绑定(2494-2734)、全部 UI 屏幕渲染 | js/game.js:881(update)/1290(collision)/1294(render)/2414(gameLoop)/2494(输入) |
| 状态机缺失 | `gameState` 在 ≥6 文件被直接赋值 | constants.js:3173, systems.js, stage-reward.js, narrative-director.js, game.js, boss.js |
| 构建脆弱 | build.js 用字符串正则合并 11 文件，顺序人工维护，曾漏 render.js 致 v470 残缺版 | scripts/build.js:15-31、:99-104 |
| 版本脱节 | 代码内 GAME_VERSION='v489'，HTML/资源 'v488' | constants.js:3509、render.js:178、index.html:79-89 |
| 首屏缺图 | preloadSprites() 在主循环 playing 分支内首调，无加载阶段 | js/render.js:179-187、js/game.js:725 |
| 对象无池 | 每帧 push 新对象（病毒/孢子/粒子），无复用 | 见 updateSporeArray/updateViruses 热路径 |
| 帧率依赖 | gameLoop 用 `gameSpeedAccum += gameSpeed` 累加，按 rAF 调用次数驱动逻辑步数 | js/game.js:2458-2474 |
| 碰撞 O(n²) | handleBulletVirus 双循环遍历子弹×病毒 | js/game.js:1290-1302 |
| 排行榜明文 | ScoreEntry 直接写 localStorage，无校验 | config/leaderboard.json、GAME-MANUAL.md §十 |

### 0.2 已有可复用资产（务必继承，不要重写）

- `ObjectPool` 类（js/core.js:52）：已有 `maxSize/factory/template`，可直接扩展为通用池。
- `cachedGrad`（core.js:13）：渐变缓存，已在热路径使用，保留。
- `compactAlive`/`countAlive`（core.js:28-50）：原地压缩与计数，避免新数组分配，保留。
- `SPRITE_MANIFEST` + `pixelSpriteCache`（render.js:28-172）：预加载清单与缓存结构，作为新资源管线的数据源。
- 现有 scripts/*.cjs 无头仿真：先保留为集成回归，再逐步替换为真单测。

### 0.3 设计原则

- 绞杀者模式（Strangler Fig）：每阶段都产出可运行版本，旧逻辑按模块被新模块"包裹/替换"，禁止大爆炸重写。
- 兼容展示定位：不强行引入微信小游戏运行时或完整引擎；工程化以"小型可维护"为目标。
- 每步可回滚：每个 Phase 结束都能 git tag，出现回归可立即回退。

---

## 1. 目标架构设计

### 1.1 整体分层（ASCII）

```
┌──────────────────────────────────────────────────────────────┐
│                          index.html (入口)                     │
│   仅保留 <script type="module" src="/src/main.ts"> 一个入口     │
└───────────────────────────────────┬──────────────────────────┘
                                     │ import
┌───────────────────────────────────▼──────────────────────────┐
│                       src/main.ts (引导)                        │
│  创建 EngineContext → 启动 ResourcePipeline(loading) → 起 rAF   │
└───────┬───────────┬───────────┬───────────┬───────────┬────────┘
        │           │           │           │           │
┌───────▼──────┐ ┌──▼─────────┐ ┌▼─────────┐ ┌▼────────┐ ┌▼─────────┐
│  engine/     │ │  state/    │ │ systems/ │ │ render/ │ │ data/    │
│  循环/上下文 │ │  状态机    │ │ 游戏逻辑 │ │  渲染层 │ │ 配置/资源│
│  canvas 管理 │ │  GameStore │ │ 碰撞/ECS │ │ 分层批 │ │ config   │
│  ObjectPool  │ │  FSM       │ │ 波次/Boss│ │ 离屏缓存│ │ manifest │
└───────┬──────┘ └──┬─────────┘ └┬─────────┘ └┬───────┘ └┬─────────┘
        │           │            │            │          │
└───────────────────┴────────────┴────────────┴──────────┴─────────┘
                    全部依赖经 EngineContext 注入，禁止裸全局
```

### 1.2 模块划分（目录 + 职责）

迁移后采用 `src/` 目录 + ES Module（经 Vite 打包），按职责而非按"文件堆"拆分：

| 新模块 | 职责 | 吸收现状 |
|---|---|---|
| `src/engine/context.ts` | EngineContext：持有 canvas/ctx/W/H/SCALE/UI_SCALE/ENTITY_SCALE/PIXEL_SCALE/LAYOUT，统一注入 | constants.js:3033-3060 的全局对象 |
| `src/engine/loop.ts` | 固定步长主循环 + 累加器 | game.js:2414 gameLoop |
| `src/engine/pool.ts` | 通用对象池（扩展现有 ObjectPool） | core.js:52 |
| `src/engine/events.ts` | 轻量事件总线（替代跨文件全局回调） | EffectDispatcher（game.js:1301） |
| `src/state/store.ts` | GameStore：单一数据源（player/viruses/boss/frame/score…） | 60+ 全局状态 |
| `src/state/fsm.ts` | 有限状态机 + transitionTo() | gameState 散写 |
| `src/systems/*.ts` | 波次/病毒/孢子/Boss/碰撞/道具 等纯逻辑 | systems.js/boss.js/entities.js |
| `src/render/layers.ts` | 分层渲染 + OffscreenCanvas 预渲染 | render.js/draw* |
| `src/render/batcher.ts` | 同纹理合批 drawImage | — |
| `src/data/config.ts` | 数据驱动常量（原 config.js） | config.js |
| `src/data/manifest.ts` | SPRITE_MANIFEST + 资源版本 | render.js:28/178 |
| `src/net/leaderboard.ts` | 防篡改排行榜客户端（可选服务端） | localStorage 直写 |

### 1.3 状态管理：GameStore + 状态机

**核心思想**：消除"全局可变大杂烩"。所有游戏状态收敛到 `GameStore`，所有跨模块读写经 store；状态切换走 FSM，杜绝 `gameState = 'xxx'` 散写。

关键数据结构（TypeScript）：

```typescript
// src/state/store.ts
export type GamePhase =
  | 'start' | 'playing' | 'paused' | 'gameover'
  | 'victory' | 'ending' | 'dialogue' | 'stage_reward';

export interface PlayerState {
  x: number; y: number;
  speed: number;            // 2~12 单位/帧（开局滑块）
  invincibleFrames: number; // 受击无敌剩余帧
  atp: number;              // 0~100
  fermentationCd: number;   // 代谢超频冷却帧
}

export interface GameStore {
  phase: GamePhase;
  prevPhase: GamePhase;
  frame: number;            // 整数逻辑帧（替代 gameTime 计数）
  worldTime: number;        // 游戏内世界时间（受 gameSpeed 缩放）
  gameSpeed: number;        // 1.0~3.0
  player: PlayerState;
  viruses: Virus[];
  spores: Spore[];
  boss: Boss | null;
  particles: Particle[];
  score: number;
  viralLoad: number;        // 0~100
  wave: number;
  // …其余状态
  readonly ctx: EngineContext;
}

// src/state/fsm.ts
export class GameFSM {
  private store: GameStore;
  private handlers: Record<GamePhase, {
    onEnter?: (from: GamePhase) => void;
    onExit?: (to: GamePhase) => void;
  }>;
  transitionTo(next: GamePhase): void {
    const from = this.store.phase;
    this.handlers[from]?.onExit?.(next);
    this.store.prevPhase = from;
    this.store.phase = next;     // 唯一写入点
    this.handlers[next]?.onEnter?.(from);
  }
}
```

迁移要点：先用 `window.YD = window.YD || {}` 的中间态把所有全局收口到 `YD`，再把 `YD` 替换为真正的 `GameStore` 单例；`gameState = 'x'` 全部改为 `fsm.transitionTo('x')`。

### 1.4 资源加载管线（ResourcePipeline）

目标：把"首屏无加载阶段"改造为带进度屏的显式三阶段加载，并用 `img.decode()` 保证首帧拿到已解码位图。

```
启动序列（main.ts）
  │
  ├─ Phase A: 引擎初始化（同步）
  │     resizeCanvas / 建 EngineContext / 预渲染静态层
  │
  ├─ Phase B: 资源预加载（异步, 可显示进度）
  │     for each entry in SPRITE_MANIFEST:
  │        img = new Image(); img.src = url + '?v=' + BUILD_VERSION
  │        await img.decode()          // 替代裸 .src，避免同步解码卡顿
  │        pixelSpriteCache[key] = img
  │     → 进度条 0→100%
  │
  └─ Phase C: 进入 'start' 状态，启动 rAF 主循环
```

关键数据结构：

```typescript
// src/data/manifest.ts
export interface SpriteEntry { key: string; src: string; fallbackColor?: string; }
export const SPRITE_MANIFEST: SpriteEntry[] = [ /* 原 render.js:28-172 */ ];
export const BUILD_VERSION = '__BUILD_VERSION__'; // 构建期注入（见 §4.3）

// src/engine/resources.ts
export class ResourcePipeline {
  private cache = new Map<string, HTMLImageElement>();
  async preload(manifest: SpriteEntry[], onProgress: (p: number) => void): Promise<void> {
    const total = manifest.length; let done = 0;
    await Promise.all(manifest.map(async (e) => {
      const img = new Image();
      img.src = `${e.src}?v=${BUILD_VERSION}`;
      try { await img.decode(); } catch { /* 回落色块，不阻塞 */ }
      this.cache.set(e.key, img);
      onProgress(++done / total);
    }));
  }
  get(key: string): HTMLImageElement | undefined { return this.cache.get(key); }
}
```

---

## 2. 核心循环改造

### 2.1 现状问题（精确定位）

当前 `gameLoop`（game.js:2414）在 `playing` 分支里：

```javascript
gameSpeedAccum += gameSpeed;                       // 每个 rAF 回调 +1 次 gameSpeed
while (gameSpeedAccum >= 1.0 && iterations < 20) {
  update();                                        // 一次 rAF 内可能跑多次 update
  if (!frameSkipCollision) collision();
  gameSpeedAccum -= 1.0;
}
gameTime++;                                        // 帧时钟随 rAF 次数增长
```

隐患：逻辑步数由 **rAF 调用次数** 决定，而非真实时间。120Hz 屏上 rAF 每秒触发 120 次，`gameSpeedAccum` 累加两倍速，`update()` 被调用两倍次数 → 游戏快进 2 倍；掉帧时则变慢。这是诊断中"高刷/掉帧设备体验不一致"的根因。

### 2.2 固定步长累加器方案

用 `requestAnimationFrame` 的时间戳计算真实 `dt`，按固定 `SIM_DT`(=1/60s) 消费逻辑步，`gameSpeed` 作为"每秒应消费的固定步数倍率"。

```typescript
// src/engine/loop.ts
const SIM_HZ = 60;
const SIM_DT = 1 / SIM_HZ;          // 固定逻辑步长（秒）
const MAX_FRAME_DT = 0.25;          // 防止切后台回来累加爆炸（替代原 >30 重置）

export class GameLoop {
  private accumulator = 0;
  private lastTs = 0;
  constructor(private store: GameStore, private fsm: GameFSM,
              private step: (dt: number) => void, private draw: (alpha: number) => void) {}

  start() { this.lastTs = performance.now(); requestAnimationFrame(this.tick); }

  private tick = (ts: number) => {
    let frameDt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    if (frameDt > MAX_FRAME_DT) frameDt = MAX_FRAME_DT;   // 切后台保护

    // 每秒应跑 SIM_HZ * gameSpeed 个固定步（gameSpeed 仅放大节奏，不影响帧率无关性）
    this.accumulator += frameDt * SIM_HZ * this.store.gameSpeed;
    let steps = 0;
    while (this.accumulator >= 1 && steps < 20) {
      this.step(SIM_DT);              // 纯逻辑：帧率无关
      this.accumulator -= 1;
      steps++;
    }
    const alpha = this.accumulator - Math.floor(this.accumulator); // 渲染插值因子
    this.draw(alpha);
    requestAnimationFrame(this.tick);
  };
}
```

收益：`update()` 在 60Hz 与 120Hz 屏上**每秒消费相同数量的固定步**（仅绘制次数不同），慢机/快机体验一致；`gameSpeed` 1x~3x 变为"每秒步数倍率"，不再依赖 rAF 频率。原 `gameTime++` 改为在 `step()` 内 `store.frame++`，`worldTime += SIM_DT * gameSpeed`。

迁移要点：保留现有 `update()/collision()` 函数签名（改为接收 `dt` 或无参纯逻辑），仅替换外层驱动；`frameSkipCollision` 隔帧碰撞逻辑可在高 `gameSpeed` 下改为"每 N 步碰撞一次"以保速。

### 2.3 碰撞优化（O(n²) → 近似 O(n)）

现状 `handleBulletVirus`（game.js:1290）双循环子弹×病毒。引入**均匀网格空间哈希**，每固定步重建网格（或脏标记更新），子弹仅检测所在格及邻格。

```typescript
// src/systems/collision.ts
export class UniformGrid {
  private cells = new Map<number, Virus[]>();
  constructor(private cellSize: number, private w: number) {}
  private key(cx: number, cy: number) { return cy * ((this.w / this.cellSize) | 0) + cx; }
  clear() { this.cells.clear(); }
  insert(v: Virus) {
    const cx = (v.x / this.cellSize) | 0, cy = (v.y / this.cellSize) | 0;
    const k = this.key(cx, cy);
    (this.cells.get(k) ?? this.cells.set(k, []).get(k)!).push(v);
  }
  query(x: number, y: number, r: number): Virus[] {
    // 仅遍历 (x±r, y±r) 覆盖的格子
    const res: Virus[] = [];
    const minX = ((x - r) / this.cellSize) | 0, maxX = ((x + r) / this.cellSize) | 0;
    const minY = ((y - r) / this.cellSize) | 0, maxY = ((y + r) / this.cellSize) | 0;
    for (let cy = minY; cy <= maxY; cy++)
      for (let cx = minX; cx <= maxX; cx++)
        res.push(...(this.cells.get(this.key(cx, cy)) ?? []));
    return res;
  }
}
// handleBulletVirus: for each spore → grid.query(spore.x, spore.y, hitR) → 仅邻格病毒
```

格子尺寸取最大病毒直径（约 81px×ENTITY_SCALE），每步 `clear()` 后重新 `insert`（病毒数量有限，重填开销远低于 O(n²)）。后期弹幕/病毒上量时该优化价值显著。

关键数据结构：

```typescript
export interface FixedStepConfig {
  simHz: number;          // 60
  simDt: number;          // 1/60
  maxFrameDt: number;     // 0.25
  maxStepsPerFrame: number; // 20
}
```

---

## 3. 渲染优化策略

### 3.1 分层 + OffscreenCanvas 预渲染（ASCII 图层）

```
┌──────────────────────────── 合成顺序 (每帧) ────────────────────────────┐
│ L0 背景层  (OffscreenCanvas, 仅在 resize/UI_SCALE 变化时重绘)            │
│      → 每帧一次 drawImage(backgroundCanvas)                              │
│ L1 战斗层  (即时模式：病毒/孢子/Boss/粒子)   ← 动态，必须逐帧重绘        │
│ L2 特效层  (OffscreenCanvas 缓存的闪光/渐变)                             │
│ L3 HUD 层  (OffscreenCanvas：顶栏/状态面板/基因槽位框，变化时重绘)       │
│      → 每帧一次 drawImage(hudCanvas)，文字/动态数字叠加绘制              │
└────────────────────────────────────────────────────────────────────────┘
```

实现：`render.js` 的静态 HUD（顶栏渐变、基因槽位框、状态面板底栏，约 render.js:586-640、game.js:212-253）改为首次绘制到 `OffscreenCanvas`，每帧 `drawImage` 贴回；背景渐变已缓存（`_bgGradCache`，vfx.js:112）可合成为单张离屏背景。动态实体（病毒/孢子/Boss/粒子）保持即时重绘。

### 3.2 脏矩形（适用场景）

像素风 + 全屏动画背景下，整屏脏矩形收益有限（几乎每帧全屏变化）。**仅在完全静态的 `start`/`gameover`/`victory`/`ending` 屏启用脏矩形**：这些屏内容不变，仅在交互（按钮高亮/滑块）时重绘脏区，可大幅降功耗。战斗屏不强制脏矩形，避免复杂度。

### 3.3 合批（sprite batching）

把"同纹理/同色"的绘制指令在单次 `save` 内连续 `drawImage`，减少 `save/restore`/`globalAlpha` 配对（render.js 约 42 处）。粒子系统按颜色分组后在一次状态设置下批量绘制（参考 vfx.js:151 已对 `shadowBlur` 单次重置，方向正确，推广到 `globalAlpha`）。

```typescript
// src/render/batcher.ts —— 极简合批：同 key 的 drawImage 累积后一次性 flush
export class SpriteBatcher {
  private batch = new Map<string, { img: HTMLImageElement; rects: Rect[] }>();
  draw(key: string, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
    const b = this.batch.get(key) ?? this.batch.set(key, { img, rects: [] }).get(key)!;
    b.rects.push({ x, y, w, h });
  }
  flush(ctx: CanvasRenderingContext2D) {
    for (const { img, rects } of this.batch.values()) {
      for (const r of rects) ctx.drawImage(img, r.x, r.y, r.w, r.h);
    }
    this.batch.clear();
  }
}
```

### 3.4 对象池（扩展现有 ObjectPool）

`core.js:52` 已有 `ObjectPool`，迁移时扩展为通用池并统一接管病毒/孢子/粒子：

```typescript
// src/engine/pool.ts —— 在 core.js ObjectPool 基础上增加 obtain/release 语义
export class ObjectPool<T extends { alive: boolean }> {
  private free: T[] = [];
  constructor(private factory: () => T, private reset: (o: T) => void) {}
  obtain(): T {
    const o = this.free.pop() ?? this.factory();
    o.alive = true; this.reset(o); return o;
  }
  release(o: T) { o.alive = false; this.free.push(o); }
}
// 用法：spawn 时 viruses.push(pool.obtain())；死亡时 pool.release(v) 并经 compactAlive 压缩
```

配合现有 `compactAlive`（core.js:28）做原地压缩，既消除数组分配又消除对象分配，长局中后期 GC 微卡顿可基本消除。

### 3.5 首屏加载屏

`preloadSprites`（render.js:179）改为 `ResourcePipeline.preload`（§1.4），在 `main.ts` 启动序列 Phase B 执行，并用矢量绘制的轻量 loading 屏（无需任何 PNG）显示进度，完成后才 `fsm.transitionTo('start')`。资源版本统一用 `BUILD_VERSION`（§4.3）替代手写 `?v=488`。

---

## 4. 工程化改进

### 4.1 TypeScript 渐进迁移

不要求一次性改写。推荐三步：

1. **JSDoc 阶段（低风险）**：为关键函数加 JSDoc 类型注解，开启 `tsc --allowJs --checkJs`，先获得类型提示而不改扩展名。
2. **`allowJs` 引入 .ts（中风险）**：新增模块直接写 `.ts`（engine/state/render），老文件保持 `.js` 经 `allowJs` 混编，逐步把老逻辑搬入新 `.ts`。
3. **全量 .ts（收尾）**：老 `.js` 逐个重命名为 `.ts` 并补全类型，最终移除 `allowJs`。

`tsconfig.json` 关键项：

```json
{
  "compilerOptions": {
    "target": "ES2020", "module": "ESNext", "moduleResolution": "bundler",
    "strict": true, "allowJs": true, "checkJs": false,
    "noImplicitAny": true, "isolatedModules": true,
    "lib": ["ES2020", "DOM", "DOM.Iterable"]
  },
  "include": ["src/**/*.ts", "src/**/*.js"]
}
```

### 4.2 构建流程（Vite 替代 build.js 字符串拼接）

`scripts/build.js` 的字符串正则合并（build.js:34-40）无法 Tree-shaking、无法处理 TS、顺序人工维护。改用 Vite：

```bash
npm i -D vite typescript
```

`vite.config.ts`：

```typescript
import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  build: {
    target: 'es2019',
    assetsInlineLimit: 8192,
    rollupOptions: {
      output: {
        // 可选分包：config/manifest 单独 chunk，支持后续"配置热更"基础
        manualChunks: { config: ['src/data/config', 'src/data/manifest'] }
      }
    }
  },
  define: { '__BUILD_VERSION__': JSON.stringify(process.env.BUILD_VERSION || 'dev') }
});
```

收益：依赖由 `import` 静态分析，加载顺序不再人工维护（彻底解决 v470 类问题）；自动压缩、Tree-shaking、内容 hash 资源名（替代 `?v=488`）；`index.html` 仅保留一个 `<script type="module">` 入口。

### 4.3 版本管理（单一来源 + 内容 hash）

- 收敛三处版本号（constants.js:3509 / render.js:178 / index.html:79-89）为单个 `BUILD_VERSION`，由 `vite define` 注入（§4.2 `__BUILD_VERSION__`），杜绝脱节。
- 资源版本不再用 `?v=488` 手写号，改用 Vite 输出的**内容 hash 文件名**（manifest 引用自动带 hash），实现"改了才刷新、没改走强缓存"。
- 发版脚本：`BUILD_VERSION=$(git describe --tags) npm run build`，版本与 git tag 强绑定。

### 4.4 Lint + 测试

**Lint**：引入 ESLint（`typescript-eslint`），制定规则禁止裸 `var`（强制 `no-implicit-globals`），从根上防止再次全局污染；CI 中 `eslint src` 失败即阻断。

**测试分层**：

| 层 | 工具 | 覆盖 | 改造来源 |
|---|---|---|---|
| 单元测试 | Vitest | HP 公式、伤害系数、掉落概率、波次推进等纯函数 | 现有 scripts/*.cjs 的 eval 仿真 → 改为 import 真实模块断言 |
| 集成回归 | Vitest + jsdom/canvas mock | 完整一局流程不崩溃、Boss TTK、波次递进 | 保留 verify_*.cjs 作为基线，迁移为 Vitest 用例 |
| 性能回归 | 自写 benchmark | 固定步长下帧时间、碰撞耗时 | — |

将 `scripts/*.cjs` 中"用 eval 拼接运行"的逻辑改为直接 `import` 被测模块（需先完成 §1 模块拆分），脆弱性大幅下降，且能随重构获得真实回归保护。

---

## 5. 防篡改排行榜方案

### 5.1 现状

`GAME-MANUAL.md §十` 与 `config/leaderboard.json`：ScoreEntry（name/score/wave/time/date）直接 `localStorage.setItem`，无任何校验，控制台一行 `localStorage.setItem('yeastLeaderboard', ...)` 即可刷分——答辩现场演示有被篡改风险。

### 5.2 方案选型（按展示定位分级）

- **轻量级（推荐，纯前端）**：对分数做本地 HMAC 签名（密钥内置，仅防"随手改"），展示场景足够。
- **服务端级（若上云/公众号）**：提交到 Serverless 函数，服务端做校验 + 签名链 + 简单反作弊（如分数与 wave/time 合理性校验），返回签名榜单。

### 5.3 数据结构

```typescript
// src/net/leaderboard.ts
export interface ScoreEntry {
  name: string;        // ≤8 字符
  score: number;       // 葡萄糖得分
  wave: number;
  time: number;        // 存活秒
  date: string;        // ISO
  sig?: string;        // 防篡改签名（轻量/服务端）
}

// 轻量级：HMAC-SHA256( name|score|wave|time|date , 内置密钥 )
function signEntry(e: Omit<ScoreEntry, 'sig'>, key: string): string {
  return hmacSha256(`${e.name}|${e.score}|${e.wave}|${e.time}|${e.date}`, key);
}
// 读取时校验 sig，不匹配则丢弃该条（防止现场被改）
```

### 5.4 服务端流程（可选，Serverless 伪代码）

```
客户端                           Serverless (Node)
  └─ POST /score {entry, sig} ─► 校验 sig + 反作弊规则
                                  (score ≤ f(wave,time) 上限; 同名保留最高)
                                  └─ 存入 KV/DB，返回带服务端签名的榜单
  └─ GET /leaderboard ─────────► 返回签名榜单（客户端验签后展示）
```

反作弊规则示例（服务端）：`maxPlausibleScore = wave * 1000 + time * 5`，超出直接拒收；同城同设备短时间多次提交做频控。展示定位下可仅做轻量级本地签名，上云时再补服务端。

---

## 6. 分阶段实施路线图

> 原则：每 Phase 独立可运行、可回滚；优先消除"正确性/观感"风险，再治理可维护性，最后工程化与可选服务端。

| Phase | 目标 | 关键改动 | 优先级 | 风险 | 回滚 |
|---|---|---|---|---|---|
| **P0** | 修观感/一致性 | ①统一 BUILD_VERSION（§4.3）②首屏加载屏 + `img.decode()`（§1.4/§3.5）③固定步长累加器（§2.2） | **最高** | 低（替换外层驱动，逻辑函数不变） | 保留原 gameLoop 分支 |
| **P1** | 去全局污染 | ①`window.YD` 收口全局 → `GameStore` 单例（§1.3）②`gameState=` 改 `fsm.transitionTo`（§1.3）③对象池接管病毒/孢子/粒子（§3.4）④本地签名排行榜（§5.3） | 高 | 中（状态引用点多，需全量替换） | 保留 YD 中间层可快速回退 |
| **P2** | 工程化 | ①引入 Vite 替代 build.js（§4.2）②ESLint 禁裸全局（§4.4）③迁移碰撞到 UniformGrid（§2.3）④渲染分层 OffscreenCanvas（§3.1） | 中 | 中（构建链变更影响部署） | 保留 build.js 并行的 min 产物 |
| **P3** | 质量与协作 | ①JSDoc/TS 渐进迁移（§4.1）②Vitest 单测覆盖核心数值（§4.4）③合批 Batcher（§3.3） | 中 | 低 | 测试失败不阻塞运行 |
| **P4** | 可选演进 | ①配置分包 + 内容 hash 热更基础（§4.2/§4.3）②Serverless 排行榜（§5.4）③如要扩影响力：PixiJS(WebGL) 渲染后端或轻量 H5 适配 | 低（按需） | 中（引入外部依赖） | 特性开关关闭 |

**风险评估摘要**：P0 风险最低且回报最高（直接解决版本号脱节、首屏缺图、帧率不一致），应最先做；P1 状态收口改动面最大，需配合全量引用搜索与回归测试；P2 构建链变更要保留旧 `build.js` 产物作对照；P4 外部依赖需特性开关。

---

## 7. 关键数据结构定义汇总（TypeScript）

```typescript
// ---- 引擎上下文（替代 constants.js 全局） ----
interface EngineContext {
  canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D;
  W: number; H: number; SCALE: number;
  UI_SCALE: number; ENTITY_SCALE: number; PIXEL_SCALE: number;
  LAYOUT: LayoutConfig;
}

// ---- 游戏单一数据源（替代 60+ 全局） ----
interface GameStore {
  phase: GamePhase; prevPhase: GamePhase;
  frame: number; worldTime: number; gameSpeed: number;
  player: PlayerState; viruses: Virus[]; spores: Spore[];
  boss: Boss | null; particles: Particle[];
  score: number; viralLoad: number; wave: number;
  readonly ctx: EngineContext;
}

// ---- 资源清单 ----
interface SpriteEntry { key: string; src: string; fallbackColor?: string; }

// ---- 排行榜 ----
interface ScoreEntry {
  name: string; score: number; wave: number;
  time: number; date: string; sig?: string;
}

// ---- 固定步长配置 ----
interface FixedStepConfig { simHz: number; simDt: number; maxFrameDt: number; maxStepsPerFrame: number; }
```

---

## 8. 迁移步骤清单（落地 CheckList）

1. [ ] 建立 `src/` 目录与 `vite` 工程，配置 `tsconfig`/`eslint`/`vitest`。
2. [ ] P0：在 `main.ts` 实现 `ResourcePipeline.preload`（含 `img.decode` 与矢量 loading 屏）；用 `GameLoop`（固定步长）替换 `gameLoop` 外层驱动，`update/collision` 函数体暂不动。
3. [ ] P0：收敛 `GAME_VERSION`/`SPRITE_VERSION`/`?v=` 为单一 `BUILD_VERSION`（`vite define` 注入）。
4. [ ] P1：引入 `window.YD` 中间层，把 constants.js 全局收口；再替换为 `GameStore` + `GameFSM`，全量替换 `gameState=` 赋值。
5. [ ] P1：扩展 `core.js ObjectPool` 为通用池，接管 `viruses/spores/particles` 的 obtain/release，配合 `compactAlive`。
6. [ ] P1：排行榜加 `signEntry` 本地签名，读取时验签丢弃非法条。
7. [ ] P2：用 Vite 打包产物替换 `build.js` 字符串合并，保留旧 min 产物对照；ESLint 启用 `no-implicit-globals`。
8. [ ] P2：碰撞改为 `UniformGrid`（§2.3）；渲染静态层改 OffscreenCanvas 预渲染（§3.1）。
9. [ ] P3：JSDoc → `.ts` 渐进迁移；把 `scripts/*.cjs` eval 仿真改写为 Vitest 单测（HP/伤害/掉落/波次）。
10. [ ] P3：渲染合批 `SpriteBatcher` 应用于粒子/同纹理绘制。
11. [ ] P4（按需）：配置分包 + 内容 hash；Serverless 排行榜；或 PixiJS 渲染后端。
12. [ ] 每个 Phase 结束打 `git tag`（如 `refactor/p0`），回归通过再进下一阶段。

---

## 9. 局限与权衡

- 本方案面向"展示/教学"定位，未引入微信小游戏运行时或完整引擎；若团队明确转向商业运营，应重新评估 Cocos/LayaAir 路线（见竞争力评估报告）。
- 固定步长累加器在极端低帧（<10fps）下仍会被 `maxStepsPerFrame=20` 限流，属可接受取舍（避免螺旋死亡）。
- 对象池/合批/OffscreenCanvas 在 1080×1980 像素风当前负载下收益有限，主要为"规模上升/长局"兜底，属预防性优化。
- Serverless 排行榜需部署与后端成本，展示定位下用本地签名即可；是否上云由团队决策。

---

## 参考（项目内证据）

- js/constants.js:3033-3041（全局对象）、3036-3173+（60+ 全局状态）、3509（GAME_VERSION v489）、3173（gameState）
- js/game.js:881(update)/1290(collision)/1294(render)/2414(gameLoop)/2458-2474(gameSpeedAccum 累加)
- js/core.js:13(cachedGrad)/28(compactAlive)/52(ObjectPool)
- js/render.js:28(SPRITE_MANIFEST)/178(SPRITE_VERSION)/179(preloadSprites)
- scripts/build.js:15-31(JS_ORDER)/34-40(字符串压缩)
- index.html:79-89（`<script ?v=488>` 顺序加载）
- GAME-MANUAL.md §十（排行榜 localStorage）
