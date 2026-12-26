// 莫测之眼：佩戴即自动附加绑定诅咒（生存模式不可摘下，创造模式可摘下以便测试）
(function () {
    var $EnchantmentHelper = Java.loadClass('net.minecraft.world.item.enchantment.EnchantmentHelper')
    var $Enchantments = Java.loadClass('net.minecraft.world.item.enchantment.Enchantments')

    // 可扩展：后续添加异变体（如 fib:blasphemous_eye）时直接加入此列表即可
    var BOUND_EYE_IDS = [
        'enigmaticlegacy:enigmatic_eye'
    ]

    function isBoundEye(stack) {
        if (!stack || stack.isEmpty()) return false
        return BOUND_EYE_IDS.indexOf(String(stack.id)) !== -1
    }

    function applyBindingCurse(player, stack) {
        if (!isBoundEye(stack)) return false
        if ($EnchantmentHelper.hasBindingCurse(stack)) return false

        stack.enchant($Enchantments.BINDING_CURSE, 1)

        if (player && player.server) {
            player.server.runCommandSilent(
                'playsound minecraft:block.respawn_anchor.set_spawn master ' +
                player.username + ' ~ ~ ~ 0.6 0.5'
            )
            player.tell(Text.of('§5[莫测之眼] §d它已与你的魂魄紧锁……你无法再将其摘下。'))
            var pName = player.username
            var srv = player.server
            srv.scheduleInTicks(25, function () {
                var p = srv.getPlayer(pName)
                if (p && global.playEnigmaticEyeVoice) {
                    global.playEnigmaticEyeVoice(p, 'eye_01_bind')
                }
            })
        }
        return true
    }

    // 即时监听 Curios 穿戴变更（完整重启游戏后生效）
    global.ForgeCurioChangeEvent = function (event) {
        var entity = event.getEntity()
        if (!entity || !entity.isPlayer()) return

        var applied = false
        var inv = getPlayerCuriosInventory(entity)
        if (inv) {
            var slotOpt = inv.getStacksHandler(event.getIdentifier())
            if (slotOpt.isPresent()) {
                var stacks = slotOpt.get().getStacks()
                var idx = event.getSlotIndex()
                if (idx >= 0 && idx < stacks.getSlots()) {
                    var liveStack = stacks.getStackInSlot(idx)
                    if (isBoundEye(liveStack)) {
                        applyBindingCurse(entity, liveStack)
                        applied = true
                    }
                }
            }
        }

        if (!applied) {
            applyBindingCurse(entity, event.getTo())
        }
    }

    // 兜底轮询（每秒一次）：支持 /reload 立即测试，并兼容旧存档中已佩戴莫测之眼的玩家
    PlayerEvents.tick(function (event) {
        var player = event.player
        if (!player || player.level.isClientSide()) return
        if (player.age % 20 !== 0) return

        var inv = getPlayerCuriosInventory(player)
        if (!inv) return

        var handlers = inv.getCurios().values().iterator()
        while (handlers.hasNext()) {
            var handler = handlers.next()
            var stacks = handler.getStacks()
            var size = stacks.getSlots()
            for (var i = 0; i < size; i++) {
                var stack = stacks.getStackInSlot(i)
                if (isBoundEye(stack)) {
                    applyBindingCurse(player, stack)
                }
            }
        }
    })
})()
