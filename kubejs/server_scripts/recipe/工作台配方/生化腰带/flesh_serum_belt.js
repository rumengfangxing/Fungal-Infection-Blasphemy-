// priority: 0
// 活体血清束带（fib_mod:flesh_serum_belt）中期生化反击流合成配方
// 含 Item.exists 安全保护：CoreMod 尚未编译上线前不会报错，上线后自动生效
(function () {
    ServerEvents.recipes(event => {
        if (!Item.exists('fib_mod:flesh_serum_belt')) return;

        event.shaped(
            Item.of('fib_mod:flesh_serum_belt'),
            [
                'TFT',
                'MHM',
                'BGB'
            ],
            {
                T: 'spore:tendons',
                F: 'biomancy:living_flesh',
                M: 'spore:mutated_fiber',
                H: 'spore:mutated_heart',
                B: 'minecraft:glass_bottle',
                G: 'biomancy:nutrient_paste'
            }
        ).id('fib:crafting/flesh_serum_belt');
    });
})();
