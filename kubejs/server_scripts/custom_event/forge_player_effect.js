// ====================================================
// MobEffectEvent$Applicable 处理（仅保留冰冻抗性免疫）
// 注：真菌化效果免疫已完全迁入 FIB_MOD（FungifiedEvents#onEffectApplicable）
// ====================================================

global.ForgePlayerEffectApplicableEvent = event => {
    handleFrostResistanceImmunity(event)
}

function handleFrostResistanceImmunity(event) {
    const entity = event.entity
    if (!entity) return

    const effectInstance = event.getEffectInstance()
    if (!effectInstance) return

    const effectId = effectInstance.getEffect().getDescriptionId()
    const frostResistance = entity.getEffect('fib:frost_resistance')
    if (!frostResistance) return

    if (effectId === 'effect.spore.starvation') {
        event.setResult('DENY')
        return
    }

    if (effectId === 'effect.spore.frostbite' && frostResistance.getAmplifier() >= effectInstance.getAmplifier()) {
        event.setResult('DENY')
    }
}
