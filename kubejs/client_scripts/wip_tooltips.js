// 批量模组级 Tooltip：
// 1. 身体改造（@lsobodymod）标注 [WIP] 开发中提示
// 2. 更多原版盔甲（@morevanillaarmor）标注支持 T1/T2 改装与套装保留提示
ItemEvents.tooltip(event => {
    event.addAdvanced('@lsobodymod', (item, advanced, text) => {
        text.add(Text.of('§e[WIP] 身体改造系统开发中，机制与数值将在后续版本持续完善'))
    })

    event.addAdvanced('@morevanillaarmor', (item, advanced, text) => {
        text.add(Text.of('§a[FIB 改装] 支持工作台 T1 与机械手 T2 装备组件改装（改装后保留 2/4 件套装效果）'))
    })
})
