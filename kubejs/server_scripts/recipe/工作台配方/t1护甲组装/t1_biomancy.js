// 血肉重铸（Biomancy）2 套护甲 T1 改装配方（工作台无序合成）
(function () {
    ServerEvents.recipes(function (event) {
        var mods = global.eqHelper.mods
        var MOD = 'fib:t1_equipment_module'

        // [prefix, [headA, chestA, legsA, feetA], tough, kb, cold, heat, partBonus]
        var SETS = [
            ['acolyte_armor', [4, 9, 7, 4],  3,   0.1,  1, 1, 0.12],
            ['warrior_armor', [5, 10, 8, 5], 3.5, 0.2,  1, 1, 0.15]
        ]

        var PIECES = [
            ['helmet',     'head',  0],
            ['chestplate', 'chest', 1],
            ['leggings',   'legs',  2],
            ['boots',      'feet',  3]
        ]

        for (var i = 0; i < SETS.length; i++) {
            var s = SETS[i]
            var prefix = s[0]
            var armors = s[1]
            var tough = s[2]
            var kb = s[3]
            var cold = s[4]
            var heat = s[5]
            var part = s[6]

            for (var j = 0; j < PIECES.length; j++) {
                var pc = PIECES[j]
                var itemId = 'biomancy:' + prefix + '_' + pc[0]
                var slot = pc[1]
                var attrs = [
                    ['armor', armors[pc[2]]],
                    ['tough', tough],
                    ['kb', kb],
                    ['cold', slot === 'chest' ? cold + 0.25 : cold],
                    ['heat', heat],
                    [slot, part]
                ]
                event.shapeless(Item.of(itemId, mods(slot, attrs)), [itemId, MOD])
            }
        }
    })
})()
