ItemEvents.rightClicked(event => {
	const { player, item, hand } = event
	const handler = itemRightHandlers[item.id]

    if (!handler) return
	handler(event)
	
	if (hand == 'main_hand') player.swing()
})

const itemRightHandlers = {
	// 注：goety:undeath_potion 与 fib:fungified_potion 已完全迁入 FIB_MOD（FungifiedEvents）
	// 传送用
    'fib:frozen_key': function(event) {
        const { player } = event
        const targetDim = 'fib_dimensions:frozen_land_dimension'
        if (player.level.dimension == targetDim) return
        player.teleportTo(targetDim, player.x, player.y, player.z, 0, 0)
    },
	 'fib:overworld_key': function(event) {
        const { player } = event
        const targetDim = 'minecraft:overworld'
        if (player.level.dimension == targetDim) return
        player.teleportTo(targetDim, player.x, player.y, player.z, 0, 0)
    },
	'fib:the_end_key': function(event) {
        const { player } = event
        const targetDim = 'minecraft:the_end'
        if (player.level.dimension == targetDim) return
        player.teleportTo(targetDim, player.x, player.y, player.z, 0, 0)
    },
	 'fib:the_nether_key': function(event) {
        const { player } = event
        const targetDim = 'minecraft:the_nether'
        if (player.level.dimension == targetDim) return
        player.teleportTo(targetDim, player.x, player.y, player.z, 0, 0)
    },
	'fib:flesh_key': function(event) {
        const { player } = event
        const targetDim = 'fib_dimensions:flesh_wasteland_deep'
        if (player.level.dimension == targetDim) return
        player.teleportTo(targetDim, player.x, Math.max(player.y, 72), player.z, 0, 0)
    },
	// 法棍大王
	'fib:baguette_king': function(event) {
		const { player, item } = event
		// 60秒冷却判定
		if (player.getCooldowns().isOnCooldown(item.getItem())) {
			player.setStatusMessage(Text.translate('item.fib.baguette_king.tip.cooldown'))
			event.cancel()
			return
		}
		// 剩余耐久不足100无法食用
		if (item.getMaxDamage() - item.getDamageValue() < 100) {
			player.setStatusMessage(Text.translate('item.fib.baguette_king.tip.no_durability'))
			event.cancel()
			return
		}
	}
}

// 法棍大王:食用动画结束后结算
ItemEvents.foodEaten(event => {
	const { player, item } = event
	if (item.id != 'fib:baguette_king') return

	if (!player.isCreative()) item.grow(1)
	player.attack(2)
	player.potionEffects.add('minecraft:saturation', 400, 0)
	player.potionEffects.add('goety:shielding', 400, 4)
	item.hurt(100, player.level.random, player)
	player.getCooldowns().addCooldown(item.getItem(), 1200)
})
