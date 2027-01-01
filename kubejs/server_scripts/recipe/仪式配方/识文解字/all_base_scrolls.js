// ============ 识文解字（craftType: "research"）：11 张基础与越界桥梁卷轴推导仪式 ============
// 放置路径：kubejs/server_scripts/recipe/仪式配方/识文解字/all_base_scrolls.js
// 配套原有 research_scroll.js（初级灵魂知识 soul_research_scroll，无前置）。
//
// 设计原则：
//   - 第一层（基础研究，7 张）：以黑皮书或初级灵魂卷轴为核心，结合对应模组基础物产推导。
//   - 第二层（越界桥梁，4 张）：消耗进阶灵魂材料或孢子样本，作为中阶跨维与进入《&4该隐》的门禁。
//   - 第三层（7 张古卷）与第四层（2 张新卷）：禁止凭空合成，仅通过大世界地牢（fibloot）或黑市产出。

ServerEvents.recipes(event => {
    const BLACK_BOOK = {
        "type": "forge:partial_nbt",
        "item": "patchouli:guide_book",
        "nbt": "{\"patchouli:book\":\"goety:black_book\"}"
    }

    function researchRitual(resultScroll, activationItem, reqResearch, soulCost, duration, ingredients) {
        const recipe = {
            "type": "goety:ritual",
            "ritual_type": "goety:craft",
            "activation_item": activationItem,
            "craftType": "research",
            "soulCost": soulCost,
            "duration": duration,
            "ingredients": ingredients,
            "result": { "item": resultScroll }
        }
        if (reqResearch) {
            recipe.research = reqResearch
        }
        event.custom(recipe)
    }

    // -------------------------------------------------------------------------
    // 第一层：基础研究（除 soul_research 外其余 7 张；前 6 张压缩至 100 灵魂以内，根源图腾即可完成）
    // -------------------------------------------------------------------------
    // 1. 科学研究（无前置，与 Create 学者线同步；总计 40 灵魂）
    researchRitual('fib:scientific_scroll', BLACK_BOOK, null, 2, 20, [
        { "item": "create:andesite_alloy" },
        { "item": "create:cogwheel" },
        { "item": "minecraft:redstone" },
        { "item": "minecraft:paper" }
    ])

    // 2. 锻造之艺（无前置，与佣兵/构筑初阶同步；总计 40 灵魂）
    researchRitual('fib:forging_arts_scroll', BLACK_BOOK, null, 2, 20, [
        { "item": "minecraft:iron_ingot" },
        { "item": "minecraft:anvil" },
        { "item": "minecraft:coal_block" },
        { "item": "minecraft:paper" }
    ])

    // 3. 魔法工具（前置 soul_research；总计 60 灵魂）
    researchRitual('fib:magic_tools_scroll', { "item": "fib:soul_research_scroll" }, 'soul_research', 3, 20, [
        { "item": "goety:cursed_ingot" },
        { "item": "minecraft:amethyst_shard" },
        { "item": "minecraft:lapis_lazuli" },
        { "item": "minecraft:paper" }
    ])

    // 4. 唤魔（前置 soul_research；总计 75 灵魂）
    researchRitual('fib:summoning_scroll', { "item": "fib:soul_research_scroll" }, 'soul_research', 3, 25, [
        { "item": "goety:ectoplasm" },
        { "item": "minecraft:bone_block" },
        { "item": "minecraft:rotten_flesh" },
        { "item": "minecraft:paper" }
    ])

    // 5. 元素魔导（前置 soul_research，通向极寒之钥；总计 80 灵魂）
    researchRitual('fib:elemental_magic_scroll', { "item": "fib:soul_research_scroll" }, 'soul_research', 4, 20, [
        { "item": "minecraft:blaze_powder" },
        { "item": "minecraft:blue_ice" },
        { "item": "minecraft:prismarine_shard" },
        { "item": "minecraft:feather" }
    ])

    // 6. 进阶灵魂知识（前置 soul_research；总计 100 灵魂）
    researchRitual('fib:advanced_soul_knowledge_scroll', { "item": "fib:soul_research_scroll" }, 'soul_research', 5, 20, [
        { "item": "goety:ectoplasm" },
        { "item": "goety:cursed_ingot" },
        { "item": "minecraft:soul_lantern" },
        { "item": "minecraft:gold_ingot" }
    ])

    // 7. 元素创生（前置 elemental_magic，灵魂图腾阶段过渡；总计 150 灵魂）
    researchRitual('fib:elemental_creation_scroll', { "item": "fib:elemental_magic_scroll" }, 'elemental_magic', 6, 25, [
        { "item": "minecraft:amethyst_block" },
        { "item": "minecraft:moss_block" },
        { "item": "minecraft:quartz_block" },
        { "item": "create:brass_ingot" }
    ])

    // -------------------------------------------------------------------------
    // 第二层：越界桥梁（4 张，亦可通过 T2 菌染地牢战利品表低概率直接获取）
    // -------------------------------------------------------------------------
    // 8. 天平（前置 advanced_soul_knowledge，经营/构筑中阶）
    researchRitual('fib:balance_scroll', { "item": "fib:advanced_soul_knowledge_scroll" }, 'advanced_soul_knowledge', 25, 45, [
        { "item": "lightmanscurrency:trading_core" },
        { "item": "lightmanscurrency:coin_gold" },
        { "item": "goety:cursed_ingot" },
        { "item": "minecraft:emerald" }
    ])

    // 9. 现实创生（前置 balance + elemental_creation，构筑/边界科学家高阶）
    researchRitual('fib:reality_creation_scroll', { "item": "fib:balance_scroll" }, 'elemental_creation', 35, 50, [
        { "item": "goety:philosophers_stone" },
        { "item": "minecraft:ender_eye" },
        { "item": "minecraft:echo_shard" },
        { "item": "create:precision_mechanism" }
    ])

    // 10. 神经入侵（前置 advanced_soul_knowledge，魔法越界前驱）
    researchRitual('fib:neural_invasion_scroll', { "item": "fib:advanced_soul_knowledge_scroll" }, 'advanced_soul_knowledge', 30, 45, [
        { "item": "spore:syringe" },
        { "item": "spore:biomass_block" },
        { "item": "biomancy:flesh_bits" },
        { "item": "fib:hex_essence" }
    ])

    // 11. 意识接管（前置 neural_invasion，解锁《&4该隐》转化仪式的最终知识门禁）
    researchRitual('fib:consciousness_takeover_scroll', { "item": "fib:neural_invasion_scroll" }, 'neural_invasion', 50, 60, [
        { "item": "fib:concentrated_biomass" },
        { "item": "fib:hex_catalyst" },
        { "item": "spore:scanner" },
        { "item": "goety:dark_ingot" }
    ])
})
