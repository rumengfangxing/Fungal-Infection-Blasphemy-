// 机械动力：电子革命（Create: Electronic Revolution）整合包进阶联动配方
// 仅在检测到该模组已安装时生效，覆盖基础配方以衔接精致存储（RS）、孢子电路板与工艺与附加线材。
ServerEvents.recipes(event => {
    if (!Platform.isLoaded('create_electronic_revolution')) return

    const create = event.recipes.create

    const overrides = [
        'create_electronic_revolution:old_hard_drive',
        'create_electronic_revolution:storage_drive',
        'create_electronic_revolution:program_disk',
        'create_electronic_revolution:cable_spool',
        'create_electronic_revolution:control_terminal',
        'create_electronic_revolution:power_supply',
        'create_electronic_revolution:processor_rack',
        'create_electronic_revolution:storage_rack',
        'create_electronic_revolution:disk_writer',
        'create_electronic_revolution:microphone',
        'create_electronic_revolution:speaker',
        'create_electronic_revolution:warning_beacon',
        'create_electronic_revolution:network_connector',
        'create_electronic_revolution:wireless_terminal',
        'create_electronic_revolution:advanced_wireless_terminal',
        'create_electronic_revolution:wireless_relay',
        'create_electronic_revolution:radio_hub',
        'create_electronic_revolution:solid_cable',
        'create_electronic_revolution:node_cable_post'
    ]
    overrides.forEach(id => event.remove({ output: id }))

    // ==================== 一、基础电子元件与存储介质 ====================

    // 老旧硬盘
    event.shaped('create_electronic_revolution:old_hard_drive', [
        ' I ',
        'RWR',
        'IEI'
    ], {
        I: 'create:iron_sheet',
        R: 'minecraft:redstone',
        W: 'createaddition:copper_wire',
        E: 'create:electron_tube'
    })

    // 储存盘（序列装配：石英富铁 + 1k存储部件 + 硅×2 + 紫水晶晶体管 + 金板×2）
    const sdBase = 'refinedstorage:quartz_enriched_iron'
    create.sequenced_assembly([
        Item.of('create_electronic_revolution:storage_drive')
    ], sdBase, [
        create.deploying(sdBase, [sdBase, 'refinedstorage:1k_storage_part']),
        create.deploying(sdBase, [sdBase, 'refinedstorage:silicon']),
        create.deploying(sdBase, [sdBase, 'refinedstorage:silicon']),
        create.deploying(sdBase, [sdBase, 'create_electronic_revolution:amethyst_transistor']),
        create.deploying(sdBase, [sdBase, 'create:golden_sheet']),
        create.deploying(sdBase, [sdBase, 'create:golden_sheet']),
        create.pressing(sdBase, sdBase)
    ]).transitionalItem(sdBase).loops(1)

    // 程序磁盘 (×2)
    event.shaped('2x create_electronic_revolution:program_disk', [
        'ISI',
        ' R ',
        ' P '
    ], {
        I: 'create:iron_sheet',
        S: 'refinedstorage:silicon',
        R: 'minecraft:redstone',
        P: 'minecraft:paper'
    })

    // 节点线缆卷轴
    event.shaped('create_electronic_revolution:cable_spool', [
        ' R ',
        ' S ',
        ' R '
    ], {
        R: 'minecraft:redstone',
        S: 'createaddition:copper_spool'
    })

    // ==================== 二、机柜计算机核心 ====================

    // 控制终端
    event.shaped('create_electronic_revolution:control_terminal', [
        'GAG',
        'ECE',
        'BMB'
    ], {
        G: '#forge:glass_panes/colorless',
        A: 'create_electronic_revolution:amethyst_transistor',
        E: 'create:electron_tube',
        C: 'create:brass_casing',
        B: 'spore:circuit_board',
        M: 'create:precision_mechanism'
    })

    // 机柜供电器
    event.shaped('create_electronic_revolution:power_supply', [
        'ISI',
        'WCA',
        'WKS'
    ], {
        I: 'create:iron_sheet',
        S: 'create:shaft',
        W: 'createaddition:copper_wire',
        C: 'create:brass_casing',
        A: 'createaddition:modular_accumulator',
        K: 'createaddition:capacitor'
    })

    // 处理器架
    event.shaped('create_electronic_revolution:processor_rack', [
        'IAI',
        'WCA',
        'IBW'
    ], {
        I: 'create:iron_sheet',
        A: 'create_electronic_revolution:amethyst_transistor',
        W: 'createaddition:copper_wire',
        C: 'create:brass_casing',
        B: 'spore:circuit_board'
    })

    // 储存器架
    event.shaped('create_electronic_revolution:storage_rack', [
        'IHI',
        'RCR',
        'IMI'
    ], {
        I: 'create:iron_sheet',
        H: 'create_electronic_revolution:old_hard_drive',
        R: 'minecraft:redstone',
        C: 'create:brass_casing',
        M: 'refinedstorage:machine_casing'
    })

    // 磁盘写入器
    event.shaped('create_electronic_revolution:disk_writer', [
        'IEI',
        'WCW',
        'IRI'
    ], {
        I: 'create:iron_sheet',
        E: 'create:electron_tube',
        W: 'createaddition:copper_wire',
        C: 'create:andesite_casing',
        R: 'minecraft:redstone'
    })

    // ==================== 三、声光前端（铜线版） ====================

    // 工业麦克风
    event.shaped('create_electronic_revolution:microphone', [
        ' N ',
        'WQW',
        'IRI'
    ], {
        N: 'minecraft:iron_nugget',
        W: 'createaddition:copper_wire',
        Q: 'minecraft:note_block',
        I: 'minecraft:iron_ingot',
        R: 'minecraft:redstone'
    })

    // 工业音响
    event.shaped('create_electronic_revolution:speaker', [
        'IBI',
        'WCE',
        'IQI'
    ], {
        I: 'create:iron_sheet',
        B: 'minecraft:iron_bars',
        W: 'createaddition:copper_wire',
        C: 'create:andesite_casing',
        E: 'create:electron_tube',
        Q: 'minecraft:note_block'
    })

    // 旋转警报灯
    event.shaped('create_electronic_revolution:warning_beacon', [
        'GGG',
        'ILI',
        'WRT'
    ], {
        G: '#forge:glass',
        I: 'create:iron_sheet',
        L: 'minecraft:redstone_lamp',
        W: 'createaddition:copper_wire',
        R: 'create:iron_sheet',
        T: 'minecraft:redstone_torch'
    })

    // ==================== 四、无线通信与有线局域网 ====================

    // 网络连接器 (×2)
    event.shaped('2x create_electronic_revolution:network_connector', [
        'WEW',
        'BDB',
        '   '
    ], {
        W: 'createaddition:copper_wire',
        E: 'create:electron_tube',
        B: 'create:brass_sheet',
        D: 'create:display_link'
    })

    // 无线网络终端
    event.shaped('create_electronic_revolution:wireless_terminal', [
        ' L ',
        'BEB',
        'WRW'
    ], {
        L: 'minecraft:lightning_rod',
        B: 'create:brass_sheet',
        E: 'create:electron_tube',
        W: 'createaddition:copper_wire',
        R: 'create:redstone_link'
    })

    // 高级网络无线终端
    event.shaped('create_electronic_revolution:advanced_wireless_terminal', [
        'SAS',
        'GWG',
        'PMA'
    ], {
        S: 'create:sturdy_sheet',
        A: 'create_electronic_revolution:amethyst_transistor',
        G: 'createaddition:gold_wire',
        W: 'create_electronic_revolution:wireless_terminal',
        P: 'refinedstorage:basic_processor',
        M: 'create:precision_mechanism'
    })

    // 中继站 (×2)
    event.shaped('2x create_electronic_revolution:wireless_relay', [
        ' L ',
        'WCE',
        'WRW'
    ], {
        L: 'minecraft:lightning_rod',
        W: 'createaddition:copper_wire',
        C: 'create:copper_casing',
        E: 'create:electron_tube',
        R: 'create:redstone_link'
    })

    // 电波中枢
    event.shaped('create_electronic_revolution:radio_hub', [
        'LAL',
        'MCM',
        'BPA'
    ], {
        L: 'minecraft:lightning_rod',
        A: 'create_electronic_revolution:amethyst_transistor',
        M: 'create:precision_mechanism',
        C: 'create:brass_casing',
        B: 'spore:circuit_board',
        P: 'refinedstorage:improved_processor'
    })

    // 工业实体线缆 (×8)
    event.shaped('8x create_electronic_revolution:solid_cable', [
        'KKK',
        'WWW',
        'IKI'
    ], {
        K: 'minecraft:dried_kelp',
        W: 'createaddition:copper_wire',
        I: 'create:iron_sheet'
    })

    // 节点线缆接线柱 (×2)
    event.shaped('2x create_electronic_revolution:node_cable_post', [
        ' C ',
        'AWA',
        ' I '
    ], {
        C: 'minecraft:copper_ingot',
        A: 'create:andesite_alloy',
        W: 'createaddition:copper_wire',
        I: 'create:iron_sheet'
    })
})
