// 寒冰隐士觉醒演出：
// 在极寒维度中唤出监守者时触发过场运镜：
// 1. 短暂保护周围玩家并切入隐形运镜锚点（极限模式安全）
// 2. 第一拍：天降极寒光柱处决监守者（Title: 归于寂静）
// 3. 第二拍：寒冰隐士现身圣殿（Title: 寒冰隐士）
// 4. 自动切回玩家视角并恢复行动，击败必掉《古卷：炼狱》解除主世界地狱门截胡
(function () {
    var BPos = Java.loadClass('net.minecraft.core.BlockPos')
    var AABB = Java.loadClass('net.minecraft.world.phys.AABB')

    var FROZEN_DIM = 'fib_dimensions:frozen_land_dimension'
    var ResourceKey = Java.loadClass('net.minecraft.resources.ResourceKey')
    var ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var Registries = Java.loadClass('net.minecraft.core.registries.Registries')

    // 已绑定至 96x48x96 巨型寒冰隐士冰封大教堂，仅在圣殿范围内唤出监守者时触发唤醒处决演出
    var REQUIRED_STRUCTURE_ID = 'fibstructure:ice_hermit_sanctum'
    var REQUIRED_STRUCTURE_KEY = ResourceKey.create(Registries.STRUCTURE, new ResourceLocation(REQUIRED_STRUCTURE_ID))

    var _handledWardens = {}

    function _isInsideRequiredStructure(lvl, bp) {
        if (!REQUIRED_STRUCTURE_ID) return true
        try {
            var sm = lvl.structureManager()
            if (!sm) return false
            var start = sm.getStructureWithPieceAt(bp, REQUIRED_STRUCTURE_KEY)
            return !!(start && start.isValid())
        } catch (err) {
            console.warn('[FIB IceHermit] Structure check failed: ' + err)
            return false
        }
    }

    function _hasNearbyHermit(lvl, x, y, z) {
        try {
            var box = new AABB(x - 48, y - 32, z - 48, x + 48, y + 32, z + 48)
            var list = lvl.getEntities(null, box)
            for (var i = 0; i < list.size(); i++) {
                var e = list.get(i)
                if (e && e.isAlive() && String(e.getType().toString()) === 'revelationfix:ice_hermit') {
                    return true
                }
            }
        } catch (err) {
            console.warn('[FIB IceHermit] Hermit scan failed: ' + err)
        }
        return false
    }

    function _getNearbyPlayers(lvl, x, y, z, r) {
        var result = []
        try {
            var players = lvl.players
            if (!players) return result
            for (var i = 0; i < players.size(); i++) {
                var p = players.get(i)
                if (!p) continue
                var dx = Number(p.x) - x
                var dy = Number(p.y) - y
                var dz = Number(p.z) - z
                if (dx * dx + dy * dy + dz * dz <= r * r) {
                    result.push(p)
                }
            }
        } catch (err) {
            console.warn('[FIB IceHermit] Player scan failed: ' + err)
        }
        return result
    }

    function _sendTitle(srv, pname, titleText, titleColor, subText, subColor, stay) {
        srv.runCommandSilent('title ' + pname + ' times 10 ' + stay + ' 20')
        if (subText) {
            srv.runCommandSilent('title ' + pname + ' subtitle {"text":"' + subText + '","color":"' + subColor + '"}')
        }
        if (titleText) {
            srv.runCommandSilent('title ' + pname + ' title {"text":"' + titleText + '","color":"' + titleColor + '","bold":true}')
        }
    }

    EntityEvents.spawned(function (ev) {
        var ent = ev.entity
        if (!ent || ent.level.isClientSide()) return
        if (String(ent.level.dimension.toString()) !== FROZEN_DIM) return
        if (String(ent.type) !== 'minecraft:warden') return

        var wid = String(ent.uuid)
        if (_handledWardens[wid]) return

        var wx = Number(ent.x)
        var wy = Number(ent.y)
        var wz = Number(ent.z)
        var lvl = ent.level
        var bp = new BPos(Math.floor(wx), Math.floor(wy), Math.floor(wz))

        if (!_isInsideRequiredStructure(lvl, bp)) return
        if (_hasNearbyHermit(lvl, wx, wy, wz)) return

        var srv = lvl.server
        if (!srv) return

        _handledWardens[wid] = true

        // 70 tick (3.5s) 后等监守者钻地动画结束，开始第一拍处决演出
        srv.scheduleInTicks(70, function () {
            try {
                if (!ent || !ent.isAlive()) return
                var tx = Number(ent.x)
                var ty = Number(ent.y)
                var tz = Number(ent.z)
                var nearby = _getNearbyPlayers(lvl, tx, ty, tz, 36)

                // 创建隐形运镜锚点并面向监守者
                var camTag = 'fib_hermit_cam_' + Math.floor(Math.random() * 100000)
                var cx = (tx + 7.5).toFixed(2)
                var cy = (ty + 3.2).toFixed(2)
                var cz = (tz + 6.5).toFixed(2)
                srv.runCommandSilent('execute in ' + FROZEN_DIM + ' run summon minecraft:armor_stand ' + cx + ' ' + cy + ' ' + cz + ' {Invisible:1b,NoGravity:1b,Marker:1b,Invulnerable:1b,Tags:["' + camTag + '"]}')
                srv.runCommandSilent('execute in ' + FROZEN_DIM + ' run tp @e[tag=' + camTag + ',limit=1] ' + cx + ' ' + cy + ' ' + cz + ' facing ' + tx.toFixed(2) + ' ' + (ty + 1.6).toFixed(2) + ' ' + tz.toFixed(2))

                // 锁定镜头 + 极限模式安全无敌保护
                for (var i = 0; i < nearby.length; i++) {
                    var p = nearby[i]
                    var pname = p.username
                    srv.runCommandSilent('effect give ' + pname + ' minecraft:resistance 8 4 true')
                    srv.runCommandSilent('effect give ' + pname + ' minecraft:slowness 6 10 true')
                    srv.runCommandSilent('execute in ' + FROZEN_DIM + ' run spectate @e[tag=' + camTag + ',limit=1] ' + pname)
                    _sendTitle(srv, pname, '归于寂静', 'aqua', '一声轻叹落于冻原，深暗的嘶鸣连同它的造物一同冻结。', 'gray', 70)
                }

                // 天降极寒冰柱光束粒子 + 雷鸣碎冰音效
                for (var h = 0; h <= 24; h += 2) {
                    var py = (ty + h).toFixed(2)
                    srv.runCommandSilent('execute in ' + FROZEN_DIM + ' run particle minecraft:snowflake ' + tx.toFixed(2) + ' ' + py + ' ' + tz.toFixed(2) + ' 0.9 0.8 0.9 0.02 20 normal @a')
                    srv.runCommandSilent('execute in ' + FROZEN_DIM + ' run particle minecraft:end_rod ' + tx.toFixed(2) + ' ' + py + ' ' + tz.toFixed(2) + ' 0.45 0.6 0.45 0.01 10 normal @a')
                }
                srv.runCommandSilent('execute in ' + FROZEN_DIM + ' run particle minecraft:flash ' + tx.toFixed(2) + ' ' + (ty + 1.5).toFixed(2) + ' ' + tz.toFixed(2) + ' 0 0 0 0 1 force @a')
                srv.runCommandSilent('execute in ' + FROZEN_DIM + ' run particle minecraft:cloud ' + tx.toFixed(2) + ' ' + (ty + 1.0).toFixed(2) + ' ' + tz.toFixed(2) + ' 2.2 1.2 2.2 0.08 40 normal @a')
                srv.runCommandSilent('execute in ' + FROZEN_DIM + ' run playsound minecraft:entity.lightning_bolt.thunder hostile @a ' + tx.toFixed(2) + ' ' + ty.toFixed(2) + ' ' + tz.toFixed(2) + ' 1 1.4')
                srv.runCommandSilent('execute in ' + FROZEN_DIM + ' run playsound minecraft:block.glass.break hostile @a ' + tx.toFixed(2) + ' ' + ty.toFixed(2) + ' ' + tz.toFixed(2) + ' 1 0.6')

                // 处决监守者
                ent.kill()

                // 45 tick (2.25s) 后第二拍：寒冰隐士现身
                srv.scheduleInTicks(45, function () {
                    try {
                        srv.runCommandSilent('execute in ' + FROZEN_DIM + ' run summon revelationfix:ice_hermit ' + tx.toFixed(2) + ' ' + (ty + 1.0).toFixed(2) + ' ' + tz.toFixed(2))
                        srv.runCommandSilent('execute in ' + FROZEN_DIM + ' run particle minecraft:snowflake ' + tx.toFixed(2) + ' ' + (ty + 1.5).toFixed(2) + ' ' + tz.toFixed(2) + ' 2.4 2.0 2.4 0.06 70 normal @a')
                        srv.runCommandSilent('execute in ' + FROZEN_DIM + ' run particle minecraft:end_rod ' + tx.toFixed(2) + ' ' + (ty + 1.5).toFixed(2) + ' ' + tz.toFixed(2) + ' 1.8 1.6 1.8 0.08 45 normal @a')
                        srv.runCommandSilent('execute in ' + FROZEN_DIM + ' run playsound minecraft:block.beacon.activate hostile @a ' + tx.toFixed(2) + ' ' + ty.toFixed(2) + ' ' + tz.toFixed(2) + ' 1 0.7')
                        for (var j = 0; j < nearby.length; j++) {
                            _sendTitle(srv, nearby[j].username, '寒冰隐士', 'white', '「我以冰雪掩埋纪元，只为换取片刻安宁……来者，你又为何执意叩门？」', 'gray', 90)
                        }
                    } catch (err2) {
                        console.error('[FIB IceHermit] Hermit summon failed: ' + err2)
                    }
                })

                // 105 tick (5.25s) 后归还视角并清理运镜锚点
                srv.scheduleInTicks(105, function () {
                    try {
                        for (var k = 0; k < nearby.length; k++) {
                            var pn = nearby[k].username
                            srv.runCommandSilent('spectate @s ' + pn)
                            srv.runCommandSilent('effect clear ' + pn + ' minecraft:slowness')
                        }
                        srv.runCommandSilent('execute in ' + FROZEN_DIM + ' run kill @e[tag=' + camTag + ']')
                    } catch (err3) {
                        console.warn('[FIB IceHermit] Camera cleanup failed: ' + err3)
                    }
                })
            } catch (err1) {
                console.error('[FIB IceHermit] Cutscene failed: ' + err1)
            }
        })
    })

    // 击败寒冰隐士必掉《古卷：炼狱》
    EntityEvents.death(function (ev) {
        var ent = ev.entity
        if (!ent || String(ent.level.dimension.toString()) !== FROZEN_DIM) return
        if (String(ent.type) !== 'revelationfix:ice_hermit') return

        ent.level.createEntity('minecraft:item').tap(function (ie) {
            ie.item = Item.of('fib:purgatory_scroll', 1)
            ie.setPosition(ent.x, ent.y + 0.5, ent.z)
            ie.spawn()
        })

        var srv = ent.level.server
        if (srv) {
            srv.runCommandSilent('execute in ' + FROZEN_DIM + ' run tellraw @a {"text":"[极寒圣殿] 冻原的封缄已被打破！拾取并研读《古卷：炼狱》，主世界地狱门将不再迷失于表层肉渊。","color":"aqua"}')
        }
    })
})()
