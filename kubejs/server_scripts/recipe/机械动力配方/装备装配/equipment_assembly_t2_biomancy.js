// 血肉重铸（Biomancy）2 套护甲 T2 改装配方（机械动力机械手装配）
(function () {
    ServerEvents.recipes(function (event) {
        var create = event.recipes.create
        var mods = global.eqHelper.mods
        var MOD = 'fib:t2_equipment_module'

        // [prefix, [headA, chestA, legsA, feetA], tough, kb, cold, heat, partBonus]
        var SETS = [
            ['acolyte_armor', [8, 18, 14, 8], 5.5, 0.15, 1.5, 1.5, 0.22],
            ['warrior_armor', [9, 20, 16, 9], 6.5, 0.3,  1.5, 1.5, 0.25]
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
                create.deploying(Item.of(itemId, mods(slot, attrs)), [itemId, MOD])
            }
        }
    })
})()
