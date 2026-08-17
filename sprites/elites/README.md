# sprites/elites/ — 精英 Mini-Boss 像素精灵落盘目录

> **状态：空目录，尚未出图。**
> 本目录用于存放 8 个精英 × 3 态（共 24 张）的像素精灵 PNG：
> `elite_<family>_{idle,hurt,attack}.png`
> 其中 `family ∈ {adeno, influenzab, hmpv, boca, rsv, measles, mumps, mixed}`。

## 生成方式
- 提示词批次见 `design/art/elite-prompt-batch.md`（P0 idle 8 条 + P1 hurt/attack 各 8 条）。
- 规格见 `design/art/elite-sprites-spec.md`；调色板见 `design/art/pixel-art-bible.md` §2。
- **未实际出图**：文本生成模型无法直接产出符合 spec 的硬像素/无抗锯齿/limited palette/精确 54×54（混编 58×58）精灵，
  AI 出图后须按 `pixel-art-bible.md` 附录 A 手动像素修整，方可落盘。严禁伪造资产。

## 规格要点
- idle 逻辑 162×162（原生 54×54）；混编 idle 174×174（原生 58×58）；RSV 扁椭圆 162×132（原生 54×44）。
- PNG（PNG-8 索引色优先），透明背景，1-bit 硬 alpha（光效可 8-bit 软 alpha）。
- 命名/注册约定见 `design/art/elite-manifest.md` §2。
