# 栖居 · 智能场景工坊

[![Node Logic Tests](https://github.com/d1onysus777/zhiqi-scene-studio/actions/workflows/node-tests.yml/badge.svg)](https://github.com/d1onysus777/zhiqi-scene-studio/actions/workflows/node-tests.yml)

> 《移动应用开发基础》期末大作业 —— 主题三：智能场景规则编排与交互仿真系统  
> 一句话：把“温度高就开空调、深夜就助眠、离家就节能”变成一套**真实执行、可编排、可追溯、重启不丢**的场景规则。

<p align="center">
  <img src="AppScope/resources/base/media/app_icon.png" width="112" alt="栖居应用图标" />
</p>

<p align="center">
  <b>让规则，住进生活。</b>
</p>

> **仓库状态：已发布并完成核验**  
> GitHub 公开仓库：**https://github.com/d1onysus777/zhiqi-scene-studio** ｜ 本人账号：**d1onysus777**
>
> 已在 **DevEco Studio 26.0.1.450** 中通过工程自带 Hvigor 真实编译打包（`BUILD SUCCESSFUL`），并在 **HarmonyOS 5.0.5(17) 手机模拟器**（Mate 90 Pro，1280×2832）安装运行，完成总览、规则、规则编辑、沙盘预设、优先级日志、手动控制、规则启停、新建规则、边界校验、重置确认与**强制停止后重启数据恢复**的真实走查；16 张实拍截图在 [`docs/screenshots/`](docs/screenshots/README.md)，真实模拟器屏幕帧录制的演示视频为 [`docs/demo/demo.mp4`](docs/demo/demo.mp4)（约77秒，低帧率约2.1fps、无配音），运行记录见 [实机运行与问题修复记录](docs/实机运行与问题修复记录.md)。
>
> 本仓库由本人 GitHub 账号 `d1onysus777` 提交并推送，GitHub Author 已关联到该账号；个人报告已填入真实仓库 URL、账号与五条功能/文档提交短哈希。未伪造 Git 提交、截图或真机结果；模拟器视频为实际屏幕帧，并非商业级高帧率录屏或真机录像。

---

## 一、项目介绍

**栖居** 是一款面向 HarmonyOS 的智能家居场景沙盘。它不连接真实硬件，而是用一组 Mock 传感器数据模拟“有人、温度、湿度、光照、时刻”等环境变化；用户可以用可视化方式编排“当……时，就……”的自动化规则。每当环境变化、点击立即评估或启用规则时，应用会真实执行条件判断、优先级冲突仲裁和设备状态更新，并把过程写入执行日志。

学习与演示价值：

- **规则是真的在算**：不是点一下固定跳转，而是逐条求值、按优先级仲裁、再改变设备状态。
- **冲突可解释**：多条规则同时命中时，日志会说明哪些动作被执行、哪些因优先级被跳过。
- **重启可恢复**：设备、环境、规则、执行日志一起序列化进本机 Preferences，`flush` 后写入磁盘。
- **纯逻辑可测试**：规则引擎等位于无平台依赖的 `.ts` 模块，已用 Node 测试桩跑通 49 项真实断言。

### 运行截图

以下均为 **2026-12-23 在 DevEco 模拟器上实际运行的原始截图**（1280×2832）。全部 16 张及说明见 [`docs/screenshots/README.md`](docs/screenshots/README.md)。

| 重置后总览 | 规则列表 | 规则编辑页 |
|---|---|---|
| <img src="docs/screenshots/01-overview.png" width="220" alt="重置后总览" /> | <img src="docs/screenshots/02-rules.png" width="220" alt="规则列表" /> | <img src="docs/screenshots/03-rule-editor.png" width="220" alt="规则编辑页" /> |

| 沙盘「酷暑·午后」toast | 执行日志：跳过1项低优先级动作 | 强制停止重启后：数据恢复 |
|---|---|---|
| <img src="docs/screenshots/05-sandbox-hot.png" width="220" alt="沙盘酷暑午后" /> | <img src="docs/screenshots/07-logs-priority.png" width="220" alt="优先级日志" /> | <img src="docs/screenshots/08-after-restart-overview.png" width="220" alt="重启后恢复" /> |

其他实测截图：`04-sandbox-default`（沙盘默认）、`06-overview-hot`（重启前对照）、`09-manual-ac-off`（手动关空调）、`10-reset-confirm`（恢复初始沙盘确认框）、`11-rule-disabled`/`12-rule-enabled`（规则停用/启用即时反馈）、`13-logs-after-enable`（启用规则新增日志）、`14-validation-error`（超过4个条件的红色校验提示）、`15-rule-created`/`16-rule-list-new`（新建规则保存并执行）。

### 运行录屏

**成片：[docs/demo/demo.mp4](docs/demo/demo.mp4)**（约 **77 秒**，MP4 / H.264 / 1280×2832，约3.87 MB，无配音）。

- **录制方式（如实说明）**：通过 `hdc shell snapshot_display` 在运行中的 HarmonyOS 5.0.5(17) 模拟器上连续采集真实屏幕帧，共152帧，平均约 **2.1帧/秒**；再用 FFmpeg 按每帧真实时间间隔合成为30fps MP4，另加3秒片头和3秒片尾说明。它是**低帧率真实的模拟器操作记录**，不是高帧率屏幕录像，也不是设计稿/静态幻灯片动画。
- 覆盖内容：重置后总览→规则列表→沙盘→点「酷暑·午后」→总览变化→优先级日志→停用/重新启用「酷暑降温」→新建规则页→保存并立即执行→新增日志→强制停止应用→重新启动→日志/总览数据仍保留。
- 重新录制：见 [录屏脚本与分镜](docs/录屏脚本与分镜.md)；也可以直接使用已创建的 `ZhiQi17` 实例自己用系统录屏重录。

## 二、选题与作品信息

| 项目 | 内容 |
|---|---|
| 作品名称 | 栖居 · 智能场景工坊 |
| 指定主题 | 主题三：智能场景规则编排与交互仿真系统 |
| 开发形式 | 独立完成（如实际为小组，请把本节与报告中的分工表改成真实情况） |
| 姓名 / 学号 | 王遨攀 / 20240611225 |
| 学院 / 专业 / 班级 | 信息工程学院 / 物联网工程（华为班） / 24物联1 |
| 指导教师 | 王旗 |
| GitHub 账号 | **d1onysus777** |
| GitHub 仓库 | **https://github.com/d1onysus777/zhiqi-scene-studio** |
| 实际开发环境 | DevEco Studio 26.0.1.450（内置 HarmonyOS SDK API 26.0.1.130，Hvigor 6.26.22）；工程目标 `compatibleSdkVersion=5.0.5(17)`；实际运行模拟器 HarmonyOS 5.0.5(17) | 
| 逻辑测试环境 | Windows + Node.js v24.16.0 + TypeScript 5.9.x |

## 三、功能说明

### 1. 四个底部页签

| 页签 | 功能 |
|---|---|
| **总览** | 墨绿主视觉 Hero 卡展示当前温度、湿度、光照、时刻与人员在家状态；显示启用规则数、运行设备数、执行记录数；自定义 `DeviceCard` 直接开关设备、拖动调节档位；可一键「立即评估」或跳到沙盘。 |
| **规则** | 展示 6 条预置演示规则；每条规则显示优先级、条件摘要、动作摘要；支持新建、编辑、启停、删除；启停使用原生 `Toggle`，修改实时落盘。 |
| **日志** | 以新到旧显示每次命中的规则名、执行的动作、跳过动作数；支持确认后清空；最多保留最近 40 条。 |
| **沙盘** | 用 4 个滑杆模拟温度、湿度、光照度、当前时刻，用按钮模拟“有人/无人”；提供 6 个一键环境预设；支持确认后恢复初始沙盘。 |

### 2. 独立规则编辑页

- 由 `router.pushUrl` 从首页进入，带 `ruleId` 参数；保存后 `router.back()`，首页在 `onPageShow` 中比对 revision 刷新。
- 可编辑：规则名、是否启用、优先级（1–99）、条件组合方式（全部满足 AND / 任一满足 OR）。
- 条件：最多 4 个，可选温度、湿度、光照、时刻、人员状态；6 种比较符；阈值由滑杆限制在合法范围。
- 动作：最多 6 个，先选设备再选该设备支持的属性；开关为二选一，亮度/风速/开合度/目标温度由滑杆调节。
- 保存时由 `SceneService.saveRule` 统一校验：名称、优先级、数量、设备存在性、属性与设备类型匹配、取值边界、同一规则内重复控制同一属性等。
- 启用规则被保存时会立即按当前环境评估一次；停用/删除不会撤销已执行动作（界面有明确提示）。

### 3. 六条预置规则（演示用种子数据）

| 优先级 | 规则 | 条件组合 | 动作 |
|---:|---|---|---|
| 90 | 离家节能 | 有人在家 = 否 | 客厅主灯/书房台灯关闭；客厅空调、卧室风扇关闭；卧室窗帘合上 |
| 80 | 酷暑降温 | 室内温度 > 30°C | 客厅空调开启 + 目标 24°C；卧室风扇风速 2 档（自动开机） |
| 70 | 深夜助眠 | 当前时刻 ≥ 23 时 **且** 有人在家 | 客厅主灯关闭；卧室窗帘合上；卧室风扇风速 1 档 |
| 50 | 归家迎宾 | 有人在家 = 是 **且** 光照 < 350 lux | 客厅主灯亮度 80%；卧室窗帘全开 |
| 40 | 梅雨通风 | 湿度 > 75% **或** 温度 > 32°C | 卧室风扇风速 3 档 |
| 30 | 书房阅读补光 | 有人 **且** 光照 < 150 lux **且** 8 ≤ 时 ≤ 20 | 书房台灯亮度 60% |

### 4. 规则引擎（最核心的业务逻辑）

1. 仅 `enabled === true` 的规则参与匹配；每条规则的条件按 `ALL` / `ANY` 求值。
2. 命中规则按 `priority` **降序**排序；同优先级按规则在列表中的原始顺序，靠前者优先。
3. **设备级占用仲裁**：从高优先级开始扫描命中规则的动作：
   - 设备尚未被占用：当前规则占用该设备，动作进入 `plannedActions`；
   - 该设备已经属于同一条规则：继续下发，所以同一条规则可同时“空调开机 + 设目标温度”；
   - 该设备已被更高优先级或同优先级靠前的规则占用：该动作进入 `skippedActions`，并在日志中记录跳过数量。
4. 高优先级规则只占用它**实际下发动作的设备**，不会连带屏蔽低优先级规则控制其他设备。
5. 条件不成立不会自动撤销已执行动作；如需恢复，另建相反条件的规则或手动调节。

**现成演示：** 沙盘点击「酷暑 · 午后」——P80「酷暑降温」和 P40「梅雨通风」都会命中，且都想要控制卧室风扇。结果：P80 的风速 2 档生效（客厅空调也开启），P40 的“风扇 3 档”动作被跳过。日志会显示 `优先级仲裁：跳过 1 项低优先级动作`。

更详细的流程见 [规则评估流程图](docs/figures/rule-evaluation-flow.png)；模块分层与数据流见 [系统架构图](docs/figures/system-architecture.png)。

### 5. 数据持久化

- 存储适配器：`entry/src/main/ets/service/PreferencesRepository.ets`，使用 `@kit.ArkData` 的 `preferences`。
- Preferences 实例名：`zhiqi_scene_store`；Key：`snapshot_json_v1`。
- 写入：`put(key, json)` 后必须 `await flush()`；每次界面业务操作成功后，`SceneRuntime.commit(next)` 更新内存 revision，再异步落盘。
- 读取：启动时 `SceneRuntime.initialize(context)` → `getPreferences` → `get` → `SnapshotCodec.decode`。
- 保存内容：环境快照、设备状态、全部规则、最近 40 条日志（含 `schemaVersion: 1`）。
- 容错：首次启动（空存档）直接载入演示沙盘；非法 JSON、版本不符、字段越界、规则无效、日志损坏时回退演示沙盘，并由修复逻辑写回、toast 提示。业务逻辑不会修改传入的旧快照，统一返回新快照。

## 四、开发环境

### 工程目标

- 应用类型：HarmonyOS Stage 模型，ArkTS / ArkUI。
- `compatibleSdkVersion`：`5.0.5(17)`，与课程实验环境保持一致。
- `runtimeOS`：`HarmonyOS`。
- 设备类型：`phone`、`tablet`。
- 第三方应用依赖：无；不需要网络权限。应用图标与全部界面由代码/本地资源构成。
- 工程模型版本 `modelVersion`：`5.0.5`（在 `oh-package.json5` 与 `hvigor/hvigor-config.json5` 中保持一致）。

> ✅ **实测状态（2026-12-23）**：DevEco Studio 26.0.1.450 调用工程配置执行 `assembleHap`，`BUILD SUCCESSFUL`；生成 `entry-default-unsigned.hap` 并用 `hdc install -r` 安装到本机 HarmonyOS 5.0.5(17) x86 模拟器成功。未配置 signingConfigs，故未签名包仅在本机模拟器验证，未验证真机正式签名/上架。实际构建日志见 [docs/build-output.txt](docs/build-output.txt)。

### 逻辑测试环境

- Node.js v24.16.0（本仓库测试仅在 Node 运行，不参与 HAP 打包）。
- npm 11.13.0；TypeScript ^5.9.0、@types/node ^24.0.0（见 `package.json` / `package-lock.json`）。

## 五、运行方式

### A. 运行应用（需要 Windows/Mac 上的 DevEco Studio）

1. 安装并启动 DevEco Studio，确保已安装/下载 **HarmonyOS API 17（Compatible SDK 5.0.5）**。
2. 选择 **File → Open**，打开本仓库根目录 `zhiqi-scene-studio`，等待 Hvigor / ohpm Sync 完成。
3. 打开 **File → Project Structure → Signing Configs**，勾选自动签名并登录华为开发者账号（真机运行需要；模拟器按课程环境配置）。
4. 启动模拟器或连接 HarmonyOS 真机，设备需为 API 17 可运行版本。
5. 在运行配置中选择 `entry` 模块，点击 Run。启动窗口为米白 `#F7F3EA`，进入「栖居」总览页即成功。
6. 首次启动自动写入 6 条演示规则、5 台设备；可在「沙盘」点击预设快速验收。（首次要填的只是 Git 信息与运行证据；代码运行无需登录或联网。）

如果 Sync 提示工程配置文件字段不匹配：在 DevEco Studio 中新建一个空白 Stage 工程，对照其 `build-profile.json5`、`hvigor-config.json5`、`oh-package.json5` 和 `entry/build-profile.json5` 更新工程脚手架配置，再把 `entry/src/main`、`AppScope` 资源复制过去；不要改动 `domain` 下业务模块。

**本次已实际验证的自动化构建/安装/启动路径（DevEco 自带工具，无需手点 UI）**：

```powershell
$de = 'C:\Program Files\Huawei\DevEco Studio'
$env:PATH = "$de\tools\node;$de\tools\ohpm\bin;$de\tools\hvigor\bin;$de\sdk\default\openharmony\toolchains;$env:PATH"
$env:DEVECO_SDK_HOME = "$de\sdk"
# 在 zhiqi-scene-studio 目录：
hvigorw.bat assembleHap --mode module -p product=default -p module=entry@default -p buildMode=debug --no-daemon
# 模拟器已启动后：
hdc -t 127.0.0.1:5555 install -r entry\build\default\outputs\default\entry-default-unsigned.hap
hdc -t 127.0.0.1:5555 shell aa start -a EntryAbility -b com.example.zhiqi
```

本次实际环境/操作/修复记录见 [docs/实机运行与问题修复记录.md](docs/实机运行与问题修复记录.md)。需要重新开始演示时，可在应用「沙盘→恢复初始沙盘」或 `hdc shell bm clean -n com.example.zhiqi` 清理应用数据。

### B. 运行规则逻辑测试（当前环境已实测通过）

```powershell
cd zhiqi-scene-studio
npm install
npm test
# 可选：输出 Node 内置覆盖率报告
npm run test:coverage
```

- 编译：`tsconfig.test.json` 只编译 `entry/src/main/ets/domain/**/*.ts` 与 `tests/**/*.test.ts` 到 `.test-build/`。
- 运行：Node 内置 test runner，入口 `tests/all.test.ts`，真实测试文件 5 个：`rule_engine.test.ts`、`validator.test.ts`、`formatters.test.ts`、`scene_service.test.ts`、`codec.test.ts`。
- **最近一次实际结果（2026-12-23）：49 tests, 49 pass, 0 fail。** 原始输出保存于 [docs/test-output.txt](docs/test-output.txt)。
- **自动化门禁**：`.github/workflows/node-tests.yml` 在 pull_request（目标 main）与 push main 时自动执行 `npm ci`、`npm test` 并输出 `npm run test:coverage`；Actions 只跑纯逻辑测试，HAP 仍由本机 DevEco 构建验证。

> 这 49 项是纯业务逻辑的设备无关测试，**不等同于 DevEco 真机/UI 测试**。本项目另外已在 DevEco 模拟器上完成真实界面与持久化走查，16张实际截图见上；两类证据在报告中分别标注、不互相替代。Node 项目依赖产生的 `node_modules`/`.test-build` 已清理，重新跑测试前执行 `npm install` 即可。

## 六、目录结构

```text
zhiqi-scene-studio/
├── AppScope/
│   ├── app.json5                         # 应用级配置：bundleName、图标、名称
│   └── resources/base/media/app_icon.png
├── entry/
│   ├── build-profile.json5
│   ├── oh-package.json5
│   ├── obfuscation-rules.txt
│   └── src/main/
│       ├── module.json5                  # EntryAbility、入口页面、设备类型
│       ├── ets/
│       │   ├── entryability/EntryAbility.ets
│       │   ├── pages/Index.ets           # 四页签主界面 + 持久化调用 + 页面跳转
│       │   ├── pages/RuleEditorPage.ets  # 规则编辑器
│       │   ├── components/               # 4 个自定义组件
│       │   ├── service/
│       │   │   ├── PreferencesRepository.ets
│       │   │   └── SceneRuntime.ets
│       │   └── domain/                   # 无平台依赖的纯 TypeScript 业务核心
│       │       ├── Models.ts             # 枚举、数据接口、范围元数据
│       │       ├── RuleEngine.ts         # 条件求值、校验、仲裁计划
│       │       ├── SceneService.ts       # 所有业务用例入口
│       │       ├── SeedData.ts           # 默认设备/6 条规则/6 个环境预设
│       │       ├── SnapshotCodec.ts      # 存档编解码与兜底
│       │       └── Formatters.ts
│       └── resources/base/               # 字符串、颜色、页面清单、图标
├── docs/
│   ├── 软件需求说明书.md / .docx
│   ├── figures/system-architecture.png
│   ├── figures/rule-evaluation-flow.png
│   ├── figures/persistence-before-after.png # 实际重启前后截图的对照合成图
│   ├── test-output.txt
│   ├── build-output.txt                   # DevEco Hvigor 实际构建通过日志
│   ├── 实机运行与问题修复记录.md
│   ├── 录屏脚本与分镜.md
│   ├── screenshots/                      # 16张实际模拟器截图 + 索引
│   └── demo/                             # demo.mp4：真实模拟器屏幕帧录制（约77s，低帧率无配音）
├── tests/                                # Node 测试桩（不参与 HAP 编译）
├── build-profile.json5
├── hvigorfile.ts
├── oh-package.json5
├── hvigor/hvigor-config.json5
├── package.json / package-lock.json      # 仅用于 Node 测试工具链
└── README.md
```

## 七、核心代码索引

| 关注点 | 文件 | 关键入口 |
|---|---|---|
| 领域模型、范围元数据 | `entry/src/main/ets/domain/Models.ts` | `AutomationRule`、`RuleCondition`、`RuleAction`、`FIELD_METAS`、`ACTION_PROPERTY_METAS` |
| 求值与优先级仲裁 | `entry/src/main/ets/domain/RuleEngine.ts` | `RuleEngine.plan()`、`conditionsMatch()`、`validateRule()`、`validateSnapshot()` |
| 业务用例 | `entry/src/main/ets/domain/SceneService.ts` | `updateEnvironment()`、`evaluate()`、`saveRule()`、`toggleRule()`、`setDeviceLevel()` |
| 初始数据 | `entry/src/main/ets/domain/SeedData.ts` | `createSeedSnapshot()`、`ENV_PRESETS` |
| 存档与恢复 | `entry/src/main/ets/domain/SnapshotCodec.ts`、`service/SceneRuntime.ets`、`service/PreferencesRepository.ets` | `decode()`、`initialize()`、`commit()`、`saveRaw()` |
| 声明式 UI 与状态 | `entry/src/main/ets/pages/Index.ets` | `@State snapshot`、`Tabs`、`@Builder`、`apply()` |
| 导航与表单 | `entry/src/main/ets/pages/RuleEditorPage.ets` | `router.getParams()`、`saveDraft()`、条件/动作 Builder |
| 自定义组件 | `entry/src/main/ets/components/*.ets` | `DeviceCard`、`RuleCard`、`EnvSlider`、`OptionChip` |
| 测试 | `tests/*.test.ts` | `npm test` / Node test runner |

## 八、相关文档

- [软件需求说明书（Word）](docs/软件需求说明书.docx) ｜ [Markdown 源稿](docs/软件需求说明书.md)
- [系统架构图](docs/figures/system-architecture.png) ｜ [规则评估流程图](docs/figures/rule-evaluation-flow.png)
- [测试实际输出](docs/test-output.txt)
- [DevEco Hvigor 实际构建输出](docs/build-output.txt)
- [实机运行与问题修复记录](docs/实机运行与问题修复记录.md)
- [录屏脚本与分镜（照着录即可）](docs/录屏脚本与分镜.md)
- [Git / GitHub 提交指南（提交粒度与取真实哈希）](docs/git提交指南.md)
- [实际运行截图索引](docs/screenshots/README.md) ｜ [运行录屏说明](docs/demo/README.md) ｜ [演示视频 demo.mp4](docs/demo/demo.mp4)
- 最终个人报告（Word）：[`docs/report/移动应用开发基础-20240611225-王遨攀-期末大作业报告.docx`](docs/report/移动应用开发基础-20240611225-王遨攀-期末大作业报告.docx) ｜ [PDF 预览](docs/report/移动应用开发基础-20240611225-王遨攀-期末大作业报告_预览.pdf)。按学习通要求单独上传 `.docx`。

### 真实 Git 提交记录（本人账号 d1onysus777）

| 短哈希 | 提交说明 |
|---|---|
| `6052761` | chore: 初始化栖居工程配置、图标与领域模型及种子数据 |
| `24ad62c` | feat: 实现规则求值、校验与优先级仲裁引擎及测试 |
| `50d74aa` | feat: 实现场景服务、存档编解码与本地持久化运行时及测试 |
| `e294b0e` | feat: 完成四页签界面、规则编辑页与自定义组件 |
| `d5f115d` | docs: 添加需求说明书、运行证据、演示视频与个人报告草稿 |

以上为报告表4.1所列真实提交；其后 HEAD 还有一次回填 GitHub URL、账号、短哈希和最终报告的文档维护提交。可访问 [GitHub Commit 历史](https://github.com/d1onysus777/zhiqi-scene-studio/commits/main) 核对。

## 九、提交前必做清单

- [x] **真实构建与运行**：DevEco Studio 26.0.1.450 下 Hvigor 编译打包成功；未签名 HAP 已安装到本机 HarmonyOS 5.0.5(17) 模拟器实际运行。日志见 `docs/build-output.txt` 与 `docs/实机运行与问题修复记录.md`。
- [x] **模拟器截图**：已取得16张真实运行截图并建立索引；包括总览、规则、编辑、日志优先级跳过、沙盘预设、手动控制、规则启停、新建规则、校验错误、重置确认、重启前后恢复。
- [x] **实际运行演示视频**：已从运行中的 API17 模拟器采集152帧真实屏幕帧并编码为 [docs/demo/demo.mp4](docs/demo/demo.mp4)（约77秒，低帧率约2.1fps、无配音、H.264）。README 已嵌入；若教师要求高帧率带讲解的 MP4，可按脚本用系统录屏重录覆盖并在报告更新说明。
- [x] **发布到 GitHub 仓库**：已创建 Public 仓库 [d1onysus777/zhiqi-scene-studio](https://github.com/d1onysus777/zhiqi-scene-studio)，`main` 已推送；远端共77个文件，五条功能与文档提交的 GitHub Author 均验证为 `d1onysus777`。
- [x] **把真实 GitHub 仓库 URL 和用户名填到 README 与个人报告**：两处均已填 `d1onysus777` 与 `https://github.com/d1onysus777/zhiqi-scene-studio`，并与学习通答案处保持一致。
- [x] **补齐报告中的 GitHub 项**：表4.1已填入 `6052761`、`24ad62c`、`50d74aa`、`e294b0e`、`d5f115d` 真实短哈希；报告已去掉“草稿”并重新导出排版预览，模板提示与待填占位已清零。
- [ ] **本人完成学习通提交**：把仓库 URL 与 GitHub 用户名填入本次作业答案处，上传最终 Word 报告（`移动应用开发基础-20240611225-王遨攀-期末大作业报告.docx`）。
- [ ] 按课程要求在截止前提交 **Word 电子版**；打印双面装订交学委/班长（2026-12-31 前交至现教中心404旁边的工程实践中心）。
- [ ] **小组说明**：当前按独立完成填写；如果你实际是组队，请把 `README` / 需求说明书 / 报告中的“独立完成、全部本人负责、小组成员无”改成真实成员与分工，否则保留独立完成。

## 十、许可证与使用说明

仅用于《移动应用开发基础》课程期末大作业。图标、配色、代码与文档为本项目原创内容；使用字体仅用于生成文档与图片，不随应用分发。
