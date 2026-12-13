// ============================================================================
// 结构异步陈列测试脚本 (KubeJS 1.20.1 · Rhino 兼容)
// 用法：将本文件复制到 kubejs/server_scripts/command/ 下，进游戏执行 /reload
// 指令：
//   /structtest start       - 从当前位置开始异步陈列（默认使用玩家脚下 Y）
//   /structtest start <y>   - 指定基准 Y 高度开始异步陈列（超平坦常用 -60 或 -48）
//   /structtest one <id>    - 在玩家前方就地异步预加载并放置单个结构（无需跑完整列表）
//   /structtest tpl <id>    - 直接按原生模板引擎在前方放置单个 .nbt 模板（含实体）
//   /structtest trial       - 在前方并排一键放置试稿双结构（废土便利店 + 菌巢尖塔，对齐地坪）
//   /structtest stop        - 中止当前陈列队列并清理临时 forceload
//   /structtest status      - 查看当前进度
//   /structtest tp <index>  - 传送到第 index 个已放置的结构（从 1 开始）
// ============================================================================

var StructTestIntArg = Java.loadClass('com.mojang.brigadier.arguments.IntegerArgumentType');
var StructTestStrArg = Java.loadClass('com.mojang.brigadier.arguments.StringArgumentType');
var StructTestResLoc = Java.loadClass('net.minecraft.resources.ResourceLocation');
var StructTestBlockPos = Java.loadClass('net.minecraft.core.BlockPos');
var StructTestPlaceSettings = Java.loadClass('net.minecraft.world.level.levelgen.structure.templatesystem.StructurePlaceSettings');

// ----------------------------------------------------------------------------
// 1. 当前待测结构列表（只保留当前需要测试的条目，旧列表已清空）
// ----------------------------------------------------------------------------
var STRUCTURE_LIST = [];

var FOOTPRINT_MAP = {};

// 当前待测 .nbt 模板列表（供 /structtest trial 一键并排放置）
var TRIAL_TEMPLATES = [
    { id: 'fibstructure:suburban_garage_house', dx: 8,  dy: -4, dz: 0 },
    { id: 'fibstructure:old_brick_apartment',   dx: 28, dy: -4, dz: 0 },
    { id: 'fibstructure:corner_diner_cafe',     dx: 48, dy: -4, dz: 0 },
    { id: 'fibstructure:street_hardware_store', dx: 68, dy: -4, dz: 0 },
    { id: 'fibstructure:abandoned_pocket_park', dx: 88, dy: -4, dz: 0 }
];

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

        if (!list || list.length === 0) {
            player.tell(Text.of('§e[StructTest] 当前世界生成结构列表为空；如需测试当前 .nbt 试稿请使用 /structtest trial 或 /structtest tpl <id>。'));
            return 0;
        }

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

    function placeTemplateAt(player, templateId, px, py, pz) {
        var ns = 'fibstructure';
        var path = templateId;
        var colon = templateId.indexOf(':');
        if (colon >= 0) {
            ns = templateId.substring(0, colon);
            path = templateId.substring(colon + 1);
        }
        var lvl = player.level.minecraftLevel || player.level;
        var tmplOpt = lvl.getStructureManager().get(new StructTestResLoc(ns, path));
        if (!tmplOpt || tmplOpt.isEmpty()) {
            player.tell(Text.of('§c[StructTest] 未找到 .nbt 模板: §f' + ns + ':' + path));
            return false;
        }
        var tmpl = tmplOpt.get();
        var size = tmpl.getSize();
        var pos = new StructTestBlockPos(px, py, pz);
        var settings = new StructTestPlaceSettings();
        settings.setIgnoreEntities(false);
        var ok = tmpl.placeInWorld(lvl, pos, pos, settings, lvl.random, 2);
        if (ok) {
            player.tell(Text.of(
                '§a[StructTest] 已放置模板 §f' + ns + ':' + path +
                ' §8(' + size.getX() + 'x' + size.getY() + 'x' + size.getZ() + ')' +
                ' §b@ ' + px + ' ' + py + ' ' + pz
            ));
        } else {
            player.tell(Text.of('§c[StructTest] 放置模板失败: §f' + ns + ':' + path));
        }
        return ok;
    }

    event.register(
        commands.literal('structtest')
            .requires(function (src) { return src.hasPermission(2); })
            .then(
                commands.literal('tpl')
                    .then(
                        commands.argument('id', StructTestStrArg.greedyString())
                            .executes(function (ctx) {
                                var player = ctx.source.player;
                                if (!player) return 0;
                                var tid = String(StructTestStrArg.getString(ctx, 'id')).trim();
                                var px = Math.floor(player.x) + 6;
                                var py = Math.floor(player.y);
                                var pz = Math.floor(player.z) + 6;
                                return placeTemplateAt(player, tid, px, py, pz) ? 1 : 0;
                            })
                    )
            )
            .then(
                commands.literal('trial')
                    .executes(function (ctx) {
                        var player = ctx.source.player;
                        if (!player) return 0;
                        var px = Math.floor(player.x);
                        var py = Math.floor(player.y);
                        var pz = Math.floor(player.z);
                        var anyOk = false;
                        for (var i = 0; i < TRIAL_TEMPLATES.length; i++) {
                            var item = TRIAL_TEMPLATES[i];
                            if (placeTemplateAt(player, item.id, px + item.dx, py + item.dy, pz + item.dz)) {
                                anyOk = true;
                            }
                        }
                        return anyOk ? 1 : 0;
                    })
            )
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
