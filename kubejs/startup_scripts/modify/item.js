ItemEvents.modification(event => {
    // 一直吃
    Ingredient.all.itemIds.forEach((id) => {
        event.modify(id, (item) => {
            if (item.getFoodProperties() == null) return
            item.setFoodProperties((properties) => {
                properties.alwaysEdible()
            })
        })
    })

    // === 近战武器梯度平衡（配合 Better Combat 专属连招） ===
    // 锚定区间（含玩家基础 1 伤害 / 4.0 攻速）：
    // T1-T2 控场/功能约 20~24 DPS | T2 进阶主力约 23~29 DPS | T3 毕业重器约 36~45 DPS

    // [T1-T2 控场] 霜冻之刃：9 物理 + 3 冰伤，1.8 攻速 (~21.6 DPS，主打减速与控场窗口)
    event.modify('goety:frozen_blade', item => {
        item.setAttackDamage(8)
        item.setAttackSpeed(-2.2)
        itemWithAttributes(item, [
            [global.ATTR_FROZEN_BLADE_COLD_DAMAGE, 3]
        ])
    })

    // [T1-T2 收割] 血肉掠夺镰：14 伤，1.6 攻速 (~22.4 DPS，宽弧清杂与生物质收割)
    event.modify('biomancy:despoil_sickle', item => {
        item.setAttackDamage(13)
        item.setAttackSpeed(-2.4)
    })

    // [T2 均衡] 黑暗剑：13 伤，1.8 攻速 (~23.4 DPS，中期稳定万金油战剑)
    event.modify('goety:dark_sword', item => {
        item.setAttackDamage(12)
        item.setAttackSpeed(-2.2)
    })

    // [T2 重斧] 狂暴之斧：19 伤，1.2 攻速 (~22.8 DPS，高单发重劈与 360° 旋风清围)
    event.modify('goety:rampaging_axe', item => {
        item.setAttackDamage(18)
        item.setAttackSpeed(-2.8)
    })

    // [T2-T3 快剑] 堕落之刃：14.5 伤，2.0 攻速 (~29.0 DPS，高机动高频突袭)
    event.modify('goety:fell_blade', item => {
        item.setAttackDamage(13.5)
        item.setAttackSpeed(-2.0)
    })

    // [T3 控场重器] 永冻冰核：15 物理 + 8 冰伤，1.6 攻速 (~36.8 DPS) + 1.5 攻击距离
    event.modify('enigmaticdice:permafrost', item => {
        item.setAttackDamage(14)
        item.setAttackSpeed(-2.4)
        itemWithAttributes(item, [
            [global.ATTR_PERMAFROST_COLD_DAMAGE, 8],
            [global.ATTR_PERMAFROST_ENTITY_REACH, 1.5]
        ])
    })

    // [T3 毕业重剑] 以太阔剑：26 伤，1.7 攻速 (~44.2 DPS)
    // 修复原 +6 攻速 (=10次/秒, ~450 DPS) 数值崩坏，重塑为高单发大范围广角重剑
    event.modify('enigmaticlegacy:etherium_sword', item => {
        item.setAttackDamage(25)
        item.setAttackSpeed(-2.3)
    })
})
