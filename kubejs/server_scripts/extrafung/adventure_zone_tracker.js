// ============================================================
// 冒险区域追踪器 v2（基于 MacroCluster 的主世界真菌感染评估）
// - 直接读取 AdventureAPI.getAllClusters，彻底告别 33x33 区块暴力扫格
// - 严格仅统计主世界 (minecraft:overworld) 的 civil_adventure:fungal 领地
//   （排除文礼文明区、灾厄、极寒圣所、下界遗迹及双肉渊/星门前厅）
// - 采用次线性压缩评估公式：sqrt(raw) * 6 + sqrt(chunks) * 12，
//   防止单个大死城或多次走动叠加导致原始分动辄破万、过早触发 Stage 4 断线
// ============================================================
(function() {
    var AdventureAPI = Java.loadClass('civil_adventure.api.AdventureAPI');

    var SCAN_INTERVAL   = 600;   // 每 30 秒同步一次聚类快照
    var MERGE_RADIUS    = 256;   // 同逻辑感染区合并半径（格）
    var MIN_RAW_SCORE   = 80;    // 过滤极微小零星菌斑的最低聚类原始分
    var MAX_LOW_COUNT   = 3;     // 玩家在附近连续 3 次未检测到活跃聚类则判定肃清废弃
    var TRACKED_DIM     = "minecraft:overworld";
    var TARGET_FACTION  = "civil_adventure:fungal";
    var DATA_KEY        = "adventure_zones";
    var SCHEMA_VERSION  = 2;

    var zones = [];
    var nextId = 0;

    /**
     * 单区感染评估分（次线性压缩）：
     * - 零星菌斑 (raw=100, chunks=2)   -> ~77
     * - 小型据点 (raw=400, chunks=6)   -> ~149
     * - 大型 POI (raw=900, chunks=12)  -> ~222
     * - 中型死城 (raw=2500, chunks=36) -> ~372
     * - 巨型死城 (raw=10000, chunks=100) -> ~720
     */
    function calcZoneScore(rawScore, chunkCount) {
        var r = Math.max(0, Number(rawScore) || 0);
        var c = Math.max(1, Number(chunkCount) || 1);
        if (r <= 0) return 0;
        return Math.round(Math.sqrt(r) * 6.0 + Math.sqrt(c) * 12.0);
    }

    function calcStage(total) {
        if (total < 150)  return 0; // 暂时安全，无明显风险区域
        if (total < 900)  return 1; // 较为零散，存在隐患（约 1~2 处中型据点/死城）
        if (total < 2400) return 2; // 基本确定存在核心感染区（约 3~6 处大中型感染区）
        if (total < 5500) return 3; // 世界已千疮百孔（大片死城群落或心智扩区失控）
        return 4 + Math.floor((total - 5500) / 3000); // Stage 4+: 数据终端断线
    }

    function mergeBounds(a, b) {
        a.minX = Math.min(a.minX, b.minX);
        a.maxX = Math.max(a.maxX, b.maxX);
        a.minZ = Math.min(a.minZ, b.minZ);
        a.maxZ = Math.max(a.maxZ, b.maxZ);
        a.cx = Math.round((a.minX + a.maxX) * 0.5);
        a.cz = Math.round((a.minZ + a.maxZ) * 0.5);
        a.rawScore = Math.max(a.rawScore || 0, b.rawScore || 0);
        a.chunks = Math.max(a.chunks || 1, b.chunks || 1);
        a.score = Math.max(a.score || 0, b.score || 0);
    }

    function pushSummary() {
        var total = 0;
        var totalRaw = 0;
        for (var i = 0; i < zones.length; i++) {
            total += zones[i].score || 0;
            totalRaw += zones[i].rawScore || 0;
        }
        global.adventureZoneSummary = {
            count: zones.length,
            totalScore: total,
            rawTotalScore: totalRaw,
            stage: calcStage(total),
        };
        global.getAdventureZones = function() { return zones.slice(); };
        global.calcFungalAssessmentScore = calcZoneScore;
    }

    function save(server) {
        try {
            server.persistentData[DATA_KEY] = JSON.stringify({
                version: SCHEMA_VERSION,
                zones: zones,
            });
        } catch (e) {
            console.error("[区域追踪] 保存失败: " + e);
        }
    }

    function load(server) {
        try {
            var raw = server.persistentData[DATA_KEY];
            if (raw) {
                var parsed = JSON.parse(raw);
                // 仅加载 v2 结构；旧版 v1 混入了文明区与未压缩原始分，直接丢弃重算
                if (parsed && parsed.version === SCHEMA_VERSION && Array.isArray(parsed.zones)) {
                    zones = parsed.zones;
                    var maxId = 0;
                    for (var i = 0; i < zones.length; i++) {
                        if (zones[i].id > maxId) maxId = zones[i].id;
                        zones[i].lowScoreCount = 0;
                        if (zones[i].score === undefined) {
                            zones[i].score = calcZoneScore(zones[i].rawScore || 0, zones[i].chunks || 1);
                        }
                    }
                    nextId = maxId + 1;
                    pushSummary();
                    console.log("[区域追踪] 已加载 " + zones.length + " 个主世界真菌感染区 (评估总分 " + global.adventureZoneSummary.totalScore + ")");
                    return;
                } else {
                    console.log("[区域追踪] 检测到旧版未压缩区域数据，已自动清空并切换至 v2 聚类评估");
                }
            }
        } catch (e) {
            console.error("[区域追踪] 加载失败，已重置: " + e);
        }
        zones = [];
        nextId = 0;
        pushSummary();
    }

    function scanOverworldClusters(server) {
        var overworld = server.getLevel(TRACKED_DIM);
        if (!overworld) return;

        var players = [];
        overworld.players.forEach(function(pl) {
            players.push({ x: pl.getX(), z: pl.getZ() });
        });
        if (players.length === 0) return;

        var clusters;
        try {
            clusters = AdventureAPI.getAllClusters(overworld);
        } catch (e) {
            return;
        }
        if (!clusters) return;

        var limit = MERGE_RADIUS * MERGE_RADIUS;
        var zoneActive = {};
        var changed = false;

        var it = clusters.iterator();
        while (it.hasNext()) {
            var cluster = it.next();
            if (!cluster || !cluster.hasDominance()) continue;

            var dom = cluster.getDominantFaction();
            if (!dom || dom.isCivilization()) continue;
            if (String(dom.id()) !== TARGET_FACTION) continue;

            var rawScore = Math.round(cluster.getDominantTotalScore());
            if (rawScore < MIN_RAW_SCORE) continue;

            var chunks = Math.max(1, cluster.getChunkCount());
            var score = calcZoneScore(rawScore, chunks);
            var epi = cluster.getEpicenter();
            var x = epi.getX();
            var z = epi.getZ();

            var overlapped = [];
            for (var i = 0; i < zones.length; i++) {
                var dx = x - zones[i].cx;
                var dz = z - zones[i].cz;
                if (dx * dx + dz * dz <= limit) {
                    overlapped.push(i);
                }
            }

            if (overlapped.length > 0) {
                var primary = zones[overlapped[0]];
                for (var j = 1; j < overlapped.length; j++) {
                    mergeBounds(primary, zones[overlapped[j]]);
                    zones[overlapped[j]] = null;
                    changed = true;
                }
                if (x < primary.minX) primary.minX = x;
                if (x > primary.maxX) primary.maxX = x;
                if (z < primary.minZ) primary.minZ = z;
                if (z > primary.maxZ) primary.maxZ = z;
                primary.cx = x;
                primary.cz = z;
                // 实时反映当前活跃聚类的真实强度（支持压制/清扫后分数回落）
                if (primary.score !== score || primary.rawScore !== rawScore || primary.chunks !== chunks) {
                    primary.rawScore = rawScore;
                    primary.chunks = chunks;
                    primary.score = score;
                    changed = true;
                }
                zones = zones.filter(function(item) { return item !== null; });
                zoneActive[primary.id] = true;
            } else {
                var nz = {
                    id: nextId++,
                    dim: TRACKED_DIM,
                    cx: x,
                    cz: z,
                    minX: x,
                    maxX: x,
                    minZ: z,
                    maxZ: z,
                    rawScore: rawScore,
                    chunks: chunks,
                    score: score,
                    lowScoreCount: 0,
                };
                zones.push(nz);
                zoneActive[nz.id] = true;
                changed = true;
            }
        }

        // 肃清/压制回收：玩家身处已记录区域附近但聚类已消失 -> 累计低分次数并移除
        for (var k = zones.length - 1; k >= 0; k--) {
            var zn = zones[k];
            if (zoneActive[zn.id]) {
                if (zn.lowScoreCount > 0) zn.lowScoreCount = 0;
                continue;
            }
            var playerNearby = false;
            for (var p = 0; p < players.length; p++) {
                var pdx = players[p].x - zn.cx;
                var pdz = players[p].z - zn.cz;
                if (pdx * pdx + pdz * pdz <= limit) {
                    playerNearby = true;
                    break;
                }
            }
            if (playerNearby) {
                zn.lowScoreCount = (zn.lowScoreCount || 0) + 1;
                if (zn.lowScoreCount >= MAX_LOW_COUNT) {
                    console.log("[区域追踪] 感染区 #" + zn.id + " 已被肃清或消散，移出记录");
                    zones.splice(k, 1);
                    changed = true;
                }
            }
        }

        pushSummary();
        if (changed) {
            save(server);
        }
    }

    // 供 /world_forget 调用：同时清空内存与持久化数据
    global.resetAdventureZones = function(server) {
        zones = [];
        nextId = 0;
        if (server) {
            server.persistentData.remove(DATA_KEY);
        }
        pushSummary();
    };

    ServerEvents.tick(function(event) {
        if (event.server.getTickCount() % SCAN_INTERVAL !== 0) return;
        scanOverworldClusters(event.server);
    });

    ServerEvents.loaded(function(event) { load(event.server); });
    ServerEvents.unloaded(function(event) { save(event.server); });
})();
