# 构建产物说明

- `entry-default-unsigned.hap`：2026-12-30 由 DevEco Studio 26.0.1.450 内置 Hvigor 6.26.22 对 `entry` 模块真实构建得到的**未签名调试包**，623740 字节（约 609KB），对应 PR #1–#4 合并后的最新源码。
- 已在本机 HarmonyOS 5.0.5(17) x86 手机模拟器（实例 `ZhiQi17`）通过 `hdc install -r` 安装并完成两轮实际功能走查（2026-12-23 首轮，2026-12-30 质量回归）。未签名 HAP 在该模拟器可安装；**未做正式签名，不应直接用于真实零售手机或对外分发**。
- 最终完整重编译无弃用 API 告警；剩余 4 条 `may throw exceptions` 均位于 `PreferencesRepository` 的 `getPreferences/get/put/flush`，读写失败由调用链捕获。
- 构建命令、环境与警告见 [../build-output.txt](../build-output.txt) 和 [../实机运行与问题修复记录.md](../实机运行与问题修复记录.md)。
