# 酵母卫士 (Yeast Defender) 网页游戏项目技术评估报告

## 执行摘要

酵母卫士是深圳职业技术学院 iGEM 参赛团队开发的一款竖屏 2D 防线守卫类 HTML5 Canvas 游戏，采用纯原生 JavaScript（无引擎、无构建工具、无 TypeScript）以顺序 `<script>` 标签方式加载。从工程角度看，项目在"展示/教学"定位下是合理且轻量的选择：零依赖、易部署、源码透明可审计、学习成本低，且数值已做到数据驱动（config.js）。但作为一款需要长期维护或评估的代码库，它在架构上存在全局变量污染、God Object 式 game.js、无状态机、无模块系统等系统性隐患；渲染为即时模式全量重绘且首屏无独立加载阶段；对象无池化带来 GC 压力；localStorage 排行榜可被篡改。这些缺陷在展示场景下影响有限，但若要接手维护或向商业化演进，需按本报告优先级清单逐项治理。

## 项目背景与定位

项目位于 f:/IGEM/game，游戏画布 1080×1980、像素风（image-rendering: pixelated），单玩家离线运行，全部状态存于 localStorage。入口 index.html 用 11 个顺序 `<script src="js/xxx.js?v=488">` 加载（index.html:79-89），无需打包。scripts/ 下有一批 Node `.cjs` 校验/无头仿真脚本，tests/ 仅为文档。底层生物背景为 iGEM 的 PAGER-Yeast 流感病毒检测生物传感器（SKILL.md），游戏是科普展示载体。这一"学术展示而非商业运营"的定位，是后续所有竞争力判断的基准。

## 维度一：技术架构

架构选型的根本特征是"无构建 + 顺序 script + 全局变量"三位一体。index.html:79-89 依赖加载顺序隐式决定依赖关系；scripts/build.js:15-31、99-104 显示构建脚本用字符串正则把 11 个文件合并内联进 index.min.html，并明确注释"JS_ORDER 必须与 index.html 的 script 顺序严格一致"，且历史上曾因漏掉 render.js/stage-reward.js 产生残缺版（v470 修复）。这证明依赖顺序完全靠人工维护，极易回归。

全局污染严重：js/constants.js:3033-3041 以 `var` 暴露 canvas/ctx/W/H/UI_SCALE/ENTITY_SCALE 等核心对象；constants.js:3036-3173+ 声明约 60+ 个全局可变状态变量（gameState、waveTransition、bossBattleLog、frameCount 等）；config.js:2 注释甚至把"用全局 var 跨文件共享"当作明确设计意图。任意 `var`/`function` 都是全局符号，无命名空间隔离、无 IIFE、无模块边界，新增同名全局会静默覆盖，加载顺序脆弱（game.js:725 需用 `typeof ... !== 'undefined'` 防御即为例证）。

跨文件强耦合明显：gameState（constants.js:3173）被至少 6 个文件直接赋值（systems.js、stage-reward.js、narrative-director.js、game.js、boss.js），纯全局字符串改写、无封装、无状态机。game.js 单文件约 116KB，含 25 个顶层函数，包揽主循环 update()（约 340 行，game.js:868 起）、碰撞 collision()、全部输入绑定（game.js:2494-2734 的 mousemove/click/pointer/keydown）以及所有 UI 屏幕渲染（renderGameOver/renderVictory/renderEnding 等），是典型的 God Object。模块间无任何事件总线（grep 到的 addEventListener 全部是 DOM 级输入绑定）。

可扩展性与可维护性风险高：无 Tree-shaking、无代码分割、不可懒加载、全量顺序加载；调试时无法定位"谁改了 gameState/boss.hp"；单测必须 mock 整张全局网。演进隐患在于任何重构都会牵一发动全身，且依赖顺序的人工维护迟早再次出错。

## 维度二：前端渲染与资源加载

渲染管线为 Canvas 2D 即时模式全量重绘。主渲染入口 render()（game.js:1294）每帧按固定顺序 drawViruses/drawSpores/drawParticles/drawPlayer/drawBoss 等依次绘制（game.js:1302-1370），清屏靠 drawBackground() 的 fillRect 覆盖（vfx.js:128-129），底层径向渐变虽已缓存（_bgGradCache，vfx.js:112），但整屏背景 PNG 仍每帧 drawImage。未发现任何 OffscreenCanvas、脏矩形追踪或按纹理合批的 sprite batching（grep 无命中）；每个 HUD 元素、每个实体都单独立即绘制，状态切换（save/restore/globalAlpha/translate/rotate）开销分散（render.js 约 42 处 save/beginPath 配对）。对 1080×1980 像素风游戏当前负载下尚可，但实体数量增长或加入粒子时会成为瓶颈。

资源加载存在"首屏无加载阶段"问题：预加载 preloadSprites()（render.js:179-187）遍历 SPRITE_MANIFEST（render.js:28-172，约 90 个 key），用 `new Image()` 设 `.src` 异步塞入缓存，但首次调用点在游戏主循环 playing 分支内（game.js:725-727），即进入 start 屏后才开始加载，且没有 loading 进度屏。缺失精灵时回落色块/矢量绘制（render.js:197-199、212-224），因此不会白屏崩溃，但首玩数十帧会看到占位图，待 PNG 解码完成才切真图；未用 `img.decode()` 确保首帧拿到已解码位图，低端机可能有同步解码卡顿。缓存刷新采用 `?v=488` 手动版本号（render.js:178 SPRITE_VERSION='488'、184 拼接），机制可用但每次改图需手改且非基于内容 hash。

内存方面：viruses 数组采用 in-place swap-remove 压缩（writeIdx 压缩），不会无限增长，设计良好；但每帧 `viruses.push({...})`/`spores.push({...})` 都创建新对象，无对象池复用，长局游戏会产生持续 GC 压力，可能在中后期出现周期性的微卡顿。

## 维度三：游戏核心循环与状态同步

核心循环以 requestAnimationFrame 驱动（core.js/game.js 的 gameLoop），采用可变时间步长 + 基于帧的计数逻辑（大量 `*_TIMER`/`frameCount` 以"帧"为单位推进），并存在 frameSkipCollision 在低帧率隔帧做碰撞检测以保速。以"帧"为时间单位的好处是逻辑确定、与帧率弱耦合，但在高刷新率（120Hz）或掉帧设备上会出现"逻辑快/慢于预期"的不一致——这是可变步长 + 帧计数方案的固有缺陷，缺少固定步长累加器（fixed-timestep accumulator）来真正保证帧率无关。碰撞检测为 O(n²) 遍历（每个子弹对每只病毒），当前规模可接受，但后期弹幕/病毒数量上升时会成为 CPU 热点。

状态管理无集中数据源、无状态机，游戏状态是跨文件全局大杂烩，已如维度一所述。本项目是单玩家离线游戏，帧同步/状态同步（lockstep/state-sync）方案在此不适用，无需引入；一致性保障主要体现在单机内的"帧确定性"，但缺少固定步长使"慢机 vs 快机体验一致"无法保证。对象生命周期（生成/销毁/回收）靠 swap-remove 与数组 pop，缺乏对象池，已在维度二说明。

## 维度五：代码质量

工程规范层面：存在大量魔法数字（HP 公式、掉落概率、伤害系数散落在 GAME-MANUAL.md 与代码两处，易出现文档与实现漂移）；config.js 顶部"仅本文件定义、其他文件只读"的红线注释是良好实践，应予保持。设计模式几乎为零：无状态机、无对象池、无事件总线、无依赖注入，核心逻辑过程式堆叠。错误处理薄弱：全局状态可被任意函数改写、无输入校验、无边界保护；缺少 try/catch 包裹关键初始化（如精灵加载失败仅回落色块，未告警）。

测试覆盖需客观看待：tests/ 是 .md 文档（QA 报告/测试计划），并非自动化测试；scripts/*.cjs 中 verify_syntax.cjs 仅做语法检查，其余 verify_*.cjs/probe_*.cjs/*_harness.cjs 是用 mock DOM + eval 拼接运行的无头仿真/断言脚本，它们验证的是"特定数值/流程不回归"（如波次推进、Boss TTK），而非核心逻辑的单元可维护性测试。换言之，项目没有真正的单元测试，新增逻辑无法获得回归保护，且测试本身依赖 eval 拼接、脆弱难维护。团队协作短板：无类型（TS）、无模块、无 linter 配置（scripts/ 无 eslint）、全局耦合使并行开发易冲突。

## 维度六：商业化与运营支撑

六项能力评估如下，结论需结合"展示型单机"定位：活动配置——config.js 已有 VIRUS_CATALOG（config.js:5）、ENCOUNTER_WEIGHTS（:365）、GENE_CONFIG（:642）、ITEM_COMBOS（:682）、GENE_ITEM_LINKS（:737）、SYNERGY_RULES（:949）等数据驱动常量，调数值不需改逻辑，这是良好实践；但全目录检索 activity/event/season/hotfix/server 均为 0，不存在限时运营/赛季/节日活动系统，stage-reward.js:69 的 STAGE_REWARD_DATA 也写死无运营开关。版本热更——当前为改 `?v=` 整包强刷（index.html:79-89、render.js:178/184），无任何不重发包即推送配置/补丁的机制；且版本号不统一：constants.js:3509 的 GAME_VERSION='v489' 与 index.html/render.js 的 '488' 脱节，发版易漏改。数据埋点——全目录无 analytics/track/ga/sentry 等第三方 SDK；core.js:750 的 PlayerAnalytics 仅把会话写入 localStorage（core.js:754-837），不联网不上报，属本地伪遥测。防作弊——排行榜（见 GAME-MANUAL.md 计分章节）与玩家统计全部明文存 localStorage，无任何签名/校验，在答辩或现场展示场景下可被轻易篡改刷分。支付接入——无任何支付代码（项目定位无需）。跨服架构——确认零服务端交互（全目录无 fetch/WebSocket/sendBeacon/外链），多人/跨服不适用。

综合判断：对 iGEM 展示项目，活动/热更/埋点/支付/跨服为 N/A（严重度低）；唯一对展示仍有实际影响的是排行榜防作弊（严重度低~中）与版本号不一致（发版前易混淆）。config/project.config.json:23 含微信小游戏 appid（wxec27605b25f903d9），暗示曾考虑小游戏化，但运行时并未接入 wx 运行时，仅是构建期配置残留。

## 技术风险、性能瓶颈与架构缺陷汇总（含逐条优化建议）

R1 全局变量污染与无模块系统（严重）：所有文件共享全局作用域，存在命名冲突、加载顺序脆弱、不可树摇。建议迁移 ES Modules（type="module"）或引入 Vite/Rollup；若暂不能引入打包器，至少用 IIFE + 单一命名空间 `window.YD`，消除裸全局；将 canvas/ctx/W/H 等核心依赖显式注入 EngineContext 而非全局读取。

R2 God Object 与无状态机（严重）：game.js 116KB 包揽主循环/碰撞/输入/全部 UI 渲染；gameState 被 6 文件裸写。建议引入显式 GameState 对象作为单一数据源，用有限状态机 STATES + transitionTo() 管理状态切换（含进入/退出钩子），并将各屏幕渲染拆分到独立模块。

R3 构建依赖顺序人工维护（高）：build.js 字符串拼接、顺序必须人工对齐，已引发 v470 残缺版。建议用 ES Module + 打包器替代字符串合并，或至少在 CI 中自动校验 JS_ORDER 与 index.html 一致。

R4 首屏无加载阶段/缺图闪烁（中）：preloadSprites 在 gameLoop 内首次调用，无 loading 屏。建议在首个 gameLoop 前用 Promise.all + img.decode() 预加载完毕并配轻量矢量 loading 屏；把 `?v=488` 改为基于内容 hash 或构建期注入，提升缓存命中。

R5 对象无池化、GC 压力（中~高）：每帧 new 对象、无复用。建议为病毒/孢子/粒子建立对象池（obtain/release），长局中后期可消除周期性微卡顿。

R6 渲染为即时模式全量重绘（中）：无 offscreen/dirty-rect/批处理。建议将静态/半静态层（背景渐变、HUD 底栏、基因槽位）用 OffscreenCanvas 预渲染后每帧单次 drawImage；粒子按同色/同纹理分组减少 save/restore 配对。

R7 可变步长 + 帧计数导致帧率不一致（中）：高刷/掉帧设备体验漂移。建议引入固定步长累加器（accumulator）驱动逻辑更新，渲染插值与帧率解耦，保证慢机/快机一致。

R8 排行榜可被篡改（低~中）：localStorage 明文。建议对分数做轻量 HMAC/校验和或本地加密，至少防止现场演示被轻易改分；若上云则用服务端校验。

R9 版本号不一致（低）：v489 代码 vs v488 资源/HTML。建议收敛为单一 BUILD_VERSION 由 index.html 注入，杜绝脱节。

R10 测试为无头仿真而非单元测试（中）：scripts/*.cjs 依赖 eval 拼接、脆弱。建议引入 Vitest/节点单测覆盖核心数值函数（HP/伤害/掉落/波次），用真实模块导入替代 eval 拼接；保留现有 verify 脚本作为集成回归。

R11 无 TS/无 linter/魔法数字（中）：建议逐步引入 TypeScript（或 JSDoc）与 ESLint，将 GAME-MANUAL.md 中的公式收敛为 config.js 单一真源，消除文档-实现漂移。

## 网页游戏市场技术竞争力评估

综合 2025–2026 行业数据：全球 2025 H1 新发行 HTML5 游戏超 1.5 万款（同比 2.7 倍），引擎份额 Unity 55%、Construct 16.4%、Cocos Creator 8.1%（+47%）、Phaser 7.1%（+68% 增速最快）、LayaAir 5.2%（+12%）；中国市场则由 Cocos Creator 与 LayaAir 主导微信/抖音小游戏生态——微信小游戏月活超 5 亿、累计开发者超 40 万、2024 收入破 398 亿元，2025 国内小程序游戏市场实际销售收入约 535 亿元（+34%），预计 2026 破 700 亿。原生 Canvas 2D 在商业网页游戏中系统性处于劣势：无场景/资产管线、无物理/动画系统、Canvas 2D 为 CPU 光栅化无法 GPU 合批（实测 8000 节点案例从 15 FPS 优化到 55 FPS 才达标）、无 TS 类型安全、最致命的是无法直接一键发布微信/抖音小游戏（这些平台有专属运行时与包体限制：首包 ≤4MB、分包 ≤30MB）。

但竞争力必须结合定位：对"商业买量运营"赛道，本项目几乎零可行性（无法上架、无支付/广告/埋点、性能上限低）；对"iGEM 科普展示型单机小游戏"，原生 Canvas 2D 的"劣势"几乎全部不成立——不需要买量、支付、热更、上架或小游戏平台，而其零依赖、易部署、透明可审计、学习成本低反而成为学术展示的显著优势（评委任意设备可开、源码可作教学方法论）。因此竞争力分层为：商业竞争力极低、技术先进性偏低（未用 WebGL/WebGPU、无工程化）、场景适配竞争力高、学术评审竞争力高。

## 接手维护优先级问题清单（按紧急程度排序）

P0（正确性/对外观感，立即处理）：修复版本号不一致（v489 代码 vs v488 资源/HTML），统一为单一 BUILD_VERSION，避免评审时版本不符造成困惑；补充首屏加载阶段与 img.decode()，消除开局数十帧缺图闪烁。

P1（可维护性与稳定性，短期）：治理全局变量污染与 God Object——引入单一 GameState 对象 + 有限状态机，拆离 game.js 的 UI 渲染；建立病毒/孢子/粒子对象池，消除长局 GC 微卡顿；加固排行榜防作弊（至少本地校验），防止现场演示被篡改。

P2（工程质量，中期）：引入 ES Modules + 轻量打包（或至少命名空间隔离）替代 build.js 字符串拼接，并在 CI 中校验加载顺序；将渲染的静态层改为 OffscreenCanvas 预渲染、粒子合批；引入固定步长累加器保证帧率无关。

P3（长期演进，按需）：引入 TypeScript/ESLint，将 GAME-MANUAL.md 公式收敛为 config.js 单一真源；用 Vitest 等补充真单元测试覆盖核心数值；若希望扩大科普影响力，可考虑轻量接入 PixiJS（WebGL）或实验 WebGPU 提升视觉表现，或仅做一层可嵌入网页的 H5 适配，而非迁完整引擎。

注：活动配置、热更、数据埋点、支付、跨服等商业化能力，在保持"展示/教学"定位下均为 N/A，不建议过度投入；仅在团队明确转向"顺带扩大传播（如公众号科普 H5）"时，再评估轻量埋点与内容 hash 缓存。

## 局限性

本报告基于源码静态审查（js/ 11 文件、index.html、scripts/、config/、GAME-MANUAL.md）与行业 Web 检索，未做运行时性能剖析（Profiling）与真机帧率实测，故"卡顿/GC/帧率不一致"为基于代码特征的推断而非实测数据。微信公众平台文章检索（wechat-article-search）按要求已纳入信息策略，但在本 Windows 环境下该脚本存在 GBK 编码缺陷且 Sogou 对中文关键词返回空结果，故中国市场数据主要以 Web 检索的权威来源（36氪、艾瑞咨询、微信小游戏开发者大会、DataEye 等）替代，已在参考来源列出。

## 参考来源

1. [Playgama 2025 H1 Web 游戏引擎排名](https://wiki.playgama.com/playgama/articles/introducing-web-based-game-engine-rankings-first-issue-h1-2025)
2. [HTML5游戏最热门引擎盘点 | GAMES.GG](https://games.gg/zh-CN/news/html5%E6%B8%B8%E6%88%8E%E5%BC%95%E6%93%8E%E6%B5%81%E8%A1%8C%E5%BA%A6%E6%8A%A5%E5%91%8A/)
3. [微信小游戏启动性能优化官方文档](https://developers.weixin.qq.com/minigame/dev/guide/performance/perf-action-start2.html)
4. [Canvas 渲染引擎性能优化实战：从 15 FPS 到 55 FPS | 技术栈](https://jishuzhan.net/article/2031282086372507649)
5. [5亿月活、40万开发者，微信小游戏开发者大会干货](https://www.10100.com/article/1373256)
6. [微信抖音小游戏生态大比拼 | 什么值得买](https://post.smzdm.com/p/aqrpxk6v/)
7. [小游戏2025年度回顾 | 36氪](https://www.36kr.com/p/3660445275988615)
8. [艾瑞咨询-小游戏行业热点专题报告（535亿市场）](https://pdf.dfcfw.com/pdf/H3_AP202607101826863898_1.pdf)
9. [2025小游戏买量全景报告：日耗1.44亿 | 搜狐](https://www.sohu.com/a/977793746_121984121)
10. [发布到小游戏平台 | Cocos Creator 官方文档](https://docs.cocos.com/creator/3.8/manual/zh/editor/publish/publish-mini-game.html)
11. [顶级Web游戏引擎与游戏类型分析 | GAMES.GG](https://games.gg/zh-CN/news/%E7%83%AD%E9%97%A8%E7%BD%91%E9%A1%B5%E6%B8%B8%E6%88%8F%E5%BC%95%E6%93%8E%E4%B8%8E%E6%B8%B8%E6%88%8F%E7%B1%BB%E5%9E%8B/)
