// FIB 客户端按键与调试指令注册 (Minecraft 1.20.1 Forge / KubeJS 6)
if (Platform.isClientEnvironment()) {
    var $KeyMapping = Java.loadClass('net.minecraft.client.KeyMapping');
    var $InputConstants = Java.loadClass('com.mojang.blaze3d.platform.InputConstants');
    var $KeyConflictContext = Java.loadClass('net.minecraftforge.client.settings.KeyConflictContext');
    var $GLFW = Java.loadClass('org.lwjgl.glfw.GLFW');
    var $Commands = Java.loadClass('net.minecraft.commands.Commands');
    var $Component = Java.loadClass('net.minecraft.network.chat.Component');

    var smartWheelKey = new $KeyMapping(
        'key.fib.smart_wheel',
        $KeyConflictContext.IN_GAME,
        $InputConstants.Type.KEYSYM,
        $GLFW.GLFW_KEY_Y,
        'key.categories.fib'
    );
    global.FIB_SMART_WHEEL_KEY = smartWheelKey;

    ForgeModEvents.onEvent('net.minecraftforge.client.event.RegisterKeyMappingsEvent', function (event) {
        event.register(smartWheelKey);
    });

    ForgeEvents.onEvent('net.minecraftforge.client.event.RegisterClientCommandsEvent', function (event) {
        var dispatcher = event.getDispatcher();
        dispatcher.register(
            $Commands.literal('fibkeys')
                .executes(function (ctx) {
                    var router = global.FIB_KEY_ROUTER;
                    if (!router || !router.getStatus) {
                        ctx.getSource().sendSuccess(function () { return $Component.literal('§c[FIB路由] 客户端路由器尚未就绪。'); }, false);
                        return 0;
                    }
                    ctx.getSource().sendSuccess(function () { return $Component.literal(String(router.getStatus())); }, false);
                    return 1;
                })
                .then($Commands.literal('off').executes(function (ctx) {
                    var router = global.FIB_KEY_ROUTER;
                    if (!router || !router.setEnabled) {
                        ctx.getSource().sendSuccess(function () { return $Component.literal('§c[FIB路由] 客户端路由器尚未就绪。'); }, false);
                        return 0;
                    }
                    var msg = router.setEnabled(false);
                    ctx.getSource().sendSuccess(function () { return $Component.literal(String(msg)); }, false);
                    return 1;
                }))
                .then($Commands.literal('on').executes(function (ctx) {
                    var router = global.FIB_KEY_ROUTER;
                    if (!router || !router.setEnabled) {
                        ctx.getSource().sendSuccess(function () { return $Component.literal('§c[FIB路由] 客户端路由器尚未就绪。'); }, false);
                        return 0;
                    }
                    var msg = router.setEnabled(true);
                    ctx.getSource().sendSuccess(function () { return $Component.literal(String(msg)); }, false);
                    return 1;
                }))
                .then($Commands.literal('reload').executes(function (ctx) {
                    var router = global.FIB_KEY_ROUTER;
                    if (!router || !router.reload) {
                        ctx.getSource().sendSuccess(function () { return $Component.literal('§c[FIB路由] 客户端路由器尚未就绪。'); }, false);
                        return 0;
                    }
                    var msg = router.reload();
                    ctx.getSource().sendSuccess(function () { return $Component.literal(String(msg)); }, false);
                    return 1;
                }))
        );
    });
}
