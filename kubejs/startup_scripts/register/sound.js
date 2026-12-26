// 注册莫测之眼（Enigmatic Eye）自定义语音 SoundEvent（fib:eye.<id>）
StartupEvents.registry('sound_event', event => {
    const EYE_VOICE_IDS = [
        'eye_01_bind',
        'eye_03_bleeding',
        'eye_04_temp',
        'eye_05_medkit',
        'eye_06_first_death',
        'eye_07_inf_mobs',
        'eye_08_gas_mask',
        'eye_09_day10',
        'eye_10_brass',
        'eye_11_cradle',
        'eye_12_soul_scroll',
        'eye_13_bionic',
        'eye_14_frozen_city',
        'eye_15_flesh_hijack',
        'eye_16_deep_flesh',
        'eye_17_fungified',
        'eye_18_takeover',
        'eye_19_end_threshold',
        'eye_19b_matriarch',
        'eye_20_reveal',
        'eye_21_apollyon_pre'
    ]

    for (let i = 0; i < EYE_VOICE_IDS.length; i++) {
        event.create('fib:eye.' + EYE_VOICE_IDS[i])
    }
})
