// ============ 神秘遗物 / 附属：按卷轴主题归类的 Goety 仪式重铸 ============
// 原则：
//   - 原版仅靠工作台即可白嫖的高阶遗物/神器，移除原工作台配方并迁入对应卷轴的 Goety 仪式；
//   - 保留物品原本的核心合成素材，按主题与进度分层分配至对应卷轴：
//     · 极恶 (absolute_evil) 定位为末地前七咒/神秘遗物；
//     · 星辰 (stars) 定位为末地阶段（含非欧立方延后仪式）；
//     · 天启 (apocalypse) 定位为末地后/深渊之心终局神器。

ServerEvents.recipes(event => {
    function moveToRitual(resultId, activationItem, craftType, researchId, soulCost, duration, ingredients) {
        event.remove({ output: resultId })
        event.custom({
            type: 'goety:ritual',
            ritual_type: 'goety:craft',
            activation_item: { item: activationItem },
            craftType: craftType,
            research: researchId,
            soulCost: soulCost,
            duration: duration,
            ingredients: ingredients.map(id => ({ item: id })),
            result: { item: resultId }
        })
    }

    // -------------------------------------------------------------------------
    // 1. 古神锻造残章 (ancient_god_forging_fragment) —— 古神锻造与以太神兵
    // -------------------------------------------------------------------------
    moveToRitual('enigmaticaddons:forger_gem', 'enigmaticaddons:quartz_ring', 'forge', 'ancient_god_forging_fragment', 200, 10, [
        'minecraft:netherite_scrap', 'minecraft:diamond', 'minecraft:iron_ingot', 'goety:cursed_ingot'
    ])
    moveToRitual('enigmaticaddons:etherium_core', 'enigmaticlegacy:golem_heart', 'forge', 'ancient_god_forging_fragment', 1500, 15, [
        'enigmaticlegacy:etherium_helmet', 'enigmaticlegacy:etherium_chestplate',
        'enigmaticlegacy:etherium_leggings', 'enigmaticlegacy:etherium_boots', 'enigmaticlegacy:ender_rod'
    ])
    moveToRitual('enigmaticlegacy:etherium_sword', 'enigmaticlegacy:ender_rod', 'forge', 'ancient_god_forging_fragment', 500, 10, [
        'enigmaticlegacy:etherium_ingot', 'enigmaticlegacy:etherium_ingot', 'minecraft:diamond'
    ])
    moveToRitual('enigmaticlegacy:etherium_scythe', 'enigmaticlegacy:ender_rod', 'forge', 'ancient_god_forging_fragment', 500, 10, [
        'enigmaticlegacy:etherium_ingot', 'enigmaticlegacy:etherium_ingot', 'enigmaticlegacy:etherium_ingot'
    ])
    moveToRitual('enigmaticlegacy:ender_slayer', 'minecraft:stick', 'forge', 'ancient_god_forging_fragment', 600, 10, [
        'enigmaticlegacy:evil_essence', 'minecraft:ender_eye', 'minecraft:ghast_tear', 'minecraft:obsidian'
    ])
    moveToRitual('enigmaticaddons:dragon_bow', 'minecraft:dragon_head', 'forge', 'ancient_god_forging_fragment', 800, 12, [
        'minecraft:netherite_ingot', 'minecraft:dragon_breath', 'enigmaticlegacy:ender_rod', 'enigmaticlegacy:ender_rod'
    ])

    // -------------------------------------------------------------------------
    // 2. 星辰 (stars) —— 末地阶段：星辰、高天、鞘翅与非欧立方
    // -------------------------------------------------------------------------
    moveToRitual('enigmaticaddons:astral_spear', 'enigmaticlegacy:etherium_sword', 'star', 'stars', 1200, 15, [
        'enigmaticlegacy:astral_dust', 'enigmaticlegacy:astral_dust', 'enigmaticlegacy:ender_rod', 'minecraft:dragon_breath'
    ])
    moveToRitual('enigmaticlegacy:enigmatic_elytra', 'minecraft:elytra', 'star', 'stars', 1500, 15, [
        'enigmaticlegacy:angel_blessing', 'enigmaticlegacy:eye_of_nebula',
        'enigmaticlegacy:etherium_ingot', 'enigmaticlegacy:astral_dust', 'minecraft:dragon_breath'
    ])
    moveToRitual('enigmaticlegacy:fabulous_scroll', 'enigmaticlegacy:heaven_scroll', 'star', 'stars', 1500, 15, [
        'enigmaticlegacy:etherium_ingot', 'enigmaticlegacy:astral_dust', 'minecraft:dragon_breath', 'minecraft:elytra'
    ])
    // 非欧立方：原版工作台隐藏配方已由 enigmaticlegacy-common.omniconf (NonEuclideanCubeEnabled=false) 禁用，
    // 延后至末地阶段星辰仪式，以源初立方（需集齐术石+大地之心）为激活物。
    moveToRitual('enigmaticlegacy:the_cube', 'enigmaticaddons:primeval_cube', 'star', 'stars', 2000, 18, [
        'enigmaticlegacy:cosmic_heart', 'enigmaticlegacy:etherium_ingot',
        'enigmaticlegacy:astral_dust', 'minecraft:dragon_breath',
        'goety:philosophers_stone', 'fib:hex_catalyst'
    ])

    // -------------------------------------------------------------------------
    // 3. 极恶 (absolute_evil) —— 末地前七咒与神秘遗物核心
    // -------------------------------------------------------------------------
    moveToRitual('enigmaticaddons:evil_dagger', 'enigmaticlegacy:ender_rod', 'magic', 'absolute_evil', 800, 12, [
        'enigmaticlegacy:evil_ingot', 'enigmaticlegacy:evil_ingot', 'enigmaticlegacy:evil_essence'
    ])
    moveToRitual('enigmaticaddons:disaster_sword', 'minecraft:netherite_sword', 'magic', 'absolute_evil', 1000, 12, [
        'minecraft:netherite_ingot', 'minecraft:totem_of_undying', 'enigmaticlegacy:evil_essence'
    ])
    moveToRitual('enigmaticlegacy:cursed_scroll', 'enigmaticlegacy:darkest_scroll', 'magic', 'absolute_evil', 600, 10, [
        'enigmaticlegacy:twisted_heart', 'minecraft:phantom_membrane', 'minecraft:enchanted_book', 'minecraft:redstone'
    ])

    // -------------------------------------------------------------------------
    // 4. 炼狱 (purgatory) —— 烈焰、灵液与下界圣物
    // -------------------------------------------------------------------------
    moveToRitual('enigmaticaddons:scorched_charm', 'enigmaticlegacy:blazing_core', 'expert_nether', 'purgatory', 600, 10, [
        'enigmaticaddons:sacred_crystal', 'enigmaticaddons:pure_heart', 'minecraft:basalt', 'minecraft:netherite_scrap'
    ])
    moveToRitual('enigmaticaddons:ichor_spear', 'minecraft:blaze_rod', 'expert_nether', 'purgatory', 400, 10, [
        'enigmaticaddons:ichor_droplet', 'enigmaticaddons:ichor_droplet', 'minecraft:gold_ingot', 'minecraft:glowstone_dust'
    ])

    // -------------------------------------------------------------------------
    // 5. 现实创生 (reality_creation) —— 空间与超维器物
    // -------------------------------------------------------------------------
    moveToRitual('enigmaticaddons:extradimensional_scepter', 'enigmaticlegacy:extradimensional_eye', 'magic', 'reality_creation', 800, 12, [
        'enigmaticaddons:ichor_droplet', 'minecraft:blaze_rod', 'minecraft:gold_block', 'minecraft:gold_ingot'
    ])

    // -------------------------------------------------------------------------
    // 6. 天平 (balance) —— 财富与等价代偿
    // -------------------------------------------------------------------------
    moveToRitual('enigmaticaddons:avarice_ring', 'enigmaticlegacy:golden_ring', 'magic', 'balance', 400, 10, [
        'enigmaticlegacy:avarice_scroll', 'minecraft:emerald_block', 'minecraft:gold_ingot'
    ])

    // -------------------------------------------------------------------------
    // 7. 元素创生 (elemental_creation) —— 大地与生灵契约
    // -------------------------------------------------------------------------
    moveToRitual('enigmaticaddons:earth_promise', 'enigmaticlegacy:golden_ring', 'magic', 'elemental_creation', 500, 10, [
        'enigmaticlegacy:mining_charm', 'enigmaticaddons:pure_heart', 'enigmaticaddons:sacred_crystal', 'minecraft:golden_apple'
    ])

    // -------------------------------------------------------------------------
    // 8. 进阶灵魂知识 (advanced_soul_knowledge) —— 附魔与灵魂器物
    // -------------------------------------------------------------------------
    moveToRitual('enigmaticlegacy:enchanter_pearl', 'minecraft:ender_pearl', 'magic', 'advanced_soul_knowledge', 300, 8, [
        'enigmaticlegacy:evil_essence', 'minecraft:crying_obsidian', 'minecraft:emerald', 'minecraft:blaze_powder'
    ])

    // -------------------------------------------------------------------------
    // 9. 天启 (apocalypse) —— 末地后深渊之心终局神器
    // -------------------------------------------------------------------------
    moveToRitual('enigmaticlegacy:desolation_ring', 'enigmaticlegacy:golden_ring', 'star', 'apocalypse', 2000, 15, [
        'enigmaticlegacy:cosmic_heart', 'enigmaticlegacy:abyssal_heart',
        'enigmaticlegacy:evil_essence', 'enigmaticlegacy:void_pearl', 'minecraft:netherite_ingot'
    ])
    moveToRitual('enigmaticaddons:chaos_elytra', 'minecraft:elytra', 'star', 'apocalypse', 2500, 18, [
        'enigmaticlegacy:cosmic_heart', 'enigmaticlegacy:abyssal_heart',
        'enigmaticlegacy:evil_ingot', 'enigmaticlegacy:evil_essence', 'enigmaticlegacy:void_pearl'
    ])
    moveToRitual('enigmaticlegacy:the_infinitum', 'enigmaticlegacy:the_twist', 'star', 'apocalypse', 2500, 18, [
        'enigmaticlegacy:abyssal_heart', 'enigmaticlegacy:cosmic_heart',
        'enigmaticlegacy:enchanter_pearl', 'enigmaticlegacy:evil_essence', 'minecraft:netherite_ingot'
    ])
    moveToRitual('enigmaticlegacy:eldritch_pan', 'enigmaticlegacy:ender_rod', 'star', 'apocalypse', 2000, 15, [
        'enigmaticlegacy:abyssal_heart', 'enigmaticlegacy:evil_ingot',
        'enigmaticlegacy:evil_essence', 'enigmaticlegacy:void_stone', 'minecraft:ghast_tear'
    ])
})
