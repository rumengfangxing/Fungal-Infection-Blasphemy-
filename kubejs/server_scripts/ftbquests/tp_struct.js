const $ResourceKey = Java.loadClass('net.minecraft.resources.ResourceKey')
const $Registries = Java.loadClass('net.minecraft.core.registries.Registries')
const $HolderSet = Java.loadClass('net.minecraft.core.HolderSet')

let $MegaStructureManager = null
try {
    $MegaStructureManager = Java.loadClass('com.freefish.torchesbecomesunlight.server.gameframework.mega.MegaStructureManager')
} catch (e) {
    // torchesbecomesunlight not present
}

const TORCHES_MEGA_STRUCTURE_MAP = {
    'rhode_island_office': ['plain_rodes_office', 'snow_rodes_office'],
    'rhodes_island_office': ['plain_rodes_office', 'snow_rodes_office'],
    'plain_rodes_office': ['plain_rodes_office'],
    'snow_rodes_office': ['snow_rodes_office'],
    'snow_guerrilla_camp': ['snow_guerrilla_camp'],
    'sankta_holy_city': ['sankta_holy_city']
}

FTBQuestsEvents.customReward("", event => {
    const tags = event.reward.tags
    if (tags.isEmpty()) {
        console.warn('奖励tag填写错误')
        return
    }
    const tagArray = tags.toArray()
    switch (tagArray[0]) {
        case 'tp_struct':
            if (tagArray.length < 3) {
                console.warn(`${event.reward.title.string} 的结构tag填写错误`)
                return
            }
            teleportToStructure(event.player, tagArray[1] + ':' + tagArray[2], tagArray[3])
            break
        default:
            console.warn(`${event.reward.title.string} 的奖励类型 ${tagArray[0]} 不存在`)
            break
    }
})

/**
 * @param {Internal.Player} player
 * @param {string} structureName
 * @param {string} searchChunkRadius
 */
function teleportToStructure(player, structureName, searchChunkRadius) {
    searchChunkRadius = parseInt(searchChunkRadius, 10)
    if (!searchChunkRadius) searchChunkRadius = 200
    let level = player.getLevel()

    let structureRegistry = level.registryAccess().registryOrThrow($Registries.STRUCTURE)
    let structureKey = $ResourceKey.create(structureRegistry.key(), structureName)
    let holder = structureRegistry.getHolder(structureKey)
    holder.map(h => {
        let holderSet = $HolderSet.direct([h])

        let pair = level.getChunkSource().getGenerator().findNearestMapStructure(level, holderSet, player.blockPosition(), searchChunkRadius, false)
        if (pair == null) {
            player.sendSystemMessage('范围内没有找到结构')
            return
        }

        let pos = pair.getFirst()
        teleportPlayerToPos(player, level, pos)
    }).orElseGet(() => {
        if (!tryTeleportToTorchesMegaStructure(player, level, structureName)) {
            console.warn(`结构 ${structureName} 不存在`)
        }
    })
}

/**
 * @param {Internal.Player} player
 * @param {Internal.ServerLevel} level
 * @param {Internal.BlockPos} pos
 */
function teleportPlayerToPos(player, level, pos) {
    player.potionEffects.add('minecraft:slow_falling', 45 * 20, 0)
    player.teleportTo(level.dimension, pos.getX() + 0.5, 180, pos.getZ() + 0.5, player.yaw, player.pitch)
}

/**
 * @param {Internal.Player} player
 * @param {Internal.ServerLevel} level
 * @param {string} structureName
 * @returns {boolean}
 */
function tryTeleportToTorchesMegaStructure(player, level, structureName) {
    const prefix = 'torchesbecomesunlight:'
    if (!structureName.startsWith(prefix)) return false

    const shortId = structureName.slice(prefix.length)
    const megaIds = TORCHES_MEGA_STRUCTURE_MAP[shortId]
    if (!megaIds) return false

    if (!$MegaStructureManager || !$MegaStructureManager.INSTANCE) {
        console.warn(`MegaStructureManager 不可用，无法定位 ${structureName}`)
        return true
    }

    const playerPos = player.blockPosition()
    const dimLoc = level.dimension
    let nearestPos = null
    let nearestDistSqr = Infinity

    for (let i = 0; i < megaIds.length; i++) {
        let anchor = $MegaStructureManager.INSTANCE.findNearestNaturalAnchor(dimLoc, megaIds[i], playerPos)
        if (anchor == null) continue
        let origin = anchor.origin()
        if (origin == null) continue
        let distSqr = origin.distSqr(playerPos)
        if (distSqr < nearestDistSqr) {
            nearestDistSqr = distSqr
            nearestPos = origin
        }
    }

    if (nearestPos == null) {
        player.sendSystemMessage('范围内没有找到结构')
        return true
    }

    teleportPlayerToPos(player, level, nearestPos)
    return true
}