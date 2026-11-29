// ============================================================================
// 结构异步陈列测试脚本 (KubeJS 1.20.1 · Rhino 兼容)
// 用法：将本文件复制到 kubejs/server_scripts/command/ 下，进游戏执行 /reload
// 指令：
//   /structtest start       - 从当前位置开始异步陈列（默认使用玩家脚下 Y）
//   /structtest start <y>   - 指定基准 Y 高度开始异步陈列（超平坦常用 -60 或 -48）
//   /structtest one <id>    - 在玩家前方就地异步预加载并放置单个结构（无需跑完整列表）
//   /structtest stop        - 中止当前陈列队列并清理临时 forceload
//   /structtest status      - 查看当前进度
//   /structtest tp <index>  - 传送到第 index 个已放置的结构（从 1 开始）
// ============================================================================

var StructTestIntArg = Java.loadClass('com.mojang.brigadier.arguments.IntegerArgumentType');
var StructTestStrArg = Java.loadClass('com.mojang.brigadier.arguments.StringArgumentType');

// ----------------------------------------------------------------------------
// 1. 待测结构列表（按 T0 ~ T4 分组，可自由增删）
// ----------------------------------------------------------------------------
var STRUCTURE_LIST = [
    // === T0 灾厄与空中保留区 ===
    'dungeons_arise:illager_campsite',
    'dungeons_arise:illager_windmill',
    'dungeons_arise:illager_corsair',
    'dungeons_arise:illager_galley',
    'dungeons_arise:illager_fort',
    'dungeons_arise:bandit_village',
    'dungeons_arise:bandit_towers',
    'dungeons_arise:small_blimp',
    'dungeons_arise:heavenly_rider',
    'dungeons_arise:heavenly_conqueror',
    'dungeons_arise:heavenly_challenger',

    // === T1 轻度侵蚀 ===
    'dungeons_arise:wishing_well',
    'dungeons_arise:small_prairie_house',
    'dungeons_arise:fishing_hut',
    'dungeons_arise:merchant_campsite',
    'dungeons_arise:greenwood_pub',
    'dungeons_arise:bathhouse',
    'dungeons_arise:lighthouse',
    'dungeons_arise:jungle_tree_house',
    'dungeons_arise:ceryneian_hind',
    'dungeons_arise:abandoned_temple',

    // === T2 中度菌巢 ===
    'dungeons_arise:mushroom_house',
    'dungeons_arise:mushroom_village',
    'dungeons_arise:mushroom_mines',
    'dungeons_arise:giant_mushroom',
    'dungeons_arise:undead_pirate_ship',
    'dungeons_arise:mining_system',
    'dungeons_arise:scorched_mines',
    'dungeons_arise:typhon',

    // === T3 重度亵渎 ===
    'dungeons_arise:coliseum',
    'dungeons_arise:monastery',
    'dungeons_arise:thornborn_towers',
    'dungeons_arise:aviary',
    'dungeons_arise:foundry',
    'dungeons_arise:mechanical_nest',

    // === T4 终局亵渎核心 ===
    'dungeons_arise:infested_temple',
    'dungeons_arise:plague_asylum',
    'dungeons_arise:shiraz_palace',
    'dungeons_arise:keep_kayra'
];

var FOOTPRINT_MAP = {
    'dungeons_arise:wishing_well': 24,
    'dungeons_arise:small_prairie_house': 28,
    'dungeons_arise:fishing_hut': 28,
    'dungeons_arise:merchant_campsite': 42,
    'dungeons_arise:illager_campsite': 44,
    'dungeons_arise:illager_windmill': 40,
    'dungeons_arise:small_blimp': 42,
    'dungeons_arise:lighthouse': 36,
    'dungeons_arise:abandoned_temple': 48,
    'dungeons_arise:mushroom_house': 40,
    'dungeons_arise:giant_mushroom': 48,
    'dungeons_arise:greenwood_pub': 56,
    'dungeons_arise:bathhouse': 64,
    'dungeons_arise:jungle_tree_house': 64,
    'dungeons_arise:ceryneian_hind': 56,
    'dungeons_arise:illager_corsair': 64,
    'dungeons_arise:illager_galley': 72,
    'dungeons_arise:undead_pirate_ship': 72,
    'dungeons_arise:bandit_village': 96,
    'dungeons_arise:bandit_towers': 96,
    'dungeons_arise:mushroom_village': 96,
    'dungeons_arise:mushroom_mines': 96,
    'dungeons_arise:mining_system': 110,
    'dungeons_arise:scorched_mines': 110,
    'dungeons_arise:typhon': 96,
    'dungeons_arise:heavenly_rider': 90,
    'dungeons_arise:heavenly_conqueror': 120,
    'dungeons_arise:heavenly_challenger': 150,
    'dungeons_arise:illager_fort': 120,
    'dungeons_arise:coliseum': 110,
    'dungeons_arise:monastery': 120,
    'dungeons_arise:thornborn_towers': 128,
    'dungeons_arise:aviary': 128,
    'dungeons_arise:foundry': 136,
    'dungeons_arise:mechanical_nest': 136,
    'dungeons_arise:infested_temple': 120,
    'dungeons_arise:plague_asylum': 140,
    'dungeons_arise:shiraz_palace': 160,
    'dungeons_arise:keep_kayra': 180
};

// ----------------------------------------------------------------------------
// 2. 排布与多阶段异步调度参数
// ----------------------------------------------------------------------------
var DEFAULT_FOOTPRINT = 80;
var GAP_PADDING = 32;
var MAX_ROW_WIDTH = 720;
var PRELOAD_TICKS = 25;         // forceload 后等待区块就绪的 ticks
var UNLOAD_TICKS = 15;          // place 后等待落盘再释放 forceload 的 ticks
var COOLDOWN_SMALL_TICKS = 30;  // 小中型结构冷却间隔
var COOLDOWN_LARGE_TICKS = 70;  // 大型结构 (size >= 120) 冷却间隔，防止越来越卡

var showcaseState = {
    running: false,
    sessionId: 0,
    queue: [],
    index: 0,
    originX: 0,
    originY: -48,
    originZ: 0,
    curX: 0,
    curZ: 0,
    rowMaxZ: 0,
    dimension: 'minecraft:overworld',
    placedRecords: []
};

function getEntryId(entry) {
    if (typeof entry === 'string') return entry;
    return entry && entry.id ? String(entry.id) : '';
}

function getEntrySize(entry) {
    if (typeof entry === 'object' && entry && entry.size) {
        return Number(entry.size);
    }
    var id = getEntryId(entry);
    if (FOOTPRINT_MAP[id]) {
        return Number(FOOTPRINT_MAP[id]);
    }
    return DEFAULT_FOOTPRINT;
}

function broadcast(server, msg) {
    server.tell(Text.of(msg));
}

function clearAllForceloads(server, dim) {
    server.runCommandSilent('execute in ' + dim + ' run forceload remove all');
}

// 阶段 1：计算坐标并预加载目标占地全区块
function schedulePreload(server, sessionId) {
    if (!showcaseState.running || showcaseState.sessionId !== sessionId) return;

    if (showcaseState.index >= showcaseState.queue.length) {
        showcaseState.running = false;
        clearAllForceloads(server, showcaseState.dimension);
        broadcast(server, '§a[StructTest] 全部 ' + showcaseState.queue.length + ' 个结构陈列完成！可用 §e/structtest tp <序号> §a快速传送。');
        return;
    }

    var idx = showcaseState.index;
    var entry = showcaseState.queue[idx];
    var id = getEntryId(entry);
    var size = getEntrySize(entry);
    var half = Math.ceil(size / 2);

    if (showcaseState.curX > showcaseState.originX && (showcaseState.curX - showcaseState.originX + size) > MAX_ROW_WIDTH) {
        showcaseState.curX = showcaseState.originX;
        showcaseState.curZ += showcaseState.rowMaxZ + GAP_PADDING;
        showcaseState.rowMaxZ = 0;
    }

    var placeX = showcaseState.curX + half;
    var placeZ = showcaseState.curZ + half;
    var placeY = showcaseState.originY;

    showcaseState.curX += size + GAP_PADDING;
    if (size > showcaseState.rowMaxZ) {
        showcaseState.rowMaxZ = size;
    }
    showcaseState.index += 1;

    // 按完整占地半径预加载区块（forceload add x1 z1 x2 z2）
    var loadR = Math.min(half + 16, 112);
    var dimPrefix = 'execute in ' + showcaseState.dimension + ' run ';
    server.runCommandSilent(dimPrefix + 'forceload add ' + (placeX - loadR) + ' ' + (placeZ - loadR) + ' ' + (placeX + loadR) + ' ' + (placeZ + loadR));

    server.scheduleInTicks(PRELOAD_TICKS, function () {
        schedulePlace(server, sessionId, idx, id, size, loadR, placeX, placeY, placeZ);
    });
}

// 阶段 2：区块就绪后执行 /place structure
function schedulePlace(server, sessionId, idx, id, size, loadR, placeX, placeY, placeZ) {
    if (!showcaseState.running || showcaseState.sessionId !== sessionId) return;

    var dimPrefix = 'execute in ' + showcaseState.dimension + ' run ';
    var cmd = dimPrefix + 'place structure ' + id + ' ' + placeX + ' ' + placeY + ' ' + placeZ;
    var result = server.runCommandSilent(cmd);

    showcaseState.placedRecords.push({
        num: idx + 1,
        id: id,
        x: placeX,
        y: placeY,
        z: placeZ,
        size: size,
        ok: result > 0
    });

    var statusTag = result > 0 ? '§aOK' : '§cFAIL';
    broadcast(
        server,
        '§7[' + (idx + 1) + '/' + showcaseState.queue.length + '] ' + statusTag +
        ' §f' + id + ' §8(size=' + size + ') §b@ ' + placeX + ' ' + placeY + ' ' + placeZ
    );

    server.scheduleInTicks(UNLOAD_TICKS, function () {
        scheduleUnloadAndNext(server, sessionId, size, loadR, placeX, placeZ);
    });
}

// 阶段 3：释放区块并冷却，再进入下一个
function scheduleUnloadAndNext(server, sessionId, size, loadR, placeX, placeZ) {
    if (!showcaseState.running || showcaseState.sessionId !== sessionId) return;

    var dimPrefix = 'execute in ' + showcaseState.dimension + ' run ';
    server.runCommandSilent(dimPrefix + 'forceload remove ' + (placeX - loadR) + ' ' + (placeZ - loadR) + ' ' + (placeX + loadR) + ' ' + (placeZ + loadR));

    var cooldown = size >= 120 ? COOLDOWN_LARGE_TICKS : COOLDOWN_SMALL_TICKS;
    server.scheduleInTicks(cooldown, function () {
        schedulePreload(server, sessionId);
    });
}

ServerEvents.commandRegistry(function (event) {
    var commands = event.commands;

    function startQueue(ctx, list, customY) {
        var source = ctx.source;
        var player = source.player;
        if (!player) return 0;

        if (showcaseState.running) {
            player.tell(Text.of('§e[StructTest] 已有陈列任务正在运行，请先执行 /structtest stop。'));
            return 0;
        }

        var server = source.server;
        var baseX = Math.floor(player.x) + 32;
        var baseZ = Math.floor(player.z) + 32;
        var baseY = customY !== null ? customY : Math.floor(player.y);

        showcaseState.sessionId += 1;
        showcaseState.running = true;
        showcaseState.queue = list;
        showcaseState.index = 0;
        showcaseState.originX = baseX;
        showcaseState.originY = baseY;
        showcaseState.originZ = baseZ;
        showcaseState.curX = baseX;
        showcaseState.curZ = baseZ;
        showcaseState.rowMaxZ = 0;
        showcaseState.dimension = String(player.level.dimension);
        showcaseState.placedRecords = [];

        clearAllForceloads(server, showcaseState.dimension);
        player.tell(Text.of('§a[StructTest] 开始两阶段异步陈列 ' + list.length + ' 个结构，起点: §f' + baseX + ' ' + baseY + ' ' + baseZ));
        var sid = showcaseState.sessionId;
        server.scheduleInTicks(10, function () {
            schedulePreload(server, sid);
        });
        return 1;
    }

    event.register(
        commands.literal('structtest')
            .requires(function (src) { return src.hasPermission(2); })
            .then(
                commands.literal('start')
                    .executes(function (ctx) { return startQueue(ctx, STRUCTURE_LIST, null); })
                    .then(
                        commands.argument('y', StructTestIntArg.integer(-64, 300))
                            .executes(function (ctx) {
                                var y = StructTestIntArg.getInteger(ctx, 'y');
                                return startQueue(ctx, STRUCTURE_LIST, y);
                            })
                    )
            )
            .then(
                commands.literal('one')
                    .then(
                        commands.argument('id', StructTestStrArg.greedyString())
                            .executes(function (ctx) {
                                var sid = String(StructTestStrArg.getString(ctx, 'id')).trim();
                                return startQueue(ctx, [sid], null);
                            })
                    )
            )
            .then(
                commands.literal('stop')
                    .executes(function (ctx) {
                        if (!showcaseState.running) {
                            ctx.source.sendSuccess(Text.of('§7[StructTest] 当前没有运行中的任务。'), false);
                            return 0;
                        }
                        showcaseState.running = false;
                        showcaseState.sessionId += 1;
                        clearAllForceloads(ctx.source.server, showcaseState.dimension);
                        ctx.source.sendSuccess(Text.of('§c[StructTest] 已中止陈列（已完成 ' + showcaseState.index + '/' + showcaseState.queue.length + '），已清理临时 forceload。'), false);
                        return 1;
                    })
            )
            .then(
                commands.literal('status')
                    .executes(function (ctx) {
                        var stateStr = showcaseState.running ? '§a运行中' : '§7已停止';
                        ctx.source.sendSuccess(Text.of('§f[StructTest] 状态: ' + stateStr + ' §7(' + showcaseState.index + '/' + showcaseState.queue.length + ')'), false);
                        return 1;
                    })
            )
            .then(
                commands.literal('tp')
                    .then(
                        commands.argument('index', StructTestIntArg.integer(1, 999))
                            .executes(function (ctx) {
                                var player = ctx.source.player;
                                if (!player) return 0;
                                var idx = StructTestIntArg.getInteger(ctx, 'index') - 1;
                                if (idx < 0 || idx >= showcaseState.placedRecords.length) {
                                    player.tell(Text.of('§c[StructTest] 无效序号，当前已放置 ' + showcaseState.placedRecords.length + ' 个结构。'));
                                    return 0;
                                }
                                var rec = showcaseState.placedRecords[idx];
                                var tpY = rec.y + 40;
                                ctx.source.server.runCommandSilent('execute in ' + showcaseState.dimension + ' run tp ' + player.username + ' ' + rec.x + ' ' + tpY + ' ' + rec.z);
                                player.tell(Text.of('§a[StructTest] 已传送至 #' + rec.num + ' §f' + rec.id + ' §7(' + rec.x + ' ' + tpY + ' ' + rec.z + ')'));
                                return 1;
                            })
                    )
            )
    );
});
