// 文礼冒险 × FIB 真菌危险区玩家侵蚀精细阈值控制
// 替代 adventure_entities/minecraft.player.json 的无条件 60s 疯狂，彻底解决出生点与普通街区频繁疯狂问题
(function () {
    var $AdventureAPI = Java.loadClass('civil_adventure.api.AdventureAPI')
    var $BlockPos = Java.loadClass('net.minecraft.core.BlockPos')

    var SPAWN_SAFE_RADIUS_SQ = 250 * 250   // 主世界出生点 250 格内完全豁免侵蚀与疯狂
    var MARKER_MIN_RAW_SCORE = 80.0        // 原始分 >= 80（中度菌染区）才开始施加 1 级菌群凝视
    var MADNESS_MIN_RAW_SCORE = 180.0      // 原始分 >= 180 或归一化分 >= 0.85（重度菌巢核心）才施加疯狂
    var MADNESS_MIN_NORM_SCORE = 0.85

    PlayerEvents.tick(function (event) {
        var player = event.player
        if (!player || player.isFake() || player.level.isClientSide()) return
        if (player.age % 100 !== 0) return // 每 5 秒检测一次

        var dimId = String(player.level.dimension)
        var lvl = player.level.minecraftLevel || player.level

        // 1. 主世界出生点 250 格内永久豁免，避免刚落地就疯狂
        if (dimId === 'minecraft:overworld') {
            try {
                var sp = lvl.getSharedSpawnPos()
                var dx = player.x - sp.getX()
                var dz = player.z - sp.getZ()
                if (dx * dx + dz * dz <= SPAWN_SAFE_RADIUS_SQ) return
            } catch (e1) {}
        }

        // 2. 猩红肉渊核心战场：允许短时轻度侵蚀；其余维度必须携带 not_fungal 标签
        var inDeepFlesh = (dimId === 'fib_dimensions:flesh_wasteland_deep')
        if (!inDeepFlesh && !player.tags.contains('civil_adventure:not_fungal')) return

        var rawScore = 0.0
        var normScore = 0.0
        try {
            var bp = new $BlockPos(Math.floor(player.x), Math.floor(player.y), Math.floor(player.z))
            rawScore = Number($AdventureAPI.getRawScoreAt(lvl, bp))
            normScore = Number($AdventureAPI.getScoreAt(lvl, bp))
        } catch (e2) {}

        // 3. 分级施加减益（离开高危区后 8~15 秒内迅速消退）
        if (inDeepFlesh || rawScore >= MADNESS_MIN_RAW_SCORE || normScore >= MADNESS_MIN_NORM_SCORE) {
            player.potionEffects.add('spore:marker', 300, 0, false, true)
            player.potionEffects.add('spore:madness', 160, 0, false, true)
        } else if (rawScore >= MARKER_MIN_RAW_SCORE) {
            player.potionEffects.add('spore:marker', 200, 0, false, true)
        }
    })
})()
