// 对接 Diet 模组动态上限（同时兼容定制版 setMaxValue 与原版 2.1.1 jar）
// - 巫妖（goety:lichdom == 1）：上限锁定 50% (0.5)
// - 普通玩家：100% (1.0)
// - 预留真菌化突破上限接口（例如 200% = 2.0，需配合定制版 Diet jar）
const $DietCapability = Java.loadClass('com.illusivesoulworks.diet.common.capability.DietCapability')
let $LichdomHelper = null
try {
	$LichdomHelper = Java.loadClass('com.Polarice3.Goety.utils.LichdomHelper')
} catch (e) {
	$LichdomHelper = null
}
const DIET_GROUP_KEYS = ['filling', 'nutrition', 'delicious']

function isPlayerLich(player) {
	if ($LichdomHelper) {
		try {
			return Boolean($LichdomHelper.isLich(player))
		} catch (e) {
			// 回退到 NBT 检查
		}
	}

	let nbt = player.nbt
	if (nbt && nbt.contains && nbt.contains('ForgeCaps')) {
		let caps = nbt.getCompound('ForgeCaps')
		if (caps && caps.contains('goety:lichdom')) {
			let lich = caps.getCompound('goety:lichdom')
			if (lich && lich.getInt('lichdom') == 1) {
				return true
			}
		}
	}
	return false
}

function getExpectedDietMaxValue(player) {
	if (!player) return 1.0

	if (isPlayerLich(player)) {
		return 0.5
	}

	// 预留真菌化突破上限接口（需配合定制版 Diet jar）：
	// if (typeof getFungifiedStage === 'function') {
	//     let stage = getFungifiedStage(player)
	//     if (stage >= 5) return 2.0
	// }

	return 1.0
}

function syncPlayerDietMaxValue(player) {
	if (!player || player.isFake()) return
	let expected = getExpectedDietMaxValue(player)
	$DietCapability.get(player).ifPresent(tracker => {
		if (typeof tracker.setMaxValue === 'function') {
			if (Math.abs(tracker.getMaxValue() - expected) > 0.001) {
				tracker.setMaxValue(expected)
			}
		} else if (expected < 1.0) {
			// 原版 2.1.1 jar 兼容兜底：强制截断超过上限的分组并同步
			let changed = false
			for (let i = 0; i < DIET_GROUP_KEYS.length; i++) {
				let g = DIET_GROUP_KEYS[i]
				let cur = tracker.getValue(g)
				if (cur > expected) {
					tracker.setValue(g, expected)
					changed = true
				}
			}
			if (changed) {
				tracker.sync()
				if (typeof tracker.applyEffects === 'function') {
					tracker.applyEffects()
				}
			}
		}
	})
}

PlayerEvents.loggedIn(event => {
	syncPlayerDietMaxValue(event.player)
})

PlayerEvents.respawned(event => {
	syncPlayerDietMaxValue(event.player)
})

PlayerEvents.tick(event => {
	let player = event.player
	if (!player || player.age % 100 !== 0) return
	syncPlayerDietMaxValue(player)
})
