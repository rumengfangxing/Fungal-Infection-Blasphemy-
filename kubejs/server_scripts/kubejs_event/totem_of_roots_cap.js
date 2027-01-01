// 同步旧存档中已有「根源图腾 (goety:totem_of_roots)」的 Max Souls NBT 至 500
(function () {
    var TARGET_MAX_SOULS = 500
    var TOTEM_ID = 'goety:totem_of_roots'

    var CuriosApi = null
    try {
        CuriosApi = Java.loadClass('top.theillusivec4.curios.api.CuriosApi')
    } catch (e) {}

    function patchItemInstance() {
        try {
            var stack = Item.of(TOTEM_ID)
            if (stack && !stack.isEmpty() && stack.item && typeof stack.item.maxSouls !== 'undefined') {
                stack.item.maxSouls = TARGET_MAX_SOULS
            }
        } catch (e) {}
    }

    function upgradeStack(stack) {
        if (!stack || stack.isEmpty()) return false
        if (String(stack.id) !== TOTEM_ID) return false
        var tag = stack.getOrCreateTag()
        if (!tag.contains('Max Souls') || tag.getInt('Max Souls') < TARGET_MAX_SOULS) {
            tag.putInt('Max Souls', TARGET_MAX_SOULS)
            if (!tag.contains('Souls')) {
                tag.putInt('Souls', 0)
            }
            return true
        }
        return false
    }

    function upgradePlayerTotems(player) {
        if (!player) return
        var inv = player.inventory
        if (inv) {
            var size = inv.getContainerSize()
            for (var i = 0; i < size; i++) {
                upgradeStack(inv.getItem(i))
            }
        }
        if (CuriosApi) {
            try {
                var opt = CuriosApi.getCuriosInventory(player)
                if (opt && opt.isPresent()) {
                    var handler = opt.resolve().get()
                    var equipped = handler.getEquippedCurios()
                    var slots = equipped.getSlots()
                    for (var s = 0; s < slots; s++) {
                        upgradeStack(equipped.getStackInSlot(s))
                    }
                }
            } catch (e) {}
        }
    }

    ServerEvents.loaded(function () {
        patchItemInstance()
    })

    PlayerEvents.loggedIn(function (event) {
        patchItemInstance()
        upgradePlayerTotems(event.player)
    })

    PlayerEvents.inventoryChanged(TOTEM_ID, function (event) {
        upgradeStack(event.item)
    })
})()
