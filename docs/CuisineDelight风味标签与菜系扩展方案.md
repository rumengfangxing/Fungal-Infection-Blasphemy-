# Cuisine-Delight 风味标签体系与全谱系菜肴扩展架构方案

> **调研基准**：
> - 源码库：`E:\McPack\其它模组源码库\Cuisine-Delight`（分支 `1.20`，核心类 `FoodType` / `IngredientConfig` / `CookedFoodData` / `CuisineUnifiedHelper` / `PlateFood` / `BaseFoodItem` / `BaseCuisineRecipe`）
> - 整合包素材：`E:\McPack\Packmaking\GIT\versions\Fungal Infection Blasphemy\docs\整合包食材与器官调研.md`
> - 本阶段为**纯架构与数值/美术方案设计**，暂不修改 Java 代码。

---

## 一、源码现状与核心痛点诊断

1. **原版 `FoodType` 过粗（仅 5 项）**：
   `FoodType` 仅包含 `NONE(Seasoning)`、`MEAT`、`VEG`、`CARB`、`SEAFOOD`，直接绑定了 `CookedFoodData.types`（多样性倍率 `varietyBonus`、`NOURISHMENT` 触发、`FoodProperties.meat()`）以及现有 `BaseCuisineRecipe` 数据包。**不能直接增删或破坏 `FoodType` 枚举**。
2. **`deriveIngredientEntry` 准入范围过窄**：
   目前仅识别 10 个 `forge:*` 标签与 6 个硬编码关键字（`blue_ice` / `ice_cube` / `pepper` / `latiao` / `sugar` / `honey`）。大量无 `FoodProperties` 的核心素材（如 `spore:cerebrum`、`spore:mutated_heart`、`spore:innards`、`spore:milky_sack`、`spore:frozen_tumor`、`goety:ectoplasm`、`goety:unholy_blood`、`ltc2:salt`、`ltc2:umami_crystal`、`lso:ice_fern_leaf`）无法入锅。
3. **`createDynamicDish` 判定逻辑硬编码且存在优先级冲突**：
   - 仅靠 5 个布尔值（`hasSpice` / `hasIce` / `hasSoul` / `hasMilkOrCream` / `hasSweetOrFruit`）和 4 个 `FoodType` 计数决策。
   - **实测 Bug 复现**：在 `StationKind.BOARD` 分支中，`hasSweetOrFruit && meatCount == 0 && seafoodCount == 0` 排在 `carbCount > 0` 之前，导致「面包 + 巧克力棒」直接匹配成 `SWEET_TART_PLATTER`（甜点水果拼盘），无法区分“烘焙夹心/甜点面包”与“纯水果甜品”。
   - **主题吞噬**：`if (hasSoul)` 位于最顶层，只要混入任何 `goety` / `soul` / `ectoplasm` 素材，无论厨具和其余配料如何，都会被强行归为 `SOUL_INFUSED_FEAST`，掩盖了黑暗器官、菌潮炖菜、幽冥冰饮等细分菜式。
4. **日常菜系覆盖不足**：
   缺少盖饭/拌饭、披萨/馅饼、汉堡/三明治、寿喜烧/关东煮、刺身/寿司拼盘、拉面/浓汤面、炸物拼盘、巧克力/奶油甜点面包、奶茶/冰饮等常见玩家高频组合。

---

## 二、细粒度「风味 / 质地 / 属性标签体系」扩展设计

### 2.1 双层正交结构（完全向后兼容原版 `FoodType`）

- **第一层：主分类 `FoodType`（保持不变）**
  继续由 `MEAT / VEG / CARB / SEAFOOD / NONE` 承担“饮食大类多样性计数”与 `varietyBonus`、`NOURISHMENT`、`meat()` 判定。
- **第二层：副标签 `FlavorTag`（新增 `EnumSet<FlavorTag>`）**
  在 `IngredientConfig.IngredientEntry` 中新增可选字段（无配置时默认空集，兼容现有 JSON）：
  ```java
  @SerialClass.SerialField
  public EnumSet<FlavorTag> flavors = EnumSet.noneOf(FlavorTag.class);
  ```
  同时在 `CuisineUnifiedHelper` 中建立 **Item Tag（`cuisinedelight:flavors/<tag>`）+ 关键字规则** 自动推导表：显式配置优先，未配置时 `deriveIngredientEntry` 自动为其填充 `FlavorTag`。

### 2.2 18 个核心 `FlavorTag` 定义与整合包素材映射

#### A. 黑暗 / 器官 / 菌潮 / 诡厄维度（6 个）
| 标签 ID | 中文名 | 典型代表物品（整合包实有） | 机制定位 |
|---|---|---|---|
| `ORGAN` | 器官内脏 | `spore:cerebrum`, `mutated_heart`, `amalgamated_heart`, `altered_spleen`, `hyperbolized_liver`, `innards`, `spine`, `vigil_eye`, `biomancy:mob_marrow`, `mob_gland`, `fib_mod:spring_and_autumn_intestines`, `goetydelight:quietus_marrow` | 高 `nutrition`，生熟惩罚高；配香辛/鲜味可解锁黑暗名菜 |
| `BLOODY` | 血腥生肉 | `spore:fleshy_ribs`, `decayed_limbs`, `decayed_torso`, `biomancy:flesh_bits`, `living_flesh`, `goety:unholy_blood`, `pure_unholy_blood`, `ltc2:pepper_bloody` | 高 `filling`，触发血腥/猎奇菜系 |
| `MYCELIUM` | 真菌菌丝 | `spore:biomass`, `tumor`, `bile_tumor`, `sicken_tumor`, `calcified_tumor`, `frozen_tumor`, `fungal_bonemeal`, `spore:fungal_sauce`, `fib_mod:canned_mushrooms`, `goety:snap_fungus`, `berserk_fungus`, `minecraft:red_mushroom`, `brown_mushroom` | 触发菌潮料理，食用可联动 `food_eaten.js` 菌化生物质加成 |
| `SOUL_GOETY` | 诡厄灵魂 | `goety:ectoplasm`, `heart_of_the_night`, `spider_egg`, `wartful_egg`, `warped_wartful_egg`, `goetydelight:unholy_sauce`, `ectoplasmic_melon`, `ltc2:pepper_soul`, `pepper_wither`, `pepper_endbond` | 高 `delicious`，提供夜视/抗性/灵魂向增益 |
| `TOXIC_BILE` | 腐毒酸腺 | `spore:acidic_gland`, `corrosive_sack`, `bile_tumor`, `biomancy:toxin_gland`, `volatile_gland`, `goety:venomous_fang`, `goetydelight:corpse_maggot` | **以毒攻毒因子**：未熟或未配 `SPICY`/`UMAMI_SEASONING`/`HERBAL` 时扣分并附带负面效果；中和烹熟后转为高额攻击/抗毒 Buff |
| `BIOMASS_NUTRIENT` | 生物炼金 | `spore:reforged_biomass_*`, `biomancy:nutrient_paste`, `nutrient_bar`, `creator_mix`, `biofactory:nutrients_fluid_bottle`, `fib:concentrated_biomass` | 极高 `filling` + `nutrition`，工业/末日高能口粮 |

#### B. 日常食材细分维度（6 个）
| 标签 ID | 中文名 | 典型代表物品 | 机制定位 |
|---|---|---|---|
| `BREAD_PASTRY` | 烘焙面点 | `minecraft:bread`, `create:dough`, `wheat_flour`, `sweet_roll`, `createaddition:cake_base_baked`, `farmersdelight:wheat_dough`, `ltc2:hotaurum_kwat_toast`, `fib:baguette_king` | **与米面分离**，解决「面包+巧克力」错判成水果拼盘的问题 |
| `RICE_NOODLE` | 米面主食 | `farmersdelight:rice`, `cooked_rice`, `raw_pasta`, `spore:brain_noodles` | 区分盖饭/拌饭与拉面/意面 |
| `POULTRY_EGG` | 禽肉蛋类 | `minecraft:egg`, `farmersdelight:fried_egg`, `chicken_cuts`, `cooked_chicken_cuts`, `goety:spider_egg` | 蛋包饭、亲子丼、布丁、三明治核心配料 |
| `LEAFY_ROOT` | 叶菜根茎 | `farmersdelight:cabbage`, `cabbage_leaf`, `tomato`, `onion`, `minecraft:carrot`, `potato`, `beetroot`, `kelp` | 沙拉、寿喜烧、蔬菜炖汤核心 |
| `CREAMY_DAIRY` | 乳脂奶香 | `minecraft:milk_bucket`, `farmersdelight:milk_bottle`, `create_biotech:butter`, `super_butter`, `cream_bucket`, `ltc2:mushroom_creme`, `fib_mod:wild_dog_milk`, `spore:milky_sack`（暗黑奶汁替代） | 奶油浓汤、奶茶、烘焙西点核心 |
| `SWEET_FRUIT` | 甜品果蔬 | `minecraft:sugar`, `honey_bottle`, `apple`, `melon_slice`, `sweet_berries`, `create:bar_of_chocolate`, `chocolate_bucket`, `goetydelight:ruby_syrup`, `sugar_pack`, `metamorphic_scent_fruit`, `ltc2:illage_lime` | 甜品、圣代、蜜汁烤肉、果茶核心 |

#### C. 风味、调料与温度维度（6 个）
| 标签 ID | 中文名 | 典型代表物品 | 机制定位 |
|---|---|---|---|
| `SPICY` | 香辛重口 | `ltc2:pepper_*` 及 `*_powder`（16 种）, `volcanic_mustard`, `goety:blast_fungus`, `minecraft:blaze_powder` | 升温 `tempBias +1`，去腥中和 `TOXIC_BILE`，触发麻辣/火锅系 |
| `UMAMI_SEASONING` | 鲜味酱料 | `ltc2:salt`, `refined_salt`, `umami_crystal`, `enriched_umami_crystal`, `yummy_sauce`, `chewy_sauce`, `farmersdelight:tomato_sauce`, `spore:fungal_sauce` | 提升 `delicious` 权重，解锁高阶炒/炖菜 |
| `HERBAL` | 草本药膳 | `legendarysurvivaloverhaul:healing_herbs`, `sun_fern_leaf`, `ltc2:sculk_mint`, `goetydelight:metamorphic_scent_grass`, `minecraft:fern` | 药膳汤底、治愈/抗性向增益 |
| `CHILLED` | 冰寒清凉 | `goety:ice_cube`, `fib_mod:ice_ball`, `minecraft:blue_ice`, `packed_ice`, `snowball`, `legendarysurvivaloverhaul:ice_fern_leaf`, `spore:frozen_tumor`, `frozen_decayed_biomass`, `ltc2:pepper_frost`, `goetydelight:ectoplasmic_melon` | 降温 `tempBias -1`，解锁冰饮/刨冰/冷盘刺身 |
| `CRISPY_FRIED` | 油炸脆爽 | `createaddition:seed_oil`, `ltc2` 植物油, `spore:fried_wing_membrane`, `farmersdelight:bacon` | 炸物拼盘、香酥小食触发因子 |
| `EXOTIC_SEAFOOD` | 珍稀海味 | `goetydelight:shark_fin`, `bream`, `spore:fins`, `minecraft:pufferfish` | 刺身拼盘、鱼翅佛跳墙/海鲜高汤 |

### 2.3 规则与数值联动方案

1. **非可食材料入锅与安全护栏**：
   - `deriveIngredientEntry` 新增白名单标签 `cuisinedelight:cookable_materials`（涵盖上述所有不可食用器官/腺体/面粉/黄油桶/盐/味晶/草药/冰块）。
   - 含 `ORGAN` / `BLOODY` / `TOXIC_BILE` 的生料默认 `min_time = 100~140`，`raw_penalty = 0.75f`；若成菜含 `TOXIC_BILE` 但**未**包含 `SPICY` / `UMAMI_SEASONING` / `HERBAL` 中任一中和调料，则 `score` 上限封顶 `75` 且保留原有负面状态；若成功中和并炒熟（`score >= 85`），清除负面效果并赋予额外正向增益（如力量/抗性/生命恢复）。
2. **Diet 三维权重精准映射**：
   - **`filling`（充实）**：`MEAT`, `CARB`, `BREAD_PASTRY`, `RICE_NOODLE`, `BLOODY`, `BIOMASS_NUTRIENT`
   - **`nutrition`（营养）**：`VEG`, `SEAFOOD`, `ORGAN`, `MYCELIUM`, `LEAFY_ROOT`, `HERBAL`, `POULTRY_EGG`
   - **`delicious`（美味）**：`NONE`, `CREAMY_DAIRY`, `SWEET_FRUIT`, `SPICY`, `UMAMI_SEASONING`, `CRISPY_FRIED`, `SOUL_GOETY`
   - **风味协同奖励**：单道菜品的不重复 `FlavorTag` 数量 $\ge 3$ 时，`delicious` 最终收益乘以 `1.20x`（鼓励“主料+配菜+调料”搭配）。
3. **温度（`tempBias`）与传说生存联动**：
   - `CHILLED` 权重压倒 `SPICY` → `tempBias < 0`（冰镇清凉：抗炎热，提示蓝色）；
   - `SPICY` 或高温厨具（`POT` / `STOVE` / `SKILLET`）无 `CHILLED` → `tempBias > 0`（温热暖身：抗严寒，提示金色）。

---

## 三、菜品匹配规则重构与新菜谱全集（24 道）

> **匹配引擎重构原则**：将 `CuisineUnifiedHelper.createDynamicDish` 的 `if-else` 改为**规则优先级表（`DishRule`）**：
> 1. **第一梯队：暗黑/菌潮/诡厄主题特化菜**（需明确主题标签共振，不再因单一 `soul` 吞噬一切）
> 2. **第二梯队：日常高频细分组合菜**（解决面包+巧克力、米饭+肉蛋、面条+奶酪/海鲜等精准匹配）
> 3. **第三梯队：厨具通用兜底菜**（原有 `HEARTY_STEW`、`ARTISAN_SALAD` 等）

---

### A. 日常美食全谱系扩充（14 道）

#### 1. `CHOCO_CREAM_PASTRY`（可可奶油夹心点心 / 甜品面包）
- **解决痛点**：修复「面包 + 巧克力棒」错判为水果拼盘的经典问题。
- **触发条件**：`StationKind.BOARD`（或 `STOVE`/`SKILLET`）+ 含 `BREAD_PASTRY` + 含 `SWEET_FRUIT`（或 `CREAMY_DAIRY`），且无 `MEAT`/`SEAFOOD`/`ORGAN`/`BLOODY`。
- **Diet 倾向**：`filling` 40% / `delicious` 50% / `nutrition` 10%；温度：中性。
- **32x32 美术描述**：Minecraft 暖色像素风。金黄松软的切片吐司或牛角面包夹着厚实流心黑巧克力酱与一抹乳白鲜奶油，顶部点缀两颗碎坚果与糖霜高光，盛在浅色木质点心碟上，1px 深棕轮廓线。

#### 2. `GOURMET_SANDWICH_BURGER`（匠心多层汉堡/三明治）
- **触发条件**：`StationKind.BOARD` + 含 `BREAD_PASTRY` +（`MEAT` 或 `POULTRY_EGG` 或 `CREAMY_DAIRY`）+（可选 `LEAFY_ROOT`）。
- **Diet 倾向**：`filling` 45% / `nutrition` 30% / `delicious` 25%；温度：中性。
- **32x32 美术描述**：上下两层烤至微焦的芝麻面包胚，中间清晰分层夹着厚实多汁的棕红肉饼、融化的金黄芝士片、翠绿生菜叶与鲜红番茄片，插着一根小竹签固定，极具层次感。

#### 3. `SAVORY_PIE_PIZZA`（香浓烤披萨/咸派）
- **触发条件**：`StationKind.STOVE` 或 `SKILLET` + 含 `BREAD_PASTRY` +（`CREAMY_DAIRY` 或 `UMAMI_SEASONING`）+（`MEAT` 或 `LEAFY_ROOT` 或 `MYCELIUM`）。
- **Diet 倾向**：`filling` 40% / `nutrition` 25% / `delicious` 35%；温度：温热 `+1`。
- **32x32 美术描述**：圆盘状金黄酥脆饼底，表面铺满拉丝奶白马苏里拉芝士与鲜红番茄底酱，均匀点缀切片香肠、棕褐蘑菇片与翠绿罗勒叶，切出一角微翘展示拉丝效果。

#### 4. `DONBURI_RICE_BOWL`（炙烤/亲子盖饭）
- **触发条件**：`StationKind.POT` 或 `SKILLET` 或 `CUISINE_SKILLET` + 含 `RICE_NOODLE`（特指稻米/熟米饭）+（`MEAT` 或 `POULTRY_EGG` 或 `SEAFOOD`）。
- **Diet 倾向**：`filling` 50% / `nutrition` 30% / `delicious` 20%；温度：温热 `+1`。
- **32x32 美术描述**：深青花瓷大碗，底层是颗颗分明的雪白米饭，上层铺满切条酱香照烧肉片（或嫩滑金黄滑蛋），淋上琥珀色浓稠酱汁，撒上葱花与白芝麻。

#### 5. `CREAMY_CURRY_RICE`（醇厚奶油/香辛咖喱饭）
- **触发条件**：`StationKind.POT` + 含 `RICE_NOODLE` + `CREAMY_DAIRY` +（`SPICY` 或 `LEAFY_ROOT`）。
- **Diet 倾向**：`filling` 45% / `nutrition` 25% / `delicious` 30%；温度：温热 `+1`。
- **32x32 美术描述**：白瓷椭圆形深盘，一侧是堆成小山的雪白米饭，另一侧是浓稠金黄琥珀色咖喱酱汁，酱汁中沉浮着大块胡萝卜、土豆块与鲜奶油拉花漩涡。

#### 6. `TONKOTSU_RAMEN_BOWL`（豚骨/鲜香汤面）
- **触发条件**：`StationKind.POT` + 含 `RICE_NOODLE`（特指生面条/面食）+（`MEAT` 或 `POULTRY_EGG` 或 `UMAMI_SEASONING`）。
- **Diet 倾向**：`filling` 40% / `nutrition` 30% / `delicious` 30%；温度：温热 `+1`。
- **32x32 美术描述**：黑红双色日式拉面碗，盛满奶白色浓郁高汤与卷曲小麦面条，碗面码着一片焦糖色叉烧肉、半颗溏心卤蛋、一片海苔与几圈翠绿葱花，热气微腾。

#### 7. `CREAMY_PASTA_PLATE`（奶油白酱意面）
- **触发条件**：`StationKind.SKILLET` 或 `CUISINE_SKILLET` + 含 `RICE_NOODLE` + `CREAMY_DAIRY`（可配 `SEAFOOD` 或 `MYCELIUM`）。
- **Diet 倾向**：`filling` 40% / `delicious` 40% / `nutrition` 20%；温度：温热 `+1`。
- **32x32 美术描述**：纯白宽边西餐盘，盘中卷起一团裹满丝滑乳白奶油酱的淡黄色意大利面，点缀煎至粉嫩的虾仁或培根碎与现磨黑胡椒粒。

#### 8. `SUKIYAKI_ODEN_POT`（寿喜烧 / 关东煮杂烩锅）
- **触发条件**：`StationKind.POT` + `UMAMI_SEASONING` +（`MEAT` 或 `SEAFOOD`）+ `LEAFY_ROOT` +（`MYCELIUM` 或 `POULTRY_EGG`）。
- **Diet 倾向**：`filling` 30% / `nutrition` 40% / `delicious` 30%；温度：温热 `+1`（全包多食材高协同代表）。
- **32x32 美术描述**：黑铁浅口寿喜锅，锅内是琥珀色微沸酱油高汤，整齐码放着雪花肥牛卷、十字花刀香菇、大块白萝卜、绿叶菜与豆腐块，色泽丰盛暖意融融。

#### 9. `SUSHI_NIGIRI_PLATTER`（手握寿司拼盘）
- **触发条件**：`StationKind.BOARD` + 含 `RICE_NOODLE` + `SEAFOOD`（无 `CHILLED` 时优先寿司，有 `CHILLED` 可与刺身区分或并存）。
- **Diet 倾向**：`filling` 35% / `nutrition` 40% / `delicious` 25%；温度：微凉 `0`。
- **32x32 美术描述**：深色竹制长条寿司板，整齐斜摆着三枚手握寿司（橙红三文鱼、粉白虾仁、墨绿海苔卷）与一撮粉嫩生姜片、一小块翠绿芥末泥。

#### 10. `GOLDEN_TEMPURA_FRY`（金黄脆皮炸物拼盘）
- **触发条件**：`StationKind.SKILLET` 或 `POT` + 含 `CRISPY_FRIED` +（`MEAT` 或 `SEAFOOD` 或 `LEAFY_ROOT` 或 `MYCELIUM`）。
- **Diet 倾向**：`filling` 35% / `nutrition` 20% / `delicious` 45%；温度：温热 `+1`。
- **32x32 美术描述**：垫着吸油白纸的木盘，堆放着金黄酥脆面衣的炸大虾（天妇罗）、炸肉排块与炸香菇圈，面衣呈蓬松颗粒感，附一小碟深色蘸酱。

#### 11. `MILK_TEA_BOBA_CUP`（醇香幽匿/珍珠奶茶）
- **触发条件**：`StationKind.BOARD` 或 `POT` + `CREAMY_DAIRY` + `SWEET_FRUIT`（或 `HERBAL`），且无 `MEAT`/`SEAFOOD`/`ORGAN`。
- **Diet 倾向**：`delicious` 65% / `nutrition` 20% / `filling` 15%；温度：含 `CHILLED` 时 `-1`（冰奶茶），否则 `0`。
- **32x32 美术描述**：透明高脚杯或玻璃奶茶杯，杯中是浅焦糖奶茶色（或带幽匿薄荷浅青绿）液体，底部沉着几颗圆润黑亮珍珠，顶部覆盖厚实雪白奶盖与一根吸管。

#### 12. `BERRY_CUSTARD_PARFAIT`（鲜果布丁圣代杯）
- **触发条件**：`StationKind.BOARD` + `CREAMY_DAIRY` + `SWEET_FRUIT` +（`POULTRY_EGG` 或 `CHILLED`）。
- **Diet 倾向**：`delicious` 70% / `nutrition` 20% / `filling` 10%；温度：`-1`（清凉）。
- **32x32 美术描述**：带波浪边玻璃甜品杯，底层是明黄嫩滑焦糖布丁，中层挤着螺旋状乳白奶油，点缀鲜红浆果、薄荷叶与一根脆皮巧克力卷。

#### 13. `HERBAL_FRUIT_TEA`（草本鲜果冷/热萃茶）
- **触发条件**：`StationKind.POT` 或 `BOARD` + `HERBAL` + `SWEET_FRUIT`（无肉/海鲜/米面）。
- **Diet 倾向**：`nutrition` 50% / `delicious` 50%；温度：含 `CHILLED` 为 `-1`，否则 `+1`。
- **32x32 美术描述**：通透玻璃茶壶或马克杯，茶汤呈清亮琥珀或宝石红，漂浮着鲜切青柠片、浆果粒与翠绿薄荷嫩叶，清新通透。

#### 14. `BUTTER_GARLIC_STEAK`（黄油香煎厚切牛排/肉排）
- **触发条件**：`StationKind.SKILLET` + `MEAT` + `CREAMY_DAIRY` +（`UMAMI_SEASONING` 或 `HERBAL`）。
- **Diet 倾向**：`filling` 50% / `delicious` 35% / `nutrition` 15%；温度：温热 `+1`。
- **32x32 美术描述**：黑铁铸铁煎盘，中央是一块厚实焦褐带菱形烤纹的牛排，表面顶着一块正在融化的金黄黄油块，旁配两颗烤小番茄与迷迭香枝条。

---

### B. 黑暗 / 血腥 / 器官 / 真菌主题新菜品（10 道）

#### 15. `SPICY_STIR_FRY_OFFAL`（火爆重口爆炒内脏 / 江湖毛血旺）
- **触发条件**：`StationKind.SKILLET` 或 `CUISINE_SKILLET` 或 `POT` + `ORGAN` + `SPICY` +（`UMAMI_SEASONING` 或 `BLOODY`）。
- **Diet 倾向**：`nutrition` 40% / `delicious` 35% / `filling` 25%；温度：`+1`；**效果**：中和 `TOXIC_BILE`，赋予【力量 I + 抗性提升 I】。
- **32x32 美术描述**：黑釉粗陶深盘，红亮麻辣红油汤底中浸泡着切片猪肠/内脏卷、暗红血块、大片鲜红干辣椒与翠绿花椒粒，油润反光、极具视觉冲击力。

#### 16. `MYCELIUM_BRAIN_HOTPOT`（菌潮沸腾脑花锅）
- **触发条件**：`StationKind.POT` + `MYCELIUM` + `ORGAN`（如 `cerebrum`）+（`SPICY` 或 `UMAMI_SEASONING`）。
- **Diet 倾向**：`nutrition` 45% / `filling` 30% / `delicious` 25%；温度：`+1`；**效果**：高额【菌化生物质】联动 + 【夜视/生命恢复】。
- **32x32 美术描述**：暗紫色菌丝缠绕边缘的铸铁小火锅，翻滚着荧光绿与暗红交织的菌菇浓汤，中央半露出一整颗纹理分明的粉白脑花，周围点缀发光孢子菌伞与辣椒圈。

#### 17. `CRIMSON_ORGANS_SKEWER`（炭烤血肉器官串）
- **触发条件**：`StationKind.STOVE` +（`ORGAN` 或 `BLOODY`）+（可选 `SPICY` / `UMAMI_SEASONING`）。
- **Diet 倾向**：`filling` 45% / `nutrition` 35% / `delicious` 20%；温度：`+1`。
- **32x32 美术描述**：焦黑铁签或骨签上串着烤至微焦流油的暗红心肺肉块、卷曲肠段与炭化菌块，表面撒着红色辣椒粉与白色盐粒，滴落一滴暗红肉汁。

#### 18. `BILE_NEUTRALIZED_STEW`（药膳酸辣解毒腺体煲）
- **触发条件**：`StationKind.POT` + `TOXIC_BILE` +（`HERBAL` 或 `SPICY`）+ `UMAMI_SEASONING`。
- **Diet 倾向**：`nutrition` 60% / `delicious` 25% / `filling` 15%；温度：`+1`；**效果**：清除中毒/反胃，赋予【抗毒/生命恢复 II】。
- **32x32 美术描述**：深褐砂锅中盛着翡翠绿与琥珀色交融的浓稠药膳汤，飘浮着半透明质感腺体块、翠绿草药叶与几粒红枸杞/辣椒，散发出神秘微光。

#### 19. `MILKY_SACK_CREAM_SOUP`（菌乳浓汤 / 苍白奶汁菌菇煲）
- **触发条件**：`StationKind.POT` + `MYCELIUM` + `CREAMY_DAIRY`（含 `spore:milky_sack` 或 `wild_dog_milk`）。
- **Diet 倾向**：`nutrition` 45% / `delicious` 35% / `filling` 20%；温度：`+1`。
- **32x32 美术描述**：灰白骨瓷碗，盛着诡异却诱人的乳白色浓稠菌汤，汤面浮着几片切开的菌伞与黑色孢子点，汤匙旁带一抹淡紫菌丝光泽。

#### 20. `BLOOD_TARTARE_CARPACCIO`（血腥冷盘生肉/暗黑鞑靼）
- **触发条件**：`StationKind.BOARD` + `BLOODY` +（`UMAMI_SEASONING` 或 `POULTRY_EGG` 或 `CHILLED`）。
- **Diet 倾向**：`filling` 50% / `nutrition` 30% / `delicious` 20%；温度：含 `CHILLED` 时 `-1`，否则 `0`。
- **32x32 美术描述**：冷冽石板餐盘，中央塑成圆饼状的鲜红细剁生肉泥，顶部卧着一颗澄黄生蛋黄，周围淋着一圈暗红不洁血汁与几粒黑胡椒。

#### 21. `FROZEN_TUMOR_SORBET`（极寒菌瘤/灵质刨冰）
- **触发条件**：`StationKind.BOARD` + `CHILLED` +（`MYCELIUM` 或 `SOUL_GOETY` 或 `ORGAN`）。
- **Diet 倾向**：`delicious` 55% / `nutrition` 35% / `filling` 10%；温度：`-1`（强力降暑/抗炎热）。
- **32x32 美术描述**：冰晶雕刻高脚碗，堆着幽蓝与荧光菌绿交织的碎冰沙，顶部插着几片半透明冰冻菌瘤切片与散发幽光的灵质晶体碎片，冒着白色寒气。

#### 22. `ECTOPLASM_JELLY_PUDDING`（灵质幽蓝冻糕）
- **触发条件**：`StationKind.BOARD` + `SOUL_GOETY` +（`SWEET_FRUIT` 或 `CREAMY_DAIRY`）。
- **Diet 倾向**：`delicious` 65% / `nutrition` 25% / `filling` 10%；温度：`-1`；**效果**：夜视 + 魔力/灵魂向轻微增益。
- **32x32 美术描述**：黑曜石小碟上颤巍巍立着一块半透明青蓝色灵质果冻，内部封印着微弱发光的金色灵魂火星，顶部淋着一勺乳白奶油与紫红糖浆。

#### 23. `UNHOLY_BONE_MARROW_ROAST`（不洁炙烤骨髓/寂灭脊髓）
- **触发条件**：`StationKind.STOVE` 或 `SKILLET` + `ORGAN`（含骨髓/脊柱类）+（`SOUL_GOETY` 或 `BLOODY`）。
- **Diet 倾向**：`filling` 45% / `nutrition` 40% / `delicious` 15%；温度：`+1`；**效果**：高额饱和度 + 抗性提升。
- **32x32 美术描述**：一根对半剖开的巨大焦黑粗骨，骨腔内盛满烤至金黄冒泡的油脂骨髓，表面涂抹着暗紫黑魔法酱汁，骨端焦黑带裂纹。

#### 24. `BIOMASS_RATION_BAR`（末日浓缩生物质营养棒）
- **触发条件**：`StationKind.BOARD` 或 `SKILLET` + `BIOMASS_NUTRIENT` +（`MYCELIUM` 或 `CREAMY_DAIRY` 或 `SWEET_FRUIT`）。
- **Diet 倾向**：`filling` 50% / `nutrition` 45% / `delicious` 5%；温度：`0`；**效果**：大量补充【菌化生物质】与【饱和】。
- **32x32 美术描述**：撕开半截的银灰军用/生物工程锡纸包装，露出内部深红褐与墨绿交织的致密压缩肉块膏体，表面压印着生物危害菱形纹路。

---

## 四、后续工程落地路线图（供下一阶段参考）

1. **Java 侧（`Cuisine-Delight` 1.20 分支）**：
   - 新增 `FlavorTag.java` 枚举与 `DishRule` 规则表；
   - 扩展 `IngredientConfig.IngredientEntry` 支持 `flavors` 字段；
   - 重构 `CuisineUnifiedHelper.deriveIngredientEntry`（接入 `cookable_materials` 与 `FlavorTag` 自动推导）和 `createDynamicDish`（按规则优先级匹配 24 道新菜）；
   - 在 `PlateFood.java` 注册 24 个新枚举，并完善 `computeDietBreakdown` 与 `tempBias`。
2. **整合包数据包 / KubeJS 侧**：
   - 补全 `config/openloader/data/均衡饮食/data/diet/tags/items/` 对 `cuisinedelight:*`、`create:*`、`ltc2` 甜品/调料、`fib_mod:*` 的收录；
   - 为 `spore` 不可食用器官、`biomancy` 材料、`goety` 材料生成 `cuisinedelight` 食材配置与 `food_eaten.js` 菌化生物质联动。
3. **美术外包侧**：
   - 依据第三章 24 条 32x32 像素描述生成贴图（建议先分批产出日常 14 项 + 暗黑 10 项），放入 `assets/cuisinedelight/textures/item/`。
