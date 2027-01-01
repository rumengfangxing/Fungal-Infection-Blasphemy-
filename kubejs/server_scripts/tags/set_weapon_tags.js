// FIB 套装武装共鸣 · 全系上下位武器标签池
// 供 config/visual_set_edit/presets/*.json 通过 tagId 引用，确保换上位武器绝不断套装效果
(function () {
    ServerEvents.tags('item', function (event) {
        // 1. 生物炼金术师套主手池
        event.add('fib:set_weapons/biomancy_alchemist', [
            'biomancy:caustic_gunblade',
            'biomancy:injector'
        ])

        // 2. 血肉战士套主手池
        event.add('fib:set_weapons/biomancy_warrior', [
            'biomancy:ravenous_claws',
            'biomancy:caustic_gunblade'
        ])

        // 3. 极霜宗师主手池（下位霜冻之刃/魔杖 -> 上位寒寂之花/巨型破冰刃/永冻冰核）
        event.add('fib:set_weapons/frost', [
            'goety:frozen_blade',
            'goety:frost_staff',
            'torchesbecomesunlight:ice_broadsword',
            'goety_revelation:frostbloom_staff',
            'enigmaticdice:permafrost'
        ])

        // 4. 诅咒骑士主手池（下位黑暗系 -> 上位堕落/死神/末影/诡异/虚无全系）
        event.add('fib:set_weapons/cursed_knight', [
            'goety:dark_sword',
            'goety:dark_axe',
            'goety:dark_metal_scythe',
            'goety:dark_scythe',
            'goety:rampaging_axe',
            'goety:fell_blade',
            'goety:death_scythe',
            'goety:blade_of_ender',
            'goety_revelation:eerie_axe',
            'goeticlegacy:nihil_sword',
            'goeticlegacy:nihil_axe',
            'goeticlegacy:nihil_scythe',
            'goeticlegacy:nihil_spear'
        ])

        // 5. 诅咒圣骑士主手池（堕落/死神/末影 -> 冈格尼尔/末影守望者/虚无全系/以太阔剑/行刑者之斧）
        event.add('fib:set_weapons/cursed_paladin', [
            'goety:fell_blade',
            'goety:death_scythe',
            'goety:rampaging_axe',
            'goety:blade_of_ender',
            'goety_revelation:gungnir',
            'goety_revelation:valettein',
            'goety_revelation:ender_keeper_sword',
            'goety_revelation:eerie_axe',
            'goeticlegacy:nihil_sword',
            'goeticlegacy:nihil_axe',
            'goeticlegacy:nihil_scythe',
            'goeticlegacy:nihil_spear',
            'enigmaticlegacy:etherium_sword',
            'enigmaticlegacy:forbidden_axe'
        ])

        // 6. 末影晶武装主手池（末影晶剑/斧 -> 末影之刃/末影守望者/以太全系）
        event.add('fib:set_weapons/ender', [
            'majruszsdifficulty:enderium_sword',
            'majruszsdifficulty:enderium_axe',
            'goety:blade_of_ender',
            'goety_revelation:ender_keeper_sword',
            'enigmaticlegacy:etherium_sword',
            'enigmaticlegacy:etherium_axe',
            'enigmaticlegacy:etherium_scythe'
        ])

        // 7. 乌萨斯纠察队主手池（巨型破冰刃 -> 锈刃/纯白巨戟/永冻冰核）
        event.add('fib:set_weapons/ursus_main', [
            'torchesbecomesunlight:ice_broadsword',
            'torchesbecomesunlight:halberd',
            'torchesbecomesunlight:sacred_halberd',
            'enigmaticdice:permafrost'
        ])

        // 8. 游击队传承主手池（锈刃的巨戟 -> 纯白的巨戟）
        event.add('fib:set_weapons/patriot_halberd', [
            'torchesbecomesunlight:halberd',
            'torchesbecomesunlight:sacred_halberd'
        ])

        // 9. 孢子战盾阵主手池（全系孢子近战重武器）
        event.add('fib:set_weapons/spore_melee', [
            'spore:greatsword',
            'spore:scythe',
            'spore:reaver'
        ])

        // 10. 虚无武装主手池（诡厄遗物虚无全系武器）
        event.add('fib:set_weapons/nihil', [
            'goeticlegacy:nihil_sword',
            'goeticlegacy:nihil_axe',
            'goeticlegacy:nihil_scythe',
            'goeticlegacy:nihil_spear'
        ])

        // 11. 神灵金天启套主手神兵池（冈格尼尔 / 断曜流光 / 末影守望者 / 天启长弓）
        event.add('fib:set_weapons/apocalyptium', [
            'goety_revelation:gungnir',
            'goety_revelation:valettein',
            'goety_revelation:ender_keeper_sword',
            'goety_revelation:bow_of_revelation'
        ])
    })
})()
