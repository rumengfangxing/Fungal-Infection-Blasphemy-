# ============ 阿波利昂演出:扫描(每 20 tick) ============
# 严格限定仅在下界触发(防止 @e 选择器跨维度匹配到主世界或其他维度)
execute in minecraft:the_nether as @e[type=goety:apostle,nbt={isApollyon:1b}] at @s if dimension minecraft:the_nether run function fib_functions:gameplay/apollyon_check
# 夺舍机制:阿波利昂濒死(Health <= 666)时夺舍 256 格内最近的普通使徒(仅下界)
execute in minecraft:the_nether as @e[type=goety:apostle,nbt={isApollyon:1b}] at @s if dimension minecraft:the_nether run function fib_functions:gameplay/apollyon_possess_check
