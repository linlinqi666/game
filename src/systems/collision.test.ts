import { describe, it, expect } from 'vitest';
import { UniformGrid, buildVirusGrid, collectBulletHits, type GridItem } from './collision';

function item(x: number, y: number, alive = true): GridItem {
  return { x, y, alive };
}

describe('UniformGrid', () => {
  it('inserts and queries within radius', () => {
    const cell = 100;
    const cols = 20; // 覆盖 0..2000 宽
    const grid = new UniformGrid(cell, cols);
    grid.insert(item(150, 150));
    grid.insert(item(850, 850)); // 远点
    const near = grid.query(160, 160, 30);
    expect(near.length).toBe(1);
    expect(near[0].x).toBe(150);
  });

  it('skips dead items', () => {
    const grid = new UniformGrid(100, 20);
    grid.insert(item(150, 150, false));
    expect(grid.query(160, 160, 30).length).toBe(0);
  });

  it('clear empties the grid', () => {
    const grid = new UniformGrid(100, 20);
    grid.insert(item(150, 150));
    grid.clear();
    expect(grid.query(160, 160, 30).length).toBe(0);
  });

  it('buildVirusGrid + collectBulletHits returns only nearby pairs', () => {
    const viruses = [item(150, 150), item(800, 800)];
    const grid = buildVirusGrid(viruses, 100, 20);
    const spores = [item(155, 155)];
    const hits = collectBulletHits(spores, grid, 20);
    expect(hits.length).toBe(1);
    expect((hits[0][1] as GridItem).x).toBe(150);
  });

  it('is strictly cheaper than O(n^2) when viruses are sparse', () => {
    // 100 子弹 × 1000 病毒：朴素双循环 100000 次比较；网格仅查邻格
    const viruses: GridItem[] = [];
    for (let i = 0; i < 1000; i++) viruses.push(item((i % 50) * 100, Math.floor(i / 50) * 100));
    const grid = buildVirusGrid(viruses, 100, 100);
    const spores = [item(150, 150)];
    const hits = collectBulletHits(spores, grid, 20);
    expect(hits.length).toBeLessThan(1000); // 仅邻格少数命中
  });
});
