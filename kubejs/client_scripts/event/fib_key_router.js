// FIB Layer-2 动态按键冲突路由与情境提示 (Minecraft 1.20.1 Forge / KubeJS 6 + SKP)
// 路由表数据驱动路径: kubejs/config/fib_keyroute.json
// 调试指令: /fibkeys | /fibkeys off | /fibkeys on | /fibkeys reload

(function () {
    const CONFIG_PATH = 'kubejs/config/fib_keyroute.json';

    function safeLoadClass(name) {
        try {
            return Java.loadClass(name);
        } catch (e) {
            return null;
        }
    }

    const Minecraft = safeLoadClass('net.minecraft.client.Minecraft');
    const Commands = safeLoadClass('net.minecraft.commands.Commands');
    const Component = safeLoadClass('net.minecraft.network.chat.Component');
    const ForgeRegistries = safeLoadClass('net.minecraftforge.registries.ForgeRegistries');
    const LivingEntity = safeLoadClass('net.minecraft.world.entity.LivingEntity');
    const EntityHitResult = safeLoadClass('net.minecraft.world.phys.EntityHitResult');

    // Layer-1 FIB_MOD & 第三方情境探测器（全部安全降级）
    const FibKeyBindings = safeLoadClass('com.fib.fib.client.KeyBindings');
    const NukeCallerClientHandler = safeLoadClass('com.fib.fib.client.render.custom.nuke.NukeCallerClientHandler');
    const ClientFungifiedState = safeLoadClass('com.fib.fib.fungified.client.ClientFungifiedState');
    const ClientRtsController = safeLoadClass('com.rtsbuilding.rtsbuilding.client.controller.ClientRtsController');
    const SmartKeyPrompts = safeLoadClass('com.mafuyu404.smartkeyprompts.SmartKeyPrompts');

    let config = null;
    let goetyRegex = /^goety(_revelation|legacy)?:.*(_staff|_wand|_scroll)$/;
    let neverTouchExactSet = {};
    let instantCtxSet = {};
    let turretEntitySet = {};
    let hookFallbackSet = {};

    let routerEnabled = true;
    let tickCounter = 0;
    let lastStateKey = null;
    let pendingStateKey = null;
    let pendingTicks = 0;
    let lastCtx = 'default';
    let lastFungified = false;
    let lastAimingSpore = false;
    let lastActiveBundle = 'key.ezactions.bundle.fib_main';
    let disabledMap = {};

    let lastDimKey = null;
    let lastPlayerId = -1;
    let wasInSettingsScreen = false;

    function loadConfig() {
        try {
            const raw = JsonIO.read(CONFIG_PATH);
            if (raw) {
                config = raw;
            }
        } catch (e) {
            console.error('[FIB-KeyRouter] 读取配置失败: ' + e);
        }
        if (!config) {
            config = {
                debounceTicks: 2,
                instantContexts: ['turret', 'nuke_view', 'rts', 'vehicle_goety', 'vehicle_aircraft', 'vehicle_maid', 'vehicle_other'],
                neverTouchPrefixes: ['key.jei.', 'key.rsi.', 'key.trashslot.', 'key.sophisticatedcore.', 'key.ftbquests.', 'key.hotbar.'],
                neverTouchExact: [],
                turretEntities: ['fib_mod:modular_turret', 'fib_mod:hellfire_turret'],
                hookItemFallback: ['fib_mod:basic_hook', 'fib_mod:dual_hook', 'fib_mod:grappling_hook_gun'],
                nukeCallerItem: 'fib_mod:nuke_caller',
                gunItem: 'tacz:modern_kinetic_gun',
                goetyCastRegex: '^goety(_revelation|legacy)?:.*(_staff|_wand|_scroll)$',
                smartWheelBundles: {},
                routes: {},
                prompts: {}
            };
        }

        neverTouchExactSet = {};
        const exactArr = config.neverTouchExact || [];
        for (let i = 0; i < exactArr.length; i++) {
            neverTouchExactSet[String(exactArr[i])] = true;
        }

        instantCtxSet = {};
        const instArr = config.instantContexts || [];
        for (let i = 0; i < instArr.length; i++) {
            instantCtxSet[String(instArr[i])] = true;
        }

        turretEntitySet = {};
        const turArr = config.turretEntities || [];
        for (let i = 0; i < turArr.length; i++) {
            turretEntitySet[String(turArr[i])] = true;
        }

        hookFallbackSet = {};
        const hookArr = config.hookItemFallback || [];
        for (let i = 0; i < hookArr.length; i++) {
            hookFallbackSet[String(hookArr[i])] = true;
        }

        try {
            if (config.goetyCastRegex) {
                goetyRegex = new RegExp(String(config.goetyCastRegex));
            }
        } catch (e) {
            goetyRegex = /^goety(_revelation|legacy)?:.*(_staff|_wand|_scroll)$/;
        }
    }

    function isNeverTouch(desc) {
        if (neverTouchExactSet[desc]) return true;
        const prefixes = config.neverTouchPrefixes || [];
        for (let i = 0; i < prefixes.length; i++) {
            if (desc.indexOf(String(prefixes[i])) === 0) return true;
        }
        return false;
    }

    function getEntityTypeId(entity) {
        if (!entity) return '';
        try {
            if (ForgeRegistries && ForgeRegistries.ENTITY_TYPES) {
                const rl = ForgeRegistries.ENTITY_TYPES.getKey(entity.getType());
                if (rl) return String(rl);
            }
        } catch (e) {}
        return '';
    }

    function getItemId(stack) {
        if (!stack || stack.isEmpty()) return '';
        try {
            if (ForgeRegistries && ForgeRegistries.ITEMS) {
                const rl = ForgeRegistries.ITEMS.getKey(stack.getItem());
                if (rl) return String(rl);
            }
        } catch (e) {}
        return '';
    }

    function isRtsEnabled() {
        if (!ClientRtsController) return false;
        try {
            const ctrl = ClientRtsController.get();
            return ctrl != null && Boolean(ctrl.isEnabled());
        } catch (e) {
            return false;
        }
    }

    function isNukeTopdown() {
        if (!NukeCallerClientHandler) return false;
        try {
            return Boolean(NukeCallerClientHandler.isTopdown());
        } catch (e) {
            return false;
        }
    }

    function isHoldingHook(player, mainId, offId) {
        if (FibKeyBindings) {
            try {
                return Boolean(FibKeyBindings.isHoldingHook(player));
            } catch (e) {}
        }
        return Boolean(hookFallbackSet[mainId] || hookFallbackSet[offId]);
    }

    function isHoldingNukeCaller(player, mainId) {
        if (NukeCallerClientHandler) {
            try {
                return Boolean(NukeCallerClientHandler.isHoldingCaller(player));
            } catch (e) {}
        }
        return mainId === String(config.nukeCallerItem || 'fib_mod:nuke_caller');
    }

    function getFungifiedStage() {
        if (!ClientFungifiedState) return 0;
        try {
            return Number(ClientFungifiedState.getStage()) || 0;
        } catch (e) {
            return 0;
        }
    }

    function isAimingAtSporeMob(mc) {
        try {
            const hit = mc.hitResult;
            if (!hit || !EntityHitResult || !(hit instanceof EntityHitResult)) return false;
            const target = hit.getEntity();
            if (!target) return false;
            if (LivingEntity && !(target instanceof LivingEntity)) return false;
            const tid = getEntityTypeId(target);
            return tid.indexOf('spore:') === 0;
        } catch (e) {
            return false;
        }
    }

    function detectContext(mc, player) {
        // 1. turret
        const vehicle = player.getVehicle();
        if (vehicle) {
            const vid = getEntityTypeId(vehicle);
            if (turretEntitySet[vid]) return 'turret';
        }

        // 2. nuke_view
        if (isNukeTopdown()) return 'nuke_view';

        // 3. rts
        if (isRtsEnabled()) return 'rts';

        // 4. vehicle (按命名空间细分)
        if (vehicle) {
            const vid = getEntityTypeId(vehicle);
            if (vid.indexOf('goety') === 0) return 'vehicle_goety';
            if (vid.indexOf('immersive_aircraft:') === 0) return 'vehicle_aircraft';
            if (vid.indexOf('touhou_little_maid:') === 0) return 'vehicle_maid';
            return 'vehicle_other';
        }

        const mainStack = player.getMainHandItem();
        const offStack = player.getOffhandItem();
        const mainId = getItemId(mainStack);
        const offId = getItemId(offStack);

        // 5. gun
        if (mainId === String(config.gunItem || 'tacz:modern_kinetic_gun')) return 'gun';

        // 6. hook
        if (isHoldingHook(player, mainId, offId)) return 'hook';

        // 7. nuke_item
        if (isHoldingNukeCaller(player, mainId)) return 'nuke_item';

        // 8. goety_cast
        if (mainId && goetyRegex.test(mainId)) return 'goety_cast';

        // 9. biomancy
        if (mainId && mainId.indexOf('biomancy:') === 0) return 'biomancy';

        // 11. default
        return 'default';
    }

    function resolveActiveBundle(ctx, fungified) {
        const bundles = config.smartWheelBundles || {};
        if (ctx === 'default' && fungified && bundles.fungified) {
            return String(bundles.fungified);
        }
        if (bundles[ctx]) return String(bundles[ctx]);
        return String(bundles['default'] || 'key.ezactions.bundle.fib_main');
    }

    function buildActiveTokens(ctx, fungified, aimingSpore, activeBundle) {
        const tokens = {};
        tokens[ctx] = true;

        // V 键归属：主情境占用 V 时优先主情境；default 下真菌化瞄准孢子生物优先吞噬，否则处决
        const mainClaimsV = (ctx === 'gun' || ctx === 'nuke_item' || ctx === 'nuke_view' || ctx === 'biomancy');
        if (ctx === 'default') {
            if (fungified && aimingSpore) {
                tokens['overlay_fungified_v'] = true;
            } else {
                tokens['default_execute'] = true;
            }
        } else if (fungified && !mainClaimsV) {
            tokens['overlay_fungified_v'] = true;
        }

        // H 键归属：主情境不占用 H 时归真菌再生
        const mainClaimsH = (ctx === 'gun' || ctx === 'hook' || ctx === 'turret' || ctx === 'goety_cast' || ctx === 'vehicle_goety');
        if (fungified && !mainClaimsH) {
            tokens['overlay_fungified_h'] = true;
        }

        // 智能轮盘 bundle 放行标记
        if (activeBundle && activeBundle.indexOf('key.ezactions.bundle.') === 0) {
            const shortId = activeBundle.substring('key.ezactions.bundle.'.length);
            tokens['bundle_' + shortId] = true;
        }

        return tokens;
    }

    function safeReset() {
        try {
            if (typeof SKP$KeyUtils !== 'undefined' && SKP$KeyUtils) {
                SKP$KeyUtils.enableAllKeyMapping();
            }
        } catch (e) {}
        disabledMap = {};
        lastStateKey = null;
        pendingStateKey = null;
        pendingTicks = 0;
    }

    function applyRouting(ctx, fungified, aimingSpore) {
        if (typeof SKP$KeyUtils === 'undefined' || !SKP$KeyUtils) return;

        const activeBundle = resolveActiveBundle(ctx, fungified);
        lastActiveBundle = activeBundle;
        const activeTokens = buildActiveTokens(ctx, fungified, aimingSpore, activeBundle);

        const routes = config.routes || {};
        const keyGroups = {};

        for (let desc in routes) {
            if (!Object.prototype.hasOwnProperty.call(routes, desc)) continue;
            if (isNeverTouch(desc)) continue;

            let physKey = '';
            try {
                physKey = String(SKP$KeyUtils.getKeyByDesc(desc));
            } catch (e) {
                continue;
            }
            if (!physKey || physKey === 'key.keyboard.unknown' || physKey === 'null') continue;

            if (!keyGroups[physKey]) keyGroups[physKey] = [];
            keyGroups[physKey].push(desc);
        }

        const nextDisabled = {};
        for (let physKey in keyGroups) {
            if (!Object.prototype.hasOwnProperty.call(keyGroups, physKey)) continue;
            const group = keyGroups[physKey];
            const isBundleGroup = group.length === 1 && group[0].indexOf('key.ezactions.bundle.fib_') === 0;

            // 单绑定且非智能轮盘 bundle：玩家已改键到无冲突键位，不干预
            if (group.length <= 1 && !isBundleGroup) continue;

            for (let i = 0; i < group.length; i++) {
                const desc = group[i];
                const allowedCtxs = routes[desc] || [];
                let allowed = false;
                for (let j = 0; j < allowedCtxs.length; j++) {
                    if (activeTokens[String(allowedCtxs[j])]) {
                        allowed = true;
                        break;
                    }
                }
                if (!allowed) {
                    nextDisabled[desc] = true;
                }
            }
        }

        // 仅应用差异
        for (let desc in disabledMap) {
            if (Object.prototype.hasOwnProperty.call(disabledMap, desc) && !nextDisabled[desc]) {
                try {
                    SKP$KeyUtils.enableKeyMapping(desc);
                } catch (e) {}
            }
        }
        for (let desc in nextDisabled) {
            if (Object.prototype.hasOwnProperty.call(nextDisabled, desc) && !disabledMap[desc]) {
                try {
                    SKP$KeyUtils.disableKeyMapping(desc);
                } catch (e) {}
            }
        }

        disabledMap = nextDisabled;
    }

    function pushPrompt(keyDesc, langKey) {
        try {
            if (typeof SKP$PromptUtils !== 'undefined' && SKP$PromptUtils) {
                SKP$PromptUtils.custom('fib_ctx', keyDesc, langKey);
                return;
            }
        } catch (e) {}
        try {
            if (SmartKeyPrompts) {
                SmartKeyPrompts.custom('fib_ctx', keyDesc, langKey);
            }
        } catch (e) {}
    }

    function emitPrompts(player) {
        const promptsMap = config.prompts || {};
        if (lastCtx === 'default') {
            // default 情境下零噪音：仅空手潜行时提示智能轮盘，或真菌化瞄准孢子生物时提示吞噬
            if (lastFungified && lastAimingSpore) {
                pushPrompt('key.fib_mod.skill_fungified_devour', 'key.fib_prompt.fungified_devour');
            }
            if (player.isShiftKeyDown() && player.getMainHandItem().isEmpty()) {
                pushPrompt(lastActiveBundle, 'key.fib_prompt.smart_wheel');
            }
            return;
        }

        const list = promptsMap[lastCtx];
        if (!list || list.length === 0) return;

        // 最多 5 条（含最后一行情境轮盘）
        let count = 0;
        for (let i = 0; i < list.length && count < 5; i++) {
            const pair = list[i];
            if (pair && pair.length >= 2) {
                pushPrompt(String(pair[0]), String(pair[1]));
                count++;
            }
        }
    }

    function isSettingsScreen(screen) {
        if (!screen) return false;
        try {
            const clsName = String(screen.getClass().getSimpleName());
            return clsName.indexOf('KeyBind') !== -1 ||
                clsName.indexOf('Controls') !== -1 ||
                clsName.indexOf('Options') !== -1 ||
                clsName.indexOf('Preset') !== -1;
        } catch (e) {
            return false;
        }
    }

    loadConfig();

    ClientEvents.loggedIn(() => {
        safeReset();
    });

    ClientEvents.loggedOut(() => {
        safeReset();
        lastDimKey = null;
        lastPlayerId = -1;
    });

    ClientEvents.tick(() => {
        if (!Minecraft) return;
        const mc = Minecraft.getInstance();
        if (!mc || !mc.player || !mc.level) return;

        const player = mc.player;

        // 安全复位：切换维度、死亡重生
        const dimKey = String(mc.level.dimension().location());
        const pid = Number(player.getId());
        if (dimKey !== lastDimKey || pid !== lastPlayerId || !player.isAlive()) {
            lastDimKey = dimKey;
            lastPlayerId = pid;
            safeReset();
            if (!player.isAlive()) return;
        }

        // 有界面打开时暂停路由；若是按键/设置界面先复位放行
        if (mc.screen != null) {
            if (isSettingsScreen(mc.screen)) {
                if (!wasInSettingsScreen) {
                    wasInSettingsScreen = true;
                    safeReset();
                }
            }
            return;
        } else if (wasInSettingsScreen) {
            wasInSettingsScreen = false;
            lastStateKey = null;
        }

        if (!routerEnabled) return;

        // 每 2 tick 采样一次情境（提示每 tick 刷新以匹配 SKP 帧队列）
        tickCounter++;
        if (tickCounter % 2 === 0 || lastStateKey === null) {
            const ctx = detectContext(mc, player);
            const fungified = getFungifiedStage() > 0;
            const aimingSpore = (ctx === 'default' && fungified) ? isAimingAtSporeMob(mc) : false;
            const stateKey = ctx + '|' + (fungified ? 'F' : '-') + '|' + (aimingSpore ? 'S' : '-');

            if (stateKey !== lastStateKey) {
                const debounce = instantCtxSet[ctx] ? 0 : (Number(config.debounceTicks) || 2);
                if (debounce <= 0 || lastStateKey === null) {
                    lastStateKey = stateKey;
                    lastCtx = ctx;
                    lastFungified = fungified;
                    lastAimingSpore = aimingSpore;
                    pendingStateKey = null;
                    pendingTicks = 0;
                    applyRouting(ctx, fungified, aimingSpore);
                } else {
                    if (pendingStateKey === stateKey) {
                        pendingTicks += 2;
                        if (pendingTicks >= debounce) {
                            lastStateKey = stateKey;
                            lastCtx = ctx;
                            lastFungified = fungified;
                            lastAimingSpore = aimingSpore;
                            pendingStateKey = null;
                            pendingTicks = 0;
                            applyRouting(ctx, fungified, aimingSpore);
                        }
                    } else {
                        pendingStateKey = stateKey;
                        pendingTicks = 0;
                    }
                }
            } else {
                pendingStateKey = null;
                pendingTicks = 0;
            }
        }

        emitPrompts(player);
    });

    // 客户端调试指令：/fibkeys [off|on|reload]
    if (Commands && Component) {
        try {
            ForgeEvents.onEvent('net.minecraftforge.client.event.RegisterClientCommandsEvent', event => {
                const dispatcher = event.getDispatcher();
                dispatcher.register(
                    Commands.literal('fibkeys')
                        .executes(ctx => {
                            const disabledList = Object.keys(disabledMap);
                            const msg = '§6[FIB路由] §f状态=' + (routerEnabled ? '§a开启' : '§c关闭') +
                                ' §f情境=§e' + lastCtx +
                                (lastFungified ? ' §d(+真菌化)' : '') +
                                ' §f轮盘=§b' + lastActiveBundle.replace('key.ezactions.bundle.', '') +
                                ' §f已禁用(' + disabledList.length + '): §7' + (disabledList.length > 0 ? disabledList.join(', ') : '无');
                            ctx.getSource().sendSuccess(() => Component.literal(msg), false);
                            return 1;
                        })
                        .then(Commands.literal('off').executes(ctx => {
                            routerEnabled = false;
                            safeReset();
                            ctx.getSource().sendSuccess(() => Component.literal('§6[FIB路由] §c已关闭并恢复全部按键绑定。'), false);
                            return 1;
                        }))
                        .then(Commands.literal('on').executes(ctx => {
                            routerEnabled = true;
                            safeReset();
                            ctx.getSource().sendSuccess(() => Component.literal('§6[FIB路由] §a已重新开启。'), false);
                            return 1;
                        }))
                        .then(Commands.literal('reload').executes(ctx => {
                            loadConfig();
                            safeReset();
                            ctx.getSource().sendSuccess(() => Component.literal('§6[FIB路由] §a已重新加载 fib_keyroute.json 并重置路由。'), false);
                            return 1;
                        }))
                );
            });
        } catch (e) {
            console.error('[FIB-KeyRouter] 注册 /fibkeys 客户端指令失败: ' + e);
        }
    }
})();
