// 车万女仆 P 点 (touhou_little_maid:power_point) 源头合并限流 + 周期清理脚本
// 解决 Spore 2.2.1a 女皇 (spore:matriarch) 附近妖精大量死亡导致 P 点与掉落物海量堆积问题
// 遵循 KubeJS Rhino 语法约束：不使用 ?.['key'] 可选链

(function () {
    const EntityPowerPoint = Java.loadClass('com.github.tartaricacid.touhoulittlemaid.entity.item.EntityPowerPoint');
    const AABB = Java.loadClass('net.minecraft.world.phys.AABB');

    // EntityPowerPoint NBT 中 Value/Age 按 short 存储，单颗合并上限设为 2425 (485 * 5) 避免溢出
    const MAX_POWER_VALUE = 2425;
    const MERGE_RADIUS_SPAWN = 8.0;
    const CAP_RADIUS_SPAWN = 16.0;
    const MAX_NEARBY_PP = 20;

    const CLEAN_INTERVAL_TICKS = 100; // 每 5 秒执行一次周期清理与合并
    const SCAN_RADIUS_PLAYER = 128.0;
    const MERGE_RADIUS_TICK = 6.0;
    const MAX_AGE_NO_PLAYER = 1200; // 60 秒无人拾取自动清除
    const PLAYER_KEEP_RADIUS = 16.0;

    function getPPValue(pp) {
        try {
            return pp.value | 0;
        } catch (e) {
            return 0;
        }
    }

    function addPPValue(target, delta) {
        if (!target || delta <= 0) return;
        try {
            let next = (target.value | 0) + (delta | 0);
            if (next > MAX_POWER_VALUE) next = MAX_POWER_VALUE;
            target.value = next;
        } catch (e) {
            // 忽略极端异常
        }
    }

    function hasPlayerNearby(level, x, y, z, radius) {
        const players = level.getPlayers();
        const r2 = radius * radius;
        var p, dx, dy, dz;
        for (var i = 0; i < players.size(); i++) {
            p = players.get(i);
            if (!p || p.isRemoved() || p.isSpectator()) continue;
            dx = p.getX() - x;
            dy = p.getY() - y;
            dz = p.getZ() - z;
            if (dx * dx + dy * dy + dz * dz <= r2) {
                return true;
            }
        }
        return false;
    }

    // 1. 源头止血：拦截新生成的 P 点，优先合并到附近已有实体或按密度上限取消
    EntityEvents.spawned(event => {
        const entity = event.entity;
        if (!entity || entity.type !== 'touhou_little_maid:power_point') return;
        const level = event.level;
        if (!level || level.isClientSide()) return;

        const x = entity.getX();
        const y = entity.getY();
        const z = entity.getZ();

        const box = new AABB(
            x - CAP_RADIUS_SPAWN, y - CAP_RADIUS_SPAWN, z - CAP_RADIUS_SPAWN,
            x + CAP_RADIUS_SPAWN, y + CAP_RADIUS_SPAWN, z + CAP_RADIUS_SPAWN
        );
        const nearby = level.getEntitiesOfClass(EntityPowerPoint, box);
        if (!nearby || nearby.isEmpty()) return;

        const mergeR2 = MERGE_RADIUS_SPAWN * MERGE_RADIUS_SPAWN;
        let closest = null;
        let closestDist2 = 1e18;
        let aliveCount = 0;

        var other, odx, ody, odz, od2;
        for (var i = 0; i < nearby.size(); i++) {
            other = nearby.get(i);
            if (!other || other === entity || other.isRemoved()) continue;
            aliveCount++;
            odx = other.getX() - x;
            ody = other.getY() - y;
            odz = other.getZ() - z;
            od2 = odx * odx + ody * ody + odz * odz;
            if (od2 < closestDist2) {
                closestDist2 = od2;
                closest = other;
            }
        }

        // 8 格内已有同类 P 点：直接合并数值并取消新实体生成
        if (closest !== null && closestDist2 <= mergeR2) {
            addPPValue(closest, getPPValue(entity));
            event.cancel();
            return;
        }

        // 16 格内总数已达上限：尝试合并进最近一颗并取消新实体生成
        if (aliveCount >= MAX_NEARBY_PP) {
            if (closest !== null) {
                addPPValue(closest, getPPValue(entity));
            }
            event.cancel();
        }
    });

    // 2. 周期合并与加速清理（以在线玩家为中心按区块索引扫描，避免全维度遍历）
    ServerEvents.tick(event => {
        const server = event.server;
        if (!server) return;
        const tickCount = server.getTickCount();
        if (tickCount % CLEAN_INTERVAL_TICKS !== 0) return;

        const players = server.getPlayers();
        var player, level, px, py, pz, scanBox, list, mergeR2, kept;
        var pp, ex, ey, ez, age, merged, j, target, dx, dy, dz;
        for (let pIdx = 0; pIdx < players.size(); pIdx++) {
            player = players.get(pIdx);
            if (!player || player.isRemoved()) continue;
            level = player.level;
            if (!level || level.isClientSide()) continue;

            px = player.getX();
            py = player.getY();
            pz = player.getZ();
            scanBox = new AABB(
                px - SCAN_RADIUS_PLAYER, py - 64.0, pz - SCAN_RADIUS_PLAYER,
                px + SCAN_RADIUS_PLAYER, py + 64.0, pz + SCAN_RADIUS_PLAYER
            );

            list = level.getEntitiesOfClass(EntityPowerPoint, scanBox);
            if (!list || list.isEmpty()) continue;

            mergeR2 = MERGE_RADIUS_TICK * MERGE_RADIUS_TICK;
            kept = [];

            for (let i = 0; i < list.size(); i++) {
                pp = list.get(i);
                if (!pp || pp.isRemoved()) continue;

                ex = pp.getX();
                ey = pp.getY();
                ez = pp.getZ();

                // 超过 60 秒且周围 16 格无玩家 -> 直接销毁
                age = 0;
                try {
                    age = pp.age | 0;
                } catch (e) {
                    age = 0;
                }
                if (age >= MAX_AGE_NO_PLAYER && !hasPlayerNearby(level, ex, ey, ez, PLAYER_KEEP_RADIUS)) {
                    pp.discard();
                    continue;
                }

                // 与已保留的 6 格内 P 点合并
                merged = false;
                for (j = 0; j < kept.length; j++) {
                    target = kept[j];
                    dx = target.getX() - ex;
                    dy = target.getY() - ey;
                    dz = target.getZ() - ez;
                    if (dx * dx + dy * dy + dz * dz <= mergeR2) {
                        addPPValue(target, getPPValue(pp));
                        pp.discard();
                        merged = true;
                        break;
                    }
                }
                if (!merged) {
                    kept.push(pp);
                }
            }
        }
    });
})();
