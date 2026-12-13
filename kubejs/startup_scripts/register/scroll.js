// ============ Goety 自定义研究卷轴（kubejs_goety 1.1.1+ 新版 API）============
// 迁移自 1.1.0 旧 API。新版变更要点：
// - 物品类型：'kubejs_goety:scroll' → 'goety_research_scroll'
// - 研究 ID 不再带命名空间：'fib:soul_research' → 'soul_research'
// - 研究定义移到 server_scripts（GoetyEvents.registerResearch），不在本文件
// - 消耗控制从物品的 .consumable() 移到研究的 setConsumeScroll()
// - 前置研究用 research.setPrerequisites([...])
//
// 本文件只负责「注册卷轴物品」；对应研究定义见
// server_scripts/goety_research.js

StartupEvents.registry('item', event => {
    // ===== 基础研究卷轴 =====
    event.create('fib:soul_research_scroll', 'goety_research_scroll')
        .research('soul_research')
        .displayName('初级灵魂知识卷轴')

    event.create('fib:advanced_soul_knowledge_scroll', 'goety_research_scroll')
        .research('advanced_soul_knowledge')
        .displayName('进阶灵魂知识卷轴')

    event.create('fib:scientific_scroll', 'goety_research_scroll')
        .research('scientific')
        .displayName('科学研究卷轴')

    event.create('fib:forging_arts_scroll', 'goety_research_scroll')
        .research('forging_arts')
        .displayName('锻造之艺卷轴')

    event.create('fib:summoning_scroll', 'goety_research_scroll')
        .research('summoning')
        .displayName('唤魔卷轴')

    event.create('fib:balance_scroll', 'goety_research_scroll')
        .research('balance')
        .displayName('天平卷轴')

    event.create('fib:reality_creation_scroll', 'goety_research_scroll')
        .research('reality_creation')
        .displayName('现实创生卷轴')

    event.create('fib:magic_tools_scroll', 'goety_research_scroll')
        .research('magic_tools')
        .displayName('魔法工具卷轴')

    event.create('fib:neural_invasion_scroll', 'goety_research_scroll')
        .research('neural_invasion')
        .displayName('神经入侵卷轴')

    event.create('fib:consciousness_takeover_scroll', 'goety_research_scroll')
        .research('consciousness_takeover')
        .displayName('意识接管卷轴')

    event.create('fib:elemental_magic_scroll', 'goety_research_scroll')
        .research('elemental_magic')
        .displayName('元素魔导卷轴')

    event.create('fib:elemental_creation_scroll', 'goety_research_scroll')
        .research('elemental_creation')
        .displayName('元素创生卷轴')

    // ===== 古卷 =====
    event.create('fib:absolute_evil_scroll', 'goety_research_scroll')
        .research('absolute_evil')
        .displayName('极恶卷轴')

    event.create('fib:purgatory_scroll', 'goety_research_scroll')
        .research('purgatory')
        .displayName('炼狱卷轴')

    event.create('fib:stars_scroll', 'goety_research_scroll')
        .research('stars')
        .displayName('星辰卷轴')

    event.create('fib:ancient_god_forging_fragment_scroll', 'goety_research_scroll')
        .research('ancient_god_forging_fragment')
        .displayName('古神锻造残章')

    event.create('fib:old_world_relic_scroll', 'goety_research_scroll')
        .research('old_world_relic')
        .displayName('旧世遗藏卷轴')

    event.create('fib:demon_gate_scroll', 'goety_research_scroll')
        .research('demon_gate')
        .displayName('恶魔门扉卷轴')

    event.create('fib:apocalypse_scroll', 'goety_research_scroll')
        .research('apocalypse')
        .displayName('天启卷轴')

    // ===== 新卷 =====
    event.create('fib:love_machine_flesh_scroll', 'goety_research_scroll')
        .research('love_machine_flesh')
        .displayName('爱，机械，血肉卷轴')

    event.create('fib:human_glory_scroll', 'goety_research_scroll')
        .research('human_glory')
        .displayName('人之光辉卷轴')
})
