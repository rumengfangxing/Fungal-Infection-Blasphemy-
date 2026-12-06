// ============ FIB 六维身份体系与 40 种角色原型 Stage 同步脚本 ============
// 放置路径：kubejs/server_scripts/fib_six_dim_stages.js
//
// 职责（方案 1 · 任务书个人里程碑驱动）：
//   1. 读取玩家个人 Stage（fib_dim_scholar / forbidden / mercenary / merchant / builder / cain）
//   2. 强制执行唯一硬约束：该隐（bit 32）必须绑定禁忌学者（bit 2）
//   3. 计算 6-bit 掩码并映射全部 40 种有效角色原型（称号、判词、所属去处）
//   4. 同步写入 player.persistentData：
//        - fib_dim_mask         (int: 0~63)
//        - fib_archetype_name   (string: 如 "临界之魂")
//        - fib_archetype_desc   (string: 结算页判词)
//        - fib_archetype_group  (string: "人类社会内" / "边界之上" / "临界")
//      供 FTB Quests / Quest Clusters（editor 占位符）直接读取，
//      同时作为后续 fib_mod Java CoreMod (ISixDimData) 的 1:1 规范原型表。

const FIB_DIM_STAGES = [
    { bit: 1,  stage: 'fib_dim_scholar',   name: '学者' },
    { bit: 2,  stage: 'fib_dim_forbidden', name: '禁忌学者' },
    { bit: 4,  stage: 'fib_dim_mercenary', name: '佣兵' },
    { bit: 8,  stage: 'fib_dim_merchant',  name: '经营者' },
    { bit: 16, stage: 'fib_dim_builder',   name: '构筑者' },
    { bit: 32, stage: 'fib_dim_cain',      name: '该隐' },
]

// 全部 47 种数学完备合法原型索引表（原案 40 种 + 7 种组合补齐，确保任何合法组合均不掉回默认）
// bitmask = 学者1 | 禁忌2 | 佣兵4 | 经营8 | 构筑16 | 该隐32
const FIB_ARCHETYPES = {
    0:  { name: '废土幸存者',     group: '未定型',     desc: '你尚未在废土刻下自己的轮廓。' },
    // --- 1 维 (5) ---
    1:  { name: '研究员',         group: '人类社会内', desc: '你研究世界，获得理解。你被需要。' },
    2:  { name: '异端修士',       group: '边界之上',   desc: '你触碰不该碰的东西，社会开始疏远你。' },
    4:  { name: '赏金猎人',       group: '人类社会内', desc: '以暴力与战术在废土换取下一天的呼吸。' },
    8:  { name: '行商',           group: '边界之上',   desc: '在崩塌的秩序间靠信息差与筹码游走。' },
    16: { name: '工程师',         group: '人类社会内', desc: '在反复倾覆的废墟上重新竖起围墙。' },
    // --- 2 维 (11) ---
    3:  { name: '边界科学家',     group: '跨界',       desc: '用科学方法研究不可言说之物。' },
    5:  { name: '战地研究员',     group: '人类社会内', desc: '在前线采集样本的实战派。' },
    9:  { name: '科技贩子',       group: '跨界',       desc: '倒卖知识和蓝图的商人。' },
    17: { name: '应用工程师',     group: '人类社会内', desc: '把理论变成实际建筑。' },
    6:  { name: '秘猎者',         group: '跨界',       desc: '用禁忌知识猎杀感染体。' },
    10: { name: '古物商',         group: '边界之上',   desc: '倒卖遗迹中挖出的禁忌物品。' },
    18: { name: '神秘建筑师',     group: '跨界',       desc: '建造不为活人而设的建筑。' },
    34: { name: '深渊回响者',     group: '边界之上',   desc: '最纯粹的堕落形态。' },
    12: { name: '武装商人',       group: '跨界',       desc: '卖的是保护，收的是钱。' },
    20: { name: '前哨开拓者',     group: '人类社会内', desc: '边打仗边盖房。' },
    24: { name: '定居点管理者',   group: '跨界',       desc: '经营聚居地的供应链和扩建。' },
    // --- 3 维 (原案 10 + 补齐 4 = 14) ---
    7:  { name: '秘猎研究员',     group: '跨界',       desc: '用禁忌知识强化狩猎技术。' },
    11: { name: '禁书商人',       group: '跨界',       desc: '知识是商品，禁忌也是。' },
    19: { name: '范式颠覆者',     group: '跨界',       desc: '用禁忌知识重建世界。' },
    21: { name: '文明火种守护者', group: '人类社会内', desc: '有围墙，有名字，有人等你回来。' },
    25: { name: '重建规划师',     group: '跨界',       desc: '用资源把废墟变成城市。' },
    28: { name: '边陲军阀',       group: '跨界',       desc: '在废土上建立小型政权。' },
    13: { name: '军火掮客',       group: '跨界',       desc: '以技术、武力与渠道做废土生意的实战派。' }, // [完备补齐: 学者+佣兵+经营]
    14: { name: '黑市猎魔人',     group: '边界之上',   desc: '左手接禁忌委托，右手销赃换命。' },         // [完备补齐: 禁忌+佣兵+经营]
    22: { name: '秘境筑垒者',     group: '跨界',       desc: '以禁忌防线与火力死守前沿孤垒。' },         // [完备补齐: 禁忌+佣兵+构筑]
    26: { name: '灰域大亨',       group: '边界之上',   desc: '在地图之外建起只认筹码的秘密据点。' },     // [完备补齐: 禁忌+经营+构筑]
    35: { name: '堕落学者',       group: '边界之上',   desc: '知识是诅咒，身体是代价。' },
    38: { name: '被诅咒的狂战士', group: '边界之上',   desc: '力量来自感染，每次爆发都在靠近怪物。' },
    42: { name: '灰色信使',       group: '边界之上',   desc: '唯一能在两边之间传递货物的人。' },
    50: { name: '边境守望者',     group: '边界之上',   desc: '建造据点，自己成为边界。' },
    // --- 4 维 (原案 9 + 补齐 2 = 11) ---
    15: { name: '深渊商人',       group: '跨界',       desc: '什么都碰：知识、禁忌、武力、交易。' },
    23: { name: '秘卫工程师',     group: '跨界',       desc: '用禁忌力量保卫人类文明。' },
    29: { name: '废土领袖',       group: '人类社会内', desc: '人类社会中流砥柱。' },
    27: { name: '禁区总策划',     group: '跨界',       desc: '兼具科学、禁忌、资本与工程的幕后操盘手。' }, // [完备补齐: 学者+禁忌+经营+构筑]
    30: { name: '荒原暗王',       group: '边界之上',   desc: '手握武装、商路、禁忌与城墙的法外霸主。' },   // [完备补齐: 禁忌+佣兵+经营+构筑]
    39: { name: '深渊猎手',       group: '边界之上',   desc: '在研究、狩猎和承受代价的最前沿。' },
    43: { name: '被诅咒的古物商', group: '边界之上',   desc: '你的货物来自禁忌，你的身份也是。' },
    51: { name: '被驱逐的建筑师', group: '边界之上',   desc: '建造的定居点拒绝自己进入。' },
    46: { name: '不可归类者',     group: '边界之上',   desc: '无阵营，游走一切边缘。' },
    54: { name: '边境之王',       group: '边界之上',   desc: '无人敢靠近的边境政权。' },
    58: { name: '异界基建狂',     group: '边界之上',   desc: '为不该存在之物建立流通管道。' },
    // --- 5 维 (原案 4 + 补齐 1 = 5) ---
    31: { name: '完整之人',       group: '人类社会内', desc: '最接近全能的人类，但拒绝成为该隐。' },
    47: { name: '无旗者',         group: '边界之上',   desc: '只差建造，游离于一切归属之外。' },
    55: { name: '被放逐的建造者', group: '边界之上',   desc: '你建造的一切都不属于你。' },
    59: { name: '异界规划师',     group: '边界之上',   desc: '为两边做规划，两边都不知道你在做什么。' },
    62: { name: '异端领主',       group: '边界之上',   desc: '放弃理性研究，凭血肉与铁腕统御边界。' },     // [完备补齐: 禁忌+佣兵+经营+构筑+该隐]
    // --- 6 维 (1) ---
    63: { name: '临界之魂',       group: '临界',       desc: '全部拥有。不在任何一侧——你本身就是边界。' },
}

function syncPlayerSixDim(player, notifyOnChange) {
    if (!player || !player.stages) return

    let mask = 0
    for (const dim of FIB_DIM_STAGES) {
        if (player.stages.has(dim.stage)) {
            mask |= dim.bit
        }
    }

    // 唯一硬约束：该隐（bit 32）必须绑定禁忌学者（bit 2）
    if ((mask & 32) !== 0 && (mask & 2) === 0) {
        player.stages.remove('fib_dim_cain')
        mask &= ~32
    }

    const pdata = player.persistentData
    const prevMask = pdata.contains('fib_dim_mask') ? pdata.getInt('fib_dim_mask') : -1
    if (mask === prevMask && pdata.contains('fib_archetype_name')) {
        return
    }

    const arch = FIB_ARCHETYPES[mask] || FIB_ARCHETYPES[0]
    pdata.putInt('fib_dim_mask', mask)
    pdata.putString('fib_archetype_name', arch.name)
    pdata.putString('fib_archetype_desc', arch.desc)
    pdata.putString('fib_archetype_group', arch.group)

    if (notifyOnChange && prevMask !== -1 && mask !== 0) {
        player.tell(
            Text.of('§6[身份演变] §f你当前的六维原型已更新为：§e' + arch.name + ' §7(' + arch.group + ')')
        )
        player.tell(Text.of('§7「' + arch.desc + '」'))
    }
}

PlayerEvents.loggedIn(event => {
    syncPlayerSixDim(event.player, false)
})

// 每 3 秒（60 tick）低开销轮询一次，捕获 FTB Quests 发放/撤销个人 Stage 后的即时变更
PlayerEvents.tick(event => {
    const player = event.player
    if (player.age % 60 !== 0) return
    syncPlayerSixDim(player, true)
})

// 调试命令：/fib_dim（玩家可查看自身当前六维掩码与原型）
ServerEvents.commandRegistry(event => {
    const { commands: Commands } = event
    event.register(
        Commands.literal('fib_dim')
            .executes(ctx => {
                const player = ctx.source.player
                if (!player) return 0
                syncPlayerSixDim(player, false)
                const pdata = player.persistentData
                const mask = pdata.getInt('fib_dim_mask')
                const name = pdata.getString('fib_archetype_name')
                const desc = pdata.getString('fib_archetype_desc')
                const group = pdata.getString('fib_archetype_group')
                const active = FIB_DIM_STAGES.filter(d => (mask & d.bit) !== 0).map(d => d.name)
                player.tell(Text.of('§6=== 六维身份状态 ==='))
                player.tell(Text.of('§f原型称号：§e' + name + ' §7[' + group + '] (mask=' + mask + ')'))
                player.tell(Text.of('§f已点亮维度：§a' + (active.length ? active.join(' / ') : '无')))
                player.tell(Text.of('§7判词：「' + desc + '」'))
                return 1
            })
    )
})