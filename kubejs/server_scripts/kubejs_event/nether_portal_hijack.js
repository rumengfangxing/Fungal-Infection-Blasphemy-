// 传送门阶段劫持：
// 1. 未研读《古卷：炼狱》(purgatory) 时，原版地狱门以 1:8 折跃进「表层肉渊」（返回主世界 8:1）
// 2. 未研读《古卷：星辰》(stars) 时，原版末地门转入极限安全的「星门前厅」试炼维度
(function () {
    var SEHelper = Java.loadClass('com.Polarice3.Goety.utils.SEHelper')
    var ResearchList = Java.loadClass('com.Polarice3.Goety.common.research.ResearchList')
    var ResKey = Java.loadClass('net.minecraft.resources.ResourceKey')
    var Regs = Java.loadClass('net.minecraft.core.registries.Registries')
    var ResLoc = Java.loadClass('net.minecraft.resources.ResourceLocation')
    var BPos = Java.loadClass('net.minecraft.core.BlockPos')
    var DirAxis = Java.loadClass('net.minecraft.core.Direction$Axis')
    var Blks = Java.loadClass('net.minecraft.world.level.block.Blocks')
    var SrvPlayer = Java.loadClass('net.minecraft.server.level.ServerPlayer')

    var OVERWORLD_ID = 'minecraft:overworld'
    var NETHER_ID = 'minecraft:the_nether'
    var END_ID = 'minecraft:the_end'
    var SHALLOW_FLESH_ID = 'fib_dimensions:flesh_wasteland_shallow'
    var END_THRESHOLD_ID = 'fib_dimensions:end_threshold'

    var _portalBounceGuard = {}
    if (!global.endThresholdReturnPos) global.endThresholdReturnPos = {}

    function _dimKey(dimId) {
        return ResKey.create(Regs.DIMENSION, new ResLoc(dimId))
    }

    function _getServerLevel(srv, dimId) {
        try {
            var lv = srv.getLevel(_dimKey(dimId))
            if (lv) return lv
        } catch (e1) {
            // ignore
        }
        try {
            return srv.getLevel(dimId)
        } catch (e2) {
            return null
        }
    }

    function _getRegisteredResearch(researchId) {
        try {
            var map = ResearchList.getResearchList()
            if (map && map.containsKey(researchId)) return map.get(researchId)
        } catch (e1) {
            // ignore
        }
        try {
            if (ResearchList.RESEARCH_LIST && ResearchList.RESEARCH_LIST.containsKey(researchId)) {
                return ResearchList.RESEARCH_LIST.get(researchId)
            }
        } catch (e2) {
            // ignore
        }
        return null
    }

    function _hasResearch(p, researchId) {
        try {
            var res = _getRegisteredResearch(researchId)
            if (researchId === 'stars' && p.persistentData && p.persistentData.getBoolean('fib_end_threshold_cleared')) {
                if (res && !SEHelper.hasResearch(p, res)) {
                    SEHelper.addResearch(p, res)
                    if (typeof SEHelper.sendSEUpdatePacket === 'function') {
                        SEHelper.sendSEUpdatePacket(p)
                    }
                }
                return true
            }
            if (res && SEHelper.hasResearch(p, res)) return true
            var list = SEHelper.getResearch(p)
            if (list) {
                for (var i = 0; i < list.size(); i++) {
                    var item = list.get(i)
                    if (item && String(item.getId()) === researchId) return true
                }
            }
            return false
        } catch (e) {
            console.warn('[FIB Portal] Research check failed (' + researchId + '): ' + e)
            return false
        }
    }

    function _isInOrNearPortal(lvl, bp, targetBlock) {
        try {
            for (var dx = -1; dx <= 1; dx++) {
                for (var dy = -1; dy <= 1; dy++) {
                    for (var dz = -1; dz <= 1; dz++) {
                        var st = lvl.getBlockState(bp.offset(dx, dy, dz))
                        if (st && st.is(targetBlock)) return true
                    }
                }
            }
        } catch (e) {
            console.warn('[FIB Portal] Portal block check failed: ' + e)
        }
        return false
    }

    function _clamp(v, lo, hi) {
        return Math.max(lo, Math.min(hi, v))
    }

    function _buildSafePlatform(lvl, pos) {
        var obs = Blks.OBSIDIAN.defaultBlockState()
        var air = Blks.AIR.defaultBlockState()
        for (var dx = -1; dx <= 1; dx++) {
            for (var dz = -1; dz <= 1; dz++) {
                lvl.setBlockAndUpdate(pos.offset(dx, -1, dz), obs)
                lvl.setBlockAndUpdate(pos.offset(dx, 0, dz), air)
                lvl.setBlockAndUpdate(pos.offset(dx, 1, dz), air)
            }
        }
    }

    function _teleportThroughLinkedPortal(p, targetDimId, targetLevel, targetPos) {
        var destX = targetPos.getX() + 0.5
        var destY = targetPos.getY()
        var destZ = targetPos.getZ() + 0.5

        var linked = false
        try {
            var forcer = targetLevel.portalForcer || (typeof targetLevel.getPortalForcer === 'function' ? targetLevel.getPortalForcer() : null)
            var border = targetLevel.worldBorder || (typeof targetLevel.getWorldBorder === 'function' ? targetLevel.getWorldBorder() : null)
            if (forcer && border) {
                var found = forcer.findPortalAround(targetPos, false, border)
                if (!found.isPresent()) {
                    found = forcer.createPortal(targetPos, DirAxis.X)
                }
                if (found.isPresent()) {
                    var rect = found.get()
                    var minCorner = rect.minCorner
                    if (minCorner) {
                        destX = minCorner.getX() + 0.5
                        destY = minCorner.getY()
                        destZ = minCorner.getZ() + 0.5
                        linked = true
                    }
                }
            }
        } catch (e) {
            console.warn('[FIB Portal] PortalForcer failed, falling back to safe platform: ' + e)
        }

        if (!linked) {
            try {
                _buildSafePlatform(targetLevel, targetPos)
            } catch (e2) {
                console.warn('[FIB Portal] Safe platform fallback failed: ' + e2)
            }
        }

        try {
            if (typeof p.setPortalCooldown === 'function') {
                p.setPortalCooldown()
            } else {
                p.portalCooldown = 100
            }
        } catch (e3) {
            // ignore cooldown property difference
        }

        p.teleportTo(targetDimId, destX, destY, destZ, p.yaw, p.pitch)
    }

    global.ForgeEntityTravelToDimensionEvent = function (ev) {
        try {
            var ent = ev.getEntity()
            if (!(ent instanceof SrvPlayer)) return

            var p = ent
            var uid = String(p.uuid)
            var now = Date.now()
            if (_portalBounceGuard[uid] && now - _portalBounceGuard[uid] < 1500) return

            var fromDim = String(p.level.dimension.toString())
            var toDim = String(ev.getDimension().location().toString())
            var pPos = new BPos(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z))
            var srv = p.server
            if (!srv) return

            // 分支 A：原版末地门 hijack -> 星门前厅（未研读《古卷：星辰》）
            if (toDim === END_ID && fromDim !== END_THRESHOLD_ID && _isInOrNearPortal(p.level, pPos, Blks.END_PORTAL)) {
                var hasStars = _hasResearch(p, 'stars')
                console.info('[FIB Portal] END player=' + p.username + ' from=' + fromDim + ' hasStars=' + hasStars)
                if (!hasStars) {
                    var thresholdLevel = _getServerLevel(srv, END_THRESHOLD_ID)
                    if (!thresholdLevel) {
                        console.warn('[FIB Portal] end_threshold dimension level not found!')
                        return
                    }
                    ev.setCanceled(true)
                    _portalBounceGuard[uid] = now

                    global.endThresholdReturnPos[uid] = {
                        x: p.x + 3.0,
                        y: p.y + 1.0,
                        z: p.z
                    }
                    if (global.ensureEndThresholdArena) global.ensureEndThresholdArena(thresholdLevel)
                    if (global.resetEndThresholdVisit) global.resetEndThresholdVisit(p)

                    p.teleportTo(END_THRESHOLD_ID, 0.5, 64.5, 0.5, 0, 0)
                    return
                }
            }

            // 分支 B：原版地狱门 hijack -> 表层肉渊（未研读《古卷：炼狱》）
            if (toDim !== NETHER_ID) return
            if (!_isInOrNearPortal(p.level, pPos, Blks.NETHER_PORTAL)) return

            var hasPurg = _hasResearch(p, 'purgatory')
            console.info('[FIB Portal] NETHER player=' + p.username + ' from=' + fromDim + ' hasPurgatory=' + hasPurg)

            if (fromDim === OVERWORLD_ID && !hasPurg) {
                var shallowLevel = _getServerLevel(srv, SHALLOW_FLESH_ID)
                if (!shallowLevel) {
                    console.warn('[FIB Portal] Shallow flesh dimension level not found!')
                    return
                }

                ev.setCanceled(true)
                _portalBounceGuard[uid] = now

                var shallowPos = new BPos(
                    Math.floor(p.x / 8),
                    _clamp(Math.floor(p.y), 52, 96),
                    Math.floor(p.z / 8)
                )
                _teleportThroughLinkedPortal(p, SHALLOW_FLESH_ID, shallowLevel, shallowPos)

                var pname = p.username
                srv.runCommandSilent('title ' + pname + ' times 15 80 25')
                srv.runCommandSilent('title ' + pname + ' subtitle {"text":"你在搏动的血肉与孢子之中迷失了方向……此地并非炼狱。","color":"gray"}')
                srv.runCommandSilent('title ' + pname + ' title {"text":"迷失于肉渊","color":"dark_red","bold":true}')
                return
            }

            if (fromDim === SHALLOW_FLESH_ID) {
                var owLevel = _getServerLevel(srv, OVERWORLD_ID)
                if (!owLevel) {
                    console.warn('[FIB Portal] Overworld level not found!')
                    return
                }

                ev.setCanceled(true)
                _portalBounceGuard[uid] = now

                var owPos = new BPos(
                    Math.floor(p.x * 8),
                    _clamp(Math.floor(p.y), 48, 120),
                    Math.floor(p.z * 8)
                )
                _teleportThroughLinkedPortal(p, OVERWORLD_ID, owLevel, owPos)
            }
        } catch (err) {
            console.error('[FIB Portal] Unhandled error in portal hijack: ' + err)
        }
    }
})()
