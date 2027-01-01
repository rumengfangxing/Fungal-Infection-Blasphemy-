// 将诡厄巫法「根源图腾 (goety:totem_of_roots)」灵魂容量上限调整为 500
// 说明：Goety 源码中无独立配置项，FullSpentTotem 构造时写死为 ITotem.MAX_SOULS / 100（当前配置下为 300），
// 但父类 TotemOfSouls.maxSouls 为 public 非 final 字段，getMaxSouls() 直接读取该字段。
(function () {
    var TARGET_MAX_SOULS = 500

    StartupEvents.postInit(function () {
        try {
            var item = null
            try {
                var ForgeRegistries = Java.loadClass('net.minecraftforge.registries.ForgeRegistries')
                var ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')
                item = ForgeRegistries.ITEMS.getValue(new ResourceLocation('goety', 'totem_of_roots'))
            } catch (e1) {}
            if (!item) {
                var stack = Item.of('goety:totem_of_roots')
                if (stack && !stack.isEmpty()) item = stack.item
            }
            if (item && typeof item.maxSouls !== 'undefined') {
                item.maxSouls = TARGET_MAX_SOULS
            }
        } catch (err) {
            console.error('[FIB] 设置根源图腾上限失败: ' + err)
        }
    })
})()
