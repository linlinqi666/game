// 同纹理合批绘制（迁移目标，见 REFACTOR_PLAN §3.3）
// 把"同 key 的 drawImage"累积后一次性 flush，减少 render.js 中约 42 处 save/restore/globalAlpha 配对开销。
// 当前 js/render.js 仍逐项即时绘制；本模块是 P2b（粒子/同纹理精灵分组）的替换目标。

export interface BatchRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export class SpriteBatcher {
  private batches = new Map<string, { img: CanvasImageSource; rects: BatchRect[] }>();

  draw(key: string, img: CanvasImageSource, x: number, y: number, w: number, h: number): void {
    let b = this.batches.get(key);
    if (!b) {
      b = { img, rects: [] };
      this.batches.set(key, b);
    }
    b.rects.push({ x, y, w, h });
  }

  flush(ctx: CanvasRenderingContext2D): void {
    for (const { img, rects } of this.batches.values()) {
      for (const r of rects) ctx.drawImage(img, r.x, r.y, r.w, r.h);
    }
    this.batches.clear();
  }

  get pending(): number {
    let n = 0;
    for (const b of this.batches.values()) n += b.rects.length;
    return n;
  }
}
