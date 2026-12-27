// MoreVanillaArmor 全 17 套原版拓展护甲 T2 改装配方（机械动力机械手装配）
(function () {
    ServerEvents.recipes(function (event) {
        var create = event.recipes.create
        var mods = global.eqHelper.mods
        var MOD = 'fib:t2_equipment_module'

        // [material, [headA, chestA, legsA, feetA], tough, kb, cold, heat, partBonus]
        var SETS = [
            // 第一梯队：前期过渡护甲 T2 强化（对标皮革~铁 T2）
            ['wood',       [4, 9, 7, 4],   3, 0.1,  1, 1, 0.12],
            ['paper',      [4, 8, 6, 4],   3, 0.05, 1, 1, 0.12],
            ['bone',       [5, 12, 9, 5],  3, 0.1,  1, 1, 0.15],
            ['stone',      [6, 14, 11, 6], 4, 0.2,  1, 1, 0.15],
            ['coal',       [5, 12, 9, 5],  3, 0.1,  2, 1, 0.15],
            // 第二梯队：矿产功能专精 T2 强化（对标铁~钻石 T2）
            ['copper',     [6, 15, 11, 6], 3.5, 0.1, 1, 1, 0.15],
            ['lapis',      [6, 15, 11, 6], 3.5, 0.1, 1, 1, 0.15],
            ['redstone',   [6, 16, 12, 6], 4,   0.1, 1, 1, 0.15],
            ['slime',      [6, 15, 11, 6], 3.5, 0.1, 1, 1, 0.15],
            ['glowstone',  [6, 16, 12, 6], 4,   0.1, 1, 1, 0.15],
            ['prismarine', [7, 17, 13, 7], 4.5, 0.15, 2, 1, 0.18],
            // 第三梯队：中期高材 / 维度对策 T2 强化（对标钻石~下界合金 T2）
            ['emerald',    [8, 18, 14, 8], 5,   0.15, 1, 1, 0.2],
            ['quartz',     [7, 17, 13, 7], 5,   0.15, 1, 1.5, 0.2],
            ['nether',     [8, 18, 14, 8], 5.5, 0.15, 1, 2, 0.2],
            ['fiery',      [8, 19, 15, 8], 5.5, 0.15, 1, 2, 0.22],
            ['obsidian',   [8, 20, 16, 8], 6.5, 0.35, 1, 1.5, 0.25],
            ['ender',      [8, 20, 16, 8], 6,   0.2,  1, 1, 0.25]
        ]

        var PIECES = [
            ['helmet',     'head',  0],
            ['chestplate', 'chest', 1],
            ['leggings',   'legs',  2],
            ['boots',      'feet',  3]
        ]

        for (var i = 0; i < SETS.length; i++) {
            var s = SETS[i]
            var mat = s[0]
            var armors = s[1]
            var tough = s[2]
            var kb = s[3]
            var cold = s[4]
            var heat = s[5]
            var part = s[6]

            for (var j = 0; j < PIECES.length; j++) {
                var pc = PIECES[j]
                var itemId = 'morevanillaarmor:' + mat + '_' + pc[0]
                var slot = pc[1]
                var attrs = [
                    ['armor', armors[pc[2]]],
                    ['tough', tough]
                ]
                if (kb > 0) attrs.push(['kb', kb])
                if (cold > 0) attrs.push(['cold', slot === 'chest' ? cold + 0.25 : cold])
                if (heat > 0) attrs.push(['heat', heat])
                if (part > 0) attrs.push([slot, part])

                create.deploying(Item.of(itemId, mods(slot, attrs)), [itemId, MOD])
            }
        }
    })
})()
