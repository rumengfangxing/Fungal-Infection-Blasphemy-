// 末地龙池折跃门改道：
// 击败末影龙后，末地主岛生成的折跃门 (minecraft:end_gateway) 会持续渗出猩红危险信号粒子；
// 玩家直接进入或扔末影珍珠穿过主岛折跃门时，会被直接传送至终局战场「猩红肉渊」（不回弹）。
(function () {
    var ResKey = Java.loadClass('net.minecraft.resources.ResourceKey')
    var Regs = Java.loadClass('net.minecraft.core.registries.Registries')
    var ResLoc = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var BPos = Java.loadClass('net.minecraft.core.BlockPos')
    var Blks = Java.loadClass('net.minecraft.world.level.block.Blocks')

    var END_DIM = 'minecraft:the_end'
    var DEEP_FLESH_DIM = 'fib_dimensions:flesh_wasteland_deep'

    var _nearGatewayAt = {}
    var _lastMainIsland = {}
    var _tpGuard = {}

    function _getDeepFleshLevel(srv) {
        try {
            var lv = srv.getLevel(ResKey.create(Regs.DIMENSION, new ResLoc(DEEP_FLESH_DIM)))
            if (lv) return lv
        } catch (e1) {
            // ignore
        }
        try {
            return srv.getLevel(DEEP_FLESH_DIM)
        } catch (e2) {
            return null
        }
    }

    function _isFluidState(st) {
        if (!st) return false
        try {
            return st.getFluidState && !st.getFluidState().isEmpty()
        } catch (err) {
            return false
        }
    }

    function _findSafeDeepLanding(lvl) {
        var obs = Blks.OBSIDIAN.defaultBlockState()
        var air = Blks.AIR.defaultBlockState()
        try {
            for (var y = 120; y >= 40; y--) {
                var ground = lvl.getBlockState(new BPos(0, y, 0))
                if (ground && !ground.isAir()) {
                    if (_isFluidState(ground)) {
                        break
                    }
                    var above1 = lvl.getBlockState(new BPos(0, y + 1, 0))
                    var above2 = lvl.getBlockState(new BPos(0, y + 2, 0))
                    if (above1 && above1.isAir() && above2 && above2.isAir()) {
                        return { x: 0.5, y: y + 1.0, z: 0.5 }
                    }
                }
            }
            // 地表为胆汁/胃酸/岩浆或未找到落脚点时，铺设 3x3 安全黑曜石台
            var platY = 85
            for (var dx = -1; dx <= 1; dx++) {
                for (var dz = -1; dz <= 1; dz++) {
                    lvl.setBlockAndUpdate(new BPos(dx, platY - 1, dz), obs)
                    lvl.setBlockAndUpdate(new BPos(dx, platY, dz), air)
                    lvl.setBlockAndUpdate(new BPos(dx, platY + 1, dz), air)
                }
            }
            return { x: 0.5, y: platY, z: 0.5 }
        } catch (err) {
            console.warn('[FIB EndGateway] Safe landing check failed: ' + err)
            return { x: 0.5, y: 85.0, z: 0.5 }
        }
    }

    function _sendToDeepFlesh(p) {
        var srv = p.server
        if (!srv) return
        var uid = String(p.uuid)
        var now = Date.now()
        if (_tpGuard[uid] && now - _tpGuard[uid] < 3000) return
        _tpGuard[uid] = now

        var deepLvl = _getDeepFleshLevel(srv)
        if (!deepLvl) {
            console.warn('[FIB EndGateway] Deep flesh dimension level not found!')
            return
        }

        var land = _findSafeDeepLanding(deepLvl)
        p.teleportTo(DEEP_FLESH_DIM, land.x, land.y, land.z, p.yaw, p.pitch)

        var pname = p.username
        srv.runCommandSilent('execute in ' + DEEP_FLESH_DIM + ' run particle minecraft:crimson_spore ' + land.x + ' ' + (land.y + 1.2) + ' ' + land.z + ' 1.8 1.5 1.8 0.05 55 normal @a')
        srv.runCommandSilent('execute at ' + pname + ' run playsound minecraft:entity.wither.spawn hostile ' + pname + ' ~ ~ ~ 0.9 0.7')
        srv.runCommandSilent('title ' + pname + ' times 15 95 25')
        srv.runCommandSilent('title ' + pname + ' subtitle {"text":"龙池的折跃门早已被菌群脉络侵蚀……你踏入了亵渎之源。","color":"gray"}')
        srv.runCommandSilent('title ' + pname + ' title {"text":"猩红肉渊","color":"dark_red","bold":true}')
    }

    function _isTouchingGateway(lvl, bp) {
        for (var dx = -1; dx <= 1; dx++) {
            for (var dy = -1; dy <= 1; dy++) {
                for (var dz = -1; dz <= 1; dz++) {
                    var st = lvl.getBlockState(bp.offset(dx, dy, dz))
                    if (st && st.is(Blks.END_GATEWAY)) return true
                }
            }
        }
        return false
    }

    function _findNearbyGateway(lvl, bp, r) {
        var bx = bp.getX()
        var by = bp.getY()
        var bz = bp.getZ()
        for (var dx = -r; dx <= r; dx++) {
            for (var dz = -r; dz <= r; dz++) {
                for (var dy = -4; dy <= 6; dy++) {
                    var st = lvl.getBlockState(new BPos(bx + dx, by + dy, bz + dz))
                    if (st && st.is(Blks.END_GATEWAY)) {
                        return { x: bx + dx, y: by + dy, z: bz + dz, dist: Math.sqrt(dx * dx + dy * dy + dz * dz) }
                    }
                }
            }
        }
        return null
    }

    PlayerEvents.tick(function (ev) {
        var p = ev.player
        if (!p || p.level.isClientSide()) return
        if (String(p.level.dimension.toString()) !== END_DIM) return
        if (p.age % 4 !== 0) return

        var uid = String(p.uuid)
        var now = Date.now()
        var px = Number(p.x)
        var pz = Number(p.z)
        var dist0 = Math.sqrt(px * px + pz * pz)

        // 情况 1：在主岛折跃门附近扔末影珍珠被传往外岛时，改道送入猩红肉渊
        if (_lastMainIsland[uid] && _nearGatewayAt[uid] && (now - _nearGatewayAt[uid] < 5000) && dist0 > 400) {
            _nearGatewayAt[uid] = 0
            _lastMainIsland[uid] = false
            _sendToDeepFlesh(p)
            return
        }

        var onMainIsland = (dist0 <= 160)
        _lastMainIsland[uid] = onMainIsland
        if (!onMainIsland) return

        var bp = new BPos(Math.floor(px), Math.floor(Number(p.y)), Math.floor(pz))

        // 情况 2：直接步行/爬行/鞘翅接触主岛龙池折跃门
        if (_isTouchingGateway(p.level, bp)) {
            _sendToDeepFlesh(p)
            return
        }

        // 每 10~12 tick 扫描周围 12 格内的主岛折跃门，飘出猩红危险信号粒子与动作栏提醒
        if (p.age % 12 === 0) {
            var gw = _findNearbyGateway(p.level, bp, 12)
            if (gw) {
                _nearGatewayAt[uid] = now
                var srv = p.server
                if (srv) {
                    var gx = (gw.x + 0.5).toFixed(2)
                    var gy = (gw.y + 0.5).toFixed(2)
                    var gz = (gw.z + 0.5).toFixed(2)
                    srv.runCommandSilent('execute in ' + END_DIM + ' run particle minecraft:crimson_spore ' + gx + ' ' + gy + ' ' + gz + ' 1.2 1.2 1.2 0.04 22 normal @a')
                    srv.runCommandSilent('execute in ' + END_DIM + ' run particle minecraft:dust 0.88 0.04 0.08 1.6 ' + gx + ' ' + gy + ' ' + gz + ' 0.9 1.0 0.9 0 14 normal @a')
                    srv.runCommandSilent('execute in ' + END_DIM + ' run particle minecraft:smoke ' + gx + ' ' + gy + ' ' + gz + ' 0.6 0.8 0.6 0.02 6 normal @a')
                    if (gw.dist <= 8) {
                        srv.runCommandSilent('title ' + p.username + ' actionbar {"text":"§4⚠ 折跃门正渗出异常的猩红孢子——前方通往【猩红肉渊】！"}')
                    }
                }
            }
        }
    })
})()
