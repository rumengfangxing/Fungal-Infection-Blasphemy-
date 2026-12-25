StartupEvents.registry('item', event => {
	// 材料
	event.create('fib:fungified_potion').rarity('epic')
	event.create('fib:thestarofliferhythm').rarity('epic')
	event.create('fib:essenceoflife').rarity('epic')
	event.create('fib:armistice').rarity('epic')
	event.create('fib:part_of_armistice')
	event.create('fib:small_pinch_of_gunpowder')
	event.create('fib:shot_pellets')
	event.create('fib:pressed_powder')
	event.create('fib:bullet_head')
    event.create('fib:primer')
    event.create('fib:high_explosive_unit')
    event.create('fib:high_explosive_casing')
    event.create('fib:high_energy_gunpowder')
    event.create('fib:gunpowder')
    event.create('fib:sniper_rifle_bullet_casing')
    event.create('fib:cooling_unit')
    event.create('fib:pressure_tank')
    event.create('fib:shotgun_shell_housing')
    event.create('fib:shotgun_paper_tube')
    event.create('fib:moist_gunpowder')
    event.create('fib:unfinished_energy_tank')
    event.create('fib:small_casing')
	event.create('fib:casing')
	event.create('fib:small_piece_of_paper')
	event.create('fib:t1_equipment_module')
	event.create('fib:t2_equipment_module')
	event.create('fib:bio_equipment_module').rarity('epic')
	event.create('fib:bio_equipment_module_0').glow(true).rarity('epic')
	event.create('fib:h_a_equipment_module').rarity('epic')
	event.create('fib:spec_equipment_module').rarity('epic')
	event.create('fib:echo_equipment_module').rarity('epic')
	event.create('fib:avi_equipment_module').rarity('epic')
	event.create('fib:uncompleted_module')
	event.create('fib:saltpeter')
	event.create('fib:putrid_substance')
	event.create('fib:unopened_cooling_unit')
	event.create('fib:filling_cooling_unit')
	event.create('fib:hex_essence').glow(true)
	event.create('fib:hex_catalyst').glow(true).rarity('epic')
	event.create('fib:napalm_lump')
	event.create('fib:c4_explosive')
	event.create('fib:injection_pen')
	event.create('fib:solar_module')
	// 自定义研究卷轴已挪到 register/scroll.js(独立自包含文件)




		
	// 食物
	event.create('fib:fib_logo').food(food => {
		food
			.hunger(6)
			.saturation(6)
			.effect('minecraft:regeneration', 600, 1, 1) // 30s
			.fastToEat()
	})
	// 浓缩生物质: 高营养压缩口粮
	// 原为 hunger 30 / saturation 128 + saturation II 30分钟, 单次进食即可
	// 永久满饱和, 严重挤压其他食物与饮食三围系统的价值, 故重平衡为
	// 中等饱食 + 短时再生, 定位为"应急补给"而非"免饥饿神器"。
	event.create('fib:concentrated_biomass').food(food => {
		food
			.hunger(12)
			.saturation(1.0)
			.effect('minecraft:regeneration', 200, 1, 1) // 10s 再生 I
			.effect('minecraft:saturation', 200, 0, 1) // 10s 饱和 I
			.fastToEat()
	})
	
	// 工具
	event.create('fib:life_active_syringe', 'sword')
		.rarity('epic')
		.maxDamage(5)
		.attackDamageBaseline(1)
	event.create('fib:time_sword', 'sword')
		.rarity('epic')
		.maxDamage(16)
		.attackDamageBaseline(6)
	// 法棍大王
	event.create('fib:baguette_king', 'sword')
		.rarity('epic')
		.glow(true)
		.maxDamage(600)
		.attackDamageBaseline(9) // 总伤害12 = 基础1 + 基线9 + 铁级2
		.speedBaseline(-2.8) // 攻速1.2 = 基础4 + (-2.8)
		.modifyAttribute('forge:entity_reach', 'Bague', 1, 'addition') // 攻击距离 3 → 4
		.food(food => {
			food
				.hunger(10) // 恢复半饱食度
				.saturation(0.5) // 恢复半饱和度
				.alwaysEdible() // 满饱食度也可食用,用于获取效果
		})


	//维度传送物品
   	event.create('fib:frozen_key').rarity('epic')
	event.create('fib:overworld_key').rarity('epic')
	event.create('fib:the_end_key').rarity('epic')
	event.create('fib:the_nether_key').rarity('epic')
	event.create('fib:flesh_key').rarity('epic')
})

