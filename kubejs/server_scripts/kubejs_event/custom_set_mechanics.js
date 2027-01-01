// ============================================================================
// FIB 终局套装自定义战斗机制引擎（VSE TagEffectEntry × KubeJS）
// 路径：kubejs/server_scripts/kubejs_event/custom_set_mechanics.js
//
// 驱动 7 套高阶诡厄遗物 / 诡厄启示录套装（仅在玩家携带对应 VSE 标签时触发）：
//   1. fib_set_holy_sanctuary     — 无瑕圣装：4s 净化场 + 击杀护盾
//   2. fib_set_nihil_annihilate   — 虚无武装：4击(5件3击)虚无坍缩 + 5件低血处决
//   3. fib_set_unholy_pact        — 不洁礼服：受击血契反噬 + 6s 血怒爆裂
//   4. fib_set_spider_neural      — 神经蚀刻者：蚀刻印记 + 死亡神经连锁爆裂传染
//   5. fib_set_spectre_phase      — 渊魄法师：受击灵界脉冲震退 + 4s 灵界加速
//   6. fib_set_apollyon_lord      — 猩红教主：对燃烧目标+30%伤 + 45% 狱火蔓延溅射
//   7. fib_set_apocalyptium_god   — 神灵金套：猩红神域 + 低血寂灭神威 + 5件寂灭血星裁决
// ============================================================================
(function () {
    var AABB = Java.loadClass('net.minecraft.world.phys.AABB');
    var Enemy = Java.loadClass('net.minecraft.world.entity.monster.Enemy');
    var Attributes = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes');
    var MobEffects = Java.loadClass('net.minecraft.world.effect.MobEffects');
    var MobEffectInstance = Java.loadClass('net.minecraft.world.effect.MobEffectInstance');
    var BuiltInRegistries = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries');
    var ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation');
    var AttributeModifier = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier');
    var UUID = Java.loadClass('java.util.UUID');

    var SPORE_NEGATIVES = [
        'spore:mycelium_ef', 'spore:corrosion', 'spore:biled', 'spore:madness',
        'spore:uneasy', 'spore:stunt', 'spore:marker', 'spore:starvation',
        'spore:frostbite', 'spore:ignitable', 'fib_heresy:disorientation'
    ];

    // 防止范围反伤/连锁爆裂递归触发自身导致死循环
    var inCustomDamage = false;

    // 渊魄灵界加速临时属性 UUID
    var SPECTRE_CRIT_UUID   = UUID.fromString('e110a001-7c2d-4c88-9001-000000000001');
    var SPECTRE_PIERCE_UUID = UUID.fromString('e110a001-7c2d-4c88-9001-000000000002');
    var spectreBoostEnd = {}; // playerUuid -> serverTick

    function getEffect(id) {
        try {
            return BuiltInRegistries.MOB_EFFECT.get(new ResourceLocation(id));
        } catch (e) {
            return null;
        }
    }

    function applyEffect(entity, effectId, durationTicks, amplifier) {
        if (!entity || !entity.isAlive()) return;
        var ef = getEffect(effectId);
        if (ef) {
            entity.addEffect(new MobEffectInstance(ef, durationTicks, amplifier, false, true, true));
        }
    }

    function getPlayerAtk(player) {
        try {
            var inst = player.getAttribute(Attributes.ATTACK_DAMAGE);
            if (inst) return Math.max(8.0, Number(inst.getValue()));
        } catch (e) {}
        return 12.0;
    }

    function isHostile(entity, owner) {
        if (!entity || !entity.isAlive() || entity === owner) return false;
        if (entity.isPlayer()) return false;
        var et = String(entity.type);
        if (et.indexOf('spore:') === 0) return true;
        return entity instanceof Enemy;
    }

    function safeMagicDamage(target, attacker, amount) {
        if (!target || !target.isAlive() || amount <= 0) return;
        inCustomDamage = true;
        try {
            var src = attacker ? target.damageSources().indirectMagic(attacker, attacker) : target.damageSources().magic();
            target.hurt(src, amount);
        } catch (e) {
            try {
                target.attack(amount);
            } catch (e2) {}
        } finally {
            inCustomDamage = false;
        }
    }

    function spawnParticles(level, particleId, x, y, z, dx, dy, dz, speed, count) {
        try {
            var dim = String(level.dimension);
            level.server.runCommandSilent(
                'execute in ' + dim + ' run particle ' + particleId + ' ' +
                x.toFixed(2) + ' ' + y.toFixed(2) + ' ' + z.toFixed(2) + ' ' +
                dx + ' ' + dy + ' ' + dz + ' ' + speed + ' ' + count
            );
        } catch (e) {}
    }

    function playSound(level, soundId, x, y, z, vol, pitch) {
        try {
            var dim = String(level.dimension);
            level.server.runCommandSilent(
                'execute in ' + dim + ' run playsound ' + soundId + ' players @a ' +
                x.toFixed(1) + ' ' + y.toFixed(1) + ' ' + z.toFixed(1) + ' ' + vol + ' ' + pitch
            );
        } catch (e) {}
    }

    function getNearbyEntities(level, x, y, z, radius) {
        var box = new AABB(x - radius, y - radius, z - radius, x + radius, y + radius, z + radius);
        return level.getEntitiesWithin(box);
    }

    function setSpectreTempAttrs(player, active) {
        try {
            var critAttr = BuiltInRegistries.ATTRIBUTE.get(new ResourceLocation('attributeslib', 'crit_chance'));
            var pierceAttr = BuiltInRegistries.ATTRIBUTE.get(new ResourceLocation('attributeslib', 'armor_pierce'));
            if (critAttr) {
                var ci = player.getAttribute(critAttr);
                if (ci) {
                    ci.removeModifier(SPECTRE_CRIT_UUID);
                    if (active) ci.addTransientModifier(new AttributeModifier(SPECTRE_CRIT_UUID, 'fib_spectre_crit', 0.40, AttributeModifier.Operation.ADDITION));
                }
            }
            if (pierceAttr) {
                var pi = player.getAttribute(pierceAttr);
                if (pi) {
                    pi.removeModifier(SPECTRE_PIERCE_UUID);
                    if (active) pi.addTransientModifier(new AttributeModifier(SPECTRE_PIERCE_UUID, 'fib_spectre_pierce', 20.0, AttributeModifier.Operation.ADDITION));
                }
            }
        } catch (e) {}
    }

    // ==================== 周期光环：无瑕净化场 (4s) + 猩红神域 (5s) + 渊魄加速过期清理 ====================
    ServerEvents.tick(function (event) {
        var server = event.server;
        var now = server.getTickCount();
        var players = server.players;

        // 每 0.5 秒检查渊魄临时加成到期
        if (now % 10 === 0) {
            for (var p0 = 0; p0 < players.size(); p0++) {
                var pl0 = players.get(p0);
                if (!pl0 || pl0.isFake()) continue;
                var uid0 = String(pl0.stringUuid);
                if (spectreBoostEnd[uid0] && now >= spectreBoostEnd[uid0]) {
                    delete spectreBoostEnd[uid0];
                    setSpectreTempAttrs(pl0, false);
                }
            }
        }

        // 每 4 秒：无瑕圣装 — 圣洁净化场
        if (now % 80 === 0) {
            for (var i = 0; i < players.size(); i++) {
                var p = players.get(i);
                if (!p || p.isFake() || !p.isAlive()) continue;
                if (!p.tags.contains('fib_set_holy_sanctuary')) continue;

                var level = p.level;
                var atk = getPlayerAtk(p);
                var nearby = getNearbyEntities(level, p.x, p.y, p.z, 8.0);
                var hitAny = false;
                for (var j = 0; j < nearby.size(); j++) {
                    var e = nearby.get(j);
                    if (!e || !e.isAlive()) continue;
                    if (e.isPlayer()) {
                        for (var k = 0; k < SPORE_NEGATIVES.length; k++) {
                            var ef = getEffect(SPORE_NEGATIVES[k]);
                            if (ef && e.hasEffect(ef)) e.removeEffect(ef);
                        }
                    } else if (String(e.type).indexOf('spore:') === 0 && e.isLiving()) {
                        var burnDmg = Math.min(250.0, Math.max(atk * 1.2, Number(e.maxHealth) * 0.06));
                        e.setSecondsOnFire(4);
                        safeMagicDamage(e, p, burnDmg);
                        hitAny = true;
                    }
                }
                if (hitAny) {
                    spawnParticles(level, 'minecraft:end_rod', p.x, p.y + 1.0, p.z, 3.0, 0.8, 3.0, 0.04, 24);
                }
            }
        }

        // 每 5 秒：神灵金套 — 猩红神域（10格虚弱 II + 易伤 II）
        if (now % 100 === 0) {
            for (var m = 0; m < players.size(); m++) {
                var gp = players.get(m);
                if (!gp || gp.isFake() || !gp.isAlive()) continue;
                if (!gp.tags.contains('fib_set_apocalyptium_god')) continue;

                var gLevel = gp.level;
                var list = getNearbyEntities(gLevel, gp.x, gp.y, gp.z, 10.0);
                var affected = false;
                for (var n = 0; n < list.size(); n++) {
                    var mob = list.get(n);
                    if (!isHostile(mob, gp) || !mob.isLiving()) continue;
                    mob.addEffect(new MobEffectInstance(MobEffects.WEAKNESS, 90, 1, false, true, true));
                    applyEffect(mob, 'attributeslib:sundering', 90, 1);
                    affected = true;
                }
                if (affected) {
                    spawnParticles(gLevel, 'minecraft:crimson_spore', gp.x, gp.y + 1.0, gp.z, 4.0, 1.0, 4.0, 0.02, 28);
                }
            }
        }
    });

    // ==================== 受击 / 攻击事件核心路由 ====================
    EntityEvents.hurt(function (event) {
        if (inCustomDamage) return;
        var victim = event.entity;
        var source = event.source;
        if (!victim || !victim.level || victim.level.isClientSide()) return;
        var server = victim.level.server;
        if (!server) return;
        var now = server.getTickCount();
        var attacker = source ? source.actual : null;

        // ---------- 分支 A：玩家作为攻击者 ----------
        if (attacker && attacker.isPlayer() && !attacker.isFake() && victim !== attacker && victim.isLiving()) {
            var pTags = attacker.tags;
            var pd = attacker.persistentData;
            var atk = getPlayerAtk(attacker);
            var level = victim.level;

            // A1. 猩红教主：对燃烧目标 +30% 增伤 + 45% 狱火蔓延溅射 (CD 1.2s)
            if (pTags.contains('fib_set_apollyon_lord') && victim.isOnFire()) {
                var bonusFire = Number(event.damage) * 0.30;
                if (bonusFire > 0.5) {
                    safeMagicDamage(victim, attacker, bonusFire);
                }
                var lastSpread = pd.getLong('fib_apollyon_spread_cd');
                if (now - lastSpread >= 24 && Math.random() < 0.45) {
                    pd.putLong('fib_apollyon_spread_cd', now);
                    var around = getNearbyEntities(level, victim.x, victim.y, victim.z, 5.0);
                    var splashDmg = atk * 1.2;
                    for (var a1 = 0; a1 < around.size(); a1++) {
                        var t1 = around.get(a1);
                        if (!isHostile(t1, attacker) || !t1.isLiving() || t1 === victim) continue;
                        t1.setSecondsOnFire(6);
                        safeMagicDamage(t1, attacker, splashDmg);
                    }
                    spawnParticles(level, 'minecraft:flame', victim.x, victim.y + 1.0, victim.z, 2.2, 0.8, 2.2, 0.08, 26);
                }
            }

            // A2. 不洁礼服：消耗「血怒」触发范围暗影爆裂 + 15% 最大生命回复
            if (pTags.contains('fib_set_unholy_pact') && pd.getLong('fib_unholy_rage_until') > now) {
                pd.putLong('fib_unholy_rage_until', 0);
                var rageDmg = atk * 2.0;
                var targets = getNearbyEntities(level, victim.x, victim.y, victim.z, 5.0);
                for (var a2 = 0; a2 < targets.size(); a2++) {
                    var t2 = targets.get(a2);
                    if (!isHostile(t2, attacker) || !t2.isLiving()) continue;
                    safeMagicDamage(t2, attacker, rageDmg);
                }
                attacker.heal(Number(attacker.maxHealth) * 0.15);
                spawnParticles(level, 'minecraft:damage_indicator', victim.x, victim.y + 1.0, victim.z, 2.0, 0.8, 2.0, 0.1, 20);
                playSound(level, 'minecraft:entity.wither.shoot', victim.x, victim.y, victim.z, 0.8, 0.7);
            }

            // A3. 神经蚀刻者：40% 概率植入 6 秒蚀刻印记（减速 II + 易伤 II）
            if (pTags.contains('fib_set_spider_neural') && isHostile(victim, attacker)) {
                if (Math.random() < 0.40) {
                    victim.persistentData.putLong('fib_neural_mark_until', now + 120);
                    victim.persistentData.putString('fib_neural_marker', String(attacker.stringUuid));
                    victim.addEffect(new MobEffectInstance(MobEffects.MOVEMENT_SLOWDOWN, 120, 1, false, true, true));
                    applyEffect(victim, 'attributeslib:sundering', 120, 1);
                    spawnParticles(level, 'minecraft:witch', victim.x, victim.y + 1.0, victim.z, 0.5, 0.6, 0.5, 0.05, 10);
                }
            }

            // A4. 虚无武装：同目标叠层触发虚无坍缩（4击 / 5件3击）+ 5件 18% 非Boss处决
            if (pTags.contains('fib_set_nihil_annihilate') && isHostile(victim, attacker)) {
                var is5pc = pTags.contains('fib_set_nihil_exec');
                var threshold = is5pc ? 3 : 4;
                var vpd = victim.persistentData;
                var stacks = vpd.getInt('fib_nihil_stack') + 1;

                if (stacks >= threshold) {
                    vpd.putInt('fib_nihil_stack', 0);
                    var missingHp = Math.max(0.0, Number(victim.maxHealth) - Number(victim.health));
                    var nihilDmg = Math.min(500.0, atk * 2.5 + missingHp * 0.15);
                    safeMagicDamage(victim, attacker, nihilDmg);

                    var playerMissing = Math.max(0.0, Number(attacker.maxHealth) - Number(attacker.health));
                    if (playerMissing > 0) attacker.heal(playerMissing * 0.12);

                    spawnParticles(level, 'minecraft:dragon_breath', victim.x, victim.y + 1.0, victim.z, 1.2, 0.8, 1.2, 0.08, 28);
                    playSound(level, 'minecraft:entity.enderman.scream', victim.x, victim.y, victim.z, 0.6, 0.55);
                } else {
                    vpd.putInt('fib_nihil_stack', stacks);
                }

                // 5件低血处决（非 Boss：最大生命 < 600 且当前血量 < 18%）
                if (is5pc && victim.isAlive() && Number(victim.maxHealth) < 600.0) {
                    if (Number(victim.health) / Number(victim.maxHealth) <= 0.18) {
                        safeMagicDamage(victim, attacker, Number(victim.health) + 50.0);
                        spawnParticles(level, 'minecraft:portal', victim.x, victim.y + 1.0, victim.z, 0.8, 1.0, 0.8, 0.3, 25);
                    }
                }
            }

            // A5. 神灵金 5 件：每第 5 击引爆「寂灭血星裁决」（猩红+金光，绝不打雷）
            if (pTags.contains('fib_set_apocalyptium_judge') && isHostile(victim, attacker)) {
                var hits = pd.getInt('fib_god_hit_count') + 1;
                if (hits >= 5) {
                    pd.putInt('fib_god_hit_count', 0);
                    var judgeDmg = Math.min(650.0, atk * 3.5 + Number(victim.health) * 0.15);
                    var blastList = getNearbyEntities(level, victim.x, victim.y, victim.z, 5.0);
                    for (var a5 = 0; a5 < blastList.size(); a5++) {
                        var t5 = blastList.get(a5);
                        if (!isHostile(t5, attacker) || !t5.isLiving()) continue;
                        safeMagicDamage(t5, attacker, judgeDmg);
                        applyEffect(t5, 'attributeslib:grievous', 120, 2);
                        applyEffect(t5, 'attributeslib:sundering', 120, 1);
                    }
                    spawnParticles(level, 'minecraft:soul_fire_flame', victim.x, victim.y + 1.0, victim.z, 2.2, 1.2, 2.2, 0.12, 36);
                    spawnParticles(level, 'minecraft:end_rod', victim.x, victim.y + 1.2, victim.z, 1.8, 1.0, 1.8, 0.10, 24);
                    spawnParticles(level, 'minecraft:crimson_spore', victim.x, victim.y + 1.0, victim.z, 2.5, 1.0, 2.5, 0.06, 40);
                    playSound(level, 'minecraft:block.bell.resonate', victim.x, victim.y, victim.z, 1.3, 0.65);
                } else {
                    pd.putInt('fib_god_hit_count', hits);
                }
            }
        }

        // ---------- 分支 B：玩家作为受击者 ----------
        if (victim.isPlayer() && !victim.isFake() && victim.isAlive()) {
            var vTags = victim.tags;
            var vpd = victim.persistentData;
            var vLevel = victim.level;
            var vAtk = getPlayerAtk(victim);

            // B1. 不洁礼服：受击 60% 血债反伤 6 格敌群 + 赋予 6 秒「血怒」
            if (vTags.contains('fib_set_unholy_pact') && Number(event.damage) >= 1.0) {
                var lastPact = vpd.getLong('fib_unholy_pact_cd');
                if (now - lastPact >= 20) {
                    vpd.putLong('fib_unholy_pact_cd', now);
                    vpd.putLong('fib_unholy_rage_until', now + 120);
                    var refl = Math.max(vAtk * 1.5, Number(event.damage) * 0.60);
                    var foes = getNearbyEntities(vLevel, victim.x, victim.y, victim.z, 6.0);
                    for (var b1 = 0; b1 < foes.size(); b1++) {
                        var f1 = foes.get(b1);
                        if (!isHostile(f1, victim) || !f1.isLiving()) continue;
                        safeMagicDamage(f1, victim, refl);
                    }
                    spawnParticles(vLevel, 'minecraft:crimson_spore', victim.x, victim.y + 1.0, victim.z, 2.5, 0.8, 2.5, 0.08, 24);
                }
            }

            // B2. 渊魄法师：受击触发 5 秒 CD 灵界脉冲（震退 6 格 + 清控 + 4 秒灵界加速）
            if (vTags.contains('fib_set_spectre_phase') && Number(event.damage) >= 0.5) {
                var lastPulse = vpd.getLong('fib_spectre_pulse_cd');
                if (now - lastPulse >= 100) {
                    vpd.putLong('fib_spectre_pulse_cd', now);
                    var stuntEf = getEffect('spore:stunt');
                    if (stuntEf && victim.hasEffect(stuntEf)) victim.removeEffect(stuntEf);
                    if (victim.hasEffect(MobEffects.MOVEMENT_SLOWDOWN)) victim.removeEffect(MobEffects.MOVEMENT_SLOWDOWN);
                    victim.addEffect(new MobEffectInstance(MobEffects.MOVEMENT_SPEED, 80, 1, false, true, true));

                    setSpectreTempAttrs(victim, true);
                    spectreBoostEnd[String(victim.stringUuid)] = now + 80;

                    var closeMobs = getNearbyEntities(vLevel, victim.x, victim.y, victim.z, 6.0);
                    for (var b2 = 0; b2 < closeMobs.size(); b2++) {
                        var f2 = closeMobs.get(b2);
                        if (!isHostile(f2, victim)) continue;
                        var dx2 = f2.x - victim.x;
                        var dz2 = f2.z - victim.z;
                        var dist2 = Math.max(0.5, Math.sqrt(dx2 * dx2 + dz2 * dz2));
                        f2.setDeltaMovement((dx2 / dist2) * 1.4, 0.45, (dz2 / dist2) * 1.4);
                        f2.hurtMarked = true;
                    }
                    spawnParticles(vLevel, 'minecraft:soul_fire_flame', victim.x, victim.y + 1.0, victim.z, 2.5, 0.6, 2.5, 0.12, 30);
                    playSound(vLevel, 'minecraft:entity.illusioner.mirror_move', victim.x, victim.y, victim.z, 1.0, 1.1);
                }
            }

            // B3. 神灵金 4 件：血量跌破 35% 爆发「寂灭神威」（CD 45s，绝不打雷）
            if (vTags.contains('fib_set_apocalyptium_god')) {
                var afterHp = Number(victim.health) - Number(event.damage);
                var maxHp = Number(victim.maxHealth);
                var lastGodSave = vpd.getLong('fib_god_save_cd');
                if (afterHp > 0 && (afterHp / maxHp) <= 0.35 && (now - lastGodSave) >= 900) {
                    vpd.putLong('fib_god_save_cd', now);
                    victim.heal(maxHp * 0.40);
                    victim.setAbsorptionAmount(Math.max(Number(victim.getAbsorptionAmount()), 20.0));

                    var shockDmg = vAtk * 3.0;
                    var ring = getNearbyEntities(vLevel, victim.x, victim.y, victim.z, 8.0);
                    for (var b3 = 0; b3 < ring.size(); b3++) {
                        var f3 = ring.get(b3);
                        if (!isHostile(f3, victim)) continue;
                        var dx3 = f3.x - victim.x;
                        var dz3 = f3.z - victim.z;
                        var dist3 = Math.max(0.5, Math.sqrt(dx3 * dx3 + dz3 * dz3));
                        f3.setDeltaMovement((dx3 / dist3) * 1.8, 0.55, (dz3 / dist3) * 1.8);
                        f3.hurtMarked = true;
                        if (f3.isLiving()) safeMagicDamage(f3, victim, shockDmg);
                    }
                    spawnParticles(vLevel, 'minecraft:crimson_spore', victim.x, victim.y + 1.0, victim.z, 4.0, 1.2, 4.0, 0.12, 60);
                    spawnParticles(vLevel, 'minecraft:end_rod', victim.x, victim.y + 1.2, victim.z, 3.0, 1.0, 3.0, 0.14, 36);
                    playSound(vLevel, 'minecraft:entity.wither.spawn', victim.x, victim.y, victim.z, 1.0, 0.75);
                    victim.setStatusMessage(Text.of('§6§l[寂灭神威] §c猩红神域爆发，驱散周围敌群！'));
                }
            }
        }
    });

    // ==================== 击杀事件：无瑕圣盾 + 神经蚀刻者连锁爆裂 ====================
    EntityEvents.death(function (event) {
        if (inCustomDamage) return;
        var dead = event.entity;
        if (!dead || !dead.level || dead.level.isClientSide() || dead.isPlayer()) return;
        var server = dead.level.server;
        if (!server) return;
        var now = server.getTickCount();
        var killer = event.source ? event.source.actual : null;

        // 1. 无瑕圣装：击杀孢子或亡灵恢复 6 点吸收护盾（上限 24）
        if (killer && killer.isPlayer() && !killer.isFake() && killer.tags.contains('fib_set_holy_sanctuary')) {
            var deadType = String(dead.type);
            var isTarget = (deadType.indexOf('spore:') === 0) || (dead.isLiving() && dead.isInvertedHealAndHarm());
            if (isTarget) {
                var curAbs = Number(killer.getAbsorptionAmount());
                if (curAbs < 24.0) {
                    killer.setAbsorptionAmount(Math.min(24.0, curAbs + 6.0));
                }
            }
        }

        // 2. 神经蚀刻者：带蚀刻印记的目标死亡 -> 6 格神经连锁爆裂并传染印记
        var dpd = dead.persistentData;
        if (dpd.getLong('fib_neural_mark_until') > now) {
            dpd.putLong('fib_neural_mark_until', 0);
            var markerUuid = String(dpd.getString('fib_neural_marker'));
            var owner = markerUuid ? server.getPlayer(markerUuid) : (killer && killer.isPlayer() ? killer : null);
            if (owner && owner.isAlive() && owner.tags.contains('fib_set_spider_neural')) {
                var level = dead.level;
                var atk = getPlayerAtk(owner);
                var burstDmg = Math.min(400.0, Math.max(atk * 2.2, Number(dead.maxHealth) * 0.25));
                var splash = getNearbyEntities(level, dead.x, dead.y, dead.z, 6.0);
                for (var i = 0; i < splash.size(); i++) {
                    var t = splash.get(i);
                    if (!isHostile(t, owner) || !t.isLiving() || t === dead) continue;
                    // 传染蚀刻印记
                    t.persistentData.putLong('fib_neural_mark_until', now + 120);
                    t.persistentData.putString('fib_neural_marker', String(owner.stringUuid));
                    t.addEffect(new MobEffectInstance(MobEffects.MOVEMENT_SLOWDOWN, 120, 1, false, true, true));
                    applyEffect(t, 'attributeslib:sundering', 120, 1);
                    safeMagicDamage(t, owner, burstDmg);
                }
                spawnParticles(level, 'minecraft:witch', dead.x, dead.y + 1.0, dead.z, 2.5, 1.0, 2.5, 0.15, 36);
                playSound(level, 'minecraft:entity.evoker.cast_spell', dead.x, dead.y, dead.z, 0.9, 1.25);
            }
        }
    });
})();
