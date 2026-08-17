// 启动入口（迁移目标，见 REFACTOR_PLAN §1.1 / §1.4）
// 当前 index.html 仍用顺序 <script> 加载 js/*.js（P0 阶段）。本文件是 P2 引入 Vite 后的目标入口：
// 创建 EngineContext → 启动 ResourcePipeline(loading) → 起 FixedStepLoop。
// 现阶段不接入 index.html，仅作为迁移骨架与单元测试载体。

import { FixedStepLoop, DEFAULT_STEP_CFG } from './engine/loop';
import { ResourcePipeline, type SpriteEntry } from './engine/resources';
import { GameFSM } from './state/fsm';
import { createStore } from './state/store';

const BUILD_VERSION = '__BUILD_VERSION__';

export function bootstrap(canvas: HTMLCanvasElement, manifest: SpriteEntry[]): GameFSM {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D context unavailable');

  const store = createStore();
  const fsm = new GameFSM('loading');
  const resources = new ResourcePipeline(BUILD_VERSION);

  // 阶段 B：异步预加载（含 decode），完成后进入 start
  resources.preload(manifest, (p) => {
    store.score = Math.round(p * 100); // 占位：实际应更新 loading 进度 UI
  }).then(() => fsm.transitionTo('start'));

  // 阶段 C：固定步长主循环
  const loop = new FixedStepLoop(
    DEFAULT_STEP_CFG,
    (dt) => { store.frame++; store.worldTime += dt * store.gameSpeed; },
    () => { /* render(fsm.phase, store) 在 P2 接入 */ },
  );
  loop.speed = store.gameSpeed;
  loop.start();

  return fsm;
}
