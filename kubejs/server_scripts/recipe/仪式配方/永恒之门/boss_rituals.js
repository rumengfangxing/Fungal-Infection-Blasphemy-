// priority: 0
// 永恒之门 · 领主与秘宝试炼直召仪式分发表（依赖 lib/gateway_registry.js）
// 仪式完成时清空祭坛珍珠并直接在黑暗祭坛上方开启永恒之门实体
(function () {
    const GATEWAY_RITUAL_TABLE = [
        {
            category: 'boss',
            name: 'ender_keeper_trial',
            craftType: 'magic',
            soulCost: 12,
            duration: 25,
            yOffset: 1.5,
            activation: 'minecraft:ender_eye',
            ingredients: [
                'minecraft:crying_obsidian',
                'minecraft:popped_chorus_fruit',
                'goety:ectoplasm',
                'minecraft:ender_pearl',
                'goety:void_bottle',
                'minecraft:amethyst_shard'
            ]
        },
        {
            category: 'boss',
            name: 'astral_relic_trial',
            craftType: 'star', // 联动 new_ritual.js 中注册的星辰仪式
            soulCost: 20,
            duration: 35,
            yOffset: 1.5,
            activation: 'minecraft:nether_star',
            ingredients: [
                'enigmaticlegacy:astral_dust',
                'enigmaticlegacy:astral_dust',
                'enigmaticlegacy:evil_essence',
                'minecraft:ender_eye',
                'minecraft:crying_obsidian',
                'goety:magic_emerald'
            ]
        },
        // --- 终局 B3 饰品专属试炼之门 ---
        {
            category: 'relic',
            name: 'tyrant_colosseum',
            craftType: 'star',
            research: 'apocalypse',
            soulCost: 1200,
            duration: 20,
            yOffset: 1.5,
            activation: 'enigmaticlegacy:abyssal_heart',
            ingredients: [
                'minecraft:nether_star',
                'enigmaticlegacy:evil_ingot',
                'enigmaticlegacy:evil_essence',
                'minecraft:crying_obsidian'
            ]
        },
        {
            category: 'relic',
            name: 'abyss_collapse',
            craftType: 'star',
            research: 'apocalypse',
            soulCost: 1200,
            duration: 20,
            yOffset: 1.5,
            activation: 'minecraft:echo_shard',
            ingredients: [
                'minecraft:nether_star',
                'enigmaticlegacy:void_pearl',
                'enigmaticlegacy:abyssal_heart',
                'minecraft:sculk_catalyst'
            ]
        },
        {
            category: 'relic',
            name: 'astral_ascension',
            craftType: 'star',
            research: 'apocalypse',
            soulCost: 1200,
            duration: 20,
            yOffset: 1.5,
            activation: 'enigmaticlegacy:cosmic_heart',
            ingredients: [
                'minecraft:nether_star',
                'enigmaticlegacy:astral_dust',
                'minecraft:dragon_breath',
                'enigmaticlegacy:angel_blessing'
            ]
        },
        {
            category: 'relic',
            name: 'flesh_arena',
            craftType: 'star',
            research: 'stars',
            soulCost: 1000,
            duration: 20,
            yOffset: 1.5,
            activation: 'minecraft:nether_star',
            ingredients: [
                'minecraft:leather',
                'minecraft:netherite_ingot',
                'enigmaticlegacy:astral_dust',
                'biomancy:living_flesh'
            ]
        }
    ];

    const DIRECT_SUMMON_CRAFT_TYPES = Array.from(
        new Set(GATEWAY_RITUAL_TABLE.map(cfg => cfg.craftType || 'magic'))
    );

    // 1. 注册仪式配方（JEI 展示完整试炼门信息，产物携带 fib_direct_summon 特征 NBT）
    ServerEvents.recipes(event => {
        if (!global.FIBGateway) {
            console.error('[FIBGateway] 未加载 lib/gateway_registry.js，跳过永恒之门仪式注册！');
            return;
        }
        GATEWAY_RITUAL_TABLE.forEach(cfg => global.FIBGateway.registerDirectSummonRitual(event, cfg));
    });

    // 2. 为涉及的 craftType 挂载 onFinish 拦截器，仪式完成即直接召唤传送门实体
    GoetyEvents.modifyRitual(event => {
        if (!global.FIBGateway) {
            console.error('[FIBGateway] 未加载 lib/gateway_registry.js，跳过直召仪式钩子绑定！');
            return;
        }
        global.FIBGateway.bindDirectSummonTypes(event, DIRECT_SUMMON_CRAFT_TYPES);
    });
})();
