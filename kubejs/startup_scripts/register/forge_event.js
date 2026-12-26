// 注：LivingChangeTargetEvent / LivingHurtEvent / LivingHealEvent 原先仅用于真菌化，已完全迁入 FIB_MOD

ForgeEvents.onEvent('net.minecraftforge.event.entity.living.LivingAttackEvent', event => {
	if (event.getEntity() && !event.getEntity().getLevel().isClientSide()) {
		global.ForgeLivingAttackEvent(event)
	}
})

ForgeEvents.onEvent('net.minecraftforge.event.entity.living.MobEffectEvent$Applicable', event => {
    if (event.entity && !event.getEntity().getLevel().isClientSide()) {
        global.ForgePlayerEffectApplicableEvent(event)
    }
})

ForgeEvents.onEvent('net.minecraftforge.event.entity.EntityTravelToDimensionEvent', event => {
    if (event.getEntity() && !event.getEntity().getLevel().isClientSide() && global.ForgeEntityTravelToDimensionEvent) {
        global.ForgeEntityTravelToDimensionEvent(event)
    }
})

ForgeEvents.onEvent('top.theillusivec4.curios.api.event.CurioChangeEvent', event => {
    if (event.getEntity() && !event.getEntity().getLevel().isClientSide() && global.ForgeCurioChangeEvent) {
        global.ForgeCurioChangeEvent(event)
    }
})
