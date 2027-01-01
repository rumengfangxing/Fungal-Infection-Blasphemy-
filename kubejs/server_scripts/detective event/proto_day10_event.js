// ============================================================
// proto_day10_event — 第10天心智觉醒 & 心智驱动边缘结构扩区事件
// 1. 觉醒：倒计时起点后第 10 天正午(12000 tick)，通过 AdventureAPI
//    在出生点 300 格外的活跃 fungal 领地中挑选 1 处生成 1 只 spore:proto。
//    - 无合规真菌领地时：输出绿色提示并重新开始倒计时。
// 2. 边缘结构扩区（必须有存活 spore:proto 才启动）：
//    - 世界中无存活 spore:proto 时，领地扩张完全休眠；
//    - 存在存活 spore:proto 时，每隔 3 分钟在活跃 fungal 领地真正边缘
//      外侧放置小型结构模板 fibstructure:fungal_edge_node（含特殊 NBT 生物），
//      并通过 CustomTerritoryStorage 注册扩区（半径 2 区块）。
//    - 击杀全部 spore:proto 后扩散立即停止。
// 3. 特殊 NBT 生物叠事件：
//    - 结构自带的 fib_edge_node 节点生物只要存活且有玩家靠近，就会周期性
//      触发次级菌巢增援事件，直到玩家拔除该边缘节点。
// 测试指令: /protoevent_test (权限2)
// ============================================================
(function() {
    var TRIGGER_DAY         = 10;
    var TRIGGER_TIME        = 12000;
    var COUNTDOWN_AFTER     = 3600;
    var COUNTDOWN_INTERVAL  = 1200;
    var EXCLUDE_RADIUS      = 300;
    var LINE_DELAY          = 100;
    var EXPAND_INTERVAL     = 3600;  // 3 分钟检查一次心智驱动扩散
    var EXPAND_COOLDOWN     = 6000;  // 同一领地簇 5 分钟扩散冷却
    var NODE_CASCADE_TICK   = 2400;  // 2 分钟检查一次边缘节点特殊 NBT 叠事件
    var NODE_CASCADE_CD     = 4800;  // 单个边缘节点 4 分钟增援冷却
    var MAX_EXPANSIONS      = 8;     // 单次会话最大扩散次数护栏
    var EVENT_KEY           = "proto_day10_done";
    var START_KEY           = "proto_day10_start";

    var BuiltInRegistries      = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries');
    var ResourceLocation       = Java.loadClass('net.minecraft.resources.ResourceLocation');
    var BlockPos               = Java.loadClass('net.minecraft.core.BlockPos');
    var CompoundTag            = Java.loadClass('net.minecraft.nbt.CompoundTag');
    var Rotation               = Java.loadClass('net.minecraft.world.level.block.Rotation');
    var StructurePlaceSettings = Java.loadClass('net.minecraft.world.level.levelgen.structure.templatesystem.StructurePlaceSettings');
    var AdventureAPI           = Java.loadClass('civil_adventure.api.AdventureAPI');
    var ChunkCoordPacker       = Java.loadClass('civil_adventure.core.ChunkCoordPacker');
    var CustomTerritoryStorage = Java.loadClass('civil_adventure.siege.CustomTerritoryStorage');
    var CustomTerritoryRecord  = Java.loadClass('civil_adventure.siege.CustomTerritoryRecord');
    var TownAnchor             = Java.loadClass('civil_adventure.siege.TownAnchor');
    var UUID                   = Java.loadClass('java.util.UUID');

    var STORY = [
        "你听到远处传来一声沉闷的钟响，像是从地底深处渗上来的。",
        "空气突然变得粘稠，你的皮肤能感觉到一种被注视的压迫感。",
        "你环顾四周，一切如常，但你知道有什么东西正在看着你。",
        "那个念头不是来自你体内——它来自外面，来自某个刚刚苏醒的东西。",
        "你感觉整个世界都安静了一瞬，仿佛连风都在等待它的第一个指令。",
        "地面传来极其轻微的震动，像是有巨大的东西在很远的地方调整姿态。",
        "你意识到自己正在被评估，被衡量，被记录。",
        "它正在记住你走过的每一条路，停留的每一个角落。",
        "它正在观察你什么时候放松警惕，什么时候落单，什么时候疲惫。",
        "它还没有行动，但它已经做出了决定。",
        "有什么东西正在世界深处缓慢睁开它的眼睛。",
        "忍受吧。"
    ];

    var storyQueue = [];
    var queueTimer = 0;
    var protoWasAlive = false;
    var expansionCount = 0;
    var clusterCooldowns = {};

    function overworld(server) {
        return server.getLevel("minecraft:overworld");
    }

    function formatRemaining(rem) {
        if (rem < 0) rem = 0;
        var totalSec = Math.floor(rem / 20);
        var mins = Math.floor(totalSec / 60);
        var secs = totalSec % 60;
        return mins + ":" + (secs < 10 ? "0" : "") + secs;
    }

    function eventRemaining(server) {
        var ow = overworld(server);
        var start = server.persistentData[START_KEY];
        if (start == null) start = 0;
        return start + TRIGGER_DAY * 24000 + TRIGGER_TIME - ow.getDayTime();
    }

    function playFinalSound(server) {
        var level = overworld(server);
        if (level) level.runCommandSilent("playsound spore:calamity_incoming voice @a");
        server.scheduleInTicks(100, function() {
            var players = server.players;
            for (var i = 0; i < players.size(); i++) {
                server.runCommandSilent("fib_eye_quote play " + players.get(i).username + " eye_09_day10");
            }
            if (global.openDay10EvalRift) {
                global.openDay10EvalRift(server);
            }
        });
    }

    function findSurfaceY(level, x, z) {
        for (var y = 230; y >= 50; y--) {
            var below = level.getBlock(x, y - 1, z);
            var feet = level.getBlock(x, y, z);
            var head = level.getBlock(x, y + 1, z);
            if (below && below.id !== 'minecraft:air' && below.id !== 'minecraft:water' && below.id !== 'minecraft:lava' &&
                feet && feet.id === 'minecraft:air' &&
                head && head.id === 'minecraft:air') {
                return y;
            }
        }
        return 120;
    }

    // ==================== 唤醒 1 只 spore:proto ====================
    function spawnProto(server) {
        var ow = overworld(server);
        if (!ow) return 0;
        var lvl = ow.minecraftLevel || ow;
        var spawnPos = lvl.getSharedSpawnPos();
        var limit = EXCLUDE_RADIUS * EXCLUDE_RADIUS;

        var clusters = AdventureAPI.getAllClusters(lvl);
        if (!clusters || clusters.isEmpty()) return 0;

        var bestCluster = null;
        var bestScore = -1;
        var it = clusters.iterator();
        while (it.hasNext()) {
            var c = it.next();
            if (!c || !c.hasDominance()) continue;
            var fid = String(c.getDominantFaction().id());
            if (fid !== "civil_adventure:fungal") continue;

            var epi = c.getEpicenter();
            if (!epi) continue;
            if (spawnPos) {
                var dx = epi.getX() - spawnPos.getX();
                var dz = epi.getZ() - spawnPos.getZ();
                if (dx * dx + dz * dz <= limit) continue;
            }
            var sc = Number(c.getDominantTotalScore());
            if (sc > bestScore) {
                bestScore = sc;
                bestCluster = c;
            }
        }

        if (!bestCluster) return 0;

        var targetPos = bestCluster.getEpicenter();
        var tx = targetPos.getX();
        var tz = targetPos.getZ();
        var ty = findSurfaceY(ow, tx, tz);

        var type = BuiltInRegistries.ENTITY_TYPE.get(new ResourceLocation("spore", "proto"));
        if (type == null) return 0;
        var entity = type.create(lvl);
        if (entity == null) return 0;

        entity.setPos(tx + 0.5, ty, tz + 0.5);
        entity.setPersistenceRequired();
        entity.getPersistentData().putBoolean("protoDay10", true);
        lvl.addFreshEntity(entity);

        protoWasAlive = true;
        console.log("[第10天事件] 在真菌领地 (" + tx + ", " + ty + ", " + tz + ") 唤醒 1 只 spore:proto");
        return 1;
    }


    // ==================== 任意途径生成 spore:proto 时自动确立心智母巢据点 ====================
    function ensureProtoHostileTown(entity) {
        if (!entity || !entity.isAlive()) return;
        var pdata = entity.getPersistentData();
        if (pdata.getBoolean("ca_town_bound")) return;

        var lvl = entity.level;
        if (!lvl || lvl.isClientSide()) return;
        var rawLevel = lvl.minecraftLevel || lvl;
        var pos = entity.blockPosition();
        var fungalId = new ResourceLocation("civil_adventure", "fungal");

        try {
            // 若当前位置尚未被真菌派系统治（如边缘/荒野/文明区交界），先补充一个小型真菌领地核心以压制文礼驱赶
            if (!AdventureAPI.isFactionDominant(rawLevel, pos, "civil_adventure:fungal")) {
                var cx = pos.getX() >> 4;
                var cz = pos.getZ() >> 4;
                AdventureAPI.createTown(rawLevel, pos, fungalId, "ProtoCore_" + cx + "_" + cz, 2, 200.0);
            }

            // 查找 64 格内是否已有真菌敌对城镇；有则追加锚点，无则确立新的“心智母巢”
            var nearbyTown = AdventureAPI.getHostileTownAt(rawLevel, pos);
            var targetTown = null;
            if (nearbyTown != null && String(nearbyTown.factionId()) === "civil_adventure:fungal" &&
                nearbyTown.epicenter().distSqr(pos) <= 64.0 * 64.0) {
                targetTown = nearbyTown;
            }

            if (targetTown == null) {
                targetTown = AdventureAPI.createHostileTown(
                    rawLevel,
                    pos,
                    fungalId,
                    "心智母巢",
                    1200.0,
                    "hive_carapace",
                    false
                );
            }

            if (targetTown != null) {
                var rawUuid = entity.uuid;
                var entityUuid = rawUuid != null
                    ? (typeof rawUuid === "string" ? UUID.fromString(rawUuid) : rawUuid)
                    : UUID.fromString(String(entity.getStringUUID()));
                var alreadyAnchored = false;
                var anchors = targetTown.anchors();
                for (var i = 0; i < anchors.size(); i++) {
                    var a = anchors.get(i);
                    if (a.entityUuid() != null && a.entityUuid().equals(entityUuid)) {
                        alreadyAnchored = true;
                        break;
                    }
                }
                if (!alreadyAnchored) {
                    AdventureAPI.addTownAnchor(rawLevel, targetTown.id(), TownAnchor.entity(entityUuid, pos, "proto_core"));
                }
                pdata.putBoolean("ca_town_bound", true);
            }
        } catch (err) {
            console.warn("[心智据点] 绑定 spore:proto 据点锚点失败: " + err);
        }
    }

    EntityEvents.spawned("spore:proto", function(event) {
        if (!event.entity || event.level.isClientSide()) return;
        ensureProtoHostileTown(event.entity);
    });

    function hasAliveProto(ow) {
        var entities = ow.getEntities();
        for (var i = 0; i < entities.size(); i++) {
            var e = entities.get(i);
            if (e && String(e.type) === "spore:proto" && e.isAlive()) {
                return true;
            }
        }
        return false;
    }

    // ==================== 心智驱动领地向外扩散 ====================
    function tickProtoExpansion(server) {
        var ow = overworld(server);
        if (!ow) return;

        var alive = hasAliveProto(ow);
        if (!alive) {
            if (protoWasAlive) {
                protoWasAlive = false;
                server.tell(Text.of("§a[心智陨落] 菌巢失去了向外扩张的意志，领地扩张已停止……"));
            }
            return;
        }
        protoWasAlive = true;

        if (expansionCount >= MAX_EXPANSIONS) return;
        var lvl = ow.minecraftLevel || ow;
        var clusters = AdventureAPI.getAllClusters(lvl);
        if (!clusters || clusters.isEmpty()) return;

        var players = ow.players;
        if (players.size() === 0) return;

        var now = server.getTickCount();
        var it = clusters.iterator();
        while (it.hasNext()) {
            var c = it.next();
            if (!c || !c.hasDominance()) continue;
            if (String(c.getDominantFaction().id()) !== "civil_adventure:fungal") continue;

            var epi = c.getEpicenter();
            if (!epi) continue;
            var key = epi.getX() + "," + epi.getZ();
            if (clusterCooldowns[key] && (now - clusterCooldowns[key]) < EXPAND_COOLDOWN) continue;

            var target = findClusterEdgeTarget(ow, lvl, c, players);
            if (!target) continue;

            if (placeEdgeStructureAndExpand(ow, lvl, target.x, target.z)) {
                clusterCooldowns[key] = now;
                expansionCount += 1;
                target.player.tell(Text.of("§c[心智扩张] 菌巢在领地边缘构筑了新的孢子节点，菌毯正在向外蔓延……"));
                break;
            }
        }
    }

    function findClusterEdgeTarget(ow, lvl, cluster, players) {
        var chunkKeys = cluster.getChunkKeys();
        if (!chunkKeys || chunkKeys.isEmpty()) return null;

        var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        var candidates = [];
        var ckIt = chunkKeys.iterator();
        while (ckIt.hasNext()) {
            var packed = ckIt.next();
            var cx = ChunkCoordPacker.unpackCx(packed);
            var cz = ChunkCoordPacker.unpackCz(packed);

            for (var d = 0; d < dirs.length; d++) {
                var nx = cx + dirs[d][0];
                var nz = cz + dirs[d][1];
                if (cluster.containsChunk(nx, nz)) continue;
                if (!lvl.hasChunk(nx, nz)) continue;

                var wx = (nx << 4) + 8;
                var wz = (nz << 4) + 8;
                if (AdventureAPI.isSpreadBlocked(lvl, new BlockPos(wx, 64, wz))) continue;
                for (var pIdx = 0; pIdx < players.size(); pIdx++) {
                    var p = players.get(pIdx);
                    if (!p || p.isSpectator() || p.isCreative()) continue;
                    var dx = p.x - wx;
                    var dz = p.z - wz;
                    var d2 = dx * dx + dz * dz;
                    if (d2 >= 48 * 48 && d2 <= 160 * 160) {
                        candidates.push({ x: wx, z: wz, player: p });
                        break;
                    }
                }
            }
        }

        if (candidates.length === 0) return null;
        return candidates[Math.floor(Math.random() * candidates.length)];
    }

    function placeEdgeStructureAndExpand(ow, lvl, centerX, centerZ) {
        var tmplMgr = lvl.getStructureManager();
        var tmplLoc = new ResourceLocation("fibstructure", "fungal_edge_node");
        var tmplOpt = tmplMgr.get(tmplLoc);
        if (!tmplOpt || tmplOpt.isEmpty()) {
            console.log("[第10天事件] 未找到边缘扩区结构模板: fibstructure:fungal_edge_node");
            return false;
        }

        var tmpl = tmplOpt.get();
        var placeX = centerX - 2;
        var placeZ = centerZ - 2;
        var placeY = findSurfaceY(ow, centerX, centerZ);
        var pos = new BlockPos(placeX, placeY, placeZ);

        var settings = new StructurePlaceSettings();
        settings.setRotation(Rotation.getRandom(lvl.random));
        settings.setIgnoreEntities(false);

        var placed = tmpl.placeInWorld(lvl, pos, pos, settings, lvl.random, 2);
        if (!placed) return false;

        AdventureAPI.createTown(
            lvl,
            pos,
            new ResourceLocation("civil_adventure", "fungal"),
            "FungalEdge_" + centerX + "_" + centerZ,
            2,
            150.0
        );
        console.log("[第10天事件] 在边缘放置 fungal_edge_node 并扩区: (" + centerX + ", " + placeY + ", " + centerZ + ")");
        return true;
    }

    // 边缘结构内附带特殊 NBT 标签（fib_edge_node）的生物存活时，持续叠加上层菌巢事件
    function tickEdgeNodeCascade(server) {
        var ow = overworld(server);
        if (!ow || !hasAliveProto(ow)) return;

        var players = ow.players;
        if (players.size() === 0) return;

        var now = server.getTickCount();
        var entities = ow.getEntities();
        for (var i = 0; i < entities.size(); i++) {
            var e = entities.get(i);
            if (!e || !e.isAlive()) continue;
            var tags = e.getTags();
            if (!tags || !tags.contains("fib_edge_node")) continue;

            var lastCd = e.persistentData.fib_node_cd || 0;
            if (lastCd > 0 && (now - lastCd) < NODE_CASCADE_CD) continue;

            var nearPlayer = null;
            for (var pIdx = 0; pIdx < players.size(); pIdx++) {
                var p = players.get(pIdx);
                if (!p || p.isSpectator() || p.isCreative()) continue;
                var dx = p.x - e.x;
                var dz = p.z - e.z;
                var d2 = dx * dx + dz * dz;
                if (d2 >= 24 * 24 && d2 <= 80 * 80) {
                    nearPlayer = p;
                    break;
                }
            }
            if (!nearPlayer) continue;

            e.persistentData.fib_node_cd = now;
            var waveTypes = ["spore:scavenger", "spore:inf_human"];
            for (var w = 0; w < waveTypes.length; w++) {
                var mob = ow.createEntity(waveTypes[w]);
                if (mob) {
                    var ox = Math.floor(e.x + (Math.random() - 0.5) * 6);
                    var oz = Math.floor(e.z + (Math.random() - 0.5) * 6);
                    var oy = findSurfaceY(ow, ox, oz);
                    mob.setPosition(ox + 0.5, oy, oz + 0.5);
                    mob.spawn();
                }
            }
            nearPlayer.tell(Text.of("§4[孢子脉动] 附近的边缘菌巢节点正在源源不断地孵化前哨菌群……"));
            break;
        }
    }

    function doEvent(server) {
        var spawned = spawnProto(server);
        if (spawned <= 0) {
            server.tell(Text.of("§a很好,继续这样下去,不要吵醒祂....."));
            server.persistentData[START_KEY] = overworld(server).getDayTime();
            console.log("[第10天事件] 无合规真菌领地,未生成 spore:proto,倒计时重新开始");
            return;
        }

        server.persistentData[EVENT_KEY] = true;
        storyQueue = STORY.map(function(seg, i) {
            return { text: seg, final: i === STORY.length - 1 };
        });
        queueTimer = 0;
    }

    ServerEvents.tick(function(event) {
        var server = event.server;

        if (storyQueue.length > 0) {
            queueTimer--;
            if (queueTimer <= 0) {
                var seg = storyQueue.shift();
                server.tell(Text.of("§c§l" + seg.text));
                if (seg.final) playFinalSound(server);
                if (storyQueue.length > 0) queueTimer = LINE_DELAY;
            }
            return;
        }

        var ticks = server.getTickCount();
        if (ticks % EXPAND_INTERVAL === 0) {
            tickProtoExpansion(server);
        }
        if (ticks % NODE_CASCADE_TICK === 0) {
            tickEdgeNodeCascade(server);
        }

        if (server.persistentData[EVENT_KEY]) return;

        var ow = overworld(server);
        if (!ow) return;

        if (server.persistentData[START_KEY] === undefined) {
            server.persistentData[START_KEY] = ow.getDayTime();
        }

        if (eventRemaining(server) <= 0) {
            doEvent(server);
        }
    });

    PlayerEvents.tick(function(event) {
        var player = event.player;
        if (player.isFake()) return;
        var server = player.server;
        if (server.persistentData[EVENT_KEY]) return;

        var ow = overworld(server);
        if (!ow) return;
        var start = server.persistentData[START_KEY];
        if (start == null) return;

        if (ow.getDayTime() >= start + COUNTDOWN_AFTER
                && server.getTickCount() % COUNTDOWN_INTERVAL === 0) {
            player.setStatusMessage(Text.of("§c§l" + formatRemaining(eventRemaining(server))));
        }
    });

    global.triggerProtoDay10Event = function(server) {
        if (server.persistentData[EVENT_KEY]) {
            server.tell(Text.of("§c[测试] 事件已触发过"));
            return;
        }
        doEvent(server);
    };

    ServerEvents.commandRegistry(function(event) {
        event.register(
            event.commands.literal("protoevent_test")
                .requires(function(src) { return src.hasPermission(2); })
                .executes(function(ctx) {
                    var server = ctx.getSource().getServer();
                    if (global.triggerProtoDay10Event) global.triggerProtoDay10Event(server);
                    return 1;
                })
        );
    });

    ServerEvents.loaded(function(event) {
        if (!event.server.persistentData[EVENT_KEY]) {
            console.log("[第10天事件] 就绪:第10天正午在300格外活跃fungal领地唤醒1只心智;仅当心智存活时领地才向外扩散。测试指令 /protoevent_test");
        }
    });
})();
