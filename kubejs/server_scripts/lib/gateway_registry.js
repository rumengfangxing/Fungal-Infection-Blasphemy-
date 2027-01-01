// priority: 100
// FIB 永恒之门特征 NBT 封装与 Goety 仪式直召传送门实体核心库（单一事实来源）
(function () {
    const NAMESPACE = 'fibgateway';
    const VALID_CATEGORIES = new Set(['boss', 'relic', 'collective', 'endless', 'heartbeat']);
    const DIRECT_SUMMON_KEY = 'fib_direct_summon';
    const Y_OFFSET_KEY = 'fib_summon_y_offset';

    /**
     * 构造并校验合法传送门 ID（杜绝命名空间手误导致 Errored Gate Pearl）
     */
    function makeGatewayId(category, name) {
        if (!VALID_CATEGORIES.has(category)) {
            throw new Error(`[FIBGateway] 非法分类 "${category}"，仅允许: boss / relic / collective / endless`);
        }
        return `${NAMESPACE}:${category}/${name}`;
    }

    /**
     * 获取带特征 NBT 的传送门珍珠物品（用于工作台配方、战利品或脚本发放）
     */
    function pearlStack(category, name) {
        const gwId = makeGatewayId(category, name);
        return Item.of('gateways:gate_pearl', { gateway: gwId });
    }

    /**
     * 获取带特征 NBT 的原生配方结果 JSON（产物为物理珍珠物品）
     */
    function pearlResultJson(category, name, extraNbt) {
        const gwId = makeGatewayId(category, name);
        const nbt = { gateway: gwId };
        if (extraNbt) {
            Object.keys(extraNbt).forEach(k => {
                nbt[k] = extraNbt[k];
            });
        }
        return {
            item: 'gateways:gate_pearl',
            nbt: nbt
        };
    }

    /**
     * 获取带直召标记的特征 NBT 配方结果 JSON
     * - JEI 中仍完整展示对应传送门珍珠的图标、译名、祭坛材料与灵魂消耗
     * - 仪式完成时由 GoetyEvents.modifyRitual 的 onFinish 钩子拦截，清空祭坛槽位并直接召唤传送门实体
     */
    function directSummonResultJson(category, name, yOffset) {
        const extra = {};
        extra[DIRECT_SUMMON_KEY] = 1;
        if (yOffset != null) {
            extra[Y_OFFSET_KEY] = Number(yOffset);
        }
        return pearlResultJson(category, name, extra);
    }

    /**
     * 标准化注册 Goety 仪式 -> 仪式完成时直接在黑暗祭坛上方召唤永恒之门实体
     */
    function registerDirectSummonRitual(event, cfg) {
        const recipe = {
            type: 'goety:ritual',
            ritual_type: 'goety:craft',
            activation_item: typeof cfg.activation === 'string' ? { item: cfg.activation } : cfg.activation,
            craftType: cfg.craftType || 'magic',
            soulCost: cfg.soulCost != null ? cfg.soulCost : 10,
            duration: cfg.duration != null ? cfg.duration : 25,
            ingredients: cfg.ingredients.map(ing => (typeof ing === 'string' ? { item: ing } : ing)),
            result: directSummonResultJson(cfg.category, cfg.name, cfg.yOffset)
        };
        if (cfg.research) {
            recipe.research = cfg.research;
        }
        event.custom(recipe).id(`${NAMESPACE}:ritual/summon_${cfg.category}_${cfg.name}`);
    }

    /**
     * 可选：标准化注册 Goety 仪式 -> 合成物理传送门珍珠物品（不直召实体）
     */
    function registerPearlRitual(event, cfg) {
        const recipe = {
            type: 'goety:ritual',
            ritual_type: 'goety:craft',
            activation_item: typeof cfg.activation === 'string' ? { item: cfg.activation } : cfg.activation,
            craftType: cfg.craftType || 'magic',
            soulCost: cfg.soulCost != null ? cfg.soulCost : 10,
            duration: cfg.duration != null ? cfg.duration : 25,
            ingredients: cfg.ingredients.map(ing => (typeof ing === 'string' ? { item: ing } : ing)),
            result: pearlResultJson(cfg.category, cfg.name)
        };
        if (cfg.research) {
            recipe.research = cfg.research;
        }
        event.custom(recipe).id(`${NAMESPACE}:ritual/pearl_${cfg.category}_${cfg.name}`);
    }

    function extractDirectSummonMeta(stack) {
        if (!stack || stack.isEmpty()) return null;
        const tag = stack.nbt || (typeof stack.getTag === 'function' ? stack.getTag() : null);
        if (!tag) return null;
        const isDirect = typeof tag.getBoolean === 'function'
            ? tag.getBoolean(DIRECT_SUMMON_KEY)
            : Boolean(tag[DIRECT_SUMMON_KEY]);
        if (!isDirect) return null;
        const gwId = typeof tag.getString === 'function'
            ? String(tag.getString('gateway'))
            : String(tag.gateway || '');
        if (!gwId) return null;
        let yOffset = 1.5;
        if (typeof tag.contains === 'function' && tag.contains(Y_OFFSET_KEY)) {
            yOffset = Number(tag.getDouble(Y_OFFSET_KEY));
        } else if (tag[Y_OFFSET_KEY] != null) {
            yOffset = Number(tag[Y_OFFSET_KEY]);
        }
        return { gateway: gwId, yOffset: yOffset };
    }

    function getDimensionId(world) {
        try {
            const dim = typeof world.dimension === 'function' ? world.dimension() : world.dimension;
            if (dim && typeof dim.location === 'function') {
                return String(dim.location());
            }
            return String(dim);
        } catch (e) {
            return 'minecraft:overworld';
        }
    }

    function clearAltarDirectSummonPearl(world, darkAltarPos, tileEntity) {
        let foundMeta = null;
        if (!tileEntity || !tileEntity.itemStackHandler) return foundMeta;
        try {
            tileEntity.itemStackHandler.ifPresent(handler => {
                const slot0 = handler.getStackInSlot(0);
                const meta = extractDirectSummonMeta(slot0);
                if (meta) {
                    foundMeta = meta;
                    handler.setStackInSlot(0, Item.EMPTY);
                    if (typeof tileEntity.setChanged === 'function') {
                        tileEntity.setChanged();
                    }
                    if (typeof world.sendBlockUpdated === 'function' && tileEntity.blockState) {
                        world.sendBlockUpdated(darkAltarPos, tileEntity.blockState, tileEntity.blockState, 3);
                    }
                }
            });
        } catch (err) {
            console.error(`[FIBGateway] 清理祭坛直召珍珠失败: ${err}`);
        }
        return foundMeta;
    }

    /**
     * 在 GoetyEvents.modifyRitual 中为指定 craftType 挂载「仪式完成直召传送门实体」钩子
     * 注：kubejs_goety 的 modifyRitual 会完整保留原仪式的方块条件、JEI 图标与原有回调
     */
    function bindDirectSummonTypes(event, craftTypes) {
        const uniqueTypes = Array.from(new Set(craftTypes || []));
        uniqueTypes.forEach(craftType => {
            event.modify(craftType, ritual => {
                ritual.setOnFinish((world, darkAltarPos, tileEntity, castingPlayer, activationItem) => {
                    if (!world || world.isClientSide()) return;
                    if (castingPlayer && typeof castingPlayer.isFake === 'function' && castingPlayer.isFake()) return;

                    let meta = null;
                    try {
                        if (tileEntity && typeof tileEntity.getCurrentRitualRecipe === 'function') {
                            const recipe = tileEntity.getCurrentRitualRecipe();
                            if (recipe && typeof recipe.getResultItem === 'function') {
                                const resStack = recipe.getResultItem(world.registryAccess());
                                meta = extractDirectSummonMeta(resStack);
                            }
                        }
                    } catch (e) {
                        // 回退至祭坛槽位读取
                    }

                    if (!meta) {
                        meta = clearAltarDirectSummonPearl(world, darkAltarPos, tileEntity);
                    }

                    const server = world.server || (typeof world.getServer === 'function' ? world.getServer() : null);
                    if (!server) return;

                    // 延迟 1 tick 确保 CraftRitual 已将产物写入祭坛槽位，再清空珍珠并开启真实传送门实体
                    server.scheduleInTicks(1, () => {
                        const slotMeta = clearAltarDirectSummonPearl(world, darkAltarPos, tileEntity);
                        const finalMeta = meta || slotMeta;
                        if (!finalMeta) return;

                        const dimId = getDimensionId(world);
                        const x = (darkAltarPos.x + 0.5).toFixed(2);
                        const y = (darkAltarPos.y + finalMeta.yOffset).toFixed(2);
                        const z = (darkAltarPos.z + 0.5).toFixed(2);
                        const cmd = `execute in ${dimId} run open_gateway ${x} ${y} ${z} ${finalMeta.gateway}`;
                        server.runCommandSilent(cmd);
                    });
                });
            });
        });
    }

    global.FIBGateway = {
        id: makeGatewayId,
        pearlStack: pearlStack,
        pearlResultJson: pearlResultJson,
        directSummonResultJson: directSummonResultJson,
        registerDirectSummonRitual: registerDirectSummonRitual,
        registerPearlRitual: registerPearlRitual,
        bindDirectSummonTypes: bindDirectSummonTypes,
        // 兼容别名：默认即直召传送门实体
        registerRitual: registerDirectSummonRitual
    };
})();
