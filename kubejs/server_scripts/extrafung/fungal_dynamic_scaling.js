// ============================================================
// fungal_dynamic_scaling — 全局感染生物动态强度引擎
// - 接入 adventure_zone_tracker.js 的主世界真菌评估总分 (totalScore / stage)
// - 鉴于 sporeconfig.toml 已有 4x 血量 / 4x 护甲 / 2x 攻击基准，本脚本收紧纯血量膨胀，
//   将中后期压力转向战术属性（破甲、碎甲、暴击、吸血、冻伤抗性耐寒演化）
// - 母皇 (spore:matriarch)：方案 B —— 零血量膨胀、零回血/吸血、不刷药水，仅半幅攻防/破甲 + 阶段体型缩放（上限 3.0x）
// - 雏生心智 (spore:proto)：正常动态强化 + 阶段体型缩放（上限 3.0x）
// - 维度适配：表层肉渊上限锁死 Stage 1；猩红肉渊保底 Stage 2；终末阈值关闭
// ============================================================
(function() {
    var ATTR_HP         = 'minecraft:generic.max_health';
    var ATTR_ATK        = 'minecraft:generic.attack_damage';
    var ATTR_KB         = 'minecraft:generic.knockback_resistance';
    var ATTR_PIERCE     = 'attributeslib:armor_pierce';
    var ATTR_SHRED      = 'attributeslib:armor_shred';
    var ATTR_CRIT       = 'attributeslib:crit_chance';
    var ATTR_LIFESTEAL  = 'attributeslib:life_steal';
    var ATTR_DMG_SCALE  = 'newnew_attributes:damage_scale';
    var ATTR_SIZE_SCALE = 'enigmaticdice:size_scale';

    var MOD_HP         = 'fib_global_fungal_hp';
    var MOD_ATK        = 'fib_global_fungal_atk';
    var MOD_KB         = 'fib_global_fungal_kb';
    var MOD_PIERCE     = 'fib_global_fungal_pierce';
    var MOD_SHRED      = 'fib_global_fungal_shred';
    var MOD_CRIT       = 'fib_global_fungal_crit';
    var MOD_LIFESTEAL  = 'fib_global_fungal_lifesteal';
    var MOD_DMG_SCALE  = 'fib_global_fungal_dmg_scale';
    var MOD_SIZE_SCALE = 'fib_global_fungal_size_scale';

    var SCALED_TAG = 'fib_dyn_scaled';

    var ENTITY_MATRIARCH = 'spore:matriarch';
    var ENTITY_PROTO     = 'spore:proto';

    var DIM_SHALLOW = 'fib_dimensions:flesh_wasteland_shallow';
    var DIM_DEEP    = 'fib_dimensions:flesh_wasteland_deep';
    var DIM_END_THR = 'fib_dimensions:end_threshold';

    var FROST_RES_DURATION = 72000; // 60 分钟（游荡感染体跨雪地扩张用）

    function lerp(a, b, t) {
        var clamped = Math.max(0, Math.min(1, t));
        return a + (b - a) * clamped;
    }

    function round2(v) {
        return Math.round(v * 100) / 100;
    }

    /**
     * 按主世界感染评估总分计算全局动态倍率（与 adventure_zone_tracker.js 阶段阈值严格对齐）
     * Stage 0 (< 150)     : 无加成
     * Stage 1 (150~899)   : HP +5~12%, ATK +4~10%, 破甲 +1~2, Boss体型 1.25~1.60x
     * Stage 2 (900~2399)  : HP +12~24%, ATK +10~18%, 破甲 +2~4, 碎甲 +6~12%, 暴击 +5~10%, 冻伤抗性 I, Boss体型 1.60~2.10x
     * Stage 3 (2400~5499) : HP +24~36%, ATK +18~26%, 破甲 +4~6, 碎甲 +12~22%, 暴击 +10~18%, 吸血 +4~8%, 抗击退 +0.10, 冻伤抗性 II, Boss体型 2.10~2.65x
     * Stage 4+ (5500~8500): HP +36~48%, ATK +26~34%, 最终增伤 +6~12%, 破甲 +6~8, 碎甲 +22~30%, 暴击 +18~25%, 吸血 +8~14%, 抗击退 +0.20, 冻伤抗性 III, Boss体型 2.65~3.00x(硬上限)
     */
    function computeScalingForScore(totalScore) {
        var s = Math.max(0, Number(totalScore) || 0);
        if (s < 150) {
            return {
                stage: 0, hp: 0, atk: 0, dmgScale: 0,
                armorPierce: 0, armorShred: 0, critChance: 0, lifeSteal: 0, kb: 0,
                frostResistAmp: -1, bossSizeAdd: 0
            };
        }
        if (s < 900) {
            var t1 = (s - 150) / 750.0;
            return {
                stage: 1,
                hp:             round2(lerp(0.05, 0.12, t1)),
                atk:            round2(lerp(0.04, 0.10, t1)),
                dmgScale:       0,
                armorPierce:    round2(lerp(1.0, 2.0, t1)),
                armorShred:     0,
                critChance:     0,
                lifeSteal:      0,
                kb:             0,
                frostResistAmp: -1,
                bossSizeAdd:    round2(lerp(0.25, 0.60, t1))
            };
        }
        if (s < 2400) {
            var t2 = (s - 900) / 1500.0;
            return {
                stage: 2,
                hp:             round2(lerp(0.12, 0.24, t2)),
                atk:            round2(lerp(0.10, 0.18, t2)),
                dmgScale:       0,
                armorPierce:    round2(lerp(2.0, 4.0, t2)),
                armorShred:     round2(lerp(0.06, 0.12, t2)),
                critChance:     round2(lerp(0.05, 0.10, t2)),
                lifeSteal:      0,
                kb:             0,
                frostResistAmp: 0, // 冻伤抗性 I
                bossSizeAdd:    round2(lerp(0.60, 1.10, t2))
            };
        }
        if (s < 5500) {
            var t3 = (s - 2400) / 3100.0;
            return {
                stage: 3,
                hp:             round2(lerp(0.24, 0.36, t3)),
                atk:            round2(lerp(0.18, 0.26, t3)),
                dmgScale:       0,
                armorPierce:    round2(lerp(4.0, 6.0, t3)),
                armorShred:     round2(lerp(0.12, 0.22, t3)),
                critChance:     round2(lerp(0.10, 0.18, t3)),
                lifeSteal:      round2(lerp(0.04, 0.08, t3)),
                kb:             0.10,
                frostResistAmp: 1, // 冻伤抗性 II
                bossSizeAdd:    round2(lerp(1.10, 1.65, t3))
            };
        }
        var t4 = Math.min(1.0, (s - 5500) / 3000.0);
        return {
            stage: 4,
            hp:             round2(lerp(0.36, 0.48, t4)),
            atk:            round2(lerp(0.26, 0.34, t4)),
            dmgScale:       round2(lerp(0.06, 0.12, t4)),
            armorPierce:    round2(lerp(6.0, 8.0, t4)),
            armorShred:     round2(lerp(0.22, 0.30, t4)),
            critChance:     round2(lerp(0.18, 0.25, t4)),
            lifeSteal:      round2(lerp(0.08, 0.14, t4)),
            kb:             0.20,
            frostResistAmp: 2, // 冻伤抗性 III
            bossSizeAdd:    Math.min(2.0, round2(lerp(1.65, 2.00, t4))) // 基准 1.0 + 2.0 = 3.0x 硬上限
        };
    }

    function getGlobalScaling(dimId) {
        var summary = global.adventureZoneSummary || { totalScore: 0, stage: 0, count: 0 };
        var effectiveScore = Number(summary.totalScore) || 0;

        if (dimId === DIM_END_THR) {
            return computeScalingForScore(0);
        }
        if (dimId === DIM_SHALLOW) {
            effectiveScore = Math.min(effectiveScore, 899);
        } else if (dimId === DIM_DEEP) {
            effectiveScore = Math.max(effectiveScore, 1400);
        }
        return computeScalingForScore(effectiveScore);
    }

    global.getFungalGlobalScaling = function(dimId) {
        return getGlobalScaling(dimId || 'minecraft:overworld');
    };

    function isFungalMob(entity) {
        if (!entity || !entity.isLiving() || entity.isPlayer()) return false;
        var typeId = String(entity.type || '');
        return typeId.startsWith('spore:') || typeId.startsWith('fib_heresy:');
    }

    function applyMod(entity, attrKey, modName, value, op) {
        if (!value || value <= 0) return;
        try {
            entity.modifyAttribute(attrKey, modName, value, op);
        } catch (e) {
            // 忽略不支持某属性的特殊实体（如无攻击属性的母巢肿瘤）
        }
    }

    EntityEvents.spawned(function(event) {
        var entity = event.entity;
        var level = event.level;
        if (!level || level.isClientSide()) return;
        if (!isFungalMob(entity)) return;

        // 已缩放过的实体（区块重载）跳过，避免重复回满血或叠加体型
        if (entity.tags && entity.tags.contains(SCALED_TAG)) return;

        var dimId = String(level.getDimension());
        var sc = getGlobalScaling(dimId);
        if (sc.stage <= 0) return;

        var typeId = String(entity.type || '');
        var isMatriarch = (typeId === ENTITY_MATRIARCH);
        var isProto = (typeId === ENTITY_PROTO);

        if (isMatriarch) {
            // 母皇（方案 B）：零血量膨胀、零回血/吸血、不刷药水，仅半幅攻防/破甲 + 体型缩放（上限 3.0x）
            applyMod(entity, ATTR_ATK,        MOD_ATK,        round2(sc.atk * 0.5),         'multiply_base');
            applyMod(entity, ATTR_PIERCE,     MOD_PIERCE,     round2(sc.armorPierce * 0.5), 'addition');
            applyMod(entity, ATTR_SHRED,      MOD_SHRED,      round2(sc.armorShred * 0.5),  'addition');
            applyMod(entity, ATTR_CRIT,       MOD_CRIT,       round2(sc.critChance * 0.5),  'addition');
            applyMod(entity, ATTR_DMG_SCALE,  MOD_DMG_SCALE,  round2(sc.dmgScale * 0.5),    'multiply_total');
            applyMod(entity, ATTR_SIZE_SCALE, MOD_SIZE_SCALE, sc.bossSizeAdd,               'addition');
            entity.tags.add(SCALED_TAG);
            return;
        }

        var prevMax = entity.getMaxHealth();
        var prevHp = entity.getHealth();
        var wasFull = prevMax > 0 && prevHp >= prevMax - 0.5;

        applyMod(entity, ATTR_HP,        MOD_HP,        sc.hp,          'multiply_base');
        applyMod(entity, ATTR_ATK,       MOD_ATK,       sc.atk,         'multiply_base');
        applyMod(entity, ATTR_DMG_SCALE, MOD_DMG_SCALE, sc.dmgScale,    'multiply_total');
        applyMod(entity, ATTR_PIERCE,    MOD_PIERCE,    sc.armorPierce, 'addition');
        applyMod(entity, ATTR_SHRED,     MOD_SHRED,     sc.armorShred,  'addition');
        applyMod(entity, ATTR_CRIT,      MOD_CRIT,      sc.critChance,  'addition');
        applyMod(entity, ATTR_LIFESTEAL, MOD_LIFESTEAL, sc.lifeSteal,   'addition');
        applyMod(entity, ATTR_KB,        MOD_KB,        sc.kb,          'addition');

        // 雏生心智同步享受阶段体型缩放（上限 3.0x）
        if (isProto) {
            applyMod(entity, ATTR_SIZE_SCALE, MOD_SIZE_SCALE, sc.bossSizeAdd, 'addition');
        }

        // Stage 2+ 赋予全局冻伤抗性，使游荡感染体逐步突破雪地/极寒防线
        if (sc.frostResistAmp >= 0 && entity.potionEffects) {
            try {
                entity.potionEffects.add('fib:frost_resistance', FROST_RES_DURATION, sc.frostResistAmp, true, false);
            } catch (e) {}
        }

        if (wasFull) {
            entity.setHealth(entity.getMaxHealth());
        }
        entity.tags.add(SCALED_TAG);
    });

    // OP 调试指令：/fungalscaling 查看当前全局感染生物动态强度
    ServerEvents.commandRegistry(function(event) {
        var Commands = event.commands;
        var Component = Java.loadClass('net.minecraft.network.chat.Component');

        event.register(
            Commands.literal('fungalscaling')
                .requires(function(src) { return src.hasPermission(2); })
                .executes(function(ctx) {
                    var summary = global.adventureZoneSummary || { count: 0, totalScore: 0, stage: 0 };
                    var sc = getGlobalScaling('minecraft:overworld');
                    var frostText = sc.frostResistAmp >= 0 ? ('冻抗 ' + (sc.frostResistAmp + 1) + '级') : '无冻抗';
                    var sizeText = (1 + sc.bossSizeAdd).toFixed(2) + 'x';
                    var msg = '§c[菌群动态强度] §f主世界评估分=' + (summary.totalScore || 0)
                        + ' (感染区 ' + (summary.count || 0) + ' 个 · Stage ' + sc.stage + ')'
                        + ' §7| §e生命 +' + Math.round(sc.hp * 100) + '%'
                        + ' · 攻击 +' + Math.round(sc.atk * 100) + '%'
                        + (sc.dmgScale > 0 ? (' · 终伤 +' + Math.round(sc.dmgScale * 100) + '%') : '')
                        + ' · 破甲 +' + sc.armorPierce
                        + ' · 碎甲 +' + Math.round(sc.armorShred * 100) + '%'
                        + ' · 暴击 +' + Math.round(sc.critChance * 100) + '%'
                        + ' · 吸血 +' + Math.round(sc.lifeSteal * 100) + '%'
                        + ' · ' + frostText
                        + ' · 心智/母皇体型 ' + sizeText;
                    ctx.source.sendSuccess(Component.literal(msg), false);
                    return 1;
                })
        );
    });
})();
