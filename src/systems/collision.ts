// 均匀网格空间哈希（迁移目标，见 REFACTOR_PLAN §2.3）
// 将 O(n²) 的"子弹 × 病毒"双循环降为近似 O(n)：每步重建网格，子弹仅检测所在格及邻格。
// 当前 js/game.js 的 handleBulletVirus 仍为 O(n²)；本模块是 P2b 接入 harness 验证后的替换目标。

export interface GridItem {
  x: number;
  y: number;
  alive: boolean;
  // 允许附加业务字段（hp/半径等），查询只按位置，不做语义判断
  [k: string]: unknown;
}

export class UniformGrid {
  private cells = new Map<number, GridItem[]>();

  constructor(
    private readonly cellSize: number,
    private readonly cols: number, // = ceil(W / cellSize)
  ) {}

  private key(cx: number, cy: number): number {
    return cy * this.cols + cx;
  }

  clear(): void {
    this.cells.clear();
  }

  insert(it: GridItem): void {
    if (!it.alive) return;
    const cx = Math.floor(it.x / this.cellSize);
    const cy = Math.floor(it.y / this.cellSize);
    const k = this.key(cx, cy);
    let arr = this.cells.get(k);
    if (!arr) {
      arr = [];
      this.cells.set(k, arr);
    }
    arr.push(it);
  }

  // 返回 (x,y) 半径 r 覆盖的格内所有元素（含重复，调用方自行去重/距离判定）
  query(x: number, y: number, r: number): GridItem[] {
    const res: GridItem[] = [];
    const minX = Math.floor((x - r) / this.cellSize);
    const maxX = Math.floor((x + r) / this.cellSize);
    const minY = Math.floor((y - r) / this.cellSize);
    const maxY = Math.floor((y + r) / this.cellSize);
    for (let cy = minY; cy <= maxY; cy++) {
      for (let cx = minX; cx <= maxX; cx++) {
        const arr = this.cells.get(this.key(cx, cy));
        if (arr) for (const it of arr) res.push(it);
      }
    }
    return res;
  }
}

// 由病毒数组重建网格（每固定步调用一次）
export function buildVirusGrid(viruses: GridItem[], cellSize: number, cols: number): UniformGrid {
  const grid = new UniformGrid(cellSize, cols);
  for (const v of viruses) grid.insert(v);
  return grid;
}

// 子弹命中候选对收集：返回 [子弹, 病毒] 候选，具体距离/半径判定交由调用方
export function collectBulletHits(
  spores: GridItem[],
  grid: UniformGrid,
  hitR: number,
): Array<[GridItem, GridItem]> {
  const hits: Array<[GridItem, GridItem]> = [];
  for (const s of spores) {
    if (!s.alive) continue;
    for (const v of grid.query(s.x, s.y, hitR)) {
      if (!v.alive) continue;
      hits.push([s, v]);
    }
  }
  return hits;
}
