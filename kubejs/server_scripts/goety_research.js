// ============ Goety 自定义研究定义（kubejs_goety 1.1.1+ 新版 API）============
// 迁移自 1.1.0 旧的 goetyResearch.registerResearch('fib:xxx') 顶层调用。
//
// 新版要点：
// - 研究定义必须放在 server_scripts（配方重载时会重建并同步给客户端）
// - Research ID 不带命名空间：'fib:soul_research' → 'soul_research'
// - 卷轴物品侧用 .research('soul_research') 绑定，见 startup_scripts/register/scroll.js
// - 消耗控制：setConsumeScroll(false) = 卷轴可反复使用（原 .consumable(false)）
// - 前置研究：setPrerequisites(['a','b'])
//
// 注意：仪式配方里的 .research(...) 也要用不带命名空间的 ID。

GoetyEvents.registerResearch(event => {
    // ===== 基础研究 =====
    event.create('soul_research', research => {
        research.setScroll('fib:soul_research_scroll')
        research.setDisplayName('初级灵魂知识')
        research.setConsumeScroll(false)   // 可反复使用
    })

    event.create('advanced_soul_knowledge', research => {
        research.setScroll('fib:advanced_soul_knowledge_scroll')
        research.setDisplayName('进阶灵魂知识')
        research.setConsumeScroll(false)
        research.setPrerequisites(['soul_research'])
    })

    event.create('scientific', research => {
        research.setScroll('fib:scientific_scroll')
        research.setDisplayName('科学研究')
        research.setConsumeScroll(false)
    })

    event.create('forging_arts', research => {
        research.setScroll('fib:forging_arts_scroll')
        research.setDisplayName('锻造之艺')
        research.setConsumeScroll(false)
    })

    event.create('summoning', research => {
        research.setScroll('fib:summoning_scroll')
        research.setDisplayName('唤魔')
        research.setConsumeScroll(false)
    })

    event.create('balance', research => {
        research.setScroll('fib:balance_scroll')
        research.setDisplayName('天平')
        research.setConsumeScroll(false)
    })

    event.create('reality_creation', research => {
        research.setScroll('fib:reality_creation_scroll')
        research.setDisplayName('现实创生')
        research.setConsumeScroll(false)
    })

    event.create('magic_tools', research => {
        research.setScroll('fib:magic_tools_scroll')
        research.setDisplayName('魔法工具')
        research.setConsumeScroll(false)
    })

    event.create('neural_invasion', research => {
        research.setScroll('fib:neural_invasion_scroll')
        research.setDisplayName('神经入侵')
        research.setConsumeScroll(false)
    })

    event.create('consciousness_takeover', research => {
        research.setScroll('fib:consciousness_takeover_scroll')
        research.setDisplayName('意识接管')
        research.setConsumeScroll(false)
    })

    event.create('elemental_magic', research => {
        research.setScroll('fib:elemental_magic_scroll')
        research.setDisplayName('元素魔导')
        research.setConsumeScroll(false)
    })

    event.create('elemental_creation', research => {
        research.setScroll('fib:elemental_creation_scroll')
        research.setDisplayName('元素创生')
        research.setConsumeScroll(false)
    })

    // ===== 古卷 =====
    event.create('absolute_evil', research => {
        research.setScroll('fib:absolute_evil_scroll')
        research.setDisplayName('极恶')
        research.setConsumeScroll(false)
    })

    event.create('purgatory', research => {
        research.setScroll('fib:purgatory_scroll')
        research.setDisplayName('炼狱')
        research.setConsumeScroll(false)
    })

    event.create('stars', research => {
        research.setScroll('fib:stars_scroll')
        research.setDisplayName('星辰')
        research.setConsumeScroll(false)
    })

    event.create('ancient_god_forging_fragment', research => {
        research.setScroll('fib:ancient_god_forging_fragment_scroll')
        research.setDisplayName('古神锻造残章')
        research.setConsumeScroll(false)
    })

    event.create('old_world_relic', research => {
        research.setScroll('fib:old_world_relic_scroll')
        research.setDisplayName('旧世遗藏')
        research.setConsumeScroll(false)
    })

    event.create('demon_gate', research => {
        research.setScroll('fib:demon_gate_scroll')
        research.setDisplayName('恶魔门扉')
        research.setConsumeScroll(false)
    })

    event.create('apocalypse', research => {
        research.setScroll('fib:apocalypse_scroll')
        research.setDisplayName('天启')
        research.setConsumeScroll(false)
    })

    // ===== 新卷 =====
    event.create('love_machine_flesh', research => {
        research.setScroll('fib:love_machine_flesh_scroll')
        research.setDisplayName('爱，机械，血肉')
        research.setConsumeScroll(false)
    })

    event.create('human_glory', research => {
        research.setScroll('fib:human_glory_scroll')
        research.setDisplayName('人之光辉')
        research.setConsumeScroll(false)
    })
})
