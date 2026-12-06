global.CuriosTickEvent = (slotContext, stack) => {
    const entity = slotContext.entity()
    if (entity.isPlayer()) {
        const handler = playerCuriosTickHandler[stack.id]
        if (handler) handler(entity, stack)
    }
}

const curiosResidentEffectDuration = 15 * 20


// 佩戴特定饰品时间隔一定Tick触发
const playerCuriosTickHandler = {
    // 狂暴血液样本: 仅保留急迫 I, 移除常驻力量防止与其它狂暴增益叠爆
    'spore:bezerk_syringe': function(player, stack) {
        addLivingEffect(player, 'minecraft:haste', 1, curiosResidentEffectDuration)
    },
    // 焦化血液样本
    'spore:charred_syringe': function(player, stack) {
        addLivingEffect(player, 'minecraft:fire_resistance', 1, curiosResidentEffectDuration)
    },
    // 渊流血液样本
    'spore:drowned_syringe': function(player, stack) {
        addLivingEffect(player, 'minecraft:night_vision', 1, curiosResidentEffectDuration)
        addLivingEffect(player, 'minecraft:water_breathing', 1, curiosResidentEffectDuration)
    }
    // 强壮血液样本(spore:reinforced_syringe)已移除每Tick刷新吸收(absorption),
    // 避免无限刷黄心及触发LSO吸收覆盖无限叠盾异常,改为纯护甲+韧性加成。
}