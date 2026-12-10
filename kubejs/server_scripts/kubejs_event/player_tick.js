PlayerEvents.tick(event => {
    let { player } = event
    if (player.isFake()) return

    if (player.age % 20 == 0) {
        // 注：真菌化生物质消耗与饱食度锁定已完全迁入 FIB_MOD（FungifiedManager#tickServerPlayer）
	    handePlayerMainHandItem(player)
    }
})

function handePlayerMainHandItem(player) {
    const itemStack = player.getHeldItem('main_hand')
	if (!itemStack) return
    const handler = playerTickMainHandItemHandlers[itemStack.id]
    if (!handler) return
    handler(player)
}

// 根据玩家主手所持物品间隔一定Tick触发
const playerTickMainHandItemHandlers = {
    // 永冻冰核
	'enigmaticdice:permafrost': function(player) {
		addLivingEffect(player, 'goety:frosty_aura', 3, 15 * 20)
	}
}
