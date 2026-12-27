ServerEvents.recipes(event => {
    const create = event.recipes.create

    // =========================================================================
    // 一、地雷与陷阱系
    // =========================================================================

    // 绊线 (×2)
    event.shaped('2x fib_mod:tripwire', [
        'HCH',
        'SRS',
        ' C '
    ], {
        H: 'minecraft:tripwire_hook',
        C: 'createaddition:copper_wire',
        S: 'minecraft:string',
        R: 'minecraft:redstone'
    })

    // 地雷 (×2)
    const mineBase = 'create:iron_sheet'
    create.sequenced_assembly([
        '2x fib_mod:landmine'
    ], mineBase, [
        create.deploying(mineBase, [mineBase, 'fib:pressed_powder']),
        create.deploying(mineBase, [mineBase, 'fib:shot_pellets']),
        create.deploying(mineBase, [mineBase, 'fib:primer']),
        create.deploying(mineBase, [mineBase, 'minecraft:heavy_weighted_pressure_plate'])
    ]).transitionalItem(mineBase).loops(1)

    // 跳雷 (×2)
    const bounceBase = 'fib_mod:landmine'
    create.sequenced_assembly([
        '2x fib_mod:bouncing_mine'
    ], bounceBase, [
        create.deploying(bounceBase, [bounceBase, 'fib:high_energy_gunpowder']),
        create.deploying(bounceBase, [bounceBase, 'fib:shot_pellets']),
        create.deploying(bounceBase, [bounceBase, 'fib:shot_pellets']),
        create.deploying(bounceBase, [bounceBase, 'create:iron_sheet']),
        create.deploying(bounceBase, [bounceBase, 'minecraft:piston'])
    ]).transitionalItem(bounceBase).loops(1)

    // 反坦克地雷
    create.mechanical_crafting('fib_mod:anti_tank_mine', [
        'SPHPS',
        'CHRHC',
        'S B S'
    ], {
        S: 'create:sturdy_sheet',
        P: 'fib:pressed_powder',
        H: 'fib:high_energy_gunpowder',
        C: 'create:copper_sheet',
        R: 'fib:primer',
        B: 'minecraft:blaze_powder'
    })

    // 冰冻地雷 (×2)
    create.sequenced_assembly([
        '2x fib_mod:cryo_mine'
    ], mineBase, [
        create.deploying(mineBase, [mineBase, 'spore:ice_canister']),
        create.deploying(mineBase, [mineBase, 'fib:pressed_powder']),
        create.deploying(mineBase, [mineBase, 'fib:primer']),
        create.filling(mineBase, [mineBase, Fluid.of('fib:liquid_ammonia', 250)])
    ]).transitionalItem(mineBase).loops(1)

    // =========================================================================
    // 二、低温武器、投掷物与防寒装备系
    // =========================================================================

    // 冰球 (×4)
    create.compacting('4x fib_mod:ice_ball', [
        '2x minecraft:packed_ice',
        '4x minecraft:snowball'
    ])

    // 冰冻手雷 (×2)
    const heCasing = 'fib:high_explosive_casing'
    create.sequenced_assembly([
        '2x fib_mod:cryo_grenade'
    ], heCasing, [
        create.deploying(heCasing, [heCasing, 'spore:ice_canister']),
        create.deploying(heCasing, [heCasing, 'fib:primer']),
        create.filling(heCasing, [heCasing, Fluid.of('fib:liquid_ammonia', 250)])
    ]).transitionalItem(heCasing).loops(1)

    // 冰冻炸弹
    create.mechanical_crafting('fib_mod:cryo_bomb', [
        'SIIS',
        'PCUP',
        'SIIS'
    ], {
        S: 'create:sturdy_sheet',
        I: 'spore:ice_canister',
        P: 'fib:pressure_tank',
        C: 'fib:c4_explosive',
        U: 'fib:cooling_unit'
    })

    // 冰冻喷射器
    create.mechanical_crafting('fib_mod:cryo_sprayer', [
        'VBB ',
        'TPUP',
        'IMIB'
    ], {
        V: 'create:copper_valve_handle',
        B: 'create:brass_sheet',
        T: 'fib:pressure_tank',
        P: 'create:fluid_pipe',
        U: 'fib:cooling_unit',
        I: 'spore:ice_canister',
        M: 'create:precision_mechanism'
    })

    // 保暖服
    create.mechanical_crafting('fib_mod:thermal_suit', [
        'WKW',
        'BHB',
        'WKW',
        ' D '
    ], {
        W: 'createaddition:copper_wire',
        K: 'createaddition:capacitor',
        B: 'create:brass_sheet',
        H: 'legendarysurvivaloverhaul:heating_coat_2',
        D: 'spore:circuit_board'
    })

    // =========================================================================
    // 三、模块化炮塔、武器、升级模块与特种火箭弹
    // =========================================================================

    // 模块化炮塔
    create.mechanical_crafting('fib_mod:modular_turret', [
        'SAS',
        'DCD',
        'MBM'
    ], {
        S: 'create:sturdy_sheet',
        A: 'create:mechanical_arm',
        D: 'spore:circuit_board',
        C: 'create:brass_casing',
        M: 'create:precision_mechanism',
        B: 'create:sturdy_sheet'
    })

    // 盖特地狱火防空机炮
    create.mechanical_crafting('fib_mod:hellfire_turret', [
        'S P S',
        'GTMCG',
        'SEHES',
        'S   S',
        'A   A'
    ], {
        S: 'create:sturdy_sheet',
        P: 'refinedstorage:advanced_processor',
        G: 'fib_mod:turret_gatling',
        T: 'fib_mod:turret_module_thermal',
        M: 'fib_mod:modular_turret',
        C: 'fib_mod:turret_module_cooling',
        E: 'refinedstorage:advanced_processor',
        H: 'fib:h_a_equipment_module',
        A: 'createaddition:modular_accumulator'
    })

    // 炮塔武器：普通枪
    event.shaped('fib_mod:turret_rifle', [
        'SPP',
        'SME',
        'S  '
    ], {
        S: 'create:iron_sheet',
        P: 'create:fluid_pipe',
        M: 'create:precision_mechanism',
        E: 'fib:t1_equipment_module'
    })

    // 炮塔武器：加特林
    create.mechanical_crafting('fib_mod:turret_gatling', [
        'PPB',
        'RMR',
        'PPB',
        'C C'
    ], {
        P: 'create:fluid_pipe',
        B: 'create:brass_sheet',
        R: 'fib_mod:turret_rifle',
        M: 'create:precision_mechanism',
        C: 'create:cogwheel'
    })

    // 炮塔武器：大威力枪
    event.shaped('fib_mod:turret_heavy', [
        'SPP',
        'SRE',
        'S  '
    ], {
        S: 'create:sturdy_sheet',
        P: 'create:fluid_pipe',
        R: 'fib_mod:turret_rifle',
        E: 'fib:t2_equipment_module'
    })

    // 炮塔武器：火箭筒
    event.shaped('fib_mod:turret_rocket', [
        'SPP',
        'STE',
        'SNN'
    ], {
        S: 'create:sturdy_sheet',
        P: 'create:fluid_pipe',
        T: 'create:fluid_tank',
        E: 'fib:t2_equipment_module',
        N: 'create:electron_tube'
    })

    // 炮塔武器：火焰喷射器
    event.shaped('fib_mod:turret_flame', [
        'BPP',
        'BGF',
        ' T '
    ], {
        B: 'create:brass_sheet',
        P: 'create:fluid_pipe',
        G: 'fib:pressure_tank',
        F: 'create:blaze_burner',
        T: 'create:fluid_tank'
    })

    // 炮塔模块：装甲板
    event.shaped('fib_mod:turret_module_armor_plate', [
        'SCS',
        'I I',
        'SCS'
    ], {
        S: 'create:sturdy_sheet',
        C: 'spore:compound_plate',
        I: 'create:iron_sheet'
    })

    // 炮塔模块：自动供弹
    event.shaped('fib_mod:turret_module_auto_feed', [
        ' F ',
        'BMB',
        ' C '
    ], {
        F: 'create:brass_funnel',
        B: 'create:brass_sheet',
        M: 'create:precision_mechanism',
        C: 'create:chute'
    })

    // 炮塔模块：冷却组件
    event.shaped('fib_mod:turret_module_cooling', [
        'IPI',
        'B B',
        'FAF'
    ], {
        I: 'spore:ice_canister',
        P: 'create:fluid_pipe',
        B: 'create:brass_sheet',
        F: 'create:propeller',
        A: 'create:fluid_pipe'
    })

    // 炮塔模块：稳定器
    event.shaped('fib_mod:turret_module_stabilizer', [
        'APA',
        'M M',
        'APA'
    ], {
        A: 'create:andesite_alloy',
        P: 'minecraft:piston',
        M: 'create:precision_mechanism'
    })

    // 炮塔模块：智能模块
    event.shaped('fib_mod:turret_module_smart', [
        ' C ',
        'EPE',
        ' D '
    ], {
        C: 'create_connected:control_chip',
        E: 'create:electron_tube',
        P: 'refinedstorage:improved_processor',
        D: 'spore:circuit_board'
    })

    // 炮塔模块：热成像
    event.shaped('fib_mod:turret_module_thermal', [
        'EFE',
        'BSP',
        'BF '
    ], {
        E: 'create:electron_tube',
        F: 'minecraft:blaze_powder',
        B: 'create:brass_sheet',
        S: 'minecraft:spyglass',
        P: 'refinedstorage:improved_processor'
    })

    // 炮塔模块：维修纳米机
    event.shaped('fib_mod:turret_module_repair_nano', [
        'GCG',
        'FLP',
        'F C'
    ], {
        G: 'create:golden_sheet',
        C: 'createaddition:capacitor',
        F: 'biomancy:living_flesh',
        L: 'spore:living_core',
        P: 'refinedstorage:advanced_processor'
    })

    // 煤球弹 (×8)
    create.compacting('8x fib_mod:coal_ball', [
        '2x minecraft:coal',
        'minecraft:clay_ball',
        'fib:pressed_powder'
    ])

    // 地狱火铝热火箭弹 (×2)
    create.sequenced_assembly([
        '2x fib_mod:hellfire_rocket'
    ], heCasing, [
        create.deploying(heCasing, [heCasing, 'fib:napalm_lump']),
        create.deploying(heCasing, [heCasing, 'fib:high_energy_gunpowder']),
        create.deploying(heCasing, [heCasing, 'minecraft:iron_nugget']),
        create.deploying(heCasing, [heCasing, 'fib:primer'])
    ]).transitionalItem(heCasing).loops(1)

    // 伞降照明火箭弹 (×4)
    create.sequenced_assembly([
        '4x fib_mod:flare_rocket'
    ], heCasing, [
        create.deploying(heCasing, [heCasing, 'minecraft:glowstone_dust']),
        create.deploying(heCasing, [heCasing, 'minecraft:glowstone_dust']),
        create.deploying(heCasing, [heCasing, 'minecraft:quartz']),
        create.deploying(heCasing, [heCasing, 'minecraft:quartz']),
        create.deploying(heCasing, [heCasing, 'minecraft:quartz']),
        create.deploying(heCasing, [heCasing, 'minecraft:white_wool']),
        create.deploying(heCasing, [heCasing, 'fib:pressed_powder']),
        create.deploying(heCasing, [heCasing, 'fib:primer'])
    ]).transitionalItem(heCasing).loops(1)

    // 寒冰低温火箭弹 (×2)
    create.sequenced_assembly([
        '2x fib_mod:cryo_rocket'
    ], heCasing, [
        create.deploying(heCasing, [heCasing, 'spore:ice_canister']),
        create.deploying(heCasing, [heCasing, 'fib:high_energy_gunpowder']),
        create.filling(heCasing, [heCasing, Fluid.of('fib:liquid_ammonia', 250)]),
        create.deploying(heCasing, [heCasing, 'fib:primer'])
    ]).transitionalItem(heCasing).loops(1)

    // =========================================================================
    // 四、基地设施与工业/极地方块（已排除 RTG 与保险库墙壁/大门）
    // =========================================================================

    // 战术电台
    create.mechanical_crafting('fib_mod:radio_station', [
        'RAR',
        'DCD',
        'IBI'
    ], {
        R: 'create:redstone_link',
        A: 'minecraft:lightning_rod',
        D: 'spore:circuit_board',
        C: 'create_connected:control_chip',
        I: 'create:iron_sheet',
        B: 'create:brass_casing'
    })

    // 制冰机
    create.mechanical_crafting('fib_mod:ice_maker', [
        'IFI',
        'TPT',
        'SDS'
    ], {
        I: 'spore:ice_canister',
        F: 'create:propeller',
        T: 'create:fluid_tank',
        P: 'create:mechanical_pump',
        S: 'create:iron_sheet',
        D: 'spore:circuit_board'
    })

    // 生化反应炉
    create.mechanical_crafting('fib_mod:bio_reactor', [
        'TPT',
        'BMB',
        'DCD'
    ], {
        T: 'create:fluid_tank',
        P: 'biomancy:primordial_core',
        B: 'fib:concentrated_biomass',
        M: 'create:brass_casing',
        D: 'spore:circuit_board',
        C: 'create:brass_casing'
    })

    // 极地保温气密门
    event.shaped('fib_mod:insulated_bulkhead_door', [
        'SWS',
        'BDB',
        'SWS'
    ], {
        S: 'create:iron_sheet',
        W: 'minecraft:white_wool',
        B: 'create:brass_sheet',
        D: 'minecraft:iron_door'
    })

    // 极地壁挂暖气片
    event.shaped('fib_mod:polar_vent_radiator', [
        'CPC',
        'IHI',
        'CPC'
    ], {
        C: 'create:copper_sheet',
        P: 'create:fluid_pipe',
        I: 'create:iron_sheet',
        H: 'legendarysurvivaloverhaul:heater'
    })

    // 油桶 (×2)
    event.shaped('2x fib_mod:oil_drum', [
        'S S',
        'SBS',
        'S S'
    ], {
        S: 'create:iron_sheet',
        B: 'minecraft:bucket'
    })

    // 旋转警示灯 (×2)
    event.shaped('2x fib_mod:rotating_warning_light', [
        ' G ',
        'SLR',
        ' S '
    ], {
        G: 'minecraft:red_stained_glass',
        S: 'create:iron_sheet',
        L: 'minecraft:redstone_lamp',
        R: 'create:cogwheel'
    })

    // =========================================================================
    // 五、钩爪枪与钩爪配件系
    // =========================================================================

    // 钩爪枪
    event.shaped('fib_mod:grappling_hook_gun', [
        'ABK',
        'CGX',
        'ABK'
    ], {
        A: 'create:andesite_alloy',
        B: 'create:brass_sheet',
        K: 'minecraft:chain',
        C: 'create:cogwheel',
        G: 'create:cogwheel',
        X: 'minecraft:crossbow'
    })

    // 基础钩头
    event.shaped('fib_mod:basic_hook', [
        ' A',
        'CA'
    ], {
        A: 'create:andesite_alloy',
        C: 'minecraft:chain'
    })

    // 羊毛钩头
    event.shaped('fib_mod:wool_hook', [
        'WHW'
    ], {
        W: 'minecraft:white_wool',
        H: 'fib_mod:basic_hook'
    })

    // 海晶钩头
    event.shaped('fib_mod:prismarine_hook', [
        'SHS',
        ' C '
    ], {
        S: 'minecraft:prismarine_shard',
        H: 'fib_mod:basic_hook',
        C: 'minecraft:prismarine_crystals'
    })

    // 下界合金钩头（锻造台）
    event.smithing(
        'fib_mod:netherite_hook',
        'minecraft:netherite_upgrade_smithing_template',
        'fib_mod:basic_hook',
        'minecraft:netherite_ingot'
    )

    // 双钩头
    event.shapeless('fib_mod:dual_hook', [
        'fib_mod:basic_hook',
        'fib_mod:basic_hook'
    ])

    // 羊毛双钩头
    event.shapeless('fib_mod:wool_dual_hook', [
        'fib_mod:wool_hook',
        'fib_mod:wool_hook'
    ])

    // 钩爪升级模块：增压模块
    event.shaped('fib_mod:pressurized_module', [
        'SPS',
        ' D ',
        ' F '
    ], {
        S: 'create:iron_sheet',
        P: 'fib:pressure_tank',
        D: 'spore:circuit_board',
        F: 'create:propeller'
    })

    // 钩爪升级模块：智能升级模块
    event.shaped('fib_mod:smart_upgrade_module', [
        'SCS',
        'EDM'
    ], {
        S: 'create:iron_sheet',
        C: 'create_connected:control_chip',
        E: 'create:electron_tube',
        D: 'spore:circuit_board',
        M: 'create:precision_mechanism'
    })

    // 钩爪升级模块：双钩模块
    event.shaped('fib_mod:dual_hook_module', [
        'SES',
        'MDM',
        'C C'
    ], {
        S: 'create:iron_sheet',
        E: 'create:electron_tube',
        M: 'create:precision_mechanism',
        D: 'spore:circuit_board',
        C: 'create:cogwheel'
    })

    // 钩爪升级模块：物品保护模块
    event.shaped('fib_mod:item_protection_module', [
        'SOS',
        'ODO',
        ' T '
    ], {
        S: 'create:iron_sheet',
        O: 'minecraft:obsidian',
        D: 'spore:circuit_board',
        T: 'create:sturdy_sheet'
    })

    // 钩爪升级模块：采矿模块
    event.shaped('fib_mod:mining_module', [
        'SXS',
        ' D ',
        ' P '
    ], {
        S: 'create:iron_sheet',
        X: 'create:mechanical_drill',
        D: 'spore:circuit_board',
        P: 'fib:pressure_tank'
    })

    // 钩爪升级模块：抓钩强化模块
    event.shaped('fib_mod:grapple_module', [
        'SLS',
        'LDL',
        ' P '
    ], {
        S: 'create:iron_sheet',
        L: 'minecraft:slime_ball',
        D: 'spore:circuit_board',
        P: 'minecraft:piston'
    })

    // =========================================================================
    // 六、真菌身体改造义体
    // =========================================================================

    // 真菌突触核心
    create.mechanical_crafting('fib_mod:fungal_synapse_core', [
        'NCN',
        'PLB'
    ], {
        N: 'spore:nerves',
        C: 'spore:cerebrum',
        P: 'biomancy:primordial_core',
        L: 'spore:living_core',
        B: 'fib:bio_equipment_module'
    })

    // 菌丝肩部触须
    create.mechanical_crafting('fib_mod:mycelial_shoulder_tendril', [
        'TTT',
        'FHF',
        'L L'
    ], {
        T: 'spore:tendons',
        F: 'spore:mutated_fiber',
        H: 'spore:mutated_heart',
        L: 'biomancy:living_flesh'
    })

    // 孢子爆裂腺体
    create.mechanical_crafting('fib_mod:spore_burst_gland', [
        'CGC',
        'BLB',
        ' G '
    ], {
        C: 'spore:corrosive_sack',
        G: 'biomancy:genetic_compound',
        B: 'fib:concentrated_biomass',
        L: 'spore:living_core'
    })

    // 几丁质镰爪
    create.mechanical_crafting('fib_mod:chitin_scythe_claw', [
        'CCC',
        'APA',
        'FP '
    ], {
        C: 'spore:claw_fragment',
        A: 'spore:armor_fragment',
        P: 'spore:compound_plate',
        F: 'biomancy:living_flesh'
    })
})
