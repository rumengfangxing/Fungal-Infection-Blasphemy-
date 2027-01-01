// FIB 4 级优先级按键路由、Curios 佩戴感知、动态轮盘按需隐藏与 SKP 灵活提示 (Minecraft 1.20.1 Forge / KubeJS 6)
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
    var LivingEntity = safeLoadClass('net.minecraft.world.entity.LivingEntity');
    var EntityHitResult = safeLoadClass('net.minecraft.world.phys.EntityHitResult');
    var ArrayList = safeLoadClass('java.util.ArrayList');

    // EZActions 动态轮盘隐藏驱动（Hotai 补丁生效后自动隐藏未持有条目与空子盘）
    var RadialMenu = safeLoadClass('org.z2six.ezactions.data.menu.RadialMenu');

    // Curios API（1.20.1 Forge 安全降级）
    var CuriosApi = safeLoadClass('top.theillusivec4.curios.api.CuriosApi');

    // FIB_MOD & 第三方情境探测器（全部安全降级）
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
    var curioSkillRuleMap = {};

    var routerEnabled = true;
    var tickCounter = 0;
    var lastStateKey = null;
    var pendingStateKey = null;
    var pendingTicks = 0;
    var lastCtx = 'default';
    var lastFungified = false;
    var lastAimingSpore = false;
    var disabledMap = {};
    var keyMappingCache = null;

    var lastDimKey = null;
    var lastPlayerId = -1;
    var wasInSettingsScreen = false;

    // 背包 + 盔甲 + Curios 扫描状态
    var needInventoryScan = true;
    var hiddenWheelCount = 0;
    var lastHiddenWheelKey = null;
    var activeEquippedSkills = [];
    var equippedSkillSet = {};
    var lastEquippedSkillSig = '';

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
                neverTouchExact: ['key.ezactions.open', 'key.sophisticatedbackpacks.open_backpack'],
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
                psychicItem: 'fib_mod:psychic_dominator',
                nukeCallerItem: 'fib_mod:nuke_caller',
                gunItem: 'tacz:modern_kinetic_gun',
                goetyCastRegex: '^goety(_revelation|legacy)?:.*(_staff|_wand|_scroll)$',
                wheelRequirements: {},
                curioActiveSkills: [],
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

        curioSkillRuleMap = {};
        var skillArr = config.curioActiveSkills || [];
        for (var i = 0; i < skillArr.length; i++) {
            var rule = skillArr[i];
            if (rule && rule.keyDesc) {
                curioSkillRuleMap[String(rule.keyDesc)] = rule;
            }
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

    function matchWildcard(str, pattern) {
        if (!str || !pattern) return false;
        if (pattern.indexOf('*') === -1) return str === pattern;
        var parts = pattern.split('*');
        var pos = 0;
        var first = parts[0];
        if (first.length > 0) {
            if (str.indexOf(first) !== 0) return false;
            pos = first.length;
        }
        var lastIdx = parts.length - 1;
        var last = parts[lastIdx];
        var endLimit = str.length;
        if (last.length > 0) {
            if (str.length - last.length < pos) return false;
            if (str.lastIndexOf(last) !== str.length - last.length) return false;
            endLimit = str.length - last.length;
        }
        for (var i = 1; i < lastIdx; i++) {
            var seg = parts[i];
            if (seg.length === 0) continue;
            var found = str.indexOf(seg, pos);
            if (found === -1 || found + seg.length > endLimit) return false;
            pos = found + seg.length;
        }
        return true;
    }

    function matchesAnyPattern(itemList, patterns) {
        if (!patterns || patterns.length === 0) return true;
        for (var i = 0; i < patterns.length; i++) {
            var pat = String(patterns[i]);
            for (var j = 0; j < itemList.length; j++) {
                if (matchWildcard(itemList[j], pat)) return true;
            }
        }
        return false;
    }

    function getDimensionKey(level) {
        if (!level) return '';
        try {
            return typeof level.dimension === 'function'
                ? String(level.dimension().location())
                : String(level.dimension);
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

    function addItemId(id, mapObj, listArr) {
        if (!id || mapObj[id]) return;
        mapObj[id] = true;
        listArr.push(id);
    }

    function collectStackList(stackList, ownedMap, ownedList, equippedMap, equippedList) {
        if (!stackList) return;
        try {
            var size = Number(stackList.size()) || 0;
            for (var i = 0; i < size; i++) {
                var stack = stackList.get(i);
                var id = getItemId(stack);
                if (id) {
                    addItemId(id, ownedMap, ownedList);
                    if (equippedMap && equippedList) {
                        addItemId(id, equippedMap, equippedList);
                    }
                }
            }
        } catch (e) {}
    }

    function collectCurios(player, ownedMap, ownedList, equippedMap, equippedList) {
        if (!CuriosApi || !player) return;
        try {
            var opt = CuriosApi.getCuriosInventory(player);
            if (!opt) return;
            var handler = null;
            if (typeof opt.orElse === 'function') {
                handler = opt.orElse(null);
            } else if (typeof opt.resolve === 'function') {
                var jOpt = opt.resolve();
                if (jOpt && jOpt.isPresent()) {
                    handler = jOpt.get();
                }
            }
            if (!handler) return;
            var equipped = handler.getEquippedCurios();
            if (!equipped) return;
            var slots = Number(equipped.getSlots()) || 0;
            for (var i = 0; i < slots; i++) {
                var stack = equipped.getStackInSlot(i);
                var id = getItemId(stack);
                if (id) {
                    addItemId(id, ownedMap, ownedList);
                    addItemId(id, equippedMap, equippedList);
                }
            }
        } catch (e) {}
    }

    function pushHiddenWheelIds(hiddenArr) {
        hiddenWheelCount = hiddenArr.length;
        var key = hiddenArr.join(',');
        if (key === lastHiddenWheelKey) return;
        lastHiddenWheelKey = key;

        if (!RadialMenu || !ArrayList) return;
        try {
            var javaList = new ArrayList();
            for (var i = 0; i < hiddenArr.length; i++) {
                javaList.add(String(hiddenArr[i]));
            }
            RadialMenu.fibSetHiddenIds(javaList);
        } catch (e) {}
    }

    function scanEquipmentAndWheel(player) {
        var ownedMap = {};
        var ownedList = [];
        var equippedMap = {};
        var equippedList = [];

        try {
            var inv = player.getInventory();
            if (inv) {
                collectStackList(inv.items, ownedMap, ownedList, null, null);
                collectStackList(inv.offhand, ownedMap, ownedList, null, null);
                collectStackList(inv.armor, ownedMap, ownedList, equippedMap, equippedList);
            }
        } catch (e) {}

        collectCurios(player, ownedMap, ownedList, equippedMap, equippedList);

        // 1. 动态轮盘按需隐藏计算
        var wheelReqs = config.wheelRequirements || {};
        var hiddenIds = [];
        for (var entryId in wheelReqs) {
            if (!Object.prototype.hasOwnProperty.call(wheelReqs, entryId)) continue;
            var reqPatterns = wheelReqs[entryId];
            if (reqPatterns && reqPatterns.length > 0) {
                if (!matchesAnyPattern(ownedList, reqPatterns)) {
                    hiddenIds.push(String(entryId));
                }
            }
        }
        pushHiddenWheelIds(hiddenIds);

        // 2. 当前实际佩戴的主动饰品/盔甲技能计算
        var skillArr = config.curioActiveSkills || [];
        var nextActiveSkills = [];
        var nextEquippedSet = {};
        var sigParts = [];

        for (var i = 0; i < skillArr.length; i++) {
            var skill = skillArr[i];
            if (!skill || !skill.keyDesc) continue;
            var desc = String(skill.keyDesc);
            var patterns = skill.matchItems || [];
            if (patterns.length === 0 || matchesAnyPattern(equippedList, patterns)) {
                nextActiveSkills.push(skill);
                nextEquippedSet[desc] = true;
                sigParts.push(desc);
            }
        }

        activeEquippedSkills = nextActiveSkills;
        equippedSkillSet = nextEquippedSet;

        var newSig = sigParts.join(',');
        if (newSig !== lastEquippedSkillSig) {
            lastEquippedSkillSig = newSig;
            // 饰品佩戴变化时立即触发重新路由
            lastStateKey = null;
        }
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

    function getFungifiedBiomass() {
        if (!ClientFungifiedState) return 0;
        try {
            return Number(ClientFungifiedState.getBiomass()) || 0;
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
        // P1 载具/模式: turret > nuke_view > rts > vehicle_*
        var vehicle = player.getVehicle();
        if (vehicle) {
            var vid = getEntityTypeId(vehicle);
            if (turretEntitySet[vid]) return 'turret';
        }

        if (isNukeTopdown()) return 'nuke_view';

        if (isRtsEnabled()) return 'rts';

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

        // P2 主手武器/工具: gun > hook > psychic > nuke_item > goety_cast > biomancy
        if (mainId === String(config.gunItem || 'tacz:modern_kinetic_gun')) return 'gun';

        if (isHoldingHook(player, mainId, offId)) return 'hook';

        if (mainId === String(config.psychicItem || 'fib_mod:psychic_dominator')) return 'psychic';

        if (isHoldingNukeCaller(player, mainId)) return 'nuke_item';

        if (mainId && goetyRegex.test(mainId)) return 'goety_cast';

        if (mainId && mainId.indexOf('biomancy:') === 0) return 'biomancy';

        return 'default';
    }

    function buildActiveTokens(ctx, fungified, aimingSpore) {
        var tokens = {};
        tokens[ctx] = true;

        // P3 自身形态：V 键归属（主情境占用 V 时优先主情境；default 下真菌化瞄准孢子生物优先吞噬，否则处决）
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

        // P3 自身形态：H 键归属（主情境不占用 H 时归真菌再生）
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
    }

    function isCurioBlockedByEquipment(desc) {
        var rule = curioSkillRuleMap[desc];
        if (!rule) return false;
        var patterns = rule.matchItems;
        if (!patterns || patterns.length === 0) return false;
        return !equippedSkillSet[desc];
    }

    function applyRouting(ctx, fungified, aimingSpore) {
        if (typeof SKP$KeyUtils === 'undefined' || !SKP$KeyUtils) return;

        var activeTokens = buildActiveTokens(ctx, fungified, aimingSpore);
        var routes = config.routes || {};
        var keyGroups = {};
        var seenDesc = {};

        function registerCandidate(desc) {
            if (seenDesc[desc] || isNeverTouch(desc)) return;
            seenDesc[desc] = true;

            var physKey = '';
            try {
                physKey = String(SKP$KeyUtils.getKeyByDesc(desc));
            } catch (e) {
                return;
            }
            if (!physKey || physKey === 'key.keyboard.unknown' || physKey === 'null') return;

            if (!keyGroups[physKey]) keyGroups[physKey] = [];
            keyGroups[physKey].push(desc);
        }

        for (var desc in routes) {
            if (Object.prototype.hasOwnProperty.call(routes, desc)) {
                registerCandidate(desc);
            }
        }

        // 将 curioActiveSkills 也纳入同物理键冲突仲裁（P4 穿戴饰品）
        for (var cDesc in curioSkillRuleMap) {
            if (Object.prototype.hasOwnProperty.call(curioSkillRuleMap, cDesc)) {
                registerCandidate(cDesc);
            }
        }

        var nextDisabled = {};
        for (var physKey in keyGroups) {
            if (!Object.prototype.hasOwnProperty.call(keyGroups, physKey)) continue;
            var group = keyGroups[physKey];

            // 单绑定：玩家已改键到无冲突键位，不干预
            if (group.length <= 1) continue;

            // 先检查组内是否有 P1/P2/P3（routes 中非纯饰品）已激活
            var hasHigherPriorityActive = false;
            for (var i = 0; i < group.length; i++) {
                var gDesc = group[i];
                if (Object.prototype.hasOwnProperty.call(routes, gDesc) && !curioSkillRuleMap[gDesc]) {
                    var rCtxs = routes[gDesc] || [];
                    for (var j = 0; j < rCtxs.length; j++) {
                        if (activeTokens[String(rCtxs[j])]) {
                            hasHigherPriorityActive = true;
                            break;
                        }
                    }
                    if (hasHigherPriorityActive) break;
                }
            }

            for (var i = 0; i < group.length; i++) {
                var desc = group[i];
                var allowed = false;

                // P4 穿戴饰品判定：配置了 matchItems 且玩家未佩戴，直接不放行
                if (isCurioBlockedByEquipment(desc)) {
                    allowed = false;
                } else if (Object.prototype.hasOwnProperty.call(routes, desc)) {
                    var allowedCtxs = routes[desc] || [];
                    for (var j = 0; j < allowedCtxs.length; j++) {
                        if (activeTokens[String(allowedCtxs[j])]) {
                            allowed = true;
                            break;
                        }
                    }
                } else if (curioSkillRuleMap[desc]) {
                    // 仅在 curioActiveSkills 中的饰品键：已佩戴且无更高优先级键占用时放行
                    allowed = !hasHigherPriorityActive;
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
        if (!resolvedKey) return false;

        try {
            if (typeof SKP$PromptUtils !== 'undefined' && SKP$PromptUtils) {
                SKP$PromptUtils.custom('fib_ctx', resolvedKey, langKey);
                return true;
            }
        } catch (e) {}
        try {
            if (SmartKeyPrompts) {
                SmartKeyPrompts.custom('fib_ctx', resolvedKey, langKey);
                return true;
            }
        } catch (e) {}
        return false;
    }

    function emitFungifiedConditionalPrompts(mc, player, pushedSet) {
        if (!lastFungified || lastCtx === 'gun' || lastCtx === 'hook') return 0;
        var added = 0;

        if (lastAimingSpore) {
            var devourKey = 'key.fib_mod.skill_fungified_devour';
            if (!pushedSet[devourKey] && pushPrompt(mc, devourKey, 'key.fib_prompt.fungified_devour')) {
                pushedSet[devourKey] = true;
                added++;
            }
        }

        try {
            var hp = Number(player.getHealth()) || 0;
            var maxHp = Number(player.getMaxHealth()) || 20;
            if (maxHp > 0 && hp < maxHp * 0.7 && getFungifiedBiomass() >= 100) {
                var healKey = 'key.fib_mod.skill_fungified_health';
                if (!pushedSet[healKey] && pushPrompt(mc, healKey, 'key.fib_prompt.fungified_health')) {
                    pushedSet[healKey] = true;
                    added++;
                }
            }
        } catch (e) {}

        return added;
    }

    function emitPrompts(mc, player) {
        var pushedSet = {};

        // 1. P1/P2 情境：自动推送该情境 2~5 行短动词提示，并叠加真菌化条件提示（非持枪/钩爪）
        if (lastCtx !== 'default') {
            var promptsMap = config.prompts || {};
            var list = promptsMap[lastCtx];
            if (list && list.length > 0) {
                var count = 0;
                for (var i = 0; i < list.length && count < 5; i++) {
                    var pair = list[i];
                    if (pair && pair.length >= 2) {
                        var kDesc = String(pair[0]);
                        if (pushPrompt(mc, kDesc, String(pair[1]))) {
                            pushedSet[kDesc] = true;
                            count++;
                        }
                    }
                }
            }
            emitFungifiedConditionalPrompts(mc, player, pushedSet);
            return;
        }

        // 2. 常态 (default)：长按左 Alt 速查层（动态列出已佩戴主动饰品 + 真菌化技能，最多 6 条，松手立刻消失）
        var altPeek = false;
        try {
            if (Screen && Screen.hasAltDown() && !Screen.hasControlDown()) {
                altPeek = true;
            }
        } catch (e) {}

        if (altPeek) {
            var shown = 0;
            for (var i = 0; i < activeEquippedSkills.length && shown < 6; i++) {
                var skill = activeEquippedSkills[i];
                if (!skill || !skill.keyDesc || !skill.langKey) continue;
                var sDesc = String(skill.keyDesc);
                if (!pushedSet[sDesc] && pushPrompt(mc, sDesc, String(skill.langKey))) {
                    pushedSet[sDesc] = true;
                    shown++;
                }
            }
            if (lastFungified && shown < 6) {
                var devKey = 'key.fib_mod.skill_fungified_devour';
                if (!pushedSet[devKey] && pushPrompt(mc, devKey, 'key.fib_prompt.fungified_devour')) {
                    pushedSet[devKey] = true;
                    shown++;
                }
            }
            if (lastFungified && shown < 6) {
                var hpKey = 'key.fib_mod.skill_fungified_health';
                if (!pushedSet[hpKey] && pushPrompt(mc, hpKey, 'key.fib_prompt.fungified_health')) {
                    pushedSet[hpKey] = true;
                    shown++;
                }
            }
            return;
        }

        // 3. 常态 (default) 默认 0 提示，仅在满足真菌化条件时动态亮起
        emitFungifiedConditionalPrompts(mc, player, pushedSet);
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

    ClientEvents.loggedIn(function () {
        keyMappingCache = null;
        lastHiddenWheelKey = null;
        lastEquippedSkillSig = '';
        needInventoryScan = true;
        safeReset();
    });

    ClientEvents.loggedOut(function () {
        keyMappingCache = null;
        lastHiddenWheelKey = null;
        lastEquippedSkillSig = '';
        activeEquippedSkills = [];
        equippedSkillSet = {};
        hiddenWheelCount = 0;
        needInventoryScan = true;
        pushHiddenWheelIds([]);
        safeReset();
        lastDimKey = null;
        lastPlayerId = -1;
    });

    ClientEvents.tick(function () {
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
            lastHiddenWheelKey = null;
            needInventoryScan = true;
            safeReset();
            if (!player.isAlive()) return;
        }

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
            needInventoryScan = true;
        }

        tickCounter++;

        // 每 10 tick（或登录/切换维度/reload 后）扫描背包 + 盔甲 + Curios
        if (needInventoryScan || tickCounter % 10 === 0) {
            needInventoryScan = false;
            scanEquipmentAndWheel(player);
        }

        if (!routerEnabled) return;

        // 每 2 tick 采样一次情境（提示每 tick 刷新以匹配 SKP 帧队列）
        if (tickCounter % 2 === 0 || lastStateKey === null) {
            var ctx = detectContext(mc, player);
            var fungified = getFungifiedStage() > 0;
            var aimingSpore = (fungified && ctx !== 'gun' && ctx !== 'hook') ? isAimingAtSporeMob(mc) : false;
            var stateKey = ctx + '|' + (fungified ? 'F' : '-') + '|' + (aimingSpore ? 'S' : '-') + '|' + lastEquippedSkillSig;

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

        emitPrompts(mc, player);
    });

    global.FIB_KEY_ROUTER = {
        getStatus: function () {
            var disabledList = Object.keys(disabledMap);
            return '§6[FIB路由] §f状态=' + (routerEnabled ? '§a开启' : '§c关闭') +
                ' §f情境=§e' + lastCtx +
                (lastFungified ? ' §d(+真菌化)' : '') +
                ' §f隐藏轮盘项=§b' + hiddenWheelCount +
                ' §f主动饰品=§a' + activeEquippedSkills.length +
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
            lastHiddenWheelKey = null;
            lastEquippedSkillSig = '';
            needInventoryScan = true;
            loadConfig();
            safeReset();
            return '§6[FIB路由] §a已重新加载 fib_keyroute.json 并重置路由。';
        }
    };
})();
