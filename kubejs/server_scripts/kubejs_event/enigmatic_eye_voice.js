// 莫测之眼（Enigmatic Eye）双语语音与中文字幕总控脚本
// 默认播放内置英文配音（kubejs/assets/fib/sounds/eye/*.ogg）+ 中文字幕（fib.eye.quote.*）
// 玩家启用可选资源包 FIB_Enigmatic_Eye_CN_Voice_1.20.1.zip 即可无缝切换为中文配音
(function () {
    var $StringArgumentType = Java.loadClass('com.mojang.brigadier.arguments.StringArgumentType')

    var EYE_ITEM_IDS = [
        'enigmaticlegacy:enigmatic_eye',
        'fib:blasphemous_eye'
    ]

    var ALL_VOICE_IDS = [
        'eye_01_bind',
        'eye_03_bleeding',
        'eye_04_temp',
        'eye_05_medkit',
        'eye_06_first_death',
        'eye_07_inf_mobs',
        'eye_08_gas_mask',
        'eye_09_day10',
        'eye_10_brass',
        'eye_11_cradle',
        'eye_12_soul_scroll',
        'eye_13_bionic',
        'eye_14_frozen_city',
        'eye_15_flesh_hijack',
        'eye_16_deep_flesh',
        'eye_17_fungified',
        'eye_18_takeover',
        'eye_19_end_threshold',
        'eye_19b_matriarch',
        'eye_20_reveal',
        'eye_21_apollyon_pre'
    ]

    // 成就 -> 语音 ID
    var ADVANCEMENT_VOICES = {
        'majruszsdifficulty:bleeding': 'eye_03_bleeding',
        'legendarysurvivaloverhaul:main/get_a_thermometer': 'eye_04_temp',
        'spore:inf_mobs': 'eye_07_inf_mobs',
        'create:brass_casing': 'eye_10_brass',
        'biomancy:biomancy/cradle': 'eye_11_cradle',
        'fib:lost_in_flesh_abyss': 'eye_15_flesh_hijack',
        'spore:matriarch': 'eye_19b_matriarch'
    }

    // 首次获得物品 -> 语音 ID
    var ITEM_VOICES = {
        'legendarysurvivaloverhaul:medkit': 'eye_05_medkit',
        'fib:soul_research_scroll': 'eye_12_soul_scroll',
        'lsobodymod:bionic_interface_node': 'eye_13_bionic',
        'fib:fungified_potion': 'eye_17_fungified',
        'fib:consciousness_takeover_scroll': 'eye_18_takeover'
    }

    // 首次进入维度 -> 语音 ID
    var DIMENSION_VOICES = {
        'fib_dimensions:frozen_land_dimension': 'eye_14_frozen_city',
        'fib_dimensions:flesh_wasteland_deep': 'eye_16_deep_flesh',
        'fib_dimensions:end_threshold': 'eye_19_end_threshold'
    }

    // 防重叠排期表（每个玩家两条语音之间至少间隔 10 秒 / 200 ticks）
    var VOICE_SPACING_TICKS = 200
    var nextSlotByPlayer = {}

    function hasPlayed(player, voiceId) {
        return player.persistentData.getBoolean('fib_eye_played_' + voiceId)
    }

    function markPlayed(player, voiceId) {
        player.persistentData.putBoolean('fib_eye_played_' + voiceId, true)
    }

    function hasEquippedEye(player) {
        if (!player || player.level.isClientSide()) return false
        var inv = getPlayerCuriosInventory(player)
        if (!inv) return false
        var it = inv.getCurios().values().iterator()
        while (it.hasNext()) {
            var stacks = it.next().getStacks()
            var size = stacks.getSlots()
            for (var i = 0; i < size; i++) {
                var s = stacks.getStackInSlot(i)
                if (s && !s.isEmpty() && EYE_ITEM_IDS.indexOf(String(s.id)) !== -1) {
                    return true
                }
            }
        }
        return false
    }

    function hasEquippedGasMask(player) {
        if (player.headArmorItem && !player.headArmorItem.isEmpty() && String(player.headArmorItem.id) === 'spore:gas_mask') {
            return true
        }
        var inv = getPlayerCuriosInventory(player)
        if (!inv) return false
        var it = inv.getCurios().values().iterator()
        while (it.hasNext()) {
            var stacks = it.next().getStacks()
            var size = stacks.getSlots()
            for (var i = 0; i < size; i++) {
                var s = stacks.getStackInSlot(i)
                if (s && !s.isEmpty() && String(s.id) === 'spore:gas_mask') {
                    return true
                }
            }
        }
        return false
    }

    function dispatchVoiceNow(player, voiceId, blasphemous) {
        if (!player || !player.server) return
        var soundId = 'fib:eye.' + voiceId
        player.server.runCommandSilent(
            'playsound ' + soundId + ' voice ' + player.username + ' ~ ~ ~ 1.0 1.0'
        )
        var prefix = (blasphemous || voiceId === 'eye_20_reveal')
            ? '§4[亵渎之瞳] §c'
            : '§5[莫测之眼] §d'
        player.tell(Text.of(prefix).append(Text.translate('fib.eye.quote.' + voiceId)))
    }

    /**
     * 播放莫测之眼语音 + 字幕
     * @param {Internal.ServerPlayer} player
     * @param {string} voiceId
     * @param {{ force?: boolean, skipEquipCheck?: boolean, delayTicks?: number, blasphemous?: boolean }} [opts]
     */
    function playEnigmaticEyeVoice(player, voiceId, opts) {
        if (!player || player.level.isClientSide() || !player.server) return false
        if (ALL_VOICE_IDS.indexOf(voiceId) === -1) return false

        var o = opts || {}
        if (!o.skipEquipCheck && !hasEquippedEye(player)) return false
        if (!o.force && hasPlayed(player, voiceId)) return false

        if (!o.force) {
            markPlayed(player, voiceId)
        }

        var now = player.server.getTickCount()
        var reqDelay = o.delayTicks ? Math.max(0, o.delayTicks) : 0
        var finalDelay = reqDelay

        if (!o.force) {
            var pKey = String(player.uuid)
            var earliest = nextSlotByPlayer[pKey] || 0
            var scheduledAt = Math.max(now + reqDelay, earliest)
            nextSlotByPlayer[pKey] = scheduledAt + VOICE_SPACING_TICKS
            finalDelay = Math.max(0, scheduledAt - now)
        }

        var isBlasphemous = Boolean(o.blasphemous)
        if (finalDelay <= 0) {
            dispatchVoiceNow(player, voiceId, isBlasphemous)
        } else {
            var targetName = player.username
            var srv = player.server
            srv.scheduleInTicks(finalDelay, function () {
                var p = srv.getPlayer(targetName)
                if (p) dispatchVoiceNow(p, voiceId, isBlasphemous)
            })
        }
        return true
    }

    global.playEnigmaticEyeVoice = playEnigmaticEyeVoice

    // 1. 成就触发（含亚波伦摊牌前判定）
    PlayerEvents.advancement(function (event) {
        var player = event.player
        if (!player || player.level.isClientSide()) return

        var advId = ''
        try {
            advId = String(event.advancement.id())
        } catch (e1) {
            try {
                advId = String(event.getAdvancement().getId())
            } catch (e2) {
                return
            }
        }

        if (advId === 'goety_revelation:kill_apollyon') {
            // 仅在尚未摊牌（eye_20_reveal 未播放）时播放摊牌前版本
            if (!hasPlayed(player, 'eye_20_reveal')) {
                playEnigmaticEyeVoice(player, 'eye_21_apollyon_pre', { delayTicks: 20 })
            }
            return
        }

        var voiceId = ADVANCEMENT_VOICES[advId]
        if (voiceId) {
            playEnigmaticEyeVoice(player, voiceId, { delayTicks: 15 })
        }
    })

    // 2. 首次获得指定物品触发
    PlayerEvents.inventoryChanged(function (event) {
        var player = event.player
        if (!player || player.level.isClientSide()) return
        var item = event.item
        if (!item || item.isEmpty()) return

        var voiceId = ITEM_VOICES[String(item.id)]
        if (voiceId) {
            playEnigmaticEyeVoice(player, voiceId, { delayTicks: 10 })
        }
    })

    // 3. 戴眼后首次死亡复活触发
    PlayerEvents.respawned(function (event) {
        var player = event.player
        if (!player || player.level.isClientSide()) return
        playEnigmaticEyeVoice(player, 'eye_06_first_death', { delayTicks: 40 })
    })

    // 4. 每秒轻量轮询：首次佩戴防毒面具 + 首次进入三个关键维度 + 兼容旧存档已戴眼但未听过 eye_01_bind
    PlayerEvents.tick(function (event) {
        var player = event.player
        if (!player || player.level.isClientSide()) return
        if (player.age % 20 !== 0) return
        if (!hasEquippedEye(player)) return

        if (!hasPlayed(player, 'eye_08_gas_mask') && hasEquippedGasMask(player)) {
            playEnigmaticEyeVoice(player, 'eye_08_gas_mask', { delayTicks: 10 })
        }

        var dimId = String(player.level.dimension)
        var dimVoice = DIMENSION_VOICES[dimId]
        if (dimVoice && !hasPlayed(player, dimVoice)) {
            playEnigmaticEyeVoice(player, dimVoice, { delayTicks: 30 })
        }
    })

    // 5. 管理员试听指令：/fib_eye_voice <voiceId>（完整重启游戏后生效）
    ServerEvents.commandRegistry(function (event) {
        event.register(
            event.commands.literal('fib_eye_voice')
                .requires(function (src) { return src.hasPermission(2) })
                .then(
                    event.commands.argument('voice_id', $StringArgumentType.word())
                        .executes(function (ctx) {
                            var player = ctx.getSource().getPlayerOrException()
                            var vid = String($StringArgumentType.getString(ctx, 'voice_id'))
                            if (ALL_VOICE_IDS.indexOf(vid) === -1) {
                                player.tell(Text.of('§c[莫测之眼] 未知语音 ID：' + vid))
                                return 0
                            }
                            playEnigmaticEyeVoice(player, vid, { force: true, skipEquipCheck: true })
                            return 1
                        })
                )
        )
    })
})()
