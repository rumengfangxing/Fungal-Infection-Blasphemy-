=== C.A.S.S.I.E. 完整版设施语音合成器语音包目录 ===
1. 优先匹配 voice_packs/<包名>/<词>.wav；未找到 .wav 时自动使用内置多共振峰音素引擎实时合成！
2. 示例脚本：
   bell_start attention . stress overload at {val} percent . pitch_0.85 jam_35 critical power_down bell_end
   bell_start 警告 应力 过载 {val} 百分比 bell_end
3. 完整控制标签列表：
   - 音效：bell_start / bell / bell_end / bell_warn / chime / beep / beep_high / beep_low /
           alarm / siren / klaxon / static / glitch / crackle / power_down / power_up
   - 语音参数：pitch_<0.4~2.0> / speed_<0.5~2.0> / vol_<0.1~2.0>
   - 节奏衔接：gap_<秒> / overlap_<秒> / yield_<秒> / . / .. / ...
   - 故障特效：jam_<0~100> 或 jam_<0~100>_<强度> / stutter_<1~5> / distort_<0~1>
   - 空间声学：reverb_<0~0.9> / echo_<0~1> / radio_<0|1>
   - 词法扩展：digits_<0|1> (自然读数/逐位拆读) / nato_<词> (军事字母拼读) / sub_<0|1> (顶部广播字幕) / pack_<包名>
   - 实时数据：{val} 自动替换为节点「数值」引脚值
