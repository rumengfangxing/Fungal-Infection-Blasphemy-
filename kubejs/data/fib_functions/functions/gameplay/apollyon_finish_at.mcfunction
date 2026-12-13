# ============ 亚波伦演出:在演出中心执行回收(as @s = 锚点) ============
kill @e[type=goety:summon_apostle,tag=fib_apostle_show,distance=..64]
execute if score @s fib_wave matches 1 run title @a title {"text":"第一批使徒,降临!","color":"gold"}
execute if score @s fib_wave matches 2 run title @a title {"text":"第二批使徒,降临!","color":"gold"}
execute if score @s fib_wave matches 3 run title @a title {"text":"第三批使徒,降临!","color":"gold"}
execute if score @s fib_wave matches 4 run title @a title {"text":"终末使徒,降临!","color":"dark_red"}
title @a subtitle {"text":"虚影焚作灰烬,灰烬凝成血肉","color":"white"}
execute if score @s fib_wave matches 1 run function fib_functions:gameplay/wave_1
execute if score @s fib_wave matches 2 run function fib_functions:gameplay/wave_2
execute if score @s fib_wave matches 3 run function fib_functions:gameplay/wave_3
execute if score @s fib_wave matches 4 run function fib_functions:gameplay/wave_4
