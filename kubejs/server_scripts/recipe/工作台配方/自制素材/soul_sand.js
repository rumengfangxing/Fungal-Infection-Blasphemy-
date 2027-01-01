// 下界前灵魂沙获取途径（解除前期灵魂灯笼 / 灵魂图腾 / 灵魂营火死锁）
// 路径：kubejs/server_scripts/recipe/工作台配方/自制素材/soul_sand.js
(function () {
    ServerEvents.recipes(function (event) {
        // 途径 1：工作台 3x3 合成（主世界前期开荒即可制作，2x 灵魂沙）
        event.shaped(Item.of('minecraft:soul_sand', 2), [
            'RBR',
            'SLS',
            'RBR'
        ], {
            R: 'minecraft:rotten_flesh',
            B: 'minecraft:bone',
            S: '#minecraft:sand',
            L: 'minecraft:lapis_lazuli'
        }).id('fib:soul_sand_pre_nether_craft')

        // 途径 2：诡厄巫法 诅咒注入器（刷怪笼上将沙子转化为灵魂沙，与魔力绿宝石/诅咒锭一致）
        event.custom({
            type: 'goety:cursed_infuser_recipes',
            ingredient: {
                tag: 'minecraft:sand'
            },
            result: 'minecraft:soul_sand',
            cookingTime: 60
        }).id('fib:soul_sand_cursed_infuser')
    })
})()
