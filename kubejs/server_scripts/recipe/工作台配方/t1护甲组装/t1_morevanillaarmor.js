// MoreVanillaArmor 全 17 套原版拓展护甲 T1 改装配方（工作台无序合成）
(function () {
    ServerEvents.recipes(function (event) {
        var mods = global.eqHelper.mods
        var MOD = 'fib:t1_equipment_module'

        // [material, [headA, chestA, legsA, feetA], tough, kb, cold, heat, partBonus]
        var SETS = [
            // 第一梯队：前期廉价过渡
            ['wood',       [2, 4, 3, 2], 1, 0,    1, 0, 0.05],
            ['paper',      [2, 3, 2, 2], 1, 0,    1, 0, 0.05],
            ['bone',       [2, 5, 4, 2], 1, 0.05, 1, 0, 0.05],
            ['stone',      [3, 6, 5, 2], 2, 0.1,  1, 0, 0.08],
            ['coal',       [2, 5, 4, 2], 1, 0,    2, 0, 0.05],
            // 第二梯队：矿产功能专精
            ['copper',     [3, 6, 5, 3], 2, 0.05, 1, 0, 0.1],
            ['lapis',      [3, 6, 5, 3], 2, 0.05, 1, 0, 0.1],
            ['redstone',   [3, 7, 5, 3], 2, 0.05, 1, 0, 0.1],
            ['slime',      [3, 6, 5, 3], 2, 0.05, 1, 0, 0.1],
            ['glowstone',  [3, 7, 5, 3], 2, 0.05, 1, 0, 0.1],
            ['prismarine', [3, 8, 6, 3], 2.5, 0.1, 1.5, 0, 0.1],
            // 第三梯队：中期高材 / 维度对策
            ['emerald',    [4, 9, 7, 4], 3, 0.1,  1, 0, 0.1],
            ['quartz',     [4, 8, 6, 3], 3, 0.1,  1, 1, 0.1],
            ['nether',     [4, 8, 7, 4], 3, 0.1,  1, 2, 0.1],
            ['fiery',      [4, 9, 7, 4], 3, 0.1,  1, 2, 0.12],
            ['obsidian',   [4, 10, 8, 4], 4, 0.25, 1, 1, 0.15],
            ['ender',      [4, 10, 8, 4], 4, 0.15, 1, 1, 0.15]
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

                event.shapeless(Item.of(itemId, mods(slot, attrs)), [itemId, MOD])
            }
        }
    })
})()
