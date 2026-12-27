(function () {
    const $AdventureAPI = Java.loadClass('civil_adventure.api.AdventureAPI');

    function calcAssessedScore(rawScore, chunkCount) {
        if (global.calcFungalAssessmentScore) {
            return global.calcFungalAssessmentScore(rawScore, chunkCount);
        }
        let r = Math.max(0, Number(rawScore) || 0);
        let c = Math.max(1, Number(chunkCount) || 1);
        return r > 0 ? Math.round(Math.sqrt(r) * 6.0 + Math.sqrt(c) * 12.0) : 0;
    }

    ItemEvents.rightClicked('civil:civil_detector', event => {
        const { player, level } = event;
        if (!player || player.isFake() || level.isClientSide()) return;

        try {
            let pos = player.blockPosition();
            let intensity = $AdventureAPI.getScoreAt(level, pos);
            let pct = Math.round(intensity * 100);
            let isAdventure = intensity >= 0.5;

            let domFaction = $AdventureAPI.getDominantFaction(level, pos);
            let factionText = '§7[荒野/无统治]';
            let isCiv = false;
            if (domFaction != null) {
                isCiv = domFaction.isCivilization();
                let translatedName = Text.translate(domFaction.nameTranslationKey()).string;
                let path = String(domFaction.id().getPath());
                let colorPrefix = isCiv ? '§9'
                    : (path === 'fungal' ? '§c'
                    : (path === 'polar_sanctum' ? '§b' : '§6'));
                factionText = `${colorPrefix}[${translatedName}]`;
            }

            let buffedCount = $AdventureAPI.getBuffedEntityUUIDs().size();
            let zoneSize = $AdventureAPI.getZoneSize(level, pos);
            let rawScore = Math.round($AdventureAPI.getRawScoreAt(level, pos));
            let assessedScore = isCiv ? 0 : calcAssessedScore(rawScore, zoneSize);
            let center = $AdventureAPI.getZoneCenter(level, pos);
            let town = $AdventureAPI.getHostileTownAt(level, pos);
            let spreadBlocked = $AdventureAPI.isSpreadBlocked(level, pos);

            player.tell(`§e领地派系: ${factionText}`);
            player.tell(`§e威胁强度: ${isAdventure ? '§c■ 危险区' : '§7□ 安全区'} §f${pct}%`);
            if (isCiv) {
                player.tell(`§9文明建设分: §f${rawScore} §7(覆盖 ${zoneSize} 个区块 · 不计入感染广播)`);
            } else {
                player.tell(`§c危险评估分: §f${assessedScore} §7(原始聚落分 ${rawScore} · 覆盖 ${zoneSize} 个区块)`);
            }
            player.tell(`§e参考区域中心坐标: §f${center.getX()}, ${center.getY()}, ${center.getZ()}`);
            if (town != null) {
                let anchorInfo = town.anchorlessManaged() ? 'API托管' : `剩余锚点 ${town.anchors().size()}`;
                let dirText = town.directionId() && !town.directionId().isEmpty() ? town.directionId() : '默认';
                player.tell(`§4附近敌对城镇: §f${town.name()} §7[Tier ${town.tier()} | 方向: ${dirText} | ${anchorInfo}]`);
            }
            if (spreadBlocked) {
                player.tell('§b[压制场生效] §7当前区域已开启蔓延封锁');
            }
            player.tell(`§e全局受危险区影响的生物总数: §f${buffedCount} 个`);
            if (global.getFungalGlobalScaling) {
                let sc = global.getFungalGlobalScaling(String(level.getDimension()));
                if (sc && sc.stage > 0) {
                    player.tell(`§d全局菌群动态强度: §fStage ${sc.stage} §7(生命 +${Math.round(sc.hp * 100)}% / 攻击 +${Math.round(sc.atk * 100)}% / 破甲 +${sc.armorPierce}${sc.armorShred > 0 ? ` / 碎甲 +${Math.round(sc.armorShred * 100)}%` : ''}${sc.frostResistAmp >= 0 ? ` / 冻抗 ${sc.frostResistAmp + 1}级` : ''} / 心智·母皇体型 ${(1 + (sc.bossSizeAdd || 0)).toFixed(2)}x)`);
                } else {
                    player.tell('§d全局菌群动态强度: §aStage 0 §7(未激活)');
                }
            }
            player.tell('§6========================');
        } catch (err) {
            player.tell(`§c探测器异常: ${err}`);
        }
    });
})();
