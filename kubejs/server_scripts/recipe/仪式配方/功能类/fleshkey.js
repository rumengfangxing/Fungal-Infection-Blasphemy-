ServerEvents.recipes(event => {
    event.custom({
        "type": "goety:ritual",
        "ritual_type": "goety:craft",
        "activation_item": {
            "item": "enigmaticlegacy:the_acknowledgment"
        },
        "craftType": "necroturgy",
        "research": "stars",
        "soulCost": 8,
        "duration": 30,
        "ingredients": [
            {
                "item": "minecraft:ender_pearl"
            },
            {
                "item": "spore:mutated_heart"
            },
            {
                "item": "biomancy:flesh"
            }
        ],
        "result": {
            "item": "fib:flesh_key"
        }
    })
})
