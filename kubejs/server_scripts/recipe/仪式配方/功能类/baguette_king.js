// §6大王法棍（赞助彩蛋物）：前期诡厄锻造仪式（仅需《初等灵魂知识》前置）
(function () {
    ServerEvents.recipes(function (event) {
        event.custom({
            type: 'goety:ritual',
            ritual_type: 'goety:craft',
            activation_item: {
                item: 'minecraft:bread'
            },
            craftType: 'forge',
            research: 'soul_research',
            soulCost: 100,
            duration: 5,
            ingredients: [
                { item: 'minecraft:bread' },
                { item: 'minecraft:wheat' },
                { item: 'minecraft:golden_apple' },
                { item: 'minecraft:gold_ingot' },
                { item: 'minecraft:sugar' }
            ],
            result: {
                item: 'fib:baguette_king'
            }
        })
    })
})()
