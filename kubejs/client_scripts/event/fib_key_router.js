// FIB Layer-2 动态按键冲突路由、智能轮盘与情境提示 (Minecraft 1.20.1 Forge / KubeJS 6 + SKP + EZActions)
// 路由表数据驱动路径: kubejs/config/fib_keyroute.json
// 调试指令 (由 startup_scripts/register/keybind.js 注册并转发): /fibkeys | /fibkeys off | /fibkeys on | /fibkeys reload

(function () {
    var CONFIG_PATH = 'kubejs/config/fib_keyroute.json';

    function safeLoadClass(name) {
        try {
            return Java.loadClass(name);
        } catch (e) {
            return null;
        }
    }

    var Minecraft = safeLoadClass('net.minecraft.client.Minecraft');
    var Screen = safeLoadClass('net.minecraft.client.gui.screens.Screen');
    var ForgeRegistries = safeLoadClass('net.minecraftforge.registries.ForgeRegistries');
    var KeyModifier = safeLoadClass('net.minecraftforge.client.settings.KeyModifier');
    var LivingEntity = safeLoadClass('net.minecraft.world.entity.LivingEntity');
    var EntityHitResult = safeLoadClass('net.minecraft.world.phys.EntityHitResult');

    // EZActions API & 屏幕句柄
    var EzActions = safeLoadClass('org.z2six.ezactions.api.EzActions');
    var RadialMenuScreen = safeLoadClass('org.z2six.ezactions.gui.RadialMenuScreen');
    var EZKeyboardHandler = safeLoadClass('org.z2six.ezactions.handler.KeyboardHandler');

    // Layer-1 FIB_MOD & 第三方情境探测器（全部安全降级）
    var FibKeyBindings = safeLoadClass('com.fib.fib.client.KeyBindings');
    var NukeCallerClientHandler = safeLoadClass('com.fib.fib.client.render.custom.nuke.NukeCallerClientHandler');
    var ClientFungifiedState = safeLoadClass('com.fib.fib.fungified.client.ClientFungifiedState');
    var ClientRtsController = safeLoadClass('com.rtsbuilding.rtsbuilding.client.controller.ClientRtsController');
    var SmartKeyPrompts = safeLoadClass('com.mafuyu404.smartkeyprompts.SmartKeyPrompts');

    var config = null;
    var goetyRegex = /^goety(_revelation|legacy)?:.*(_staff|_wand|_scroll)$/;
    var neverTouchExactSet = {};
    var instantCtxSet = {};
    var turretEntitySet = {};
    var hookFallbackSet = {};

    var routerEnabled = true;
    var tickCounter = 0;
    var lastStateKey = null;
    var pendingStateKey = null;
    var pendingTicks = 0;
    var lastCtx = 'default';
    var lastFungified = false;
    var lastAimingSpore = false;
    var lastActiveBundle = 'fib_main';
    var disabledMap = {};
    var keyMappingCache = null;

    var smartWheelHeldPrev = false;
    var smartWheelOpenedByUs = false;

    var lastDimKey = null;
    var lastPlayerId = -1;
    var wasInSettingsScreen = false;

    function loadConfig() {
        try {
            var cfgRaw = JsonIO.read(CONFIG_PATH);
            if (cfgRaw) {
                config = cfgRaw;
            }
        } catch (e) {
            console.error('[FIB-KeyRouter] 读取配置失败: ' + e);
        }
        if (!config) {
            config = {
                debounceTicks: 2,
                instantContexts: ['turret', 'nuke_view', 'rts', 'vehicle_goety', 'vehicle_aircraft', 'vehicle_maid', 'vehicle_other'],
                neverTouchPrefixes: ['key.jei.', 'key.rsi.', 'key.trashslot.', 'key.sophisticatedcore.', 'key.ftbquests.', 'key.hotbar.'],
                neverTouchExact: ['key.fib.smart_wheel'],
                turretEntities: ['fib_mod:modular_turret', 'fib_mod:hellfire_turret'],
                hookItemFallback: [
                    'fib_mod:basic_hook',
                    'fib_mod:dual_hook',
                    'fib_mod:wool_dual_hook',
                    'fib_mod:grappling_hook_gun',
                    'fib_mod:prismarine_hook',
                    'fib_mod:wool_hook',
                    'fib_mod:netherite_hook'
                ],
                nukeCallerItem: 'fib_mod:nuke_caller',
                gunItem: 'tacz:modern_kinetic_gun',
                goetyCastRegex: '^goety(_revelation|legacy)?:.*(_staff|_wand|_scroll)$',
                smartWheelBundles: {},
                routes: {},
                prompts: {}
            };
        }

        neverTouchExactSet = {};
        var exactArr = config.neverTouchExact || [];
        for (var i = 0; i < exactArr.length; i++) {
            neverTouchExactSet[String(exactArr[i])] = true;
        }

        instantCtxSet = {};
        var instArr = config.instantContexts || [];
        for (var i = 0; i < instArr.length; i++) {
            instantCtxSet[String(instArr[i])] = true;
        }

        turretEntitySet = {};
        var turArr = config.turretEntities || [];
        for (var i = 0; i < turArr.length; i++) {
            turretEntitySet[String(turArr[i])] = true;
        }

        hookFallbackSet = {};
        var hookArr = config.hookItemFallback || [];
        for (var i = 0; i < hookArr.length; i++) {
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
        var prefixes = config.neverTouchPrefixes || [];
        for (var i = 0; i < prefixes.length; i++) {
            if (desc.indexOf(String(prefixes[i])) === 0) return true;
        }
        return false;
    }

    function getDimensionKey(level) {
        if (!level) return '';
        try {
            if (level.dimension != null && typeof level.dimension !== 'function') {
                return String(level.dimension);
            }
            if (typeof level.dimension === 'function') {
                return String(level.dimension().location());
            }
        } catch (e) {}
        return '';
    }

    function getEntityTypeId(entity) {
        if (!entity) return '';
        try {
            if (ForgeRegistries && ForgeRegistries.ENTITY_TYPES) {
                var rl = ForgeRegistries.ENTITY_TYPES.getKey(entity.getType());
                if (rl) return String(rl);
            }
        } catch (e) {}
        return '';
    }

    function getItemId(stack) {
        if (!stack || stack.isEmpty()) return '';
        try {
            if (ForgeRegistries && ForgeRegistries.ITEMS) {
                var rl = ForgeRegistries.ITEMS.getKey(stack.getItem());
                if (rl) return String(rl);
            }
        } catch (e) {}
        return '';
    }

    function isRtsEnabled() {
        if (!ClientRtsController) return false;
        try {
            var ctrl = ClientRtsController.get();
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
            var hit = mc.hitResult;
            if (!hit || !EntityHitResult || !(hit instanceof EntityHitResult)) return false;
            var target = hit.getEntity();
            if (!target) return false;
            if (LivingEntity && !(target instanceof LivingEntity)) return false;
            var tid = getEntityTypeId(target);
            return tid.indexOf('spore:') === 0;
        } catch (e) {
            return false;
        }
    }

    function detectContext(mc, player) {
        // 1. turret
        var vehicle = player.getVehicle();
        if (vehicle) {
            var vid = getEntityTypeId(vehicle);
            if (turretEntitySet[vid]) return 'turret';
        }

        // 2. nuke_view
        if (isNukeTopdown()) return 'nuke_view';

        // 3. rts
        if (isRtsEnabled()) return 'rts';

        // 4. vehicle (按命名空间细分)
        if (vehicle) {
            var vid = getEntityTypeId(vehicle);
            if (vid.indexOf('goety') === 0) return 'vehicle_goety';
            if (vid.indexOf('immersive_aircraft:') === 0) return 'vehicle_aircraft';
            if (vid.indexOf('touhou_little_maid:') === 0) return 'vehicle_maid';
            return 'vehicle_other';
        }

        var mainStack = player.getMainHandItem();
        var offStack = player.getOffhandItem();
        var mainId = getItemId(mainStack);
        var offId = getItemId(offStack);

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
        var bundles = config.smartWheelBundles || {};
        var bundle = '';
        if (ctx === 'default' && fungified && bundles.fungified) {
            bundle = String(bundles.fungified);
        } else if (bundles[ctx]) {
            bundle = String(bundles[ctx]);
        } else {
            bundle = String(bundles['default'] || 'fib_main');
        }
        if (bundle.indexOf('key.ezactions.bundle.') === 0) {
            bundle = bundle.substring('key.ezactions.bundle.'.length);
        }
        return bundle;
    }

    function buildActiveTokens(ctx, fungified, aimingSpore) {
        var tokens = {};
        tokens[ctx] = true;

        // V 键归属：主情境占用 V 时优先主情境；default 下真菌化瞄准孢子生物优先吞噬，否则处决
        var mainClaimsV = (ctx === 'gun' || ctx === 'nuke_item' || ctx === 'nuke_view' || ctx === 'biomancy');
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
        var mainClaimsH = (ctx === 'gun' || ctx === 'hook' || ctx === 'turret' || ctx === 'goety_cast' || ctx === 'vehicle_goety');
        if (fungified && !mainClaimsH) {
            tokens['overlay_fungified_h'] = true;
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
        smartWheelHeldPrev = false;
        smartWheelOpenedByUs = false;
    }

    function applyRouting(ctx, fungified, aimingSpore) {
        if (typeof SKP$KeyUtils === 'undefined' || !SKP$KeyUtils) return;

        lastActiveBundle = resolveActiveBundle(ctx, fungified);
        var activeTokens = buildActiveTokens(ctx, fungified, aimingSpore);

        var routes = config.routes || {};
        var keyGroups = {};

        for (var desc in routes) {
            if (!Object.prototype.hasOwnProperty.call(routes, desc)) continue;
            if (isNeverTouch(desc)) continue;

            var physKey = '';
            try {
                physKey = String(SKP$KeyUtils.getKeyByDesc(desc));
            } catch (e) {
                continue;
            }
            if (!physKey || physKey === 'key.keyboard.unknown' || physKey === 'null') continue;

            if (!keyGroups[physKey]) keyGroups[physKey] = [];
            keyGroups[physKey].push(desc);
        }

        var nextDisabled = {};
        for (var physKey in keyGroups) {
            if (!Object.prototype.hasOwnProperty.call(keyGroups, physKey)) continue;
            var group = keyGroups[physKey];

            // 单绑定：玩家已改键到无冲突键位，不干预
            if (group.length <= 1) continue;

            for (var i = 0; i < group.length; i++) {
                var desc = group[i];
                var allowedCtxs = routes[desc] || [];
                var allowed = false;
                for (var j = 0; j < allowedCtxs.length; j++) {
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
        for (var desc in disabledMap) {
            if (Object.prototype.hasOwnProperty.call(disabledMap, desc) && !nextDisabled[desc]) {
                try {
                    SKP$KeyUtils.enableKeyMapping(desc);
                } catch (e) {}
            }
        }
        for (var desc in nextDisabled) {
            if (Object.prototype.hasOwnProperty.call(nextDisabled, desc) && !disabledMap[desc]) {
                try {
                    SKP$KeyUtils.disableKeyMapping(desc);
                } catch (e) {}
            }
        }

        disabledMap = nextDisabled;
    }

    function findKeyMapping(mc, keyDesc) {
        if (!mc || !mc.options || !mc.options.keyMappings) return null;
        if (!keyMappingCache) {
            keyMappingCache = {};
            var arr = mc.options.keyMappings;
            for (var i = 0; i < arr.length; i++) {
                var km = arr[i];
                if (km) {
                    keyMappingCache[String(km.getName())] = km;
                }
            }
        }
        return keyMappingCache[keyDesc] || null;
    }

    function resolvePromptKey(mc, keyDesc) {
        if (!keyDesc) return '';
        if (typeof SKP$KeyUtils === 'undefined' || !SKP$KeyUtils) return '';

        var physKey = '';
        try {
            physKey = String(SKP$KeyUtils.getKeyByDesc(keyDesc));
        } catch (e) {
            return '';
        }
        if (!physKey || physKey === 'key.keyboard.unknown' || physKey === 'null') {
            return '';
        }

        try {
            var km = findKeyMapping(mc, keyDesc);
            if (km && typeof km.getKeyModifier === 'function') {
                var modStr = String(km.getKeyModifier());
                if (modStr === 'CONTROL') return 'key.keyboard.left.control+' + physKey;
                if (modStr === 'SHIFT') return 'key.keyboard.left.shift+' + physKey;
                if (modStr === 'ALT') return 'key.keyboard.left.alt+' + physKey;
            }
        } catch (e) {}

        return physKey;
    }

    function pushPrompt(mc, keyDesc, langKey) {
        var resolvedKey = resolvePromptKey(mc, keyDesc);
        if (!resolvedKey) return;

        try {
            if (typeof SKP$PromptUtils !== 'undefined' && SKP$PromptUtils) {
                SKP$PromptUtils.custom('fib_ctx', resolvedKey, langKey);
                return;
            }
        } catch (e) {}
        try {
            if (SmartKeyPrompts) {
                SmartKeyPrompts.custom('fib_ctx', resolvedKey, langKey);
            }
        } catch (e) {}
    }

    function emitPrompts(mc) {
        var promptsMap = config.prompts || {};
        if (lastCtx === 'default') {
            // default 情境常驻精简 2 行通用提示（智能轮盘 + 总轮盘），真菌化瞄准孢子生物时动态叠加吞噬
            if (lastFungified && lastAimingSpore) {
                pushPrompt(mc, 'key.fib_mod.skill_fungified_devour', 'key.fib_prompt.fungified_devour');
            }
            pushPrompt(mc, 'key.fib.smart_wheel', 'key.fib_prompt.smart_wheel');
            pushPrompt(mc, 'key.ezactions.open', 'key.fib_prompt.main_wheel');
            return;
        }

        var list = promptsMap[lastCtx];
        if (!list || list.length === 0) return;

        // 最多 5 条（含最后一行情境轮盘）
        var count = 0;
        for (var i = 0; i < list.length && count < 5; i++) {
            var pair = list[i];
            if (pair && pair.length >= 2) {
                pushPrompt(mc, String(pair[0]), String(pair[1]));
                count++;
            }
        }
    }

    function isSmartWheelModifierMatch(key) {
        try {
            var mod = key.getKeyModifier();
            var modStr = String(mod);
            if (modStr === 'NONE' || (KeyModifier && mod === KeyModifier.NONE)) {
                // Y 键无修饰键时排除 Ctrl/Alt 防止误触
                if (Screen) {
                    return !Screen.hasControlDown() && !Screen.hasAltDown();
                }
                return true;
            }
            return Boolean(mod.isActive(null));
        } catch (e) {
            return true;
        }
    }

    function handleSmartWheel(mc, player) {
        var key = global.FIB_SMART_WHEEL_KEY;
        if (!key || !EZKeyboardHandler || !EzActions) return;

        var physDown = false;
        try {
            physDown = Boolean(EZKeyboardHandler.isPhysicallyDown(mc, key));
        } catch (e) {
            return;
        }

        if (physDown && !smartWheelHeldPrev && mc.screen == null) {
            if (isSmartWheelModifierMatch(key)) {
                try {
                    var ctxNow = detectContext(mc, player);
                    var fungNow = getFungifiedStage() > 0;
                    var bundleId = resolveActiveBundle(ctxNow, fungNow);
                    lastActiveBundle = bundleId;
                    EzActions.get().openRadialAtBundle(bundleId);
                    smartWheelOpenedByUs = true;
                } catch (e) {
                    console.error('[FIB-KeyRouter] 打开智能轮盘失败: ' + e);
                    smartWheelOpenedByUs = false;
                }
            }
        } else if (!physDown && smartWheelHeldPrev) {
            if (smartWheelOpenedByUs && mc.screen != null && RadialMenuScreen && (mc.screen instanceof RadialMenuScreen)) {
                try {
                    mc.screen.onHotkeyReleased();
                } catch (e) {
                    console.error('[FIB-KeyRouter] 释放智能轮盘失败: ' + e);
                }
            }
            smartWheelOpenedByUs = false;
        } else if (!physDown && (mc.screen == null || (RadialMenuScreen && !(mc.screen instanceof RadialMenuScreen)))) {
            smartWheelOpenedByUs = false;
        }

        smartWheelHeldPrev = physDown;
    }

    function isSettingsScreen(screen) {
        if (!screen) return false;
        try {
            var clsName = String(screen.getClass().getSimpleName());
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
        keyMappingCache = null;
        safeReset();
    });

    ClientEvents.loggedOut(() => {
        keyMappingCache = null;
        safeReset();
        lastDimKey = null;
        lastPlayerId = -1;
    });

    ClientEvents.tick(() => {
        if (!Minecraft) return;
        var mc = Minecraft.getInstance();
        if (!mc || !mc.player || !mc.level) return;

        var player = mc.player;

        // 安全复位：切换维度、死亡重生
        var dimKey = getDimensionKey(mc.level);
        var pid = Number(player.getId());
        if (dimKey !== lastDimKey || pid !== lastPlayerId || !player.isAlive()) {
            lastDimKey = dimKey;
            lastPlayerId = pid;
            safeReset();
            if (!player.isAlive()) return;
        }

        // 在 mc.screen != null 拦截之前处理智能轮盘的按住/松手生命周期
        handleSmartWheel(mc, player);

        // 有界面打开时暂停路由；若是按键/设置界面先复位放行
        if (mc.screen != null) {
            if (isSettingsScreen(mc.screen)) {
                if (!wasInSettingsScreen) {
                    wasInSettingsScreen = true;
                    keyMappingCache = null;
                    safeReset();
                }
            }
            return;
        } else if (wasInSettingsScreen) {
            wasInSettingsScreen = false;
            keyMappingCache = null;
            lastStateKey = null;
        }

        if (!routerEnabled) return;

        // 每 2 tick 采样一次情境（提示每 tick 刷新以匹配 SKP 帧队列）
        tickCounter++;
        if (tickCounter % 2 === 0 || lastStateKey === null) {
            var ctx = detectContext(mc, player);
            var fungified = getFungifiedStage() > 0;
            var aimingSpore = (ctx === 'default' && fungified) ? isAimingAtSporeMob(mc) : false;
            var stateKey = ctx + '|' + (fungified ? 'F' : '-') + '|' + (aimingSpore ? 'S' : '-');

            if (stateKey !== lastStateKey) {
                var debounce = instantCtxSet[ctx] ? 0 : (Number(config.debounceTicks) || 2);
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

        emitPrompts(mc);
    });

    global.FIB_KEY_ROUTER = {
        getStatus: function () {
            var disabledList = Object.keys(disabledMap);
            return '§6[FIB路由] §f状态=' + (routerEnabled ? '§a开启' : '§c关闭') +
                ' §f情境=§e' + lastCtx +
                (lastFungified ? ' §d(+真菌化)' : '') +
                ' §f轮盘=§b' + lastActiveBundle +
                ' §f已禁用(' + disabledList.length + '): §7' + (disabledList.length > 0 ? disabledList.join(', ') : '无');
        },
        setEnabled: function (enabled) {
            routerEnabled = Boolean(enabled);
            safeReset();
            return routerEnabled
                ? '§6[FIB路由] §a已重新开启。'
                : '§6[FIB路由] §c已关闭并恢复全部按键绑定。';
        },
        reload: function () {
            keyMappingCache = null;
            loadConfig();
            safeReset();
            return '§6[FIB路由] §a已重新加载 fib_keyroute.json 并重置路由。';
        }
    };
})();
