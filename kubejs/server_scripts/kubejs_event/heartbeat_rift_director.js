// ============================================================================
// FIB 心跳裂隙 · 动态水温调度器（文礼 × 文礼冒险 × 永恒之门）
// 路径：kubejs/server_scripts/kubejs_event/heartbeat_rift_director.js
//
// 核心设计：
// 1. 动态水温 Heat (0~100) = 常驻文明区规模(0~40) + 全局感染/阵营分(0~35) + 阶段底温(0~25，受本地文明压制)
// 2. 分维度纯阵营怪海（彻底零内斗、禁用单发秒人/拆家怪）：
//    - 主世界 / 猩红肉渊：100% 纯 Spore 菌潮（T1 24只 -> T2 42只 -> T3 56只 -> T4 78只）
//    - 极寒维度：100% 纯灾厄/诡厄寒霜军团（T1 28只 -> T2 46只）
// 3. 防拆家迁移追杀（流亡喘息机制）：
//    - 就地实时算水温（弃守大基地搬到野外，水温立刻回落）
//    - 裂隙期间阵亡，或迁移 ≥ 256 格进入低文明荒野区，立刻触发 3 天流亡喘息期
// 4. 裂隙自动寻址至文明区边界外围 NONE 空地，60 秒预警，不拆家，Boss 战期间自动顺延
// 指令：/fib_heat（玩家查询水温） | /fib_rift_test [tier]（OP测试）
// ============================================================================
(function () {
    var DAY_TICKS            = 24000;
    var START_GRACE_DAY_TIME = 48000;   // 开局前 2 天安全保护期
    var EXILE_GRACE_TICKS    = 72000;   // 流亡喘息期：3 游戏日
    var WARN_TICKS           = 1200;    // 60 秒提前预警
    var CHECK_INTERVAL       = 200;     // 每 10 秒轮询一次
    var RELOCATE_DIST_SQ     = 256 * 256;

    var SUPPORTED_DIMS = {
        'minecraft:overworld': 'spore',
        'fib_dimensions:flesh_wasteland_deep': 'spore',
        'fib_dimensions:frozen_land_dimension': 'polar'
    };

    var BOSS_TYPES = {
        'revelationfix:ice_hermit': true,
        'goety:apostle': true,
        'minecraft:ender_dragon': true,
        'spore:matriarch': true,
        'goety:ender_keeper': true
    };

    var BlockPos              = Java.loadClass('net.minecraft.core.BlockPos');
    var AdventureAPI          = null;
    var CivilServices         = null;
    var CivilRegionClassifier = null;
    try { AdventureAPI = Java.loadClass('civil_adventure.api.AdventureAPI'); } catch (e) {}
    try { CivilServices = Java.loadClass('civil.CivilServices'); } catch (e) {}
    try { CivilRegionClassifier = Java.loadClass('civil.civilization.CivilRegionClassifier'); } catch (e) {}

    // 每个玩家当前挂起的 60 秒预警状态（仅运行时内存，重进自动清理）
    // uuid -> { dim, x, y, z, gatewayId, label, triggerTick, heat, civScore, dirText, dist }
    var pendingWarnings = {};

    function getDimId(level) {
        try {
            var d = typeof level.dimension === 'function' ? level.dimension() : level.dimension;
            return (d && typeof d.location === 'function') ? String(d.location()) : String(d);
        } catch (e) {
            return 'minecraft:overworld';
        }
    }

    function getRawLevel(level) {
        return level.minecraftLevel || level;
    }

    function classifyKindName(rawLevel, x, y, z) {
        if (!CivilRegionClassifier) return 'NONE';
        try {
            var res = CivilRegionClassifier.classify(rawLevel, x, y, z);
            if (res && res.kind()) return String(res.kind().name());
        } catch (e) {}
        return 'NONE';
    }

    function getLocalCivScore(rawLevel, pos) {
        if (!CivilServices) return 0;
        try {
            var svc = CivilServices.getCivilizationService();
            if (svc) {
                var sc = Number(svc.getScoreAt(rawLevel, pos));
                return isNaN(sc) ? 0 : Math.max(0, sc);
            }
        } catch (e) {}
        return 0;
    }

    function sampleCivilFootprint(rawLevel, px, py, pz) {
        var baseCx = Math.floor(px) >> 4;
        var baseCz = Math.floor(pz) >> 4;
        var civChunks = 0;
        var weighted = 0;
        if (CivilRegionClassifier) {
            for (var dx = -3; dx <= 3; dx++) {
                for (var dz = -3; dz <= 3; dz++) {
                    var wx = ((baseCx + dx) << 4) + 8;
                    var wz = ((baseCz + dz) << 4) + 8;
                    var kind = classifyKindName(rawLevel, wx, Math.floor(py), wz);
                    if (kind === 'HIGH') {
                        civChunks += 1;
                        weighted += 1.0;
                    } else if (kind === 'ZONE') {
                        civChunks += 1;
                        weighted += 2.0;
                    } else if (kind === 'SHRINE') {
                        civChunks += 1;
                        weighted += 2.5;
                    }
                }
            }
        }
        var centerScore = getLocalCivScore(rawLevel, new BlockPos(Math.floor(px), Math.floor(py), Math.floor(pz)));
        return {
            civChunks: civChunks,
            weighted: weighted,
            centerScore: centerScore
        };
    }

    function sampleGlobalThreat(server, level, dimId) {
        var rawLevel = getRawLevel(level);
        var factionScore = 0;
        var protoAlive = false;

        if (AdventureAPI) {
            try {
                var clusters = AdventureAPI.getAllClusters(rawLevel);
                if (clusters && !clusters.isEmpty()) {
                    var it = clusters.iterator();
                    while (it.hasNext()) {
                        var c = it.next();
                        if (!c || !c.hasDominance()) continue;
                        var fid = String(c.getDominantFaction().id());
                        if (dimId === 'fib_dimensions:frozen_land_dimension') {
                            if (fid === 'civil_adventure:polar_sanctum' || fid === 'civil_adventure:illager') {
                                factionScore += Number(c.getDominantTotalScore()) || 0;
                            }
                        } else {
                            if (fid === 'civil_adventure:fungal') {
                                factionScore += Number(c.getDominantTotalScore()) || 0;
                            }
                        }
                    }
                }
            } catch (e) {}
        }

        if (dimId === 'minecraft:overworld') {
            try {
                var entities = level.getEntities();
                for (var i = 0; i < entities.size(); i++) {
                    var e = entities.get(i);
                    if (e && String(e.type) === 'spore:proto' && e.isAlive()) {
                        protoAlive = true;
                        break;
                    }
                }
            } catch (e) {}
        }

        return {
            factionScore: factionScore,
            protoAlive: protoAlive
        };
    }

    function computeHeat(server, player) {
        var level = player.level;
        var rawLevel = getRawLevel(level);
        var dimId = getDimId(level);

        var civ = sampleCivilFootprint(rawLevel, player.x, player.y, player.z);
        var threat = sampleGlobalThreat(server, level, dimId);

        // 1. 常驻文明区规模分 (0 ~ 40)
        // weighted 达到 30（约 15 个 ZONE 区块）或 centerScore 达到 80 接近满值
        var civFromChunks = Math.min(28, civ.weighted * 0.95);
        var civFromScore = Math.min(12, civ.centerScore * 0.15);
        var civHeat = Math.min(40, civFromChunks + civFromScore);

        // 2. 全局感染/阵营威胁分 (0 ~ 35)
        // 3000 全局支配分接近 25 分上限，存活 proto 额外 +10
        var clusterHeat = Math.min(25, (threat.factionScore / 120.0));
        var fungalHeat = Math.min(35, clusterHeat + (threat.protoAlive ? 10 : 0));

        // 3. 时间与维度底温 (0 ~ 25)，受本地文明系数压制（野外流亡不吃满底温）
        var ow = server.getLevel('minecraft:overworld');
        var day = ow ? Math.floor(ow.getDayTime() / DAY_TICKS) : 0;
        var rawStage = Math.min(15, day * 0.6);
        if (dimId === 'fib_dimensions:frozen_land_dimension') rawStage += 5;
        if (dimId === 'fib_dimensions:flesh_wasteland_deep') rawStage += 10;
        rawStage = Math.min(25, rawStage);

        var localFactor = 1.0;
        if (civ.civChunks <= 1 && civ.centerScore < 15) {
            localFactor = 0.35;
        } else if (civ.civChunks <= 3 && civ.centerScore < 35) {
            localFactor = 0.65;
        }
        var stageHeat = rawStage * localFactor;

        var total = Math.max(0, Math.min(100, Math.round(civHeat + fungalHeat + stageHeat)));
        return {
            total: total,
            civHeat: Math.round(civHeat),
            fungalHeat: Math.round(fungalHeat),
            stageHeat: Math.round(stageHeat),
            civChunks: civ.civChunks,
            centerScore: Math.round(civ.centerScore),
            factionScore: Math.round(threat.factionScore),
            protoAlive: threat.protoAlive,
            dimId: dimId
        };
    }

    function pickRiftProfile(heat, dimId) {
        if (dimId === 'fib_dimensions:frozen_land_dimension') {
            if (heat >= 50) {
                return {
                    tier: 'polar_t2',
                    gatewayId: 'fibgateway:heartbeat/polar_illager_t2',
                    label: '§b极寒袭击 · 灾厄围城大潮',
                    intervalTicks: heat >= 75 ? Math.round(2.5 * DAY_TICKS) : 3 * DAY_TICKS,
                    rating: heat >= 75 ? '§c沸腾 · 极寒围城' : '§6高温 · 灾厄大潮'
                };
            }
            return {
                tier: 'polar_t1',
                gatewayId: 'fibgateway:heartbeat/polar_illager_t1',
                label: '§b极寒袭击 · 灾厄寒霜先遣',
                intervalTicks: Math.round(3.5 * DAY_TICKS),
                rating: heat >= 25 ? '§e中温 · 灾厄逼近' : '§a低温 · 零星巡逻'
            };
        }

        // 猩红肉渊专属终局灾厄池（保底水温 40，节奏 2~2.5 天）
        if (dimId === 'fib_dimensions:flesh_wasteland_deep') {
            var abyssHeat = Math.max(40, heat);
            if (abyssHeat >= 60) {
                return {
                    tier: 'flesh_t2',
                    gatewayId: 'fibgateway:heartbeat/flesh_abyss_t2',
                    label: '§4肉渊终局 · 猩红灾厄狂潮',
                    intervalTicks: 2 * DAY_TICKS,
                    rating: '§4沸腾 · 猩红灾厄狂潮'
                };
            }
            return {
                tier: 'flesh_t1',
                gatewayId: 'fibgateway:heartbeat/flesh_abyss_t1',
                label: '§c肉渊终局 · 深渊灾厄先遣',
                intervalTicks: Math.round(2.5 * DAY_TICKS),
                rating: '§6高压 · 深渊灾厄先遣'
            };
        }

        var effectiveHeat = heat;
        if (effectiveHeat >= 75) {
            return {
                tier: 't4',
                gatewayId: 'fibgateway:heartbeat/t4_crimson_flood',
                label: '§4心跳裂隙 · 猩红洪流',
                intervalTicks: Math.round(2.5 * DAY_TICKS),
                rating: '§c沸腾 · 猩红洪流'
            };
        }
        if (effectiveHeat >= 50) {
            return {
                tier: 't3',
                gatewayId: 'fibgateway:heartbeat/t3_evolved_surge',
                label: '§6心跳裂隙 · 进化菌潮大压境',
                intervalTicks: 3 * DAY_TICKS,
                rating: '§6高温 · 进化大潮'
            };
        }
        if (effectiveHeat >= 25) {
            return {
                tier: 't2',
                gatewayId: 'fibgateway:heartbeat/t2_hive_tide',
                label: '§e心跳裂隙 · 蜂巢浪潮',
                intervalTicks: Math.round(3.5 * DAY_TICKS),
                rating: '§e中温 · 蜂巢锁定'
            };
        }
        return {
            tier: 't1',
            gatewayId: 'fibgateway:heartbeat/t1_vanguard_swarm',
            label: '§a心跳裂隙 · 先遣菌潮',
            intervalTicks: 4 * DAY_TICKS,
            rating: '§a低温 · 零星试探'
        };
    }

    function findSurfaceY(level, x, z, refY) {
        var top = Math.min(240, Math.floor(refY) + 40);
        var bot = Math.max(-50, Math.floor(refY) - 40);
        for (var y = top; y >= bot; y--) {
            var below = level.getBlock(x, y - 1, z);
            var feet = level.getBlock(x, y, z);
            var head = level.getBlock(x, y + 1, z);
            var head2 = level.getBlock(x, y + 2, z);
            if (!below || !feet || !head || !head2) continue;
            var bid = String(below.id);
            if (bid === 'minecraft:air' || bid === 'minecraft:water' || bid === 'minecraft:lava' || bid === 'minecraft:cave_air') continue;
            if (String(feet.id) === 'minecraft:air' && String(head.id) === 'minecraft:air' && String(head2.id) === 'minecraft:air') {
                return y;
            }
        }
        return null;
    }

    function directionName(dx, dz) {
        var angle = Math.atan2(dz, dx) * 180 / Math.PI;
        if (angle >= -22.5 && angle < 22.5) return '正东';
        if (angle >= 22.5 && angle < 67.5) return '东南';
        if (angle >= 67.5 && angle < 112.5) return '正南';
        if (angle >= 112.5 && angle < 157.5) return '西南';
        if (angle >= 157.5 || angle < -157.5) return '正西';
        if (angle >= -157.5 && angle < -112.5) return '西北';
        if (angle >= -112.5 && angle < -67.5) return '正北';
        return '东北';
    }

    function findPerimeterSpot(level, player) {
        var rawLevel = getRawLevel(level);
        var px = player.x;
        var py = player.y;
        var pz = player.z;
        var radii = [22, 30, 38, 48, 60, 72];
        var fallback = null;

        for (var rIdx = 0; rIdx < radii.length; rIdx++) {
            var r = radii[rIdx];
            var startAngle = Math.floor(Math.random() * 16);
            for (var a = 0; a < 16; a++) {
                var rad = ((startAngle + a) % 16) * (Math.PI / 8);
                var tx = Math.floor(px + Math.cos(rad) * r);
                var tz = Math.floor(pz + Math.sin(rad) * r);
                if (!rawLevel.hasChunk(tx >> 4, tz >> 4)) continue;
                var ty = findSurfaceY(level, tx, tz, py);
                if (ty == null) continue;

                var kind = classifyKindName(rawLevel, tx, ty, tz);
                if (kind === 'NONE') {
                    return { x: tx, y: ty, z: tz, dist: r, dir: directionName(tx - px, tz - pz) };
                }
                if (!fallback && kind === 'HIGH') {
                    fallback = { x: tx, y: ty, z: tz, dist: r, dir: directionName(tx - px, tz - pz) };
                }
            }
        }
        if (fallback) return fallback;

        var fx = Math.floor(px + 22);
        var fz = Math.floor(pz);
        var fy = findSurfaceY(level, fx, fz, py);
        return {
            x: fx,
            y: fy != null ? fy : Math.floor(py),
            z: fz,
            dist: 22,
            dir: '正东'
        };
    }

    function hasNearbyGatewayOrBoss(level, player) {
        var entities = level.getEntities();
        var px = player.x;
        var pz = player.z;
        for (var i = 0; i < entities.size(); i++) {
            var e = entities.get(i);
            if (!e || !e.isAlive()) continue;
            var et = String(e.type);
            var dx = e.x - px;
            var dz = e.z - pz;
            var d2 = dx * dx + dz * dz;
            if ((et === 'gateways:normal_gateway' || et === 'gateways:endless_gateway') && d2 <= 96 * 96) {
                return true;
            }
            if (BOSS_TYPES[et] && d2 <= 128 * 128) {
                return true;
            }
        }
        return false;
    }

    function scheduleWarningForPlayer(server, player, gatewayId, label, heatInfo, delayTicks) {
        var uuid = String(player.stringUuid);
        var level = player.level;
        var dimId = getDimId(level);
        var spot = findPerimeterSpot(level, player);
        var now = server.getTickCount();
        var warnDur = delayTicks != null ? delayTicks : WARN_TICKS;

        pendingWarnings[uuid] = {
            dimId: dimId,
            x: spot.x,
            y: spot.y,
            z: spot.z,
            gatewayId: gatewayId,
            label: label,
            triggerTick: now + warnDur,
            heat: heatInfo ? heatInfo.total : 0,
            civScore: heatInfo ? heatInfo.centerScore : 0,
            dirText: spot.dir,
            dist: spot.dist
        };

        var sec = Math.max(1, Math.round(warnDur / 20));
        player.tell(Text.of('§c§l[心跳预警] ' + label + ' §r§7正在你的据点外围凝聚！'));
        player.tell(Text.of('§e  方位：' + spot.dir + '约 ' + spot.dist + ' 格（' + spot.x + ', ' + spot.y + ', ' + spot.z + '）| ' + sec + ' 秒后开启，请提前整备迎敌！'));
        var soundCmd = (dimId === 'fib_dimensions:frozen_land_dimension')
            ? 'playsound minecraft:event.raid.horn hostile ' + player.username + ' ~ ~ ~ 1.2 0.85'
            : 'playsound minecraft:block.bell.resonate hostile ' + player.username + ' ~ ~ ~ 1.4 0.65';
        server.runCommandSilent(soundCmd);
    }

    function executeOpenGateway(server, player, w) {
        var pd = player.persistentData;
        var now = server.getTickCount();
        var cmd = 'execute in ' + w.dimId + ' run open_gateway ' + (w.x + 0.5).toFixed(2) + ' ' + (w.y + 1.0).toFixed(2) + ' ' + (w.z + 0.5).toFixed(2) + ' ' + w.gatewayId;
        server.runCommandSilent(cmd);

        pd.putInt('fib_hr_last_x', w.x);
        pd.putInt('fib_hr_last_z', w.z);
        pd.putString('fib_hr_last_dim', w.dimId);
        pd.putInt('fib_hr_last_civ', w.civScore || 0);
        pd.putLong('fib_hr_active_until', now + 12000); // 10 分钟活跃窗口，用于检测战死触发流亡喘息

        var heatNow = computeHeat(server, player);
        var profile = pickRiftProfile(heatNow.total, w.dimId);
        pd.putLong('fib_hr_next_tick', now + profile.intervalTicks);

        player.tell(Text.of('§4§l[裂隙开启] ' + w.label + ' §r§c已在 (' + w.x + ', ' + w.y + ', ' + w.z + ') 撕开！'));
        server.runCommandSilent('playsound minecraft:entity.wither.spawn hostile ' + player.username + ' ~ ~ ~ 0.9 0.8');
    }

    function checkExileRelocation(server, player, heatInfo, now) {
        var pd = player.persistentData;
        if (!pd.contains('fib_hr_last_x')) return false;
        if (pd.getLong('fib_hr_grace_until') > now) return false;

        var lastDim = String(pd.getString('fib_hr_last_dim'));
        var curDim = heatInfo.dimId;
        if (lastDim !== curDim) return false;

        var dx = player.x - pd.getInt('fib_hr_last_x');
        var dz = player.z - pd.getInt('fib_hr_last_z');
        if (dx * dx + dz * dz < RELOCATE_DIST_SQ) return false;

        var lastCiv = pd.getInt('fib_hr_last_civ');
        var isLowCivNow = (heatInfo.civChunks <= 2) || (lastCiv > 10 && heatInfo.centerScore <= lastCiv * 0.5);
        if (!isLowCivNow) return false;

        // 触发流亡喘息期！
        pd.putLong('fib_hr_grace_until', now + EXILE_GRACE_TICKS);
        pd.putLong('fib_hr_next_tick', now + EXILE_GRACE_TICKS + DAY_TICKS);
        pd.putInt('fib_hr_last_x', Math.floor(player.x));
        pd.putInt('fib_hr_last_z', Math.floor(player.z));
        pd.putInt('fib_hr_last_civ', heatInfo.centerScore);

        var uuid = String(player.stringUuid);
        if (pendingWarnings[uuid]) delete pendingWarnings[uuid];

        player.tell(Text.of('§a[流亡喘息] 你已脱离旧据点的高危信号区，菌群暂时失去了你的踪迹（未来 3 天内获得迁徙缓冲期）。'));
        return true;
    }

    function formatTicks(ticks) {
        if (ticks <= 0) return '即将触发';
        var totalSec = Math.floor(ticks / 20);
        var mins = Math.floor(totalSec / 60);
        var secs = totalSec % 60;
        var days = (ticks / DAY_TICKS).toFixed(1);
        return mins + '分' + (secs < 10 ? '0' : '') + secs + '秒（约 ' + days + ' 游戏日）';
    }

    // ==================== 玩家战死于裂隙期间 -> 触发 3 天流亡喘息 ====================
    EntityEvents.death('minecraft:player', function (event) {
        var player = event.entity;
        if (!player || player.isFake()) return;
        var server = player.server;
        if (!server) return;
        var now = server.getTickCount();
        var pd = player.persistentData;
        var uuid = String(player.stringUuid);

        var duringRaid = (pd.getLong('fib_hr_active_until') > now) || Boolean(pendingWarnings[uuid]);
        if (!duringRaid) return;

        if (pendingWarnings[uuid]) delete pendingWarnings[uuid];
        pd.putLong('fib_hr_active_until', 0);
        pd.putLong('fib_hr_grace_until', now + EXILE_GRACE_TICKS);
        pd.putLong('fib_hr_next_tick', now + EXILE_GRACE_TICKS + DAY_TICKS);
        player.tell(Text.of('§a[流亡喘息] 检测到你在裂隙袭扰中陨落，已自动开启 3 天重整喘息期，请安心重整装备或迁移据点。'));
    });

    // ==================== 主循环：预警倒计时 & 周期心跳调度 ====================
    ServerEvents.tick(function (event) {
        var server = event.server;
        var now = server.getTickCount();

        // 1. 每秒处理挂起的 60 秒预警
        if (now % 20 === 0) {
            var uuids = Object.keys(pendingWarnings);
            for (var u = 0; u < uuids.length; u++) {
                var id = uuids[u];
                var w = pendingWarnings[id];
                var p = server.getPlayer(id);
                if (!p || !p.isAlive() || p.isSpectator()) {
                    delete pendingWarnings[id];
                    continue;
                }
                if (getDimId(p.level) !== w.dimId) {
                    delete pendingWarnings[id];
                    p.tell(Text.of('§7[心跳裂隙] 你已离开原维度，本次裂隙凝聚已中断。'));
                    continue;
                }
                var rem = w.triggerTick - now;
                if (rem <= 0) {
                    delete pendingWarnings[id];
                    executeOpenGateway(server, p, w);
                } else if (rem % 100 === 0 || rem <= 100) {
                    var remSec = Math.ceil(rem / 20);
                    p.setStatusMessage(Text.of('§c§l[裂隙预警] ' + w.dirText + ' ' + w.dist + ' 格 | ' + remSec + ' 秒后开启'));
                }
            }
        }

        // 2. 每 10 秒轮询一次各玩家的心跳节拍
        if (now % CHECK_INTERVAL !== 0) return;

        var ow = server.getLevel('minecraft:overworld');
        if (!ow || ow.getDayTime() < START_GRACE_DAY_TIME) return;

        var players = server.players;
        for (var i = 0; i < players.size(); i++) {
            var player = players.get(i);
            if (!player || player.isFake() || !player.isAlive() || player.isCreative() || player.isSpectator()) continue;

            var dimId = getDimId(player.level);
            if (!SUPPORTED_DIMS[dimId]) continue;

            var uuid = String(player.stringUuid);
            if (pendingWarnings[uuid]) continue;

            var pd = player.persistentData;
            var heatInfo = computeHeat(server, player);

            // 检查是否因远离旧遇袭点进入低文明荒野而触发流亡喘息
            if (checkExileRelocation(server, player, heatInfo, now)) continue;

            if (pd.getLong('fib_hr_grace_until') > now) continue;

            var profile = pickRiftProfile(heatInfo.total, dimId);
            if (!pd.contains('fib_hr_next_tick') || pd.getLong('fib_hr_next_tick') <= 0) {
                // 首次初始化：定在 1 游戏日后迎来首次心跳（第 3 天首秀）
                pd.putLong('fib_hr_next_tick', now + DAY_TICKS);
                continue;
            }

            if (now < pd.getLong('fib_hr_next_tick')) continue;

            // 防止在已有永恒之门或主线 Boss 战期间捣乱：顺延 5 分钟
            if (hasNearbyGatewayOrBoss(player.level, player)) {
                pd.putLong('fib_hr_next_tick', now + 6000);
                continue;
            }

            scheduleWarningForPlayer(server, player, profile.gatewayId, profile.label, heatInfo, WARN_TICKS);
        }
    });

    // ==================== 暴露给 proto_day10_event.js 的专属触发接口 ====================
    global.openDay10EvalRift = function (server) {
        if (!server) return;
        var players = server.players;
        for (var i = 0; i < players.size(); i++) {
            var p = players.get(i);
            if (!p || p.isFake() || !p.isAlive() || p.isSpectator()) continue;
            if (getDimId(p.level) !== 'minecraft:overworld') continue;
            var heatInfo = computeHeat(server, p);
            scheduleWarningForPlayer(
                server,
                p,
                'fibgateway:heartbeat/day10_proto_eval',
                '§4第十日 · 心智评估裂隙',
                heatInfo,
                400 // 20 秒紧迫预警（台词已提前铺垫）
            );
        }
    };

    // ==================== 指令：/fib_heat | /fib_rift_cleared | /fib_rift_test ====================
    ServerEvents.commandRegistry(function (event) {
        var Commands = event.commands;
        var StringArgumentType = Java.loadClass('com.mojang.brigadier.arguments.StringArgumentType');

        // 1. 玩家查询当前水温与倒计时
        event.register(
            Commands.literal('fib_heat')
                .executes(function (ctx) {
                    var player = ctx.getSource().getPlayer();
                    if (!player) return 0;
                    var server = ctx.getSource().getServer();
                    var now = server.getTickCount();
                    var h = computeHeat(server, player);
                    var profile = pickRiftProfile(h.total, h.dimId);
                    var pd = player.persistentData;

                    player.tell(Text.of('§6========== [FIB 心跳裂隙 · 实时水温] =========='))
                    player.tell(Text.of('§f当前水温：§l' + h.total + ' / 100 §r(' + profile.rating + '§r)'))
                    player.tell(Text.of('§7  • 常驻文明规模：§b+' + h.civHeat + ' §7（周边 ' + h.civChunks + ' 个文明区块 / 核心分 ' + h.centerScore + '）'))
                    player.tell(Text.of('§7  • 全局感染/阵营：§c+' + h.fungalHeat + ' §7（簇总分 ' + h.factionScore + (h.protoAlive ? ' / §4心智存活+10§7' : '') + '）'))
                    player.tell(Text.of('§7  • 阶段与维度底温：§e+' + h.stageHeat))
                    player.tell(Text.of('§f下档袭击：' + profile.label))

                    var graceRem = pd.getLong('fib_hr_grace_until') - now;
                    if (graceRem > 0) {
                        player.tell(Text.of('§a状态：流亡喘息期生效中，剩余 ' + formatTicks(graceRem)))
                    } else if (!SUPPORTED_DIMS[h.dimId]) {
                        player.tell(Text.of('§7状态：当前维度不触发定期心跳裂隙（计时已暂停）'))
                    } else {
                        var nextRem = pd.getLong('fib_hr_next_tick') - now;
                        player.tell(Text.of('§e下次裂隙预计：' + formatTicks(nextRem)))
                    }
                    return 1;
                })
        );

        // 2. 永恒之门通关结算指令（由 Gateway reward 调用）
        event.register(
            Commands.literal('fib_rift_cleared')
                .requires(function (src) { return src.hasPermission(2); })
                .then(Commands.argument('tier', StringArgumentType.word())
                    .executes(function (ctx) {
                        var tier = String(StringArgumentType.getString(ctx, 'tier'));
                        var src = ctx.getSource();
                        var server = src.getServer();
                        var pos = src.getPosition();
                        var level = src.getLevel();
                        var now = server.getTickCount();

                        var players = level.players;
                        for (var i = 0; i < players.size(); i++) {
                            var p = players.get(i);
                            if (!p || p.isFake()) continue;
                            var dx = p.x - pos.x();
                            var dz = p.z - pos.z();
                            if (dx * dx + dz * dz > 72 * 72) continue;

                            p.addTag('fib_rift_cleared');
                            p.addTag('fib_rift_cleared_' + tier);
                            var pd = p.persistentData;
                            pd.putLong('fib_hr_active_until', 0);
                            pd.putInt('fib_hr_cleared_count', pd.getInt('fib_hr_cleared_count') + 1);

                            // 通关后给予完整冷却 + 半天额外安稳期
                            var h = computeHeat(server, p);
                            var prof = pickRiftProfile(h.total, h.dimId);
                            pd.putLong('fib_hr_next_tick', now + prof.intervalTicks + 12000);

                            if (tier === 'day10') {
                                p.tell(Text.of('§a§l[心智评估通过] 你顶住了第十日的首次压力测试，获得了冰封远征补给！'));
                            } else {
                                p.tell(Text.of('§a§l[裂隙平息] 袭扰已被击退，周边水温暂时回落！'));
                            }
                        }
                        return 1;
                    })
                )
        );

        // 3. OP 手动测试指令
        event.register(
            Commands.literal('fib_rift_test')
                .requires(function (src) { return src.hasPermission(2); })
                .executes(function (ctx) {
                    var player = ctx.getSource().getPlayer();
                    if (!player) return 0;
                    var server = ctx.getSource().getServer();
                    var h = computeHeat(server, player);
                    var prof = pickRiftProfile(h.total, h.dimId);
                    scheduleWarningForPlayer(server, player, prof.gatewayId, prof.label, h, 100);
                    return 1;
                })
                .then(Commands.argument('tier', StringArgumentType.word())
                    .executes(function (ctx) {
                        var player = ctx.getSource().getPlayer();
                        if (!player) return 0;
                        var server = ctx.getSource().getServer();
                        var tier = String(StringArgumentType.getString(ctx, 'tier'));
                        var map = {
                            't1': ['fibgateway:heartbeat/t1_vanguard_swarm', '§a心跳裂隙 · 先遣菌潮'],
                            't2': ['fibgateway:heartbeat/t2_hive_tide', '§e心跳裂隙 · 蜂巢浪潮'],
                            't3': ['fibgateway:heartbeat/t3_evolved_surge', '§6心跳裂隙 · 进化菌潮大压境'],
                            't4': ['fibgateway:heartbeat/t4_crimson_flood', '§4心跳裂隙 · 猩红洪流'],
                            'day10': ['fibgateway:heartbeat/day10_proto_eval', '§4第十日 · 心智评估裂隙'],
                            'polar_t1': ['fibgateway:heartbeat/polar_illager_t1', '§b极寒袭击 · 灾厄寒霜先遣'],
                            'polar_t2': ['fibgateway:heartbeat/polar_illager_t2', '§b极寒袭击 · 灾厄围城大潮'],
                            'flesh_t1': ['fibgateway:heartbeat/flesh_abyss_t1', '§c肉渊终局 · 深渊灾厄先遣'],
                            'flesh_t2': ['fibgateway:heartbeat/flesh_abyss_t2', '§4肉渊终局 · 猩红灾厄狂潮']
                        };
                        var entry = map[tier];
                        if (!entry) {
                            player.tell(Text.of('§c未知档位，可用: t1 / t2 / t3 / t4 / day10 / polar_t1 / polar_t2 / flesh_t1 / flesh_t2'));
                            return 0;
                        }
                        var h = computeHeat(server, player);
                        scheduleWarningForPlayer(server, player, entry[0], entry[1], h, 100);
                        return 1;
                    })
                )
        );
    });
})();
