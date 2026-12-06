# ============ 亚波伦演出:触发波次(as @s = 亚波伦,位置为演出中心) ============
# 每波召唤 3 个演出实体(半径 18 格 120° 分布),440 tick 后回收并召唤对应波次的 3 名真使徒
execute unless entity @s[tag=fib_apollyon_triggered] run tellraw @a {"text":"死亡不过是仪式的一环——亚波伦的权柄显现,三道使徒虚影自深渊降临!","color":"dark_red"}
execute if entity @s[tag=fib_apollyon_triggered] run tellraw @a {"text":"深渊再度翻涌——新一轮使徒虚影正在凝聚!","color":"dark_red"}
tag @s add fib_apollyon_triggered
scoreboard players set @s fib_alive_apostles 3
summon minecraft:marker ~ ~ ~ {Tags:["fib_apollyon_anchor","fib_anchor_new"]}
scoreboard players operation @e[tag=fib_anchor_new,limit=1] fib_wave = @s fib_wave
tag @e[tag=fib_anchor_new] remove fib_anchor_new
summon goety:summon_apostle ~18 ~ ~0 {Tags:["fib_apostle_show"]}
summon goety:summon_apostle ~-9 ~ ~16 {Tags:["fib_apostle_show"]}
summon goety:summon_apostle ~-9 ~ ~-16 {Tags:["fib_apostle_show"]}
schedule function fib_functions:gameplay/apollyon_finish 440t
