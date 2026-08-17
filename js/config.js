// ============================================================
// config.js — Data configurations (var for cross-file access)
// ============================================================

var VIRUS_CATALOG = {
  // ===== 普通病毒 =====
  viruses: [
    {
      type: 'influenza',
      nameCn: t('virus.influenza.name'),
      nameEn: t('virus.influenza.name_en'),
      desc: t('virus.influenza.desc'),
      bioDesc: t('virus.influenza.bio'),
      color: '#A5D6A7',
      size: 54,
      baseHp: 7.5, // v484方案B(S1): 5→7.5 (×1.5)
      baseSpeed: 0.4,
      mechanics: ['标准体积与血量，无特殊被动效果','击杀提供标准ATP与葡萄糖收益','载量结算完全受动态减伤制约'],
      variants: [
        { level: 1, strain: 'H1N1 季节性株', hpMul: 1.0, spMul: 1.0 },
        { level: 2, strain: 'H3N2 变异株', hpMul: 1.8, spMul: 1.25 },
        { level: 3, strain: 'H5N1 高致病株', hpMul: 3.0, spMul: 1.5 },
      ]
    },
    {
      type: 'rhinovirus',
      nameCn: t('virus.rhinovirus.name'),
      nameEn: t('virus.rhinovirus.name_en'),
      desc: t('virus.rhinovirus.desc'),
      bioDesc: t('virus.rhinovirus.bio'),
      color: '#90CAF9',
      size: 42,
      baseHp: 4.5, // v484方案B(S1): 3→4.5 (×1.5)
      baseSpeed: 0.5,
      mechanics: ['体积缩小30%，速度提升20%，命中率天然更低','受击15%概率触发左右闪避，抵消单次伤害','碰撞玩家时短暂降低弹道精度30%，持续2秒'],
      variants: [
        { level: 1, strain: 'RV-A 型', hpMul: 1.0, spMul: 1.0 },
        { level: 2, strain: 'RV-B 型', hpMul: 1.8, spMul: 1.25 },
        { level: 3, strain: 'RV-C 型', hpMul: 3.0, spMul: 1.5 },
      ]
    },
    {
      type: 'adenovirus',
      nameCn: t('virus.adenovirus.name'),
      nameEn: t('virus.adenovirus.name_en'),
      desc: t('virus.adenovirus.desc'),
      bioDesc: t('virus.adenovirus.bio'),
      color: '#80DEEA',
      size: 60,
      baseHp: 9.6, // v484方案B(S1): 8→9.6 (×1.2)
      baseSpeed: 0.32,
      mechanics: ['体积增大20%，血量厚实，自带20%固定伤害减免','实体可完全阻挡玩家弹道，掩护身后病毒','击杀后3秒残留衣壳碎片，仍可阻挡弹道'],
      variants: [
        { level: 1, strain: 'AdV-5 型', hpMul: 1.0, spMul: 1.0 },
        { level: 2, strain: 'AdV-7 型', hpMul: 1.8, spMul: 1.25 },
        { level: 3, strain: 'AdV-14 型', hpMul: 3.0, spMul: 1.5 },
      ]
    },
    {
      type: 'coronavirus',
      nameCn: t('virus.coronavirus.name'),
      nameEn: t('virus.coronavirus.name_en'),
      desc: t('virus.coronavirus.desc'),
      bioDesc: t('virus.coronavirus.bio'),
      color: '#FFF9C4',
      size: 54,
      baseHp: 7.5, // v484方案B(S1): 5→7.5 (×1.5)
      baseSpeed: 0.44,
      mechanics: ['上半屏潜伏态（半透明，不被自动索敌）','过中线后显形并加速冲刺','碰撞玩家时黏附减速40%，持续1.5秒'],
      variants: [
        { level: 1, strain: 'HCoV-OC43', hpMul: 1.0, spMul: 1.0 },
        { level: 2, strain: 'SARS-CoV', hpMul: 1.8, spMul: 1.25 },
        { level: 3, strain: 'MERS-CoV', hpMul: 3.0, spMul: 1.5 },
      ]
    },
    {
      type: 'rsv',
      nameCn: t('virus.rsv.name'),
      nameEn: t('virus.rsv.name_en'),
      desc: t('virus.rsv.desc'),
      bioDesc: t('virus.rsv.bio'),
      color: '#CE93D8',
      size: 48,
      baseHp: 4.5, // v484方案B(S1): 3→4.5 (×1.5)
      baseSpeed: 0.48,
      mechanics: ['多只靠近时自动融合为合胞体（血量叠加、体积翻倍）','合胞体击破后分裂为2只残血小型个体','近距接触玩家时降低射击频率15%'],
      variants: [
        { level: 1, strain: 'RSV-A 亚型', hpMul: 1.0, spMul: 1.0 },
        { level: 2, strain: 'RSV-B 亚型', hpMul: 1.8, spMul: 1.25 },
        { level: 3, strain: 'RSV Long 株', hpMul: 3.0, spMul: 1.5 },
      ]
    },
    // ===== v460: 新增 10 种呼吸道病毒（非甲流，不享受甲流权重） =====
    {
      type: 'influenzab',
      nameCn: t('virus.influenzab.name'),
      nameEn: t('virus.influenzab.name_en'),
      desc: t('virus.influenzab.desc'),
      bioDesc: t('virus.influenzab.bio'),
      color: '#F48FB1',
      size: 52,
      baseHp: 7.5, // v484方案B(S1): 5→7.5 (×1.5)
      baseSpeed: 0.40,
      mechanics: ['无动物中间宿主，抗原漂移慢，L2/L3 速度加成低于 IAV','击杀固定掉落 1 个基因选项（偏好 special / utility 槽）','不享受甲流权重倾斜'],
      variants: [
        { level: 1, strain: 'B/Victoria', hpMul: 1.0, spMul: 1.0 },
        { level: 2, strain: 'B/Yamagata', hpMul: 1.6, spMul: 1.2 },
        { level: 3, strain: 'B/重配株', hpMul: 2.6, spMul: 1.4 },
      ]
    },
    {
      type: 'influenzac',
      nameCn: t('virus.influenzac.name'),
      nameEn: t('virus.influenzac.name_en'),
      desc: t('virus.influenzac.desc'),
      bioDesc: t('virus.influenzac.bio'),
      color: '#A1887F',
      size: 46,
      baseHp: 6, // v484方案B(S1): 4→6 (×1.5)
      baseSpeed: 0.38,
      mechanics: ['仅感染上呼吸道，常驻上半屏但移动慢','不享受甲流权重，击杀掉落略低于标准'],
      variants: [
        { level: 1, strain: 'C/Sao Paulo', hpMul: 1.0, spMul: 1.0 },
        { level: 2, strain: 'C/Kanagawa', hpMul: 1.4, spMul: 1.15 },
        { level: 3, strain: 'C/重配株', hpMul: 2.0, spMul: 1.3 },
      ]
    },
    {
      type: 'parainfluenza3',
      nameCn: t('virus.parainfluenza3.name'),
      nameEn: t('virus.parainfluenza3.name_en'),
      desc: t('virus.parainfluenza3.desc'),
      bioDesc: t('virus.parainfluenza3.bio'),
      color: '#5C6BC0',
      size: 58,
      baseHp: 7.5, // v484方案B(S1): 5→7.5 (×1.5)
      baseSpeed: 0.42,
      mechanics: ['F 蛋白诱导合胞体，靠近 RSV 时融合加速（机制暂缓）','多只靠近自动融合为合胞体（机制暂缓）','按正确 size/hp/speed/color 生成 + fallback 绘制'],
      variants: [
        { level: 1, strain: 'PIV-3a', hpMul: 1.0, spMul: 1.0 },
        { level: 2, strain: 'PIV-3b', hpMul: 1.8, spMul: 1.25 },
        { level: 3, strain: 'PIV-3/重症株', hpMul: 3.0, spMul: 1.5 },
      ]
    },
    {
      type: 'hmpv',
      nameCn: t('virus.hmpv.name'),
      nameEn: t('virus.hmpv.name_en'),
      desc: t('virus.hmpv.desc'),
      bioDesc: t('virus.hmpv.bio'),
      color: '#26A69A',
      size: 56,
      baseHp: 6, // v484方案B(S1): 4→6 (×1.5)
      baseSpeed: 0.40,
      mechanics: ['上半屏潜伏态（半透明，不被自动索敌），过中线后显形并加速冲刺','黏附减速玩家 30%，持续 1.5 秒（机制暂缓，仅保留潜行显形）','复用 coronavirus 潜行更新/绘制逻辑'],
      variants: [
        { level: 1, strain: 'hMPV-A', hpMul: 1.0, spMul: 1.0 },
        { level: 2, strain: 'hMPV-B', hpMul: 1.7, spMul: 1.2 },
        { level: 3, strain: 'hMPV/流行株', hpMul: 2.8, spMul: 1.45 },
      ]
    },
    {
      type: 'bocavirus',
      nameCn: t('virus.bocavirus.name'),
      nameEn: t('virus.bocavirus.name_en'),
      desc: t('virus.bocavirus.desc'),
      bioDesc: t('virus.bocavirus.bio'),
      color: '#EF9A9A',
      size: 28,
      baseHp: 3.4, // v484方案B(S1): 2→3.4 (×1.7)
      baseSpeed: 0.55,
      mechanics: ['体积极小（命中箱 ×0.7），天然难命中；速度最快','血量极低，击杀收益偏低（dropRate 0.8）'],
      variants: [
        { level: 1, strain: 'HBoV-1', hpMul: 1.0, spMul: 1.0 },
        { level: 2, strain: 'HBoV-2', hpMul: 1.5, spMul: 1.15 },
        { level: 3, strain: 'HBoV/共感染株', hpMul: 2.2, spMul: 1.3 },
      ]
    },
    {
      type: 'evd68',
      nameCn: t('virus.evd68.name'),
      nameEn: t('virus.evd68.name_en'),
      desc: t('virus.evd68.desc'),
      bioDesc: t('virus.evd68.bio'),
      color: '#FFB74D',
      size: 40,
      baseHp: 4.5, // v484方案B(S1): 3→4.5 (×1.5)
      baseSpeed: 0.52,
      mechanics: ['小且快（speed 高），命中箱略小（×0.85）','碰撞玩家时附加短暂"无力"减益（射速 −15%，机制暂缓）'],
      variants: [
        { level: 1, strain: 'EV-D68/原型', hpMul: 1.0, spMul: 1.0 },
        { level: 2, strain: 'EV-D68/流行株', hpMul: 1.7, spMul: 1.2 },
        { level: 3, strain: 'EV-D68/AFM株', hpMul: 2.6, spMul: 1.4 },
      ]
    },
    {
      type: 'hpev',
      nameCn: t('virus.hpev.name'),
      nameEn: t('virus.hpev.name_en'),
      desc: t('virus.hpev.desc'),
      bioDesc: t('virus.hpev.bio'),
      color: '#78909C',
      size: 34,
      baseHp: 3.4, // v484方案B(S1): 2→3.4 (×1.7)
      baseSpeed: 0.50,
      mechanics: ['体积小速度快','受击 20% 概率分裂为 2 个微型残影（机制暂缓），击杀收益偏低'],
      variants: [
        { level: 1, strain: 'HPeV-1', hpMul: 1.0, spMul: 1.0 },
        { level: 2, strain: 'HPeV-3', hpMul: 1.5, spMul: 1.15 },
        { level: 3, strain: 'HPeV/重症株', hpMul: 2.2, spMul: 1.3 },
      ]
    },
    {
      type: 'reovirus',
      nameCn: t('virus.reovirus.name'),
      nameEn: t('virus.reovirus.name_en'),
      desc: t('virus.reovirus.desc'),
      bioDesc: t('virus.reovirus.bio'),
      color: '#8D6E63',
      size: 50,
      baseHp: 7.2, // v484方案B(S1): 6→7.2 (×1.2)
      baseSpeed: 0.34,
      mechanics: ['双层衣壳物理屏障极强：自带 25% 固定伤害减免','实体可完全阻挡玩家弹道（仿腺病毒），速度最慢'],
      variants: [
        { level: 1, strain: 'Reo-1', hpMul: 1.0, spMul: 1.0 },
        { level: 2, strain: 'Reo-2', hpMul: 1.8, spMul: 1.25 },
        { level: 3, strain: 'Reo/3型', hpMul: 3.0, spMul: 1.5 },
      ]
    },
    {
      type: 'measles',
      nameCn: t('virus.measles.name'),
      nameEn: t('virus.measles.name_en'),
      desc: t('virus.measles.desc'),
      bioDesc: t('virus.measles.bio'),
      color: '#FF7043',
      size: 56,
      baseHp: 7.5, // v484方案B(S1): 5→7.5 (×1.5)
      baseSpeed: 0.44,
      mechanics: ['F 蛋白介导合胞体，聚集形成多核巨细胞（机制暂缓）','按正确 size/hp/speed/color 生成 + fallback 绘制'],
      variants: [
        { level: 1, strain: 'MeV/疫苗株', hpMul: 1.0, spMul: 1.0 },
        { level: 2, strain: 'MeV/野毒株', hpMul: 1.8, spMul: 1.25 },
        { level: 3, strain: 'MeV/重症株', hpMul: 3.0, spMul: 1.5 },
      ]
    },
    {
      type: 'mumps',
      nameCn: t('virus.mumps.name'),
      nameEn: t('virus.mumps.name_en'),
      desc: t('virus.mumps.desc'),
      bioDesc: t('virus.mumps.bio'),
      color: '#AB47BC',
      size: 54,
      baseHp: 6, // v484方案B(S1): 4→6 (×1.5)
      baseSpeed: 0.40,
      mechanics: ['碰撞玩家时附加"腮腺肿胀"减益（移速 −10%，机制暂缓）','包膜 HN 使其可借飞沫短暂水平横移（机制暂缓）'],
      variants: [
        { level: 1, strain: 'MuV/疫苗株', hpMul: 1.0, spMul: 1.0 },
        { level: 2, strain: 'MuV/野毒株', hpMul: 1.7, spMul: 1.2 },
        { level: 3, strain: 'MuV/重症株', hpMul: 2.8, spMul: 1.45 },
      ]
    },
  ],
  // ===== Boss 病毒 =====
  bosses: [
    { 
      id: 'boss_h1n1', 
      nameCn: t('system.boss.H1N1'), 
      nameEn: t('virus.boss_h1n1.name_en'), 
      waveRule: 'Wave 5, 20, 35...', 
      hpFormula: '(400 + 波次×100) × 4', 
      attack: '扇形散射弹幕（5-8颗，120°）', 
      special: '25%HP阈值触发全宽幅弹幕', 
      desc: t('virus.boss_h1n1.desc'),
      bioDesc: t('virus.boss_h1n1.bio'),
      color: '#A5D6A7',
      mechanics: ['常驻上半区，扇形散射弹幕（5-8颗，120°）','血量每降25%触发全宽幅弹幕「流行扩散」','所有弹幕受动态减伤制约，发酵可平稳输出']
    },
    { 
      id: 'boss_h3n2', 
      nameCn: t('system.boss.H3N2'), 
      nameEn: t('virus.boss_h3n2.name_en'), 
      waveRule: 'Wave 10, 25, 40...', 
      hpFormula: '(400 + 波次×100) × 5', 
      attack: '三形态切换：速射/螺旋/裂弹', 
      special: '形态切换频率随血量加快', 
      desc: t('virus.boss_h3n2.desc'),
      bioDesc: t('virus.boss_h3n2.bio'),
      color: '#FFE0B2',
      mechanics: ['速射形态：瞄准弹+抗性+30%','螺旋形态：双螺旋弹幕+横移+50%','裂弹形态：大型弹分裂+防御-30%受伤害提升']
    },
    { 
      id: 'boss_h5n1', 
      nameCn: t('system.boss.H5N1'), 
      nameEn: t('virus.boss_h5n1.name_en'), 
      waveRule: 'Wave 15, 30, 45...', 
      hpFormula: '(400 + 波次×100) × 6', 
      attack: '重型阻挡弹+追踪弹+蓄力大招', 
      special: '蓄力大招「器官侵袭」无视减伤', 
      desc: t('virus.boss_h5n1.desc'),
      bioDesc: t('virus.boss_h5n1.bio'),
      color: '#FFCDD2',
      mechanics: ['重型阻挡弹+快速追踪弹（2颗）','弹幕无视动态减伤，载量×2','蓄力大招「器官侵袭」：+30载量+暂停ATP3秒']
    },
    // ===== v460: 新增 3 种甲流重配变体 Boss（均享受甲流权重） =====
    {
      id: 'boss_h1n2',
      nameCn: t('system.boss.H1N2'),
      nameEn: t('virus.boss_h1n2.name_en'),
      waveRule: 'Wave 20, 40...',
      hpFormula: '(400 + 波次×100) × 5.2',
      attack: '扇形散射+抗原漂移',
      special: '重配爆发（topRain 全屏倾泻）',
      desc: t('virus.boss_h1n2.desc'),
      bioDesc: t('virus.boss_h1n2.bio'),
      color: '#FFCC80',
      mechanics: ['上半区常驻，H1 大流行扩散（fan60）与 N2 抗原漂移（random）交替','血量≤50% 进入「重配爆发」，叠加 topRain 全屏倾泻','4 moves 组合实现，无需新状态']
    },
    {
      id: 'boss_h5n6',
      nameCn: t('system.boss.H5N6'),
      nameEn: t('virus.boss_h5n6.name_en'),
      waveRule: 'Wave 25, 45...',
      hpFormula: '(400 + 波次×100) × 10',
      attack: '重型阻挡+六向加速',
      special: 'N6 快速裂解（孢子速度+15%）',
      desc: t('virus.boss_h5n6.desc'),
      bioDesc: t('virus.boss_h5n6.bio'),
      color: '#FF8A65',
      mechanics: ['重型阻挡弹+快速追踪（blockerTracking）+ 六向加速（sixWayAccel）','N6 快速裂解：boss 孢子速度整体 +15%','血量≤30% 触发「禽源强袭」：megaCharged 巨型孢子×2']
    },
    {
      id: 'boss_h7n9',
      nameCn: t('system.boss.H7N9'),
      nameEn: t('virus.boss_h7n9.name_en'),
      waveRule: 'Wave 30, 50...',
      hpFormula: '(400 + 波次×100) × 7.6',
      attack: '隐形弹幕+裂弹',
      special: '低致病伪装（60%血显性化）',
      desc: t('virus.boss_h7n9.desc'),
      bioDesc: t('virus.boss_h7n9.bio'),
      color: '#F06292',
      mechanics: ['主弹幕 stealth 半透明隐形孢子 + splitter 大型可分裂孢子','血量≤60% 触发「显性化」：丢弃隐形，切到 aimed+splitter','偏闪避、中高 HP，与 H5N6 硬刚形成对比']
    },
    {
      id: 'boss_iav',
      nameCn: '甲流病毒·终末株',
      nameEn: 'Influenza A · Terminal',
      waveRule: 'Wave 20 (终末)',
      hpFormula: '1000×1.5^(波次/5-1) × 1.8（硬核×1.9）',
      attack: '全屏弧缘弹幕+螺旋+倾泻',
      special: '巨型弧缘（仅露顶弧）+ 半血狂暴',
      desc: '席卷战场的终末型甲流，庞大球壳仅露上半弧横亘屏幕顶端，HA 受体全域锁定，弹幕如潮、低血狂暴。',
      bioDesc: '终末型甲型流感病毒，巨型球壳仅见其顶弧，HA 受体全域锁定，须以 HA 抗体(键1)持续压制。',
      color: '#8E24AA',
      mechanics: ['近圆巨体仅露上半弧（宽占屏幕100%，突显庞大）','弹幕由弧缘多点喷发、覆盖全屏','血量≤50% 触发「终末狂暴」：弹速/弹量/伤害提升']
    },
  ]
};

// ===== v460: 加权随机遭遇表（甲流权重不平等 · 维度2） =====
// IAV 占 32%；10 种新病毒各 6%（共 60%）；4 种现有非甲流各 2%（共 8%）。
// spawnVirus() 仅在当前可用类型里筛出权重，按权重随机选取。
var ENCOUNTER_WEIGHTS = {
  influenza: 32,
  influenzab: 6, influenzac: 6, parainfluenza3: 6, hmpv: 6,
  bocavirus: 6, evd68: 6, hpev: 6, reovirus: 6, measles: 6, mumps: 6,
  rhinovirus: 2, adenovirus: 2, coronavirus: 2, rsv: 2,
};

// ===== v460: 甲流 Boss 集合（享受 boss 池独占 + 基因权重倾斜 · 维度1/维度4） =====
var INFLUENZA_BOSS_SET = { H1N1: 1, H3N2: 1, H5N1: 1, H1N2: 1, H5N6: 1, H7N9: 1 };

// ===== v460: 甲流相关基因（A2/A6/A7）— rollGenePool 中权重 ×1.5（lv2 ×1.8） =====
var INFLUENZA_GENE_SET = { A2: 1, A6: 1, A7: 1 };

// ===== 道具图鉴数据（保留 · R1；原「基因组合进化图鉴」GENE_COMBO_CATALOG 已移除，见下方移除说明） =====

var ITEM_CATALOG = [
  {
    id: 'bomb', name: t('item.bomb.name'), en: t('item.bomb.name_en'), icon: '◆',
    color: '#FFA726',
    desc: t('item.bomb.desc'),
    strategy: t('item.bomb.strategy'),
  },
  {
    id: 'rapid', name: t('item.rapid.name'), en: t('item.rapid.name_en'), icon: '⚡',
    color: '#FFF9C4',
    desc: t('item.rapid.desc'),
    strategy: t('item.rapid.strategy'),
  },
  {
    id: 'damage', name: t('item.damage.name'), en: t('item.damage.name_en'), icon: '◎',
    color: '#E57373',
    desc: t('item.damage.desc'),
    strategy: t('item.damage.strategy'),
  },
  {
    id: 'multi', name: t('item.multi.name'), en: t('item.multi.name_en'), icon: '✦',
    color: '#AB47BC',
    desc: t('item.multi.desc'),
    strategy: t('item.multi.strategy'),
  },
  {
    id: 'shield_crowd', name: t('item.shield_crowd.name'), en: t('item.shield_crowd.name_en'), icon: '◈',
    color: '#90CAF9',
    desc: t('item.shield_crowd.desc'),
    strategy: t('item.shield_crowd.strategy'),
  },
  {
    id: 'freeze', name: t('item.freeze.name'), en: t('item.freeze.name_en'), icon: '❄',
    color: '#26C6DA',
    desc: t('item.freeze.desc'),
    strategy: t('item.freeze.strategy'),
  },
  {
    id: 'cluster', name: t('item.cluster.name'), en: t('item.cluster.name_en'), icon: '↻',
    color: '#AB47BC',
    desc: t('item.cluster.desc'),
    strategy: t('item.cluster.strategy'),
  },
  {
    id: 'chain', name: t('item.chain.name'), en: t('item.chain.name_en'), icon: '⛓',
    color: '#FFA726',
    desc: t('item.chain.desc'),
    strategy: t('item.chain.strategy'),
  },
];

// ============================================================
// R2 核心动词重写 — 受体集合 + 抗原家族标签（familyTag↔receptorType 单一来源）
// 识别(receptor-specific bind) → 表达(荧光) → 报告(biosensor 读数) 与 PAGER 真实机制同构。
// 红线：本映射仅在 config.js 定义；entities / systems / render / vfx 只读取，绝不重复定义。
// ============================================================
// 键位重排（任务 B）：索引 0/1/2/3 自然对应数字键 1/2/3/4。
// NK 受体由「按 3」改为「按 2」——只需把 R_NAKED 提到索引 1（key 2），
// 面板数字角标与 keyLegend 文案随索引自动/同步更新，下游代码零改动。
var RECEPTOR_DEFS = [
  { id: 'R_HA',    short: 'HA',  nameCn: t('receptor.R_HA.name'),    color: '#4FC3F7', desc: t('receptor.R_HA.desc') },
  { id: 'R_NAKED', short: 'NK',  nameCn: t('receptor.R_NAKED.name'), color: '#81C784', desc: t('receptor.R_NAKED.desc') },
  { id: 'R_ENV',   short: 'ENV', nameCn: t('receptor.R_ENV.name'),   color: '#FFB74D', desc: t('receptor.R_ENV.desc') },
  { id: 'R_PIC',   short: 'PIC', nameCn: t('receptor.R_PIC.name'),   color: '#BA68C8', desc: t('receptor.R_PIC.desc') },
];

// 抗原家族标签（familyTag）→ 受体 id（病毒类型 → 家族 的单一来源）
var VIRUS_FAMILY = {
  // 正黏病毒科（HA 型血凝素受体）
  influenza: 'orthomyxo', influenzab: 'orthomyxo', influenzac: 'orthomyxo', parainfluenza3: 'orthomyxo',
  // 包膜病毒科（通用包膜受体）
  coronavirus: 'enveloped', hmpv: 'enveloped', measles: 'enveloped', mumps: 'enveloped',
  // 裸核病毒（无包膜受体）
  adenovirus: 'naked', reovirus: 'naked', rhinovirus: 'naked',
  // 小 RNA 肺嗜性病毒（小核糖核酸病毒受体）
  rsv: 'picorna', bocavirus: 'picorna', evd68: 'picorna', hpev: 'picorna',
};

// 家族标签 → 受体 id
var FAMILY_RECEPTOR = {
  orthomyxo: 'R_HA',
  enveloped: 'R_ENV',
  naked: 'R_NAKED',
  picorna: 'R_PIC',
};

// Boss 类型 → 家族标签（Boss 均为甲流重配株，归属 orthomyxo）
var BOSS_FAMILY = {
  H1N1: 'orthomyxo', H3N2: 'orthomyxo', H5N1: 'orthomyxo',
  H1N2: 'orthomyxo', H5N6: 'orthomyxo', H7N9: 'orthomyxo', IAV: 'orthomyxo',
};

// 弱结合减速参数（不匹配时：仅减速、不直接漏过、容错）
var WEAK_BIND_SLOW_FACTOR = 0.45;   // 速度降至 45%
var WEAK_BIND_DURATION = 90;        // 持续帧数（约 1.5s）
// 新家族首次出现 assist 高亮（硬核档默认关闭；见 difficulty 逻辑）
var ASSIST_HIGHLIGHT_DEFAULT = true;

// 取得病毒类型的受体 id（单一来源查询）
function getReceptorForVirusType(type) {
  const fam = VIRUS_FAMILY[type];
  if (!fam) return null;
  return FAMILY_RECEPTOR[fam] || null;
}
// 取得 Boss 类型的受体 id
function getReceptorForBossType(bossType) {
  const fam = BOSS_FAMILY[bossType];
  if (!fam) return null;
  return FAMILY_RECEPTOR[fam] || null;
}
// v472: 精英 Mini-Boss 家族键 → 受体 id 单一映射（MINI_BOSS_FAMILY 值是病毒型键，非 FAMILY_RECEPTOR 键）
// 主 Boss 的 familyTag 已是受体 id（R_ 开头），混编精英无单一受体 → null（渲染层画灰色「?」）
var MINI_BOSS_FAMILY_TO_RECEPTOR = {
  adeno: 'R_NAKED', influenzab: 'R_HA', hmpv: 'R_ENV', boca: 'R_PIC',
  rsv: 'R_PIC', measles: 'R_ENV', mumps: 'R_ENV', mixed: null,
};
// 统一受体查询：familyKey 可能是受体 id（主 Boss.familyTag）或 Mini-Boss 家族键（MINI_BOSS_FAMILY 值）
function getReceptorForFamilyKey(familyKey) {
  if (!familyKey) return null;
  if (typeof familyKey === 'string' && familyKey.indexOf('R_') === 0) return familyKey; // 已是受体 id
  return (typeof MINI_BOSS_FAMILY_TO_RECEPTOR !== 'undefined') ? (MINI_BOSS_FAMILY_TO_RECEPTOR[familyKey] || null) : null;
}
// 结合判定（唯一语义权威在 systems.js 调用处；此函数仅做受体匹配查询）
// 返回 true=有效结合(effective bind)，false=弱结合(weak bind)
function isEffectiveBind(activeReceptorId, receptorId) {
  if (!activeReceptorId || !receptorId) return false; // 无受体=弱结合（容错，不致死）
  return activeReceptorId === receptorId;
}
// 取得受体颜色（HUD 指示 / 荧光迸发配色）
function getReceptorColor(id) {
  const d = RECEPTOR_DEFS.find(r => r.id === id);
  return d ? d.color : '#FFFFFF';
}

// ===== 基因组合进化图鉴数据（GENE_COMBO_CATALOG）已移除 · R1 =====
// 组合进化的「实时检测/提示」仍由 SYNERGY_RULES（config.js 下方）驱动，
// 其 system.synergy.* 文案保留；本图鉴数据表为冗余 codex，R1 安全删除。

var DEFEAT_MESSAGES = {

  influenza: {
    title: t('system.defeat.influenza.title'),
    sections: [
      t('system.defeat.influenza.sections.0'),
      t('system.defeat.influenza.sections.1')
    ]
  },
  rhinovirus: {
    title: t('system.defeat.rhinovirus.title'),
    sections: [
      t('system.defeat.rhinovirus.sections.0'),
      t('system.defeat.rhinovirus.sections.1')
    ]
  },
  adenovirus: {
    title: t('system.defeat.adenovirus.title'),
    sections: [
      t('system.defeat.adenovirus.sections.0'),
      t('system.defeat.adenovirus.sections.1')
    ]
  },
  coronavirus: {
    title: t('system.defeat.coronavirus.title'),
    sections: [
      t('system.defeat.coronavirus.sections.0'),
      t('system.defeat.coronavirus.sections.1')
    ]
  },
  rsv: {
    title: t('system.defeat.rsv.title'),
    sections: [
      t('system.defeat.rsv.sections.0'),
      t('system.defeat.rsv.sections.1')
    ]
  },
  influenzab: {
    title: t('system.defeat.influenzab.title'),
    sections: [
      t('system.defeat.influenzab.sections.0'),
      t('system.defeat.influenzab.sections.1')
    ]
  },
  influenzac: {
    title: t('system.defeat.influenzac.title'),
    sections: [
      t('system.defeat.influenzac.sections.0'),
      t('system.defeat.influenzac.sections.1')
    ]
  },
  parainfluenza3: {
    title: t('system.defeat.parainfluenza3.title'),
    sections: [
      t('system.defeat.parainfluenza3.sections.0'),
      t('system.defeat.parainfluenza3.sections.1')
    ]
  },
  hmpv: {
    title: t('system.defeat.hmpv.title'),
    sections: [
      t('system.defeat.hmpv.sections.0'),
      t('system.defeat.hmpv.sections.1')
    ]
  },
  bocavirus: {
    title: t('system.defeat.bocavirus.title'),
    sections: [
      t('system.defeat.bocavirus.sections.0'),
      t('system.defeat.bocavirus.sections.1')
    ]
  },
  evd68: {
    title: t('system.defeat.evd68.title'),
    sections: [
      t('system.defeat.evd68.sections.0'),
      t('system.defeat.evd68.sections.1')
    ]
  },
  hpev: {
    title: t('system.defeat.hpev.title'),
    sections: [
      t('system.defeat.hpev.sections.0'),
      t('system.defeat.hpev.sections.1')
    ]
  },
  reovirus: {
    title: t('system.defeat.reovirus.title'),
    sections: [
      t('system.defeat.reovirus.sections.0'),
      t('system.defeat.reovirus.sections.1')
    ]
  },
  measles: {
    title: t('system.defeat.measles.title'),
    sections: [
      t('system.defeat.measles.sections.0'),
      t('system.defeat.measles.sections.1')
    ]
  },
  mumps: {
    title: t('system.defeat.mumps.title'),
    sections: [
      t('system.defeat.mumps.sections.0'),
      t('system.defeat.mumps.sections.1')
    ]
  }
};


var ARCHETYPE_COLORS = {
  attack: '#E57373',
  defense: '#66BB6A',
  utility: '#FFA726',
  sustain: '#26C6DA',
  control: '#AB47BC',
  special: '#C9A66B',
};
var ARCHETYPE_LABELS = {
  attack: t('system.archetype.attack'), defense: t('system.archetype.defense'), utility: t('system.archetype.utility'),
  sustain: t('system.archetype.sustain'), control: t('system.archetype.control'), special: t('system.archetype.special'),
};


var GENE_CONFIG = {
  // ===== 攻击基因 (Attack) - 红色 #E57373 =====
  A1: { id: 'A1', name: t('gene.A1.name'), en: t('gene.A1.name_en'), slot: 'attack', rarity: 'common', desc: t('gene.A1.desc'), bioDesc: t('gene.A1.bio'), baseParams: { splitChance: 0.25, splitDamage: 0.5 }, lv2Params: { splitChance: 0.35, splitDamage: 0.5 }, color: '#E57373' },
  A2: { id: 'A2', name: t('gene.A2.name'), en: t('gene.A2.name_en'), slot: 'attack', rarity: 'rare', desc: t('gene.A2.desc'), bioDesc: t('gene.A2.bio'), baseParams: { ignoreResist: 0.2, pierceCount: 2 }, lv2Params: { ignoreResist: 0.35, pierceCount: 3 }, color: '#E57373' },
  A3: { id: 'A3', name: t('gene.A3.name'), en: t('gene.A3.name_en'), slot: 'attack', rarity: 'common', desc: t('gene.A3.desc'), bioDesc: t('gene.A3.bio'), baseParams: { explosionRange: 80, explosionDamage: 0.3 }, lv2Params: { explosionRange: 120, explosionDamage: 0.5 }, color: '#E57373' },
  A4: { id: 'A4', name: t('gene.A4.name'), en: t('gene.A4.name_en'), slot: 'attack', rarity: 'rare', desc: t('gene.A4.desc'), bioDesc: t('gene.A4.bio'), baseParams: { trackAngle: 8, trackRange: 200 }, lv2Params: { trackAngle: 15, trackRange: 300 }, color: '#E57373' },
  A5: { id: 'A5', name: t('gene.A5.name'), en: t('gene.A5.name_en'), slot: 'attack', rarity: 'epic', desc: t('gene.A5.desc'), bioDesc: t('gene.A5.bio'), baseParams: { toxinDps: 0.5, toxinMaxStack: 5, burstDamage: 3 }, lv2Params: { toxinDps: 0.45, toxinMaxStack: 5, burstDamage: 3 }, color: '#E57373' },
  A6: { id: 'A6', name: t('gene.A6.name'), en: t('gene.A6.name_en'), slot: 'attack', rarity: 'legendary', desc: t('gene.A6.desc'), bioDesc: t('gene.A6.bio'), baseParams: { extraSpores: 3, lockRange: 300 }, lv2Params: { extraSpores: 4, lockRange: 400 }, color: '#E57373' },
  // ===== v460: 甲流亲和（攻击系，享受甲流权重倾斜） =====
  A7: { id: 'A7', name: t('gene.A7.name'), en: t('gene.A7.name_en'), slot: 'attack', rarity: 'rare', desc: t('gene.A7.desc'), bioDesc: t('gene.A7.bio'), baseParams: { killGtpBonus: 0.2, influenzaGeneWeightMul: 1.5 }, lv2Params: { killGtpBonus: 0.35, influenzaGeneWeightMul: 1.8 }, color: '#E57373' },
  // ===== 防御基因 (Defense) - 绿色 #66BB6A =====
  D1: { id: 'D1', name: t('gene.D1.name'), en: t('gene.D1.name_en'), slot: 'defense', rarity: 'common', desc: t('gene.D1.desc'), bioDesc: t('gene.D1.bio'), baseParams: { damageReduce: 0.4 }, lv2Params: { damageReduce: 0.55 }, color: '#66BB6A' },
  D2: { id: 'D2', name: t('gene.D2.name'), en: t('gene.D2.name_en'), slot: 'defense', rarity: 'rare', desc: t('gene.D2.desc'), bioDesc: t('gene.D2.bio'), baseParams: { decayBoost: 3.5, highLoadResist: 0.25 }, lv2Params: { decayBoost: 5.0, highLoadResist: 0.35 }, color: '#66BB6A' },
  D3: { id: 'D3', name: t('gene.D3.name'), en: t('gene.D3.name_en'), slot: 'defense', rarity: 'common', desc: t('gene.D3.desc'), bioDesc: t('gene.D3.bio'), baseParams: { collisionReduce: 0.65, pierceReduce: 0.5 }, lv2Params: { collisionReduce: 0.85, pierceReduce: 0.65 }, color: '#66BB6A' },
  D4: { id: 'D4', name: t('gene.D4.name'), en: t('gene.D4.name_en'), slot: 'defense', rarity: 'rare', desc: t('gene.D4.desc'), bioDesc: t('gene.D4.bio'), baseParams: { speedBoost: 0.4, slowResist: 0.7 }, lv2Params: { speedBoost: 0.55, slowResist: 0.85 }, color: '#66BB6A' },
  D5: { id: 'D5', name: t('gene.D5.name'), en: t('gene.D5.name_en'), slot: 'defense', rarity: 'epic', desc: t('gene.D5.desc'), bioDesc: t('gene.D5.bio'), baseParams: { clearPercent: 0.15, clearInterval: 300, debuffReduce: 0.5 }, lv2Params: { clearPercent: 0.22, clearInterval: 300, debuffReduce: 0.65 }, color: '#66BB6A' },
  // ===== 通用基因 (Utility) - 橙色 #FFA726 =====
  U1: { id: 'U1', name: t('gene.U1.name'), en: t('gene.U1.name_en'), slot: 'utility', rarity: 'epic', desc: t('gene.U1.desc'), bioDesc: t('gene.U1.bio'), baseParams: { triggerBonus: 0.3, speedBonus: 0.35 }, lv2Params: { triggerBonus: 0.45, speedBonus: 0.5 }, color: '#FFA726' },
  U2: { id: 'U2', name: t('gene.U2.name'), en: t('gene.U2.name_en'), slot: 'utility', rarity: 'rare', desc: t('gene.U2.desc'), bioDesc: t('gene.U2.bio'), baseParams: { atpRegen: 1.0, atpKillBonus: 0.6 }, lv2Params: { atpRegen: 2.0, atpKillBonus: 1.0 }, color: '#FFA726' },
  U3: { id: 'U3', name: t('gene.U3.name'), en: t('gene.U3.name_en'), slot: 'utility', rarity: 'rare', desc: t('gene.U3.desc'), bioDesc: t('gene.U3.bio'), baseParams: { glucoseBonus: 1.0, glucoseEffect: 0.5 }, lv2Params: { glucoseBonus: 2.0, glucoseEffect: 0.7 }, color: '#FFA726' },
  U4: { id: 'U4', name: t('gene.U4.name'), en: t('gene.U4.name_en'), slot: 'utility', rarity: 'epic', desc: t('gene.U4.desc'), bioDesc: t('gene.U4.bio'), baseParams: { fermentDuration: 0.8, fermentCooldown: 0.5 }, lv2Params: { fermentDuration: 1.5, fermentCooldown: 0.6 }, color: '#FFA726' },
  // ===== 续航基因 (Sustain) - 青色 #26C6DA =====
  H1: { id: 'H1', name: t('gene.H1.name'), en: t('gene.H1.name_en'), slot: 'sustain', rarity: 'epic', desc: t('gene.H1.desc'), bioDesc: t('gene.H1.bio'), baseParams: { threshold: 0.5, clearAmount: 0.4, cooldown: 2400 }, lv2Params: { threshold: 0.45, clearAmount: 0.5, cooldown: 1800 }, color: '#26C6DA' },
  H2: { id: 'H2', name: t('gene.H2.name'), en: t('gene.H2.name_en'), slot: 'sustain', rarity: 'epic', desc: t('gene.H2.desc'), bioDesc: t('gene.H2.bio'), baseParams: { debuffReduce: 0.6, maxResist: 0.4 }, lv2Params: { debuffReduce: 0.75, maxResist: 0.55 }, color: '#26C6DA' },
  H3: { id: 'H3', name: t('gene.H3.name'), en: t('gene.H3.name_en'), slot: 'sustain', rarity: 'legendary', desc: t('gene.H3.desc'), bioDesc: t('gene.H3.bio'), baseParams: { perGuardianBuff: 0.1, retentionTime: 900 }, lv2Params: { perGuardianBuff: 0.15, retentionTime: 1200 }, color: '#26C6DA' },
  H4: { id: 'H4', name: t('gene.H4.name'), en: t('gene.H4.name_en'), slot: 'sustain', rarity: 'epic', desc: t('gene.H4.desc'), bioDesc: t('gene.H4.bio'), baseParams: { barrierHp: 2, regenTime: 540 }, lv2Params: { barrierHp: 4, regenTime: 360 }, color: '#26C6DA' },
  // ===== 控场基因 (Control) - 紫色 #AB47BC =====
  C1: { id: 'C1', name: t('gene.C1.name'), en: t('gene.C1.name_en'), slot: 'control', rarity: 'rare', desc: t('gene.C1.desc'), bioDesc: t('gene.C1.bio'), baseParams: { freezeChance: 0.3, slowAmount: 0.75, freezeStack: 3 }, lv2Params: { freezeChance: 0.4, slowAmount: 0.85, freezeStack: 3 }, color: '#AB47BC' },
  C2: { id: 'C2', name: t('gene.C2.name'), en: t('gene.C2.name_en'), slot: 'control', rarity: 'epic', desc: t('gene.C2.desc'), bioDesc: t('gene.C2.bio'), baseParams: { maxSlow: 0.5, fusionWeaken: 0.75 }, lv2Params: { maxSlow: 0.6, fusionWeaken: 0.9 }, color: '#AB47BC' },
  C3: { id: 'C3', name: t('gene.C3.name'), en: t('gene.C3.name_en'), slot: 'control', rarity: 'epic', desc: t('gene.C3.desc'), bioDesc: t('gene.C3.bio'), baseParams: { adhereChance: 0.35, adhereDuration: 180, bossIntervalUp: 0.5 }, lv2Params: { adhereChance: 0.5, adhereDuration: 240, bossIntervalUp: 0.65 }, color: '#AB47BC' },
  C4: { id: 'C4', name: t('gene.C4.name'), en: t('gene.C4.name_en'), slot: 'control', rarity: 'rare', desc: t('gene.C4.desc'), bioDesc: t('gene.C4.bio'), baseParams: { dashCooldown: 300, dashDistance: 220, accuracyBuff: 0.5 }, lv2Params: { dashCooldown: 200, dashDistance: 300, accuracyBuff: 0.7 }, color: '#AB47BC' },
  // ===== 特殊基因 (Special) - 金色 #C9A66B =====
  S1: { id: 'S1', name: t('gene.S1.name'), en: t('gene.S1.name_en'), slot: 'special', rarity: 'legendary', desc: t('gene.S1.desc'), bioDesc: t('gene.S1.bio'), baseParams: { shieldActive: true, splashActive: true }, lv2Params: { shieldActive: true, splashActive: true }, color: '#C9A66B' },
  S2: { id: 'S2', name: t('gene.S2.name'), en: t('gene.S2.name_en'), slot: 'special', rarity: 'legendary', desc: t('gene.S2.desc'), bioDesc: t('gene.S2.bio'), baseParams: { attackBonus: 1.0, glucoseThreshold: 0.35 }, lv2Params: { attackBonus: 1.3, glucoseThreshold: 0.5 }, color: '#C9A66B' },
  S3: { id: 'S3', name: t('gene.S3.name'), en: t('gene.S3.name_en'), slot: 'special', rarity: 'legendary', desc: t('gene.S3.desc'), bioDesc: t('gene.S3.bio'), baseParams: { atpOverflow: true, fermentStack: true }, lv2Params: { atpOverflow: true, fermentStack: true }, color: '#C9A66B' },
  S4: { id: 'S4', name: t('gene.S4.name'), en: t('gene.S4.name_en'), slot: 'special', rarity: 'legendary', desc: t('gene.S4.desc'), bioDesc: t('gene.S4.bio'), baseParams: { fermentBoost: 1.0, resourceBonus: 0.4 }, lv2Params: { fermentBoost: 1.2, resourceBonus: 0.6 }, color: '#C9A66B' },
  S5: { id: 'S5', name: t('gene.S5.name'), en: t('gene.S5.name_en'), slot: 'special', rarity: 'legendary', desc: t('gene.S5.desc'), bioDesc: t('gene.S5.bio'), baseParams: { allLevelBonus: 1, newGeneStartLevel: 2, allDamageBonus: 0.15 }, lv2Params: { allLevelBonus: 2, newGeneStartLevel: 3, allDamageBonus: 0.25 }, color: '#C9A66B' },
};


var ITEM_COMBOS = [
  {
    id: 'precise_strike', name: t('item.combo.precise_strike.name'),
    requires: { rapid: 1, damage: 1 },
    desc: t('item.combo.precise_strike.desc'),
    getInterval: (rapidCount, damageCount) => Math.max(2, 5 - Math.floor((rapidCount + damageCount) / 2)),
    getCritDamage: () => 2.0,
  },
  {
    id: 'barrage_storm', name: t('item.combo.barrage_storm.name'),
    requires: { rapid: 1, multi: 1 },
    desc: t('item.combo.barrage_storm.desc'),
    getExtraCount: (rapidCount, multiCount) => 1 + Math.floor((rapidCount + multiCount) / 3),
  },
  {
    id: 'precise_barrage', name: t('item.combo.precise_barrage.name'),
    requires: { damage: 1, multi: 1 },
    desc: t('item.combo.precise_barrage.desc'),
    getDoubleChance: (damageCount, multiCount) => 0.15 + (damageCount + multiCount) * 0.015,
  },
  {
    id: 'infectious_splash', name: t('item.combo.infectious_splash.name'),
    requires: { damage: 1, chain: 1 },
    desc: t('item.combo.infectious_splash.desc'),
    getRangeBonus: (damageCount, chainCount) => 1 + 0.2 * (damageCount + chainCount),
  },
  {
    id: 'tenacious_shield', name: t('item.combo.tenacious_shield.name'),
    requires: { shield_crowd: 1, chain: 1 },
    desc: t('item.combo.tenacious_shield.desc'),
    getAbsorbBonus: () => 1.5,
    getExtraResist: () => 0.03,
  },
];

function comboActive(id) {
  const counts = { rapid: rapidCount, damage: damageCount, multi: multiCount, chain: chainCount, shield_crowd: (crowdShield > 0 ? 1 : 0) };
  const combo = ITEM_COMBOS.find(c => c.id === id);
  if (!combo) return false;
  for (const [key, need] of Object.entries(combo.requires)) {
    if ((counts[key] || 0) < need) return false;
  }
  return true;
}

function getActiveCombos() {
  const counts = { rapid: rapidCount, damage: damageCount, multi: multiCount, chain: chainCount, shield_crowd: (crowdShield > 0 ? 1 : 0) };
  return ITEM_COMBOS.filter(c => {
    for (const [key, need] of Object.entries(c.requires)) {
      if ((counts[key] || 0) < need) return false;
    }
    return true;
  });
}

var GENE_ITEM_LINKS = {
  // 攻击基因
  A1: { item: 'multi', name: t('item.link.A1.name'), desc: t('item.link.A1.desc'), apply: (ctx) => { ctx.splitBonus = 1; } },
  A2: { item: 'damage', name: t('item.link.A2.name'), desc: t('item.link.A2.desc'), apply: (ctx) => { ctx.ignoreResistBonus = 0.15; ctx.pierceBonus = 1; } },
  A3: { item: 'chain', name: t('item.link.A3.name'), desc: t('item.link.A3.desc'), apply: (ctx) => { ctx.explosionRangeBonus = 0.5; ctx.chainDamageBonus = 0.5; } },
  A4: { item: 'rapid', name: t('item.link.A4.name'), desc: t('item.link.A4.desc'), apply: (ctx) => { ctx.trackRangeBonus = 0.5; ctx.lockSpeedBonus = 0.3; } },
  A5: { item: 'bomb', name: t('item.link.A5.name'), desc: t('item.link.A5.desc'), apply: (ctx) => { ctx.toxinOnBomb = 3; } },
  A6: { item: 'multi', name: t('item.link.A6.name'), desc: t('item.link.A6.desc'), apply: (ctx) => { ctx.sideSporeBonus = 1; } },
  // 防御基因
  D1: { item: 'shield_crowd', name: t('item.link.D1.name'), desc: t('item.link.D1.desc'), apply: (ctx) => { ctx.shieldResistBonus = 0.08; } },
  D2: { item: 'freeze', name: t('item.link.D2.name'), desc: t('item.link.D2.desc'), apply: (ctx) => { ctx.freezeDurationBonus = 0.5; ctx.decayMultiplier = 3; } },
  D3: { item: 'shield_crowd', name: t('item.link.D3.name'), desc: t('item.link.D3.desc'), apply: (ctx) => { ctx.shieldCleanse = 0.1; } },
  D4: { item: 'rapid', name: t('item.link.D4.name'), desc: t('item.link.D4.desc'), apply: (ctx) => { ctx.speedBonus = 0.15; ctx.dodgeBonus = 0.10; } },
  D5: { item: 'bomb', name: t('item.link.D5.name'), desc: t('item.link.D5.desc'), apply: (ctx) => { ctx.bombCleanse = 0.2; } },
  // 特殊基因
  S1: { item: 'chain', name: t('item.link.S1.name'), desc: t('item.link.S1.desc'), apply: (ctx) => { ctx.ethanolChain = true; } },
  S2: { item: 'damage', name: t('item.link.S2.name'), desc: t('item.link.S2.desc'), apply: (ctx) => { ctx.attackBonus = 0.2; } },
  S3: { item: 'multi', name: t('item.link.S3.name'), desc: t('item.link.S3.desc'), apply: (ctx) => { ctx.multiPenaltyReduction = 0.5; } },
  S4: { item: 'rapid', name: t('item.link.S4.name'), desc: t('item.link.S4.desc'), apply: (ctx) => { ctx.fermentFireRateBonus = 0.3; } },
  S5: { item: 'damage', name: t('item.link.S5.name'), desc: t('item.link.S5.desc'), apply: (ctx) => { ctx.allDamageBonus = 0.15; } },
  // 通用基因
  U1: { item: 'rapid', name: t('item.link.U1.name'), desc: t('item.link.U1.desc'), apply: (ctx) => { ctx.rapidExtra = 1; } },
  U2: { item: 'freeze', name: t('item.link.U2.name'), desc: t('item.link.U2.desc'), apply: (ctx) => { ctx.atpRegenOnFreeze = 0.5; } },
  U3: { item: 'bomb', name: t('item.link.U3.name'), desc: t('item.link.U3.desc'), apply: (ctx) => { ctx.bombGlucoseMult = 1.5; } },
  U4: { item: 'shield_crowd', name: t('item.link.U4.name'), desc: t('item.link.U4.desc'), apply: (ctx) => { ctx.shieldDurationBonus = 0.5; } },
  // 续航基因
  H1: { item: 'chain', name: t('item.link.H1.name'), desc: t('item.link.H1.desc'), apply: (ctx) => { ctx.chainCleanse = 100; } },
  H2: { item: 'shield_crowd', name: t('item.link.H2.name'), desc: t('item.link.H2.desc'), apply: (ctx) => { ctx.shieldBreakInvincible = 30; } },
  H3: { item: 'freeze', name: t('item.link.H3.name'), desc: t('item.link.H3.desc'), apply: (ctx) => { ctx.globalSlow = 0.1; } },
  H4: { item: 'shield_crowd', name: t('item.link.H4.name'), desc: t('item.link.H4.desc'), apply: (ctx) => { ctx.shieldExtra = 2; } },
  // 控制基因
  C1: { item: 'freeze', name: t('item.link.C1.name'), desc: t('item.link.C1.desc'), apply: (ctx) => { ctx.freezeChanceBonus = 0.1; } },
  C2: { item: 'chain', name: t('item.link.C2.name'), desc: t('item.link.C2.desc'), apply: (ctx) => { ctx.chainSlow = true; } },
  C3: { item: 'damage', name: t('item.link.C3.name'), desc: t('item.link.C3.desc'), apply: (ctx) => { ctx.critBonus = 0.1; ctx.knockbackBonus = 0.5; } },
  C4: { item: 'rapid', name: t('item.link.C4.name'), desc: t('item.link.C4.desc'), apply: (ctx) => { ctx.moveSpeedBonus = 0.2; ctx.pushChance = 0.1; } },
};

function getActiveGeneLinks() {
  const links = [];
  const itemCounts = {
    rapid: rapidCount, damage: damageCount, multi: multiCount,
    bomb: 1,
    chain: chainCount, shield_crowd: (crowdShield > 0 ? 1 : 0),
    freeze: (freezeTimer > 0 ? 1 : 0), cluster: (clusterTimer > 0 ? 1 : 0),
  };
  for (const [geneId, link] of Object.entries(GENE_ITEM_LINKS)) {
    if (GeneRegistry.isActive(geneId) && (itemCounts[link.item] || 0) >= 1) {
      links.push({ geneId, ...link });
    }
  }
  return links;
}

// 基因-道具联动上下文：聚合所有激活的联动效果
function getGeneLinkContext() {
  const ctx = {
    splitBonus: 0, ignoreResistBonus: 0, pierceBonus: 0,
    explosionRangeBonus: 0, chainDamageBonus: 0,
    trackRangeBonus: 0, lockSpeedBonus: 0,
    toxinOnBomb: 0, sideSporeBonus: 0,
    shieldResistBonus: 0, freezeDurationBonus: 0, decayMultiplier: 1,
    shieldCleanse: 0, speedBonus: 0, dodgeBonus: 0,
    bombCleanse: 0, ethanolChain: false,
    attackBonus: 0, multiPenaltyReduction: 0,
    fermentFireRateBonus: 0, allDamageBonus: 0,
    rapidExtra: 0, atpRegenOnFreeze: 0,
    bombGlucoseMult: 1, shieldDurationBonus: 0,
    chainCleanse: 0, shieldBreakInvincible: 0,
    globalSlow: 0, shieldExtra: 0,
    freezeChanceBonus: 0, chainSlow: false,
    critBonus: 0, knockbackBonus: 0,
    moveSpeedBonus: 0, pushChance: 0,
    hasA1: false, hasA2: false, hasA3: false, hasA4: false,
    hasA5: false, hasA6: false, hasD1: false, hasD2: false,
    hasD3: false, hasD4: false, hasD5: false, hasS1: false,
    hasS2: false, hasS3: false, hasS4: false, hasS5: false,
    hasU1: false, hasU2: false, hasU3: false, hasU4: false,
    hasH1: false, hasH2: false, hasH3: false, hasH4: false,
    hasC1: false, hasC2: false, hasC3: false, hasC4: false,
  };
  const links = getActiveGeneLinks();
  for (const link of links) {
    const flagKey = 'has' + link.geneId;
    if (ctx[flagKey] !== undefined) ctx[flagKey] = true;
    link.apply(ctx);
  }
  // v463.BOSS-REWORK: S2/S5 攻击/全伤乘区直接读基因 config 等级。
  // 修复此前 gl.attackBonus 仅拿到道具联动的 0.2、未接 config 基值（0.6/0.8→1.0/1.3）；
  // gl.allDamageBonus 同样以 config 为准（0.15/0.25），不再依赖 damage 道具是否拾取。
  if (GeneRegistry.isActive('S2')) {
    const lv = GeneRegistry.getLevel('S2');
    const p = GENE_CONFIG.S2[lv === 2 ? 'lv2Params' : 'baseParams'];
    if (p && p.attackBonus) ctx.attackBonus = p.attackBonus;
  }
  if (GeneRegistry.isActive('S5')) {
    const lv = GeneRegistry.getLevel('S5');
    const p = GENE_CONFIG.S5[lv === 2 ? 'lv2Params' : 'baseParams'];
    if (p && p.allDamageBonus) ctx.allDamageBonus = p.allDamageBonus;
  }
  // B4: 阶段奖励 协同表达 — 基因联动增益整体 ×geneLinkMul（默认 1，无影响）
  if (stageRewardMods.geneLinkMul !== 1) {
    for (const k in ctx) {
      if (typeof ctx[k] === 'number') ctx[k] *= stageRewardMods.geneLinkMul;
    }
  }
  return ctx;
}

// ===== 稀有度权重 =====
var RARITY_WEIGHTS = {

  common: 40, rare: 30, epic: 20, legendary: 10
};

// ===== 新手引导提示 =====
var TUTORIAL_TIPS = {
  firstKill: t('system.tutorial.firstKill'),
  firstItem: t('system.tutorial.firstItem'),
  firstBoss: t('system.tutorial.firstBoss'),
  firstCombo: t('system.tutorial.firstCombo'),
  firstGeneLink: t('system.tutorial.firstGeneLink'),
};

function showTutorialTip(text) {
  if (typeof SHOW_GUIDES !== 'undefined' && !SHOW_GUIDES) return;
  tutorialTipText = text;
  tutorialTipTimer = 480; // 8秒 (60fps * 8)，确保玩家有充足时间阅读
}

// ===== v450: 波次间喘息Tips内容池 =====
var TIPS_POOL = {
  // 游戏机制类（35%概率）
  mechanics: [
    t('system.tips.mechanics.0'),
    t('system.tips.mechanics.1'),
    t('system.tips.mechanics.2'),
    t('system.tips.mechanics.3'),
    t('system.tips.mechanics.4'),
    t('system.tips.mechanics.5'),
    t('system.tips.mechanics.6'),
    t('system.tips.mechanics.7'),
  ],
  // 小秘诀类（30%概率）
  secrets: [
    t('system.tips.secrets.0'),
    t('system.tips.secrets.1'),
    t('system.tips.secrets.2'),
    t('system.tips.secrets.3'),
    t('system.tips.secrets.4'),
    t('system.tips.secrets.5'),
    t('system.tips.secrets.6'),
    t('system.tips.secrets.7'),
  ],
  // 生物背景类（20%概率）
  biology: [
    t('system.tips.biology.0'),
    t('system.tips.biology.1'),
    t('system.tips.biology.2'),
    t('system.tips.biology.3'),
    t('system.tips.biology.4'),
    t('system.tips.biology.5'),
  ],
  // 项目介绍类（15%概率）
  project: [
    t('system.tips.project.0'),
    t('system.tips.project.1'),
    t('system.tips.project.2'),
    t('system.tips.project.3'),
    t('system.tips.project.4'),
    t('system.tips.project.5'),
  ],
};
// v450: 按权重随机抽取tips（含项目介绍）
function pickRandomTip() {
  const roll = Math.random();
  let pool;
  if (roll < 0.35) pool = TIPS_POOL.mechanics;
  else if (roll < 0.65) pool = TIPS_POOL.secrets;
  else if (roll < 0.85) pool = TIPS_POOL.biology;
  else pool = TIPS_POOL.project;
  const text = pool[Math.floor(Math.random() * pool.length)];
  const category = roll < 0.35 ? t('system.tips.category.mechanics') : roll < 0.65 ? t('system.tips.category.secrets') : roll < 0.85 ? t('system.tips.category.biology') : t('system.tips.category.project');
  return { text, category };
}

// ===== Boss掉落池 =====

var BOSS_DROP_POOLS = {
  H1N1: { common: 50, rare: 35, epic: 12, legendary: 3, preferredSlots: ['attack', 'defense', 'influenzaAffinity'] },
  H3N2: { common: 15, rare: 40, epic: 35, legendary: 10, preferredSlots: ['control', 'sustain', 'utility', 'influenzaAffinity'] },
  H5N1: { common: 5, rare: 20, epic: 40, legendary: 35, preferredSlots: ['special', 'attack', 'defense', 'influenzaAffinity'] },
  // ===== v460: 3 种新甲流重配 Boss 掉落池 =====
  H1N2: { common: 35, rare: 35, epic: 22, legendary: 8, preferredSlots: ['attack', 'control'] },
  H5N6: { common: 8, rare: 22, epic: 38, legendary: 32, preferredSlots: ['special', 'attack', 'defense'] },
  H7N9: { common: 20, rare: 38, epic: 30, legendary: 12, preferredSlots: ['control', 'sustain', 'utility'] },
};

// ===== GeneRegistry + Effect 系统 =====

var GENE_POOLS = {
  attack: ['A1', 'A2', 'A3', 'A4', 'A5', 'A6'],
  defense: ['D1', 'D2', 'D3', 'D4', 'D5'],
  special: ['S1', 'S2', 'S3', 'S4', 'S5'],
  utility: ['U1', 'U2', 'U3', 'U4'],
  sustain: ['H1', 'H2', 'H3', 'H4'],
  control: ['C1', 'C2', 'C3', 'C4'],
};

// 全局基因ID列表（所有流派）
var ALL_GENE_IDS = Object.values(GENE_POOLS).flat();

// 组合进化规则
var SYNERGY_RULES = [
  {
    id: 'rna_explosion', name: t('system.synergy.rna_explosion.name'),
    requires: ['A1', 'A3'],
    desc: t('system.synergy.rna_explosion.desc'),
    apply() { },
    remove() { },
  },
  {
    id: 'ferment_burn', name: t('system.synergy.ferment_burn.name'),
    requires: ['A2', 'S1'],
    desc: t('system.synergy.ferment_burn.desc'),
    apply() { },
    remove() { },
  },
  {
    id: 'metabolic_storm', name: t('system.synergy.metabolic_storm.name'),
    requires: ['S2', 'D2'],
    desc: t('system.synergy.metabolic_storm.desc'),
    apply() { },
    remove() { },
  },
  {
    id: 'toxin_storm', name: t('system.synergy.toxin_storm.name'),
    requires: ['A5', 'S1'],
    desc: t('system.synergy.toxin_storm.desc'),
    apply() { },
    remove() { },
  },
  {
    id: 'ab_factory', name: t('system.synergy.ab_factory.name'),
    requires: ['A6', 'S5'],
    desc: t('system.synergy.ab_factory.desc'),
    apply() { },
    remove() { },
  },
  {
    id: 'iron_cell', name: t('system.synergy.iron_cell.name'),
    requires: ['D4', 'D3'],
    desc: t('system.synergy.iron_cell.desc'),
    apply() { },
    remove() { },
  },
  {
    id: 'economy_cycle', name: t('system.synergy.economy_cycle.name'),
    requires: ['U1', 'S3'],
    desc: t('system.synergy.economy_cycle.desc'),
    apply() { },
    remove() { },
  },
  {
    id: 'metabolic_engine', name: t('system.synergy.metabolic_engine.name'),
    requires: ['U2', 'H1'],
    desc: t('system.synergy.metabolic_engine.desc'),
    apply() { },
    remove() { },
  },
  {
    id: 'frost_battlefield', name: t('system.synergy.frost_battlefield.name'),
    requires: ['C1', 'C2'],
    desc: t('system.synergy.frost_battlefield.desc'),
    apply() { },
    remove() { },
  },
  {
    id: 'reflect_shield', name: t('system.synergy.reflect_shield.name'),
    requires: ['H4', 'D4'],
    desc: t('system.synergy.reflect_shield.desc'),
    apply() { },
    remove() { },
  },
  {
    id: 'homing_spore', name: t('system.synergy.homing_spore.name'),
    requires: ['A6', 'C4'],
    desc: t('system.synergy.homing_spore.desc'),
    apply() { },
    remove() { },
  },
];

function getVariantLevel() {
  if (waveNumber <= 2) return 1;
  if (waveNumber <= 6) {
    return Math.random() < 0.4 ? 2 : 1;
  }
  if (waveNumber <= 10) {
    const r = Math.random();
    if (r < 0.25) return 3;
    if (r < 0.75) return 2;
    return 1;
  }
  const r = Math.random();
  if (r < 0.5) return 3;
  if (r < 0.9) return 2;
  return 1;
}

// ---- 响应式缩放 ----
