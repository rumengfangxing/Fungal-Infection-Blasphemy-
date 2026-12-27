// 补齐强化深板岩压块、保险库方块、打击呼叫器（核弹）与心灵控制仪配方
(function () {
    ServerEvents.recipes(function (event) {
        var create = event.recipes.create

        // =====================================================================
        // 一、强化深板岩 & 保险库防护体系（解除《构筑》与《成就里程碑》卡关）
        // =====================================================================

        // 强化深板岩：机械动力压块（深板岩 + 骨块 + 幽匿块）
        create.compacting('minecraft:reinforced_deepslate', [
            '4x minecraft:deepslate',
            '2x minecraft:bone_block',
            '2x minecraft:sculk'
        ])

        // 保险库墙壁 (×4)：以强化深板岩为主体，配合坚固板与铁块加固
        event.shaped('4x fib_mod:vault_wall', [
            'SRS',
            'RIR',
            'SRS'
        ], {
            R: 'minecraft:reinforced_deepslate',
            S: 'create:sturdy_sheet',
            I: 'minecraft:iron_block'
        })

        // 保险库大门：以保险库墙壁与强化深板岩为骨架，辅以精密构件与活塞驱动
        event.shaped('fib_mod:vault_gate', [
            'WRW',
            'MPM',
            'WRW'
        ], {
            W: 'fib_mod:vault_wall',
            R: 'minecraft:reinforced_deepslate',
            M: 'create:precision_mechanism',
            P: 'minecraft:piston'
        })

        // =====================================================================
        // 二、打击呼叫器（核弹空袭）与心灵控制仪（精神脉冲控场）
        // =====================================================================

        // 打击呼叫器：5×5 动力合成（高阶战略核威慑终端）
        create.mechanical_crafting('fib_mod:nuke_caller', [
            ' SWS ',
            'SCECS',
            'WRNRW',
            'SCBCS',
            ' SSS '
        ], {
            S: 'create:sturdy_sheet',
            W: 'createaddition:copper_wire',
            C: 'createaddition:capacitor',
            E: 'create:electron_tube',
            R: 'fib_mod:rtg',
            N: 'minecraft:nether_star',
            B: 'spore:circuit_board'
        })

        // 心灵控制仪：5×5 动力合成（脉冲控场 + 意识接管终端）
        create.mechanical_crafting('fib_mod:psychic_dominator', [
            ' AMA ',
            'AEBEA',
            'MCKCM',
            'SPBPS',
            ' SSS '
        ], {
            A: 'minecraft:amethyst_shard',
            M: 'create:precision_mechanism',
            E: 'create:electron_tube',
            B: 'spore:circuit_board',
            C: 'goety:cursed_ingot',
            K: 'minecraft:echo_shard',
            S: 'create:brass_sheet',
            P: 'createaddition:capacitor'
        })
    })
})()
