// ============ Goety 自定义研究定义（kubejs_goety 1.1.1+ 新版 API）============
// 放置路径：kubejs/server_scripts/goety_research.js（可直接覆盖原文件）
//
// 四层进度树对齐《07_mainline_and_six_dimensions.md》第七章：
//   第一层·基础研究（8 张）：识文解字推导，默认可反复阅读（不消耗）
//   第二层·越界桥梁（4 张）：高阶推导 / T2 掉落，默认可反复阅读（不消耗）
//   第三层·大世界古卷（7 张）：仅探索/黑市产出，默认消耗（可通过下方开关一键切换）
//   第四层·终极理念新卷（2 张）：两大去处终局宣言，默认消耗
//
// 注意：所有 Research ID 均不带命名空间（如 'soul_research'），
//       配套数据包与 KubeJS 仪式请使用 migrate_fib_research.py 一键对齐。

const CONSUME_BASE_SCROLLS = false
const CONSUME_RARE_SCROLLS = true  // 古卷（7 张）与新卷（2 张）设为消耗品，保护地牢探索与古物商经济

GoetyEvents.registerResearch(event => {
    // =========================================================================
    // 第一层：基础研究（8 张，识文解字 / 初期开荒）
    // =========================================================================
    event.create('soul_research', research => {
        research.setScroll('fib:soul_research_scroll')
        research.setDisplayName('初级灵魂知识')
        research.setConsumeScroll(CONSUME_BASE_SCROLLS)
    })

    event.create('scientific', research => {
        research.setScroll('fib:scientific_scroll')
        research.setDisplayName('科学研究')
        research.setConsumeScroll(CONSUME_BASE_SCROLLS)
    })

    event.create('forging_arts', research => {
        research.setScroll('fib:forging_arts_scroll')
        research.setDisplayName('锻造之艺')
        research.setConsumeScroll(CONSUME_BASE_SCROLLS)
    })

    event.create('magic_tools', research => {
        research.setScroll('fib:magic_tools_scroll')
        research.setDisplayName('魔法工具')
        research.setConsumeScroll(CONSUME_BASE_SCROLLS)
        research.setPrerequisites(['soul_research'])
    })

    event.create('summoning', research => {
        research.setScroll('fib:summoning_scroll')
        research.setDisplayName('唤魔')
        research.setConsumeScroll(CONSUME_BASE_SCROLLS)
        research.setPrerequisites(['soul_research'])
    })

    event.create('elemental_magic', research => {
        research.setScroll('fib:elemental_magic_scroll')
        research.setDisplayName('元素魔导')
        research.setConsumeScroll(CONSUME_BASE_SCROLLS)
        research.setPrerequisites(['soul_research'])
    })

    event.create('advanced_soul_knowledge', research => {
        research.setScroll('fib:advanced_soul_knowledge_scroll')
        research.setDisplayName('进阶灵魂知识')
        research.setConsumeScroll(CONSUME_BASE_SCROLLS)
        research.setPrerequisites(['soul_research'])
    })

    event.create('elemental_creation', research => {
        research.setScroll('fib:elemental_creation_scroll')
        research.setDisplayName('元素创生')
        research.setConsumeScroll(CONSUME_BASE_SCROLLS)
        research.setPrerequisites(['elemental_magic'])
    })

    // =========================================================================
    // 第二层：越界桥梁（4 张，中阶跨维推导 / 魔法越界门禁）
    // =========================================================================
    event.create('balance', research => {
        research.setScroll('fib:balance_scroll')
        research.setDisplayName('天平')
        research.setConsumeScroll(CONSUME_BASE_SCROLLS)
        research.setPrerequisites(['advanced_soul_knowledge'])
    })

    event.create('reality_creation', research => {
        research.setScroll('fib:reality_creation_scroll')
        research.setDisplayName('现实创生')
        research.setConsumeScroll(CONSUME_BASE_SCROLLS)
        research.setPrerequisites(['balance', 'elemental_creation'])
    })

    event.create('neural_invasion', research => {
        research.setScroll('fib:neural_invasion_scroll')
        research.setDisplayName('神经入侵')
        research.setConsumeScroll(CONSUME_BASE_SCROLLS)
        research.setPrerequisites(['advanced_soul_knowledge'])
    })

    event.create('consciousness_takeover', research => {
        research.setScroll('fib:consciousness_takeover_scroll')
        research.setDisplayName('意识接管')
        research.setConsumeScroll(CONSUME_BASE_SCROLLS)
        research.setPrerequisites(['neural_invasion'])
    })

    // =========================================================================
    // 第三层：大世界古卷（7 张，探索/地牢/黑市产出）
    // =========================================================================
    event.create('old_world_relic', research => {
        research.setScroll('fib:old_world_relic_scroll')
        research.setDisplayName('旧世遗藏')
        research.setConsumeScroll(CONSUME_RARE_SCROLLS)
        research.setPrerequisites(['scientific'])
    })

    event.create('ancient_god_forging_fragment', research => {
        research.setScroll('fib:ancient_god_forging_fragment_scroll')
        research.setDisplayName('古神锻造残章')
        research.setConsumeScroll(CONSUME_RARE_SCROLLS)
        research.setPrerequisites(['forging_arts', 'advanced_soul_knowledge'])
    })

    event.create('purgatory', research => {
        research.setScroll('fib:purgatory_scroll')
        research.setDisplayName('炼狱')
        research.setConsumeScroll(CONSUME_RARE_SCROLLS)
        research.setPrerequisites(['advanced_soul_knowledge'])
    })

    event.create('demon_gate', research => {
        research.setScroll('fib:demon_gate_scroll')
        research.setDisplayName('恶魔门扉')
        research.setConsumeScroll(CONSUME_RARE_SCROLLS)
        research.setPrerequisites(['purgatory', 'summoning'])
    })

    event.create('absolute_evil', research => {
        research.setScroll('fib:absolute_evil_scroll')
        research.setDisplayName('极恶')
        research.setConsumeScroll(CONSUME_RARE_SCROLLS)
        research.setPrerequisites(['purgatory', 'consciousness_takeover'])
    })

    event.create('stars', research => {
        research.setScroll('fib:stars_scroll')
        research.setDisplayName('星辰')
        research.setConsumeScroll(CONSUME_RARE_SCROLLS)
        research.setPrerequisites(['reality_creation'])
    })

    event.create('apocalypse', research => {
        research.setScroll('fib:apocalypse_scroll')
        research.setDisplayName('天启')
        research.setConsumeScroll(CONSUME_RARE_SCROLLS)
        research.setPrerequisites(['stars', 'absolute_evil'])
    })

    // =========================================================================
    // 第四层：终极理念新卷（2 张，两大去处终局宣言）
    // =========================================================================
    event.create('human_glory', research => {
        research.setScroll('fib:human_glory_scroll')
        research.setDisplayName('人之光辉')
        research.setConsumeScroll(CONSUME_RARE_SCROLLS)
        research.setPrerequisites(['old_world_relic', 'stars'])
    })

    event.create('love_machine_flesh', research => {
        research.setScroll('fib:love_machine_flesh_scroll')
        research.setDisplayName('爱，机械，血肉')
        research.setConsumeScroll(CONSUME_RARE_SCROLLS)
        research.setPrerequisites(['consciousness_takeover', 'ancient_god_forging_fragment'])
    })
})
