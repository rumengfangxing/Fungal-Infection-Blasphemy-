// ============================================================================
// 压制核心反扑突袭事件 (KubeJS 1.20.1 · Rhino 兼容)
// 联动模组：civil_adventure 1.4.0+ (AdventureSuppressorBlockEntity & AdventureAPI)
// 机制：
//   - 玩家启用并注入燃料激活压制核心后，所在派系领地按梯度派出有限波次反扑；
//   - 4 道护栏：限波+冷却 / 48格玩家在场检测 / 14~24格安全外圈寻点 / 肃清即停。
// ============================================================================

(function () {
    var AdventureAPI = Java.loadClass('civil_adventure.api.AdventureAPI');
    var BlockPos = Java.loadClass('net.minecraft.core.BlockPos');

    // 各派系突袭配置（波次间隔单位：tick，20 ticks = 1 秒）
    var RAID_PROFILES = {
        'civil_adventure:fungal': {
            label: '§a[浅层侵蚀] 菌潮游荡体',
            sound: 'minecraft:block.sculk_shrieker.shriek',
            waveDelays: [200],
            waves: [
                { count: 5, pool: ['spore:inf_human', 'spore:inf_husk', 'spore:scent', 'spore:plagued'] }
            ]
        },
        'civil_adventure:fungal_nest': {
            label: '§5[深层菌巢] 感染猎杀群',
            sound: 'minecraft:block.sculk_shrieker.shriek',
            waveDelays: [200, 900],
            waves: [
                { count: 6, pool: ['spore:scavenger', 'spore:jagd', 'spore:spitter', 'spore:inf_pillager'] },
                { count: 6, pool: ['spore:brute', 'spore:inf_vindicator', 'spore:jagd', 'spore:spitter'] }
            ]
        },
        'civil_adventure:fungal_blasphemy': {
            label: '§4[终局亵渎] 高阶进化体围攻',
            sound: 'minecraft:entity.warden.roar',
            waveDelays: [200, 900, 1600],
            waves: [
                { count: 7, pool: ['spore:brute', 'spore:howler', 'spore:scavenger', 'spore:jagd'] },
                { count: 7, pool: ['spore:vigil', 'spore:protector', 'spore:gargoyle', 'spore:spitter'] },
                { count: 6, pool: ['spore:braurei', 'spore:vigil', 'spore:howler', 'spore:gargoyle'] }
            ]
        },
        'civil_adventure:illager': {
            label: '§6[灾厄诡厄] 夺回突击队',
            sound: 'minecraft:event.raid.horn',
            waveDelays: [200, 900],
            waves: [
                { count: 5, pool: ['goety:conquillager', 'goety:piker', 'goety:inquillager', 'goety:ripper'] },
                { count: 5, pool: ['goety:crusher', 'goety:maverick', 'goety:cryologer', 'goety:storm_caster'] }
            ]
        }
    };

    var PLAYER_CHECK_RADIUS = 48;
    var SPAWN_MIN_RADIUS = 14;
    var SPAWN_MAX_RADIUS = 24;
    var SCAN_INTERVAL_TICKS = 100; // 每 5 秒检查一次

    // key -> { dim, x, y, z, activeTicks, waveIndex, factionId, cleared }
    var activeSuppressors = {};

    function makeKey(dim, x, y, z) {
        return String(dim) + '|' + x + ',' + y + ',' + z;
    }

    function registerSuppressor(level, pos) {
        if (!level || level.isClientSide()) return;
        var dim = String(level.dimension);
        var key = makeKey(dim, pos.x, pos.y, pos.z);
        if (!activeSuppressors[key]) {
            activeSuppressors[key] = {
                dim: dim,
                x: pos.x,
                y: pos.y,
                z: pos.z,
                activeTicks: 0,
                waveIndex: 0,
                factionId: '',
                cleared: false
            };
        }
    }

    function hasNearbyPlayer(level, x, y, z) {
        var players = level.players;
        for (var i = 0; i < players.size(); i++) {
            var p = players.get(i);
            if (!p || p.isSpectator() || !p.isAlive()) continue;
            var dx = p.x - x;
            var dy = p.y - y;
            var dz = p.z - z;
            if (dx * dx + dy * dy + dz * dz <= PLAYER_CHECK_RADIUS * PLAYER_CHECK_RADIUS) {
                return true;
            }
        }
        return false;
    }

    function notifyNearbyPlayers(level, x, y, z, msg, soundId) {
        var players = level.players;
        for (var i = 0; i < players.size(); i++) {
            var p = players.get(i);
            if (!p || p.isSpectator()) continue;
            var dx = p.x - x;
            var dy = p.y - y;
            var dz = p.z - z;
            if (dx * dx + dy * dy + dz * dz <= 64 * 64) {
                p.tell(Text.of(msg));
                if (soundId) {
                    level.server.runCommandSilent('execute in ' + String(level.dimension) + ' run playsound ' + soundId + ' hostile ' + p.username + ' ' + x + ' ' + y + ' ' + z + ' 1.0 1.0');
                }
            }
        }
    }

    function findSafeSpawnPos(level, cx, cy, cz) {
        for (var attempt = 0; attempt < 16; attempt++) {
            var angle = Math.random() * Math.PI * 2;
            var dist = SPAWN_MIN_RADIUS + Math.random() * (SPAWN_MAX_RADIUS - SPAWN_MIN_RADIUS);
            var sx = Math.floor(cx + Math.cos(angle) * dist);
            var sz = Math.floor(cz + Math.sin(angle) * dist);
            for (var dy = 8; dy >= -6; dy--) {
                var sy = cy + dy;
                var below = level.getBlock(sx, sy - 1, sz);
                var feet = level.getBlock(sx, sy, sz);
                var head = level.getBlock(sx, sy + 1, sz);
                if (below && below.id !== 'minecraft:air' && below.id !== 'minecraft:water' && below.id !== 'minecraft:lava' &&
                    feet && feet.id === 'minecraft:air' &&
                    head && head.id === 'minecraft:air') {
                    return { x: sx + 0.5, y: sy, z: sz + 0.5 };
                }
            }
        }
        return null;
    }

    function spawnWave(level, entry, profile, waveIdx) {
        var wave = profile.waves[waveIdx];
        if (!wave) return 0;
        var spawned = 0;
        for (var i = 0; i < wave.count; i++) {
            var mobId = wave.pool[Math.floor(Math.random() * wave.pool.length)];
            var pt = findSafeSpawnPos(level, entry.x, entry.y, entry.z);
            if (!pt) continue;
            var ent = level.createEntity(mobId);
            if (!ent) continue;
            ent.setPos(pt.x, pt.y, pt.z);
            ent.spawn();
            spawned += 1;
        }
        if (spawned > 0) {
            notifyNearbyPlayers(
                level,
                entry.x,
                entry.y,
                entry.z,
                '§c[压制警报] ' + profile.label + ' §7发动了第 §e' + (waveIdx + 1) + '/' + profile.waves.length + ' §7波反扑突袭！（' + spawned + ' 只）',
                profile.sound
            );
        }
        return spawned;
    }

    // 玩家交互压制核心时登记追踪
    BlockEvents.rightClicked('civil_adventure:adventure_suppressor', function (event) {
        if (event.level.isClientSide()) return;
        registerSuppressor(event.level, event.block.pos);
    });

    BlockEvents.placed('civil_adventure:adventure_suppressor', function (event) {
        if (event.level.isClientSide()) return;
        registerSuppressor(event.level, event.block.pos);
    });

    BlockEvents.broken('civil_adventure:adventure_suppressor', function (event) {
        if (event.level.isClientSide()) return;
        var key = makeKey(String(event.level.dimension), event.block.pos.x, event.block.pos.y, event.block.pos.z);
        if (activeSuppressors[key]) {
            delete activeSuppressors[key];
        }
    });

    // 定时扫描已登记的压制核心
    ServerEvents.tick(function (event) {
        var server = event.server;
        if (server.tickCount % SCAN_INTERVAL_TICKS !== 0) return;

        var keys = Object.keys(activeSuppressors);
        for (var i = 0; i < keys.length; i++) {
            var key = keys[i];
            var entry = activeSuppressors[key];
            if (!entry || entry.cleared) {
                delete activeSuppressors[key];
                continue;
            }

            var level = server.getLevel(entry.dim);
            if (!level) continue;

            var pos = new BlockPos(entry.x, entry.y, entry.z);
            if (!level.isLoaded(pos)) continue;

            var block = level.getBlock(entry.x, entry.y, entry.z);
            if (!block || block.id !== 'civil_adventure:adventure_suppressor') {
                delete activeSuppressors[key];
                continue;
            }

            var props = block.properties;
            var isEnabled = props && String(props.enabled) === 'true';
            var be = block.entity;
            if (!isEnabled || !be || !be.isActive()) {
                continue;
            }

            if (be.isZoneFullySuppressed()) {
                notifyNearbyPlayers(level, entry.x, entry.y, entry.z, '§a[压制完成] 该区域的敌对派系威胁已彻底瓦解，反扑突袭停止！', null);
                entry.cleared = true;
                delete activeSuppressors[key];
                continue;
            }

            if (!hasNearbyPlayer(level, entry.x, entry.y, entry.z)) {
                continue;
            }

            var cluster = AdventureAPI.getClusterAt(level, pos);
            if (!cluster || !cluster.hasDominance()) {
                continue;
            }

            var fId = String(cluster.getDominantFaction().id());
            if (!entry.factionId) {
                entry.factionId = fId;
            }
            var profile = RAID_PROFILES[entry.factionId];
            if (!profile) continue;

            entry.activeTicks += SCAN_INTERVAL_TICKS;

            if (entry.waveIndex < profile.waves.length) {
                var triggerTick = profile.waveDelays[entry.waveIndex];
                if (entry.activeTicks >= triggerTick) {
                    spawnWave(level, entry, profile, entry.waveIndex);
                    entry.waveIndex += 1;
                }
            }
        }
    });
})();
