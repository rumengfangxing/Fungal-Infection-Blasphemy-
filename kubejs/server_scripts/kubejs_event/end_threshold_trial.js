// 星门前厅（终末长廊）守门维度逻辑：
// - 伪冒险保护（禁止非创造模式破坏/放置方块）
// - 星光长廊递进谜语提示
// - 入口返程圈站立 3 秒：华丽粒子螺旋 + 音调递升 + 星穹折跃返回主世界
// - 中央试炼圈站立 5 秒：蓄能收缩星环 + 音调递升 + 开启永恒之门 (end_threshold_keeper)
// - 防止同时存在多个门；击败后由永恒之门奖励指令 /fib_grant_stars 直接赋予《古卷：星辰》研究，后续自动截断重复触发
(function () {
    var BPos = Java.loadClass('net.minecraft.core.BlockPos')
    var Blks = Java.loadClass('net.minecraft.world.level.block.Blocks')
    var AABB = Java.loadClass('net.minecraft.world.phys.AABB')
    var SEHelper = Java.loadClass('com.Polarice3.Goety.utils.SEHelper')
    var ResearchList = Java.loadClass('com.Polarice3.Goety.common.research.ResearchList')
    var StringArg = Java.loadClass('com.mojang.brigadier.arguments.StringArgumentType')

    var THRESHOLD_DIM = 'fib_dimensions:end_threshold'
    var OVERWORLD_DIM = 'minecraft:overworld'
    var GATEWAY_ID = 'fibgateway:boss/end_threshold_keeper'

    var _visitStage = {}
    var _returnTicks = {}
    var _trialTicks = {}
    var _barrierSealed = false
    if (!global.endThresholdReturnPos) global.endThresholdReturnPos = {}

    function _syncArenaBarrier(lvl, shouldSeal) {
        if (!lvl || shouldSeal === _barrierSealed) return
        _barrierSealed = shouldSeal
        try {
            var barrier = Blks.BARRIER.defaultBlockState()
            var air = Blks.AIR.defaultBlockState()
            var srv = lvl.server

            // 1. 封锁/开启长廊出口雾门 (x: -2..2, y: 64..69, z: 46)
            for (var gx = -2; gx <= 2; gx++) {
                for (var gy = 64; gy <= 69; gy++) {
                    var gpos = new BPos(gx, gy, 46)
                    var gst = lvl.getBlockState(gpos)
                    if (shouldSeal) {
                        if (gst && gst.isAir()) lvl.setBlockAndUpdate(gpos, barrier)
                    } else {
                        if (gst && gst.is(Blks.BARRIER)) lvl.setBlockAndUpdate(gpos, air)
                    }
                }
            }

            // 2. 升高/解除竞技场外圈防越界空气墙 (dist 15.1..16.3, y: 65..69，仅替换空气/屏障)
            var R = 16
            for (var ax = -R; ax <= R; ax++) {
                for (var az = -R; az <= R; az++) {
                    var dist = Math.sqrt(ax * ax + az * az)
                    if (dist >= 15.1 && dist <= 16.3) {
                        var wx = ax
                        var wz = 62 + az
                        for (var wy = 65; wy <= 69; wy++) {
                            var rpos = new BPos(wx, wy, wz)
                            var rst = lvl.getBlockState(rpos)
                            if (shouldSeal) {
                                if (rst && rst.isAir()) lvl.setBlockAndUpdate(rpos, barrier)
                            } else {
                                if (rst && rst.is(Blks.BARRIER)) lvl.setBlockAndUpdate(rpos, air)
                            }
                        }
                    }
                }
            }

            if (srv) {
                if (shouldSeal) {
                    srv.runCommandSilent('execute in ' + THRESHOLD_DIM + ' run playsound minecraft:block.respawn_anchor.charge hostile @a 0 65 46 1 0.8')
                } else {
                    srv.runCommandSilent('execute in ' + THRESHOLD_DIM + ' run playsound minecraft:block.beacon.deactivate master @a 0 65 46 0.9 1.1')
                }
            }
        } catch (err) {
            console.warn('[FIB EndThreshold] Barrier sync failed: ' + err)
        }
    }

    function _setBlk(lvl, x, y, z, state) {
        lvl.setBlockAndUpdate(new BPos(x, y, z), state)
    }

    function _getRegisteredResearch(researchId) {
        try {
            var map = ResearchList.getResearchList()
            if (map && map.containsKey(researchId)) return map.get(researchId)
        } catch (err) {
            // ignore
        }
        try {
            if (ResearchList.RESEARCH_LIST && ResearchList.RESEARCH_LIST.containsKey(researchId)) {
                return ResearchList.RESEARCH_LIST.get(researchId)
            }
        } catch (err2) {
            // ignore
        }
        return null
    }

    function _hasStarsResearch(p) {
        try {
            if (p.persistentData && p.persistentData.getBoolean('fib_end_threshold_cleared')) {
                return true
            }
        } catch (err0) {
            // ignore
        }
        try {
            var res = _getRegisteredResearch('stars')
            if (res && SEHelper.hasResearch(p, res)) return true
            var list = SEHelper.getResearch(p)
            if (list) {
                for (var i = 0; i < list.size(); i++) {
                    var item = list.get(i)
                    if (item && String(item.getId()) === 'stars') return true
                }
            }
        } catch (err) {
            console.warn('[FIB EndThreshold] Research check failed: ' + err)
        }
        return false
    }

    function _grantStarsTrialVictory(target, srv) {
        if (!target) return false
        var uid = String(target.uuid)
        var alreadyCleared = _hasStarsResearch(target)
        _trialTicks[uid] = 0

        try {
            var res = _getRegisteredResearch('stars')
            if (res && !SEHelper.hasResearch(target, res)) {
                SEHelper.addResearch(target, res)
            }
            if (typeof SEHelper.sendSEUpdatePacket === 'function') {
                SEHelper.sendSEUpdatePacket(target)
            }
        } catch (err) {
            console.error('[FIB EndThreshold] Failed to grant stars research: ' + err)
        }

        try {
            if (target.persistentData) {
                target.persistentData.putBoolean('fib_end_threshold_cleared', true)
            }
        } catch (err2) {
            console.warn('[FIB EndThreshold] Failed to persist cleared flag: ' + err2)
        }

        if (alreadyCleared) return false

        var pname = target.username
        if (srv) {
            srv.runCommandSilent('execute at ' + pname + ' run particle minecraft:totem_of_undying ~ ~1.2 ~ 0.6 0.8 0.6 0.15 45 normal @a')
            srv.runCommandSilent('execute at ' + pname + ' run particle minecraft:end_rod ~ ~1.5 ~ 0.8 0.9 0.8 0.08 35 normal @a')
            srv.runCommandSilent('execute at ' + pname + ' run playsound minecraft:ui.toast.challenge_complete master ' + pname + ' ~ ~ ~ 1 1')
            _sendTitle(srv, pname, '星辰已应允', 'gold', '已直接领悟《古卷：星辰》研究，返回主世界即可踏入真末地！', 'gray', 100)
        }
        target.tell('§6[星门前厅] §a你已通过末影守望者试炼，直接领悟《古卷：星辰》研究！返回入口返程碑站立 3 秒即可归去。')
        return true
    }

    function _hasActiveGateway(lvl) {
        try {
            var box = new AABB(-64, 0, -32, 64, 160, 128)
            var list = lvl.getEntities(null, box)
            for (var i = 0; i < list.size(); i++) {
                var e = list.get(i)
                if (e && e.isAlive() && String(e.getType().toString()).toLowerCase().indexOf('gateway') !== -1) {
                    return true
                }
            }
        } catch (err) {
            console.warn('[FIB EndThreshold] Gateway check failed: ' + err)
        }
        return false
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

    function _progressBar(current, total, fillChar, emptyChar, fillColor, emptyColor) {
        var filled = ''
        var empty = ''
        for (var i = 0; i < total; i++) {
            if (i < current) filled += fillChar
            else empty += emptyChar
        }
        return fillColor + filled + emptyColor + empty
    }

    function _spawnParticleRing(srv, cx, cy, cz, radius, count, particle, speed) {
        for (var i = 0; i < count; i++) {
            var angle = (Math.PI * 2 * i) / count
            var px = (cx + Math.cos(angle) * radius).toFixed(2)
            var pz = (cz + Math.sin(angle) * radius).toFixed(2)
            srv.runCommandSilent('execute in ' + THRESHOLD_DIM + ' run particle ' + particle + ' ' + px + ' ' + cy.toFixed(2) + ' ' + pz + ' 0 0 0 ' + speed + ' 1 normal @a')
        }
    }

    function _ensureLabels(lvl) {
        try {
            var srv = lvl ? lvl.server : null
            if (!srv) return
            var box = new AABB(-60, 50, -20, 60, 90, 90)
            var list = lvl.getEntities(null, box)
            var hasReturnV2 = false
            var hasAltarV2 = false
            for (var i = 0; i < list.size(); i++) {
                var e = list.get(i)
                if (!e || String(e.getType().toString()).indexOf('text_display') === -1) continue
                if (e.tags) {
                    if (e.tags.contains('fib_return_label') || e.tags.contains('fib_altar_label')) {
                        e.discard()
                        continue
                    }
                    if (e.tags.contains('fib_return_label_v2')) hasReturnV2 = true
                    if (e.tags.contains('fib_altar_label_v2')) hasAltarV2 = true
                }
            }
            if (!hasReturnV2) {
                srv.runCommandSilent('execute in ' + THRESHOLD_DIM + ' run summon minecraft:text_display 0.5 66.2 -2.5 {billboard:"center",alignment:"center",text:\'{"text":"[站立 3 秒] 星穹折跃返回主世界","color":"green","bold":true}\',background:1073741824,Tags:["fib_return_label_v2"]}')
            }
            if (!hasAltarV2) {
                srv.runCommandSilent('execute in ' + THRESHOLD_DIM + ' run summon minecraft:text_display 0.5 66.0 62.5 {billboard:"center",alignment:"center",text:\'{"text":"[站立中心 5 秒] 开启末影守望者试炼之门","color":"light_purple","bold":true}\',background:1073741824,Tags:["fib_altar_label_v2"]}')
            }
        } catch (err) {
            console.warn('[FIB EndThreshold] Label setup failed: ' + err)
        }
    }

    global.ensureEndThresholdArena = function (lvl) {
        try {
            if (!lvl) return
            var altarState = lvl.getBlockState(new BPos(0, 64, 62))
            if (altarState && altarState.is(Blks.LODESTONE)) {
                _ensureLabels(lvl)
                return
            }

            var tiles = Blks.DEEPSLATE_TILES.defaultBlockState()
            var obs = Blks.OBSIDIAN.defaultBlockState()
            var crying = Blks.CRYING_OBSIDIAN.defaultBlockState()
            var purpur = Blks.PURPUR_BLOCK.defaultBlockState()
            var pillar = Blks.PURPUR_PILLAR.defaultBlockState()
            var endBricks = Blks.END_STONE_BRICKS.defaultBlockState()
            var wall = Blks.DEEPSLATE_TILE_WALL.defaultBlockState()
            var rod = Blks.END_ROD.defaultBlockState()
            var lodestone = Blks.LODESTONE.defaultBlockState()
            var air = Blks.AIR.defaultBlockState()

            // 1. 入口安全平台 (x: -4..4, z: -4..4, y: 63)
            for (var ex = -4; ex <= 4; ex++) {
                for (var ez = -4; ez <= 4; ez++) {
                    var isEdge = (ex === -4 || ex === 4 || ez === -4 || ez === 4)
                    _setBlk(lvl, ex, 63, ez, isEdge ? obs : tiles)
                    for (var ey = 64; ey <= 68; ey++) {
                        _setBlk(lvl, ex, ey, ez, air)
                    }
                    if (isEdge && !(ex >= -2 && ex <= 2 && ez === 4)) {
                        _setBlk(lvl, ex, 64, ez, wall)
                    }
                }
            }
            var corners = [[-4, -4], [4, -4], [-4, 4], [4, 4]]
            for (var ci = 0; ci < corners.length; ci++) {
                var cx = corners[ci][0]
                var cz = corners[ci][1]
                _setBlk(lvl, cx, 64, cz, obs)
                _setBlk(lvl, cx, 65, cz, obs)
                _setBlk(lvl, cx, 66, cz, rod)
            }
            // 安全返程碑 (0, 64, -3)
            _setBlk(lvl, 0, 63, -3, pillar)
            _setBlk(lvl, 0, 64, -3, crying)
            _setBlk(lvl, 0, 65, -3, rod)

            // 2. 星光长廊 (x: -3..3, z: 5..45, y: 63)
            for (var z = 5; z <= 45; z++) {
                for (var x = -3; x <= 3; x++) {
                    var st = tiles
                    if (x === 0) st = purpur
                    else if (x === -3 || x === 3) st = obs
                    _setBlk(lvl, x, 63, z, st)
                    for (var y = 64; y <= 68; y++) {
                        _setBlk(lvl, x, y, z, air)
                    }
                    if (x === -3 || x === 3) {
                        if (z % 8 === 0) {
                            _setBlk(lvl, x, 64, z, obs)
                            _setBlk(lvl, x, 65, z, obs)
                            _setBlk(lvl, x, 66, z, rod)
                        } else {
                            _setBlk(lvl, x, 64, z, wall)
                        }
                    }
                }
            }

            // 3. 圆形竞技场 (中心 0,63,62 半径 16)
            var acx = 0
            var acz = 62
            var R = 16
            for (var ax = -R; ax <= R; ax++) {
                for (var az = -R; az <= R; az++) {
                    var dist = Math.sqrt(ax * ax + az * az)
                    if (dist <= R + 0.3) {
                        var wx = acx + ax
                        var wz = acz + az
                        var floorBlk = endBricks
                        if (dist > R - 1.2) floorBlk = obs
                        else if (dist > 6.5 && dist < 8.0) floorBlk = obs
                        else if ((Math.abs(ax) + Math.abs(az)) % 2 === 0 && dist < 13) floorBlk = tiles
                        _setBlk(lvl, wx, 63, wz, floorBlk)
                        for (var ay = 64; ay <= 69; ay++) {
                            _setBlk(lvl, wx, ay, wz, air)
                        }
                        var inCorridorGap = (Math.abs(ax) <= 2 && az < -R + 3)
                        if (dist >= R - 0.9 && !inCorridorGap) {
                            _setBlk(lvl, wx, 64, wz, wall)
                            if (Math.abs(ax) === 0 || Math.abs(az) === 0 || (Math.abs(ax) === Math.abs(az))) {
                                _setBlk(lvl, wx, 64, wz, obs)
                                _setBlk(lvl, wx, 65, wz, obs)
                                _setBlk(lvl, wx, 66, wz, rod)
                            }
                        }
                    }
                }
            }

            // 4. 中央试炼碑 (0, 64, 62)
            _setBlk(lvl, 0, 63, 62, crying)
            _setBlk(lvl, 0, 64, 62, lodestone)
            _ensureLabels(lvl)
            console.info('[FIB EndThreshold] Arena built successfully.')
        } catch (err) {
            console.error('[FIB EndThreshold] Failed to build arena: ' + err)
        }
    }

    global.resetEndThresholdVisit = function (p) {
        if (!p) return
        var uid = String(p.uuid)
        _visitStage[uid] = 0
        _returnTicks[uid] = 0
        _trialTicks[uid] = 0
    }

    // 注册永恒之门奖励指令：/fib_grant_stars <player>
    ServerEvents.commandRegistry(function (ev) {
        var Commands = ev.commands
        ev.register(
            Commands.literal('fib_grant_stars')
                .requires(function (src) { return src.hasPermission(2) })
                .then(
                    Commands.argument('player', StringArg.word())
                        .executes(function (ctx) {
                            var targetName = StringArg.getString(ctx, 'player')
                            var srv = ctx.getSource().getServer()
                            var target = srv.getPlayer(targetName)
                            if (!target) {
                                console.warn('[FIB EndThreshold] fib_grant_stars: player not online: ' + targetName)
                                return 0
                            }
                            var ok = _grantStarsTrialVictory(target, srv)
                            return ok ? 1 : 0
                        })
                )
        )
    })

    // 伪冒险模式：禁止非创造模式破坏/放置方块
    BlockEvents.broken(function (ev) {
        if (String(ev.level.dimension.toString()) !== THRESHOLD_DIM) return
        if (ev.player && ev.player.isCreative()) return
        ev.cancel()
    })

    BlockEvents.placed(function (ev) {
        if (String(ev.level.dimension.toString()) !== THRESHOLD_DIM) return
        if (ev.entity && ev.entity.isPlayer() && ev.entity.isCreative()) return
        ev.cancel()
    })

    // 踱步谜语 + 入口返程蓄能（3秒） + 竞技场中心试炼蓄能（5秒）
    PlayerEvents.tick(function (ev) {
        var p = ev.player
        if (!p || p.level.isClientSide()) return
        if (String(p.level.dimension.toString()) !== THRESHOLD_DIM) return
        if (p.age % 10 !== 0) return

        var srv = p.server
        if (!srv) return
        var uid = String(p.uuid)
        var pname = p.username
        var px = Number(p.x)
        var pz = Number(p.z)

        // 同步竞技场屏障（挑战进行中封锁场外，结束/超时自动解除）
        var gwActive = _hasActiveGateway(p.level)
        _syncArenaBarrier(p.level, gwActive)
        if (gwActive) {
            srv.runCommandSilent('execute in ' + THRESHOLD_DIM + ' run particle minecraft:portal 0.5 66.5 46.5 1.8 1.8 0.15 0.08 16 normal @a')
            srv.runCommandSilent('execute in ' + THRESHOLD_DIM + ' run particle minecraft:dragon_breath 0.5 65.5 46.5 1.6 1.2 0.15 0.01 6 normal @a')
        }

        // 1. 走廊递进谜语
        var stage = _visitStage[uid] || 0
        if (stage < 1) {
            _visitStage[uid] = 1
            _ensureLabels(p.level)
            _sendTitle(srv, pname, '星门前厅', 'dark_purple', '未曾研读《古卷：星辰》，你却叩响了终末。', 'gray', 80)
        } else if (stage < 2 && pz >= 14) {
            _visitStage[uid] = 2
            srv.runCommandSilent('title ' + pname + ' actionbar {"text":"「第一问」无名之人，你以何物抵御星海的坠落？","color":"light_purple"}')
            p.tell('§d「第一问」§7无名之人，你以何物抵御星海的坠落？')
        } else if (stage < 3 && pz >= 28) {
            _visitStage[uid] = 3
            srv.runCommandSilent('title ' + pname + ' actionbar {"text":"「第二问」若未向炼狱借火，又凭何直视群星的守望？","color":"light_purple"}')
            p.tell('§d「第二问」§7若未向炼狱借火，又凭何直视群星的守望？')
        } else if (stage < 4 && pz >= 44) {
            _visitStage[uid] = 4
            _sendTitle(srv, pname, '证明你自己', 'dark_purple', '站立于中心圆环 5 秒开启永恒之门；或回入口站立 3 秒安然归去。', 'gray', 100)
            p.tell('§5「终末之问」§7站立于竞技场中心 5 秒即可开启【末影守望者】永恒之门；若尚未备妥，随时返回入口返程碑站立 3 秒即可星穹折跃离开。')
        }

        // 2. 入口返程圈 (0.5, -2.5) 半径 2.5，站立 6 步 = 3 秒
        var retDx = px - 0.5
        var retDz = pz - (-2.5)
        var retDist = Math.sqrt(retDx * retDx + retDz * retDz)
        if (retDist <= 2.5) {
            var rStep = (_returnTicks[uid] || 0) + 1
            _returnTicks[uid] = rStep
            var rRemain = ((6 - rStep) * 0.5).toFixed(1)
            var rBar = _progressBar(rStep, 6, '█', '░', '§b', '§8')
            srv.runCommandSilent('title ' + pname + ' actionbar {"text":"§a✦ 星穹折跃返程 ' + rBar + ' §f' + Math.max(0, Number(rRemain)).toFixed(1) + 's §7(离开取消)"}')

            // 华丽上升螺旋粒子 + 递升音调
            _spawnParticleRing(srv, px, Number(p.y) + rStep * 0.32, pz, 1.35 - rStep * 0.08, 10, 'minecraft:portal', 0.05)
            _spawnParticleRing(srv, 0.5, 64.5 + rStep * 0.3, -2.5, 0.9, 6, 'minecraft:end_rod', 0.02)
            srv.runCommandSilent('execute in ' + THRESHOLD_DIM + ' run particle minecraft:soul_fire_flame ' + px.toFixed(2) + ' ' + (Number(p.y) + 0.3).toFixed(2) + ' ' + pz.toFixed(2) + ' 0.45 0.6 0.45 0.02 6 normal @a')
            srv.runCommandSilent('execute at ' + pname + ' run playsound minecraft:block.amethyst_block.chime master ' + pname + ' ~ ~ ~ 0.9 ' + (0.8 + rStep * 0.14).toFixed(2))

            if (rStep >= 6) {
                _returnTicks[uid] = 0
                srv.runCommandSilent('execute in ' + THRESHOLD_DIM + ' run particle minecraft:flash ' + px.toFixed(2) + ' ' + (Number(p.y) + 1).toFixed(2) + ' ' + pz.toFixed(2) + ' 0 0 0 0 1 force @a')
                srv.runCommandSilent('execute in ' + THRESHOLD_DIM + ' run particle minecraft:reverse_portal ' + px.toFixed(2) + ' ' + (Number(p.y) + 1).toFixed(2) + ' ' + pz.toFixed(2) + ' 0.6 1.0 0.6 0.18 40 normal @a')
                srv.runCommandSilent('execute at ' + pname + ' run playsound minecraft:entity.enderman.teleport master ' + pname + ' ~ ~ ~ 1 0.9')

                var ret = global.endThresholdReturnPos[uid]
                var rx = ret ? ret.x : 0.5
                var ry = ret ? ret.y : 80.0
                var rz = ret ? ret.z : 0.5
                p.teleportTo(OVERWORLD_DIM, rx, ry, rz, p.yaw, p.pitch)
                srv.runCommandSilent('execute at ' + pname + ' run particle minecraft:end_rod ~ ~1.0 ~ 0.5 0.9 0.5 0.08 24 normal @a')
                srv.runCommandSilent('execute at ' + pname + ' run playsound minecraft:block.beacon.deactivate master ' + pname + ' ~ ~ ~ 0.8 1.2')
                _sendTitle(srv, pname, '归返尘世', 'aqua', '你已离开星门前厅。', 'gray', 60)
            }
            return
        } else if (_returnTicks[uid]) {
            _returnTicks[uid] = 0
        }

        // 3. 竞技场中心试炼圈 (0.5, 62.5) 半径 6.0，站立 10 步 = 5 秒
        var triDx = px - 0.5
        var triDz = pz - 62.5
        var triDist = Math.sqrt(triDx * triDx + triDz * triDz)
        if (triDist <= 6.0) {
            if (_hasStarsResearch(p)) {
                _trialTicks[uid] = 0
                srv.runCommandSilent('title ' + pname + ' actionbar {"text":"§a✦ 你已领悟《古卷：星辰》研究，可返回入口离开并踏入真末地。"}')
                return
            }
            if (gwActive) {
                _trialTicks[uid] = 0
                srv.runCommandSilent('title ' + pname + ' actionbar {"text":"§c✦ 永恒之门已开启，请先完成当前试炼！"}')
                return
            }

            var tStep = (_trialTicks[uid] || 0) + 1
            _trialTicks[uid] = tStep
            var tRemain = ((10 - tStep) * 0.5).toFixed(1)
            var tBar = _progressBar(tStep, 10, '█', '░', '§d', '§8')
            srv.runCommandSilent('title ' + pname + ' actionbar {"text":"§5✦ 星门试炼蓄能 ' + tBar + ' §f' + Math.max(0, Number(tRemain)).toFixed(1) + 's §7(离开中心圈取消)"}')

            // 华丽收缩星环 + 龙息附魔粒子 + 递升音调
            var ringRadius = Math.max(1.2, 5.8 - tStep * 0.42)
            _spawnParticleRing(srv, 0.5, 64.4, 62.5, ringRadius, 14, 'minecraft:dragon_breath', 0.01)
            _spawnParticleRing(srv, 0.5, 64.8 + tStep * 0.14, 62.5, ringRadius * 0.72, 10, 'minecraft:end_rod', 0.02)
            srv.runCommandSilent('execute in ' + THRESHOLD_DIM + ' run particle minecraft:enchant 0.5 65.5 62.5 2.0 1.2 2.0 0.6 14 normal @a')
            srv.runCommandSilent('execute at ' + pname + ' run playsound minecraft:block.amethyst_block.chime master ' + pname + ' ~ ~ ~ 1.0 ' + (0.6 + tStep * 0.12).toFixed(2))

            if (tStep >= 10) {
                _trialTicks[uid] = 0
                srv.runCommandSilent('execute as ' + pname + ' in ' + THRESHOLD_DIM + ' run open_gateway 0 65 70 ' + GATEWAY_ID)
                _syncArenaBarrier(p.level, true)
                srv.runCommandSilent('execute in ' + THRESHOLD_DIM + ' run particle minecraft:flash 0.5 66.0 70.5 0 0 0 0 1 force @a')
                srv.runCommandSilent('execute in ' + THRESHOLD_DIM + ' run particle minecraft:end_rod 0.5 66.0 70.5 1.8 2.2 1.8 0.12 60 normal @a')
                srv.runCommandSilent('execute in ' + THRESHOLD_DIM + ' run particle minecraft:dragon_breath 0.5 65.5 70.5 2.2 1.5 2.2 0.04 50 normal @a')
                srv.runCommandSilent('execute in ' + THRESHOLD_DIM + ' run particle minecraft:reverse_portal 0.5 66.0 70.5 1.5 2.0 1.5 0.2 50 normal @a')
                srv.runCommandSilent('execute in ' + THRESHOLD_DIM + ' run playsound minecraft:entity.wither.spawn hostile @a 0 65 70 1 0.8')
                srv.runCommandSilent('execute in ' + THRESHOLD_DIM + ' run playsound minecraft:entity.ender_dragon.growl hostile @a 0 65 70 0.9 0.9')
                _sendTitle(srv, pname, '永恒之门已开启', 'dark_red', '击败末影守望者，直接领悟《古卷：星辰》！', 'gray', 90)
            }
        } else if (_trialTicks[uid]) {
            _trialTicks[uid] = 0
        }
    })

    // 击败末影守望者时立即给竞技场内尚未解锁的玩家发放研究与通关标记（防止依赖 /reload 不注册新指令导致二次触发）
    EntityEvents.death(function (ev) {
        var ent = ev.entity
        if (!ent || String(ent.level.dimension.toString()) !== THRESHOLD_DIM) return
        if (String(ent.type) !== 'goety:ender_keeper') return

        var srv = ent.level.server
        var players = ent.level.players
        if (!players) return
        for (var i = 0; i < players.size(); i++) {
            var p = players.get(i)
            if (p && Number(p.z) >= 35 && !_hasStarsResearch(p)) {
                _grantStarsTrialVictory(p, srv)
            }
        }
    })
})()
