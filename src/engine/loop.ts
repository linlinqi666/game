// 固定步长主循环（迁移目标，见 REFACTOR_PLAN §2.2）
// 用法：new FixedStepLoop(cfg, step, draw).start()
// gameSpeed 仅放大"每秒逻辑步数"，渲染与逻辑帧率解耦，高刷/掉帧设备体验一致。

export interface FixedStepConfig {
  simHz: number;             // 逻辑步频，通常 60
  simDt: number;             // 单步时长（秒）= 1 / simHz
  maxFrameDt: number;        // 单帧最大时间，防切后台回来累加爆炸（螺旋死亡）
  maxStepsPerFrame: number;  // 单帧最多步数，兜底性能
}

function now(): number {
  return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
}

export class FixedStepLoop {
  private accumulator = 0;
  private lastTs = 0;
  private running = false;
  speed = 1; // gameSpeed：1.0~3.0

  constructor(
    private readonly cfg: FixedStepConfig,
    private readonly step: (dt: number) => void,
    private readonly draw: (alpha: number) => void,
  ) {}

  start(): void {
    this.lastTs = now();
    this.running = true;
    requestAnimationFrame(this.tick);
  }

  stop(): void {
    this.running = false;
  }

  private tick = (ts: number): void => {
    if (!this.running) return;
    let frameDt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    if (frameDt > this.cfg.maxFrameDt) frameDt = this.cfg.maxFrameDt;
    if (frameDt < 0) frameDt = 0;

    this.accumulator += frameDt * this.cfg.simHz * this.speed;
    let steps = 0;
    while (this.accumulator >= 1 && steps < this.cfg.maxStepsPerFrame) {
      this.step(this.cfg.simDt);
      this.accumulator -= 1;
      steps++;
    }
    if (this.accumulator > this.cfg.maxStepsPerFrame) this.accumulator = 0;

    const alpha = this.accumulator - Math.floor(this.accumulator);
    this.draw(alpha);
    requestAnimationFrame(this.tick);
  };
}

export const DEFAULT_STEP_CFG: FixedStepConfig = {
  simHz: 60,
  simDt: 1 / 60,
  maxFrameDt: 0.25,
  maxStepsPerFrame: 20,
};
