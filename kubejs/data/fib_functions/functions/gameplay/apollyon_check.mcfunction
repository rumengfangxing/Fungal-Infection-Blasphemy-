# ============ 阿波利昂演出:单只检查(每只下界阿波利昂,as @s) ============
# 1) 转阶段瞬间 settingSecondPhase 0->1 触发第 1 波 (3 名使徒)
scoreboard players add @s fib_prev 0
execute store result score @s fib_setting run data get entity @s settingSecondPhase
execute if score @s fib_setting matches 1 if score @s fib_prev matches 0 unless entity @s[tag=fib_apollyon_triggered] run scoreboard players set @s fib_wave 1
execute if score @s fib_setting matches 1 if score @s fib_prev matches 0 unless entity @s[tag=fib_apollyon_triggered] run function fib_functions:gameplay/apollyon_trigger
scoreboard players operation @s fib_prev = @s fib_setting

# 2) 后续波次推进:已触发转阶段、波次 1..3、场上 256 格内无存活普通使徒且无待回收锚点时,开启下一波(3 名使徒)
execute if entity @s[tag=fib_apollyon_triggered] if score @s fib_wave matches 1..3 store result score @s fib_alive_apostles if entity @e[type=goety:apostle,nbt=!{isApollyon:1b},distance=..256]
execute if entity @s[tag=fib_apollyon_triggered] if score @s fib_wave matches 1..3 if score @s fib_alive_apostles matches 0 unless entity @e[tag=fib_apollyon_anchor,distance=..256] run scoreboard players add @s fib_wave 1
execute if entity @s[tag=fib_apollyon_triggered] if score @s fib_wave matches 2..4 if score @s fib_alive_apostles matches 0 unless entity @e[tag=fib_apollyon_anchor,distance=..256] run function fib_functions:gameplay/apollyon_trigger
