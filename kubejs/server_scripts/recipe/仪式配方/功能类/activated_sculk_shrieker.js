// 活化幽匿尖啸体仪式配方：聚魂室 + 幽匿尖啸体 + 极寒材料 => 放置后可真正召唤监守者
ServerEvents.recipes(event => {
    event.custom({
        "type": "goety:ritual",
        "ritual_type": "goety:craft",
        "activation_item": {
            "item": "minecraft:sculk_shrieker"
        },
        "craftType": "frost",
        "research": "elemental_magic",
        "soulCost": 12,
        "duration": 30,
        "ingredients": [
            {
                "item": "goetydelight:soul_convergence_room"
            },
            {
                "item": "goety:ice_cube"
            },
            {
                "item": "minecraft:blue_ice"
            },
            {
                "item": "goety:cursed_ingot"
            }
        ],
        "result": {
            "item": "minecraft:sculk_shrieker",
            "nbt": "{BlockStateTag:{can_summon:\"true\"},fib_activated_shrieker:1b,display:{Name:'{\"text\":\"活化幽匿尖啸体\",\"color\":\"aqua\",\"italic\":false}',Lore:['{\"text\":\"§7经聚魂室与极寒仪轨重新灌注，放置后可真正唤出监守者。\",\"italic\":false}','{\"text\":\"§b于寒冰隐士遗迹中唤出监守者，可惊醒沉睡的冻原之主。\",\"italic\":false}']}}"
        }
    })
})
