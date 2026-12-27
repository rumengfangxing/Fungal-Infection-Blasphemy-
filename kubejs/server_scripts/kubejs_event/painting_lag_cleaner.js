// 画实体 (minecraft:painting) 与画掉落物自动清除脚本
// 彻底解决 CityWorld 建筑批量生成挂画实体及脱落堆积导致的严重卡顿
// 保留玩家手动右键摆放的画（标记 fib_player_painting），其余世界生成的挂画与堆积掉落物全部静默 discard（不产生二次掉落）
(function () {
    var $StringArgumentType = Java.loadClass('com.mojang.brigadier.arguments.StringArgumentType')

    var SWEEP_INTERVAL_TICKS = 40     // 每 2 秒自动巡检一次
    var PLAYER_PLACE_WINDOW = 20      // 玩家右键放画后 1 秒内允许生成并打标
    var PLAYER_PLACE_DIST_SQ = 64.0   // 8 格半径内视为玩家手放

    var recentPlacements = []

    function isPaintingItemEntity(ent) {
        if (!ent || ent.isRemoved()) return false
        try {
            var st = ent.item
            return !!(st && !st.isEmpty() && String(st.id) === 'minecraft:painting')
        } catch (e) {
            return false
        }
    }

    function isPlayerPlacedPainting(ent) {
        try {
            return !!(ent.persistentData && ent.persistentData.getBoolean('fib_player_painting'))
        } catch (e) {
            return false
        }
    }

    function matchRecentPlayerPlace(dimId, x, y, z, nowTick) {
        for (var i = recentPlacements.length - 1; i >= 0; i--) {
            var r = recentPlacements[i]
            if (nowTick - r.tick > PLAYER_PLACE_WINDOW) {
                recentPlacements.splice(i, 1)
                continue
            }
            if (r.dim !== dimId) continue
            var dx = r.x - x
            var dy = r.y - y
            var dz = r.z - z
            if (dx * dx + dy * dy + dz * dz <= PLAYER_PLACE_DIST_SQ) {
                return true
            }
        }
        return false
    }

    // 0. 记录玩家手动右键放置画（避免误删玩家自己挂的装饰画）
    ItemEvents.rightClicked('minecraft:painting', function (event) {
        var player = event.player
        if (!player || event.level.isClientSide() || !player.server) return
        recentPlacements.push({
            dim: String(event.level.dimension),
            x: player.x,
            y: player.y,
            z: player.z,
            tick: player.server.getTickCount()
        })
    })

    // 1. 源头拦截：新生成的非玩家挂画直接取消；批量生成的画掉落物直接取消
    EntityEvents.spawned('minecraft:painting', function (event) {
        var entity = event.entity
        var level = event.level
        if (!entity || !level || level.isClientSide()) return

        if (isPlayerPlacedPainting(entity)) return

        var nowTick = level.server ? level.server.getTickCount() : 0
        if (matchRecentPlayerPlace(String(level.dimension), entity.x, entity.y, entity.z, nowTick)) {
            entity.persistentData.putBoolean('fib_player_painting', true)
            return
        }

        event.cancel()
    })

    EntityEvents.spawned('minecraft:item', function (event) {
        var entity = event.entity
        var level = event.level
        if (!entity || !level || level.isClientSide()) return
        if (!isPaintingItemEntity(entity)) return

        // 若周围 8 格内无玩家，直接拦截（建筑脱落产生）
        var players = level.players
        var nearPlayer = false
        for (var i = 0; i < players.size(); i++) {
            var p = players.get(i)
            if (!p || p.isRemoved() || p.isSpectator()) continue
            var dx = p.x - entity.x
            var dy = p.y - entity.y
            var dz = p.z - entity.z
            if (dx * dx + dy * dy + dz * dz <= 64.0) {
                nearPlayer = true
                break
            }
        }
        if (!nearPlayer) {
            event.cancel()
        }
    })

    // 2. 周期巡检（每 2 秒）：静默 discard 所有已加载区块中的世界生成挂画与画掉落物
    function sweepServer(server, includePlayerPaintings) {
        var clearedPaintings = 0
        var clearedItems = 0
        var levels = server.getAllLevels().iterator()
        while (levels.hasNext()) {
            var lvl = levels.next()
            var ents = lvl.getEntities()
            var itemDrops = []
            for (var i = 0; i < ents.size(); i++) {
                var e = ents.get(i)
                if (!e || e.isRemoved()) continue
                var t = String(e.type)
                if (t === 'minecraft:painting') {
                    if (includePlayerPaintings || !isPlayerPlacedPainting(e)) {
                        e.discard()
                        clearedPaintings++
                    }
                } else if (t === 'minecraft:item' && isPaintingItemEntity(e)) {
                    itemDrops.push(e)
                }
            }
            // 画掉落物超过 1 个，或存在超过 2 秒，全部直接静默清除
            var clearAllDrops = includePlayerPaintings || itemDrops.length > 1
            for (var j = 0; j < itemDrops.length; j++) {
                if (clearAllDrops || itemDrops[j].age >= 40) {
                    itemDrops[j].discard()
                    clearedItems++
                }
            }
        }
        return { paintings: clearedPaintings, items: clearedItems }
    }

    ServerEvents.tick(function (event) {
        var server = event.server
        if (server.getTickCount() % SWEEP_INTERVAL_TICKS !== 0) return
        sweepServer(server, false)
    })

    // 3. 手动指令：/fib_clear_paintings [all]（权限 2，完整重启后生效）
    ServerEvents.commandRegistry(function (event) {
        event.register(
            event.commands.literal('fib_clear_paintings')
                .requires(function (src) { return src.hasPermission(2) })
                .executes(function (ctx) {
                    var res = sweepServer(ctx.getSource().getServer(), false)
                    ctx.getSource().sendSuccess(
                        Text.of('§a[画清理] 已静默清除 ' + res.paintings + ' 个世界生成挂画、' + res.items + ' 个画掉落物。'),
                        false
                    )
                    return 1
                })
                .then(
                    event.commands.argument('mode', $StringArgumentType.word())
                        .executes(function (ctx) {
                            var inc = (String($StringArgumentType.getString(ctx, 'mode')) === 'all')
                            var res = sweepServer(ctx.getSource().getServer(), inc)
                            ctx.getSource().sendSuccess(
                                Text.of('§a[画清理] 已静默清除 ' + res.paintings + ' 个挂画实体、' + res.items + ' 个画掉落物。'),
                                false
                            )
                            return 1
                        })
                )
        )
    })
})()
