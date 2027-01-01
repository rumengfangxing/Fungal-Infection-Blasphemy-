// FIB 客户端调试指令注册 (Minecraft 1.20.1 Forge / KubeJS 6)
if (Platform.isClientEnvironment()) {
    var $Commands = Java.loadClass('net.minecraft.commands.Commands');
    var $Component = Java.loadClass('net.minecraft.network.chat.Component');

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
