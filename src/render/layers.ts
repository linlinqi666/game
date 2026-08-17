// 静态层离屏缓存（迁移目标，见 REFACTOR_PLAN §3.1）
// 背景渐变、HUD 底栏、基因槽位框等半静态内容绘制到 OffscreenCanvas，每帧一次性 drawImage 贴回，
// 替代 render.js 中每帧数十次 save/beginPath/roundRect/fill。当前 js/render.js 仍为即时重绘；
// 本模块是 P2b（在 resize/UI_SCALE 变化时重绘、战斗层保持即时）的替换目标。

export type LayerDraw = (ctx: CanvasRenderingContext2D) => void;

export class StaticLayerCache {
  private canvas: HTMLCanvasElement | OffscreenCanvas | null = null;
  private dirty = true;

  constructor(
    private w: number,
    private h: number,
    private draw: LayerDraw,
  ) {
    this.invalidate();
  }

  invalidate(): void {
    this.dirty = true;
  }

  private ensure(): void {
    if (this.canvas) return;
    this.canvas =
      typeof OffscreenCanvas !== 'undefined'
        ? new OffscreenCanvas(this.w, this.h)
        : Object.assign(document.createElement('canvas'), { width: this.w, height: this.h });
  }

  // 仅在 dirty 时重绘一次；返回可直接 drawImage 的图像源
  get(): CanvasImageSource {
    if (this.dirty) {
      this.ensure();
      const c = this.canvas as HTMLCanvasElement | OffscreenCanvas;
      const ctx = c.getContext('2d') as CanvasRenderingContext2D;
      ctx.clearRect(0, 0, this.w, this.h);
      this.draw(ctx);
      this.dirty = false;
    }
    return this.canvas as CanvasImageSource;
  }

  resize(w: number, h: number): void {
    this.w = w;
    this.h = h;
    const c = this.canvas as (HTMLCanvasElement | OffscreenCanvas & { width: number; height: number }) | null;
    if (c) {
      c.width = w;
      c.height = h;
    }
    this.invalidate();
  }
}
