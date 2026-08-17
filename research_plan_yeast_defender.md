# 研究计划：酵母卫士 (Yeast Defender) 网页游戏项目技术评估

## 研究目标
以资深网页游戏开发工程师视角，全面评估 f:/IGEM/game 项目（一款竖屏 2D 防线守卫类 HTML5 Canvas 游戏，iGEM 深圳职业技术学院参赛项目）。覆盖维度：技术架构、前端渲染与资源加载、游戏核心循环与状态同步、代码质量、商业化与运营支撑。最终产出含技术风险/性能瓶颈/架构缺陷的逐条优化建议、市场技术竞争力评估，以及接手维护的优先级问题清单。

## 项目初步画像（来自 index.html / GAME-MANUAL.md）
- 纯原生 JS + Canvas 2D，无任何构建工具 / 模块系统 / TypeScript
- index.html 用顺序 <script src> 加载 js/ 下 11 个文件（constants/core/config/entities/systems/boss/vfx/render/stage-reward/narrative-director/game），带 ?v=488 版本号缓存刷新
- 单文件画布 1080x1980，逻辑分辨率=devicePixel，像素风 image-rendering: pixelated
- 排行榜用 localStorage，无服务端交互（单玩家离线游戏）
- scripts/ 下有大量 .cjs 校验/测试脚本，tests/ 仅 .md 文档

## 任务拆分（并行子代理）
### 子代理 A：技术架构 + 代码质量（维度 1 + 5）
- 评估：架构选型（无构建/全局 script/全局变量污染）、模块划分清晰度、可扩展性/可维护性、耦合隐患、演进风险
- 评估：工程规范、设计模式、错误处理、测试覆盖（scripts/*.cjs、tests/）、可维护性与协作短板
- 输出：带 file:line 的具体发现 + 严重度 + 可落地建议

### 子代理 B：前端渲染与资源加载 + 核心循环与状态同步（维度 2 + 3）
- 评估：渲染管线效率（即时模式重绘/offscreen/脏矩形/批处理）、资源加载策略（sprites 预加载/分包/懒加载/缓存/缓存刷新）、内存占用（对象池/数组膨胀）、卡顿/白屏
- 评估：核心循环（固定/可变步长、rAF、delta time）、状态管理、单玩家离线下帧同步/状态同步适用性、碰撞检测效率、对象生命周期
- 输出：带 file:line 具体发现 + 严重度 + 建议

### 子代理 C：商业化与运营支撑（维度 6）
- 评估：活动配置数据驱动程度、版本热更机制（?v=488 + 是否可推配置不重发）、数据埋点、防作弊（localStorage 排行榜可篡改）、支付接入、跨服架构（单玩家离线，标注不适用但评估服务端交互缺失）
- 输出：带 file:line 具体缺口 + 严重度 + 建议

### 子代理 D：市场技术竞争力（Web 研究）
- 用 web_search 研究 2025-2026 网页游戏主流技术栈（Cocos/Laya/Phaser/PixiJS/Egret/Three.js）、市占、WebGL/WebGPU 趋势、小游戏平台、买量与性能预算、商业化必备能力（热更/埋点/防作弊/支付/AB）
- 对比原生 Canvas vs 引擎方案的优劣势（对小型 iGEM 展示项目，简单性也是特性）
- 输出：带数据与来源 URL 的合成报告（中文）

## 微信文章检索（必含）
- 使用 wechat-article-search 技能检索中文网页游戏技术/引擎选型/性能优化/小游戏运营相关文章，关键词如"网页游戏 引擎 选型 2025"、"H5 游戏 性能优化 canvas"、"微信小游戏 技术架构"、"Cocos Creator vs LayaAir"，时间范围 2024-2026
- 将微信文章结论与 Web 检索结果交叉印证，补充中国市场视角

## 最终交付
- f:/IGEM/game/research_report_yeast_defender.md（中文报告，含执行摘要、各维度分析、风险/瓶颈/缺陷清单、逐条优化建议、市场竞争力评估、按紧急度排序的接手维护问题清单、参考来源）
