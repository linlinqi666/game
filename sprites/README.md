# 精灵图目录规范 (sprites/)

> 像素化工程 PIXEL-ENG-01 接入骨架。美术资产（.png / .webp）按此结构交付，
> 引擎通过 `SPRITE_MANIFEST`（`js/render.js`）异步预加载，缺失时由
> `drawPixelSprite()` 回落占位色块，游戏始终可玩。

## 目录结构

```
sprites/
├── player/     # 玩家酵母（idle/glow/ferment/hit 等状态）
├── viruses/    # 15 种普通病毒（见 §命名）
├── bosses/     # 6 种 Boss（H1N1 / H3N2 / H5N1 / H1N2 / H5N6 / H7N9）
├── npcs/       # 人群 crowd_0..5 + 对话 NPC 立绘
├── ui/         # 顶栏图标 / 面板 9-slice / 光标 / Logo
├── bg/         # 阶段背景 bg_stage1..4 + bg_start
├── effects/    # 孢子 / Boss孢子 / 噬菌体 / 粒子
└── fonts/      # 像素字体（webfont 通过 CSS 加载，不走 Image 缓存）
```

## 命名规范

- 玩家酵母：`player_yeast_<state>_<frame>.png`
  - 例：`player_yeast_idle_01.png`、`player_yeast_glow_01.png`、`player_yeast_ferment_01.png`、`player_yeast_hit_01.png`
- 普通病毒：`virus_<type>_<frame>.png`
  - 例：`virus_influenza_01.png`、`virus_rhinovirus_01.png`、`virus_mumps_01.png`
  - type 取值（与 `VIRUS_CATALOG` 一致）：`influenza / rhinovirus / adenovirus / coronavirus / rsv / influenzab / influenzac / parainfluenza3 / hmpv / bocavirus / evd68 / hpev / reovirus / measles / mumps`
- Boss：`boss_<type>_<state>.png`
  - 例：`boss_h1n1_idle.png`、`boss_h5n1_charge.png`、`boss_h7n9_reveal.png`
  - type 取值：`h1n1 / h3n2 / h5n1 / h1n2 / h5n6 / h7n9`
- 人群：`crowd_<index>.png`（index 0..5）
- NPC 立绘：`npc_<id>.png`（任务 C 后引路人统一为 `npc_echoyeast.png`；id 见叙事文档）
- 孢子 / 特效：`spore_01.png`、`boss_spore_01.png`、`phage_01.png`、`kill_particle.png`、`ethanol.png`、`shield.png`、`cough.png`、`capsid.png`、`spark.png`
- UI：`icon_pause.png`、`icon_atp_battery.png`、`icon_virusload.png`、`icon_combo.png`、`icon_ferment.png`、`pixel_cursor.png`、`logo_yeast.png`、`panel_9slice.png`
- 背景：`bg_stage1.png` … `bg_stage4.png`、`bg_start.png`

## 规格要点（详见 design/art/pixel-art-bible.md）

- **像素网格**：`PIXEL_SCALE = 3`（引擎实际常量 `js/constants.js:3057`，权威值）。原生尺寸 = 逻辑尺寸 ÷ 3。
  - 精英精灵 162×162 逻辑 = 原生 54×54；混编 174×174 = 原生 58×58。交付按此网格，零半像素模糊。
- **硬边**：交付硬 alpha（1-bit）优先，边缘清晰无羽化；发光层可 8-bit 软 alpha。
- **有限色板**：单材质 3–4 级色阶，禁用平滑渐变；与 `COL` 同源。
- **帧率**：idle 8fps，受击/死亡 12fps；逐帧，禁用程序化补间。
- 放置后即被 `SPRITE_MANIFEST` 自动预加载，无需改调用方。

## 字体说明

`sprites/fonts/` 仅作资产归档。像素字体（方舟像素 / Pixelify Sans）通过
`@font-face` + CSS 加载（见 pixel-art-bible §6），**不走 `spriteCache` 的 Image 预加载**。
