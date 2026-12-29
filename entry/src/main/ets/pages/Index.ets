import { hilog } from '@kit.PerformanceAnalysisKit';
import { common } from '@kit.AbilityKit';
import {
  ActionResult,
  AppSnapshot,
  AutomationRule,
  DeviceState,
  EnvironmentState,
  ExecutionLog,
  LogAction,
  RuleEditorParams
} from '../domain/Models';
import { SceneService } from '../domain/SceneService';
import {
  ENV_PRESETS,
  EnvironmentPreset
} from '../domain/SeedData';
import {
  formatClock,
  formatDateTime
} from '../domain/Formatters';
import { SceneRuntime } from '../service/SceneRuntime';
import { DeviceCard } from '../components/DeviceCard';
import { RuleCard } from '../components/RuleCard';
import { EnvSlider } from '../components/EnvSlider';
import { OptionChip } from '../components/OptionChip';

const COLOR_PAGE: string = '#F7F3EA';
const COLOR_CARD: string = '#FFFDF8';
const COLOR_INK: string = '#203830';
const COLOR_MUTED: string = '#8A867A';
const COLOR_ACCENT: string = '#E87556';
const COLOR_FOREST: string = '#1E3A34';
const HILOG_DOMAIN: number = 0x5A51;
const HILOG_TAG: string = 'ZhiQi';

@Entry
@Component
struct Index {
  @State ready: boolean = false;
  @State snapshot: AppSnapshot = SceneService.createDefault();
  @State currentTab: number = 0;
  private runtime: SceneRuntime = SceneRuntime.getInstance();
  private seenRevision: number = -1;

  aboutToAppear(): void {
    this.loadRuntime();
  }

  onPageShow(): void {
    if (this.ready && this.runtime.revision !== this.seenRevision) {
      this.snapshot = this.runtime.snapshot;
      this.seenRevision = this.runtime.revision;
    }
  }

  private async loadRuntime(): Promise<void> {
    try {
      const hostContext: common.Context | undefined = this.getUIContext().getHostContext();
      if (hostContext === undefined) {
        throw new Error('无法获取页面上下文');
      }
      await this.runtime.initialize(hostContext as common.UIAbilityContext);
      this.snapshot = this.runtime.snapshot;
      this.seenRevision = this.runtime.revision;
      this.ready = true;
      if (this.runtime.notice.length > 0) {
        this.toast(this.runtime.notice);
      }
    } catch (error) {
      this.ready = true;
      this.toast('初始化异常，已使用演示沙盘');
    }
  }

  private toast(message: string): void {
    if (message.length === 0) {
      return;
    }
    try {
      this.getUIContext().getPromptAction().showToast({ message: message, duration: 2000 });
    } catch (error) {
      // 提示服务本身不可用时只记录日志，避免递归调用 toast。
      hilog.warn(HILOG_DOMAIN, HILOG_TAG, '显示提示消息失败');
    }
  }

  /** 应用一次业务结果：先更新界面，再异步落盘 */
  private apply(result: ActionResult): void {
    if (!result.ok) {
      this.toast(result.message);
      return;
    }
    if (result.changed) {
      this.snapshot = result.snapshot;
      const pending: Promise<void> = this.runtime.commit(result.snapshot);
      this.seenRevision = this.runtime.revision;
      pending.then(() => {
        this.snapshot = this.runtime.snapshot;
        this.seenRevision = this.runtime.revision;
      }).catch(() => {
        this.toast('修改已在本次运行中生效，但写入本地存储失败');
      });
    }
    if (result.message.length > 0) {
      this.toast(result.message);
    }
  }

  private enabledRuleCount(): number {
    let count: number = 0;
    for (let i = 0; i < this.snapshot.rules.length; i++) {
      if (this.snapshot.rules[i].enabled) {
        count++;
      }
    }
    return count;
  }

  private activeDeviceCount(): number {
    let count: number = 0;
    for (let i = 0; i < this.snapshot.devices.length; i++) {
      if (this.snapshot.devices[i].power) {
        count++;
      }
    }
    return count;
  }

  private summaryValue(kind: number): string {
    if (kind === 0) {
      return this.enabledRuleCount().toString() + ' / ' + this.snapshot.rules.length.toString();
    }
    if (kind === 1) {
      return this.activeDeviceCount().toString() + ' / ' + this.snapshot.devices.length.toString();
    }
    return this.snapshot.logs.length.toString();
  }

  private summaryLabel(kind: number): string {
    if (kind === 0) {
      return '启用规则';
    }
    if (kind === 1) {
      return '运行设备';
    }
    return '执行记录';
  }

  private summaryTint(kind: number): string {
    if (kind === 0) {
      return COLOR_FOREST;
    }
    if (kind === 1) {
      return '#B7543D';
    }
    return '#3E7B70';
  }

  private heroMetricLabel(kind: number): string {
    if (kind === 0) {
      return '湿度';
    }
    if (kind === 1) {
      return '光照';
    }
    return '时刻';
  }

  private heroMetricValue(kind: number): string {
    if (kind === 0) {
      return this.snapshot.environment.humidity.toString() + '%';
    }
    if (kind === 1) {
      return this.snapshot.environment.illuminance.toString() + ' lx';
    }
    return formatClock(this.snapshot.environment.hour);
  }

  private onEvaluate(): void {
    this.apply(SceneService.evaluate(this.snapshot, '手动立即评估', Date.now()));
  }

  private onDevicePower(deviceId: string): void {
    this.apply(SceneService.toggleDevicePower(this.snapshot, deviceId));
  }

  private onDeviceLevel(deviceId: string, value: number): void {
    this.apply(SceneService.setDeviceLevel(this.snapshot, deviceId, value));
  }

  private onRuleToggle(ruleId: string, enabled: boolean): void {
    this.apply(SceneService.toggleRule(this.snapshot, ruleId, enabled, Date.now()));
  }

  private openNewRule(): void {
    this.getUIContext().getRouter()
      .pushUrl({ url: 'pages/RuleEditorPage', params: new RuleEditorParams('') })
      .catch(() => {
        hilog.warn(HILOG_DOMAIN, HILOG_TAG, '打开新建规则页失败');
        this.toast('打开规则编辑页失败');
      });
  }

  private openEditRule(ruleId: string): void {
    this.getUIContext().getRouter()
      .pushUrl({ url: 'pages/RuleEditorPage', params: new RuleEditorParams(ruleId) })
      .catch(() => {
        hilog.warn(HILOG_DOMAIN, HILOG_TAG, '打开编辑规则页失败');
        this.toast('打开规则编辑页失败');
      });
  }

  private confirmDeleteRule(rule: AutomationRule): void {
    try {
      this.getUIContext().showAlertDialog({
        title: '删除规则',
        message: '确定删除「' + rule.name + '」吗？该操作不会撤销已经执行的动作。',
        autoCancel: true,
        alignment: DialogAlignment.Center,
        primaryButton: {
          value: '取消',
          action: () => {
          }
        },
        secondaryButton: {
          value: '删除',
          fontColor: '#B5523B',
          action: () => {
            this.apply(SceneService.deleteRule(this.snapshot, rule.id));
          }
        }
      });
    } catch (error) {
      hilog.warn(HILOG_DOMAIN, HILOG_TAG, '打开删除确认框失败');
      this.toast('打开确认对话框失败');
    }
  }

  private confirmClearLogs(): void {
    try {
      this.getUIContext().showAlertDialog({
        title: '清空执行记录',
        message: '清空后无法恢复，设备与规则状态不受影响。',
        autoCancel: true,
        alignment: DialogAlignment.Center,
        primaryButton: {
          value: '取消',
          action: () => {
          }
        },
        secondaryButton: {
          value: '清空',
          fontColor: '#B5523B',
          action: () => {
            this.apply(SceneService.clearLogs(this.snapshot));
          }
        }
      });
    } catch (error) {
      hilog.warn(HILOG_DOMAIN, HILOG_TAG, '打开清空确认框失败');
      this.toast('打开确认对话框失败');
    }
  }

  private confirmReset(): void {
    try {
      this.getUIContext().showAlertDialog({
        title: '恢复初始沙盘',
        message: '将恢复 5 台设备、6 条演示规则和默认环境，并清空执行记录。确定继续吗？',
        autoCancel: true,
        alignment: DialogAlignment.Center,
        primaryButton: {
          value: '取消',
          action: () => {
          }
        },
        secondaryButton: {
          value: '恢复',
          fontColor: '#B5523B',
          action: () => {
            this.apply(SceneService.resetAll(Date.now()));
          }
        }
      });
    } catch (error) {
      hilog.warn(HILOG_DOMAIN, HILOG_TAG, '打开重置确认框失败');
      this.toast('打开确认对话框失败');
    }
  }

  private setTemperature(value: number): void {
    const e: EnvironmentState = this.snapshot.environment;
    const next: EnvironmentState = {
      temperature: value, humidity: e.humidity, illuminance: e.illuminance,
      hour: e.hour, occupied: e.occupied
    };
    this.apply(SceneService.updateEnvironment(this.snapshot, next, '模拟 · 温度 ' + value.toString() + '°C', Date.now()));
  }

  private setHumidity(value: number): void {
    const e: EnvironmentState = this.snapshot.environment;
    const next: EnvironmentState = {
      temperature: e.temperature, humidity: value, illuminance: e.illuminance,
      hour: e.hour, occupied: e.occupied
    };
    this.apply(SceneService.updateEnvironment(this.snapshot, next, '模拟 · 湿度 ' + value.toString() + '%', Date.now()));
  }

  private setIlluminance(value: number): void {
    const e: EnvironmentState = this.snapshot.environment;
    const next: EnvironmentState = {
      temperature: e.temperature, humidity: e.humidity, illuminance: value,
      hour: e.hour, occupied: e.occupied
    };
    this.apply(SceneService.updateEnvironment(this.snapshot, next, '模拟 · 光照 ' + value.toString() + ' lux', Date.now()));
  }

  private setHour(value: number): void {
    const e: EnvironmentState = this.snapshot.environment;
    const next: EnvironmentState = {
      temperature: e.temperature, humidity: e.humidity, illuminance: e.illuminance,
      hour: value, occupied: e.occupied
    };
    this.apply(SceneService.updateEnvironment(this.snapshot, next, '模拟 · 时刻 ' + formatClock(value), Date.now()));
  }

  private setOccupied(value: boolean): void {
    const e: EnvironmentState = this.snapshot.environment;
    const next: EnvironmentState = {
      temperature: e.temperature, humidity: e.humidity, illuminance: e.illuminance,
      hour: e.hour, occupied: value
    };
    this.apply(SceneService.updateEnvironment(this.snapshot, next, value ? '模拟 · 有人回家' : '模拟 · 离家无人', Date.now()));
  }

  private applyPreset(preset: EnvironmentPreset): void {
    this.apply(SceneService.updateEnvironment(this.snapshot, preset.environment, '预设 · ' + preset.name, Date.now()));
  }

  build() {
    Column() {
      if (!this.ready) {
        this.LoadingScreen()
      } else {
        this.MainContent()
      }
    }
    .width('100%')
    .height('100%')
    .backgroundColor(COLOR_PAGE)
  }

  @Builder
  LoadingScreen() {
    Column() {
      Text('栖居')
        .fontSize(42)
        .fontWeight(FontWeight.Bold)
        .fontColor(COLOR_INK)
        .letterSpacing(4)
      Text('让规则，住进生活')
        .fontSize(13)
        .fontColor(COLOR_MUTED)
        .letterSpacing(2)
        .margin({ top: 8, bottom: 36 })
      LoadingProgress()
        .width(34)
        .height(34)
        .color(COLOR_FOREST)
      Text('正在整理你的场景…')
        .fontSize(12)
        .fontColor(COLOR_MUTED)
        .margin({ top: 16 })
    }
    .width('100%')
    .height('100%')
    .justifyContent(FlexAlign.Center)
    .backgroundColor(COLOR_PAGE)
  }

  @Builder
  MainContent() {
    Tabs({ barPosition: BarPosition.End, index: this.currentTab }) {
      TabContent() {
        this.HomeTab()
      }
      .tabBar(this.TabItem('总览', 0))

      TabContent() {
        this.RulesTab()
      }
      .tabBar(this.TabItem('规则', 1))

      TabContent() {
        this.LogsTab()
      }
      .tabBar(this.TabItem('日志', 2))

      TabContent() {
        this.SandboxTab()
      }
      .tabBar(this.TabItem('沙盘', 3))
    }
    .barHeight(62)
    .barMode(BarMode.Fixed)
    .animationDuration(180)
    .width('100%')
    .height('100%')
    .backgroundColor(COLOR_PAGE)
    .onChange((index: number) => {
      this.currentTab = index;
    })
  }

  @Builder
  TabItem(title: string, index: number) {
    Column() {
      Text(title)
        .fontSize(this.currentTab === index ? 13 : 12)
        .fontColor(this.currentTab === index ? COLOR_INK : '#9B978C')
        .fontWeight(this.currentTab === index ? FontWeight.Bold : FontWeight.Normal)
      Row()
        .width(16)
        .height(3)
        .borderRadius(2)
        .backgroundColor(this.currentTab === index ? COLOR_ACCENT : COLOR_PAGE)
        .margin({ top: 5 })
    }
    .width('100%')
    .height('100%')
    .justifyContent(FlexAlign.Center)
    .backgroundColor(COLOR_CARD)
  }

  @Builder
  SummaryMetric(kind: number) {
    Column() {
      Text(this.summaryValue(kind))
        .fontSize(20)
        .fontWeight(FontWeight.Bold)
        .fontColor(this.summaryTint(kind))
      Text(this.summaryLabel(kind))
        .fontSize(10)
        .fontColor('#8D897C')
        .letterSpacing(0.5)
        .margin({ top: 3 })
    }
    .layoutWeight(1)
    .alignItems(HorizontalAlign.Center)
  }

  @Builder
  HeroMetric(kind: number) {
    Row() {
      Text(this.heroMetricLabel(kind))
        .fontSize(10)
        .fontColor('#BFD4C9')
        .letterSpacing(1)
      Text(this.heroMetricValue(kind))
        .fontSize(13)
        .fontWeight(FontWeight.Bold)
        .fontColor('#FFF9ED')
        .margin({ left: 8 })
    }
    .margin({ bottom: 5 })
  }

  @Builder
  EmptyState(glyph: string, title: string, description: string) {
    Column() {
      Text(glyph)
        .fontSize(24)
        .fontWeight(FontWeight.Bold)
        .fontColor('#7D937F')
        .width(58)
        .height(58)
        .textAlign(TextAlign.Center)
        .backgroundColor('#ECE9DA')
        .borderRadius(22)
      Text(title)
        .fontSize(17)
        .fontWeight(FontWeight.Bold)
        .fontColor(COLOR_INK)
        .margin({ top: 16 })
      Text(description)
        .fontSize(12)
        .fontColor(COLOR_MUTED)
        .textAlign(TextAlign.Center)
        .lineHeight(19)
        .margin({ top: 8 })
        .constraintSize({ maxWidth: 260 })
    }
    .width('100%')
    .padding({ top: 54, bottom: 54 })
    .alignItems(HorizontalAlign.Center)
  }

  // ------------------------------------------------------------------
  // 总览
  // ------------------------------------------------------------------
  @Builder
  HomeTab() {
    Scroll() {
      Column() {
        Row() {
          Column() {
            Text('栖居')
              .fontSize(34)
              .fontWeight(FontWeight.Bold)
              .fontColor(COLOR_INK)
              .letterSpacing(3)
            Text('让规则，住进生活')
              .fontSize(11)
              .fontColor('#7C8277')
              .letterSpacing(1.2)
              .margin({ top: 2 })
          }
          .alignItems(HorizontalAlign.Start)

          Blank()

          Column() {
            Text(formatClock(this.snapshot.environment.hour))
              .fontSize(21)
              .fontWeight(FontWeight.Bold)
              .fontColor(COLOR_INK)
            Text(this.snapshot.environment.occupied ? '有人在家的午后' : '离家模式')
              .fontSize(10)
              .fontColor('#8F8A7E')
              .margin({ top: 3 })
          }
          .alignItems(HorizontalAlign.End)
        }
        .width('100%')
        .margin({ bottom: 16 })
        .alignItems(VerticalAlign.Center)

        Column() {
          Row() {
            Text('实时沙盘')
              .fontSize(11)
              .fontColor('#BFD6C9')
              .letterSpacing(2)
            Blank()
            Row() {
              Row()
                .width(6)
                .height(6)
                .borderRadius(3)
                .backgroundColor('#F6BD75')
                .margin({ right: 6 })
              Text(this.snapshot.environment.occupied ? '有人在家' : '外出中')
                .fontSize(11)
                .fontColor('#E3F0E7')
            }
            .alignItems(VerticalAlign.Center)
          }
          .width('100%')

          Row() {
            Column() {
              Text(this.snapshot.environment.temperature.toString())
                .fontSize(58)
                .fontWeight(FontWeight.Bold)
                .fontColor('#FFF9ED')
              Text('室内温度 · °C')
                .fontSize(10)
                .fontColor('#B8CEC2')
                .letterSpacing(1)
                .margin({ top: -2 })
            }
            .alignItems(HorizontalAlign.Start)

            Blank()

            Column() {
              this.HeroMetric(0)
              this.HeroMetric(1)
              this.HeroMetric(2)
            }
            .alignItems(HorizontalAlign.Start)
          }
          .width('100%')
          .margin({ top: 10, bottom: 14 })
          .alignItems(VerticalAlign.Center)

          Row() {
            Button('立即评估')
              .fontSize(12)
              .fontWeight(FontWeight.Bold)
              .fontColor('#203830')
              .backgroundColor('#F6BD75')
              .height(37)
              .padding({ left: 18, right: 18 })
              .borderRadius(19)
              .onClick(() => {
                this.onEvaluate();
              })
            Button('调整沙盘')
              .fontSize(12)
              .fontColor('#FFF9ED')
              .backgroundColor('#2F5649')
              .height(37)
              .padding({ left: 18, right: 18 })
              .borderRadius(19)
              .margin({ left: 10 })
              .onClick(() => {
                this.currentTab = 3;
              })
            Blank()
            Text('RULE ENGINE')
              .fontSize(8)
              .fontColor('#86AA97')
              .letterSpacing(1.2)
          }
          .width('100%')
          .alignItems(VerticalAlign.Center)
        }
        .width('100%')
        .padding(20)
        .borderRadius(28)
        .linearGradient({ angle: 135, colors: [['#163B33', 0.0], ['#2D5A4B', 1.0]] })
        .alignItems(HorizontalAlign.Start)
        .margin({ bottom: 14 })

        Row() {
          this.SummaryMetric(0)
          this.SummaryMetric(1)
          this.SummaryMetric(2)
        }
        .width('100%')
        .padding({ top: 14, bottom: 14, left: 8, right: 8 })
        .backgroundColor(COLOR_CARD)
        .borderRadius(20)
        .margin({ bottom: 20 })

        Row() {
          Text('设备')
            .fontSize(21)
            .fontWeight(FontWeight.Bold)
            .fontColor(COLOR_INK)
            .letterSpacing(1)
          Text('轻触开关 · 拖动调节')
            .fontSize(10)
            .fontColor('#969184')
            .margin({ left: 8 })
          Blank()
          Text(this.activeDeviceCount().toString() + ' 台运行')
            .fontSize(11)
            .fontColor('#B7543D')
            .padding({ left: 10, right: 10, top: 5, bottom: 5 })
            .backgroundColor('#FBE8DE')
            .borderRadius(12)
        }
        .width('100%')
        .margin({ bottom: 12 })
        .alignItems(VerticalAlign.Center)

        Flex({ wrap: FlexWrap.Wrap, justifyContent: FlexAlign.SpaceBetween }) {
          ForEach(this.snapshot.devices, (device: DeviceState) => {
            DeviceCard({
              device: device,
              onPowerChange: (deviceId: string) => {
                this.onDevicePower(deviceId);
              },
              onLevelChange: (deviceId: string, value: number) => {
                this.onDeviceLevel(deviceId, value);
              }
            })
          }, (device: DeviceState) => device.id + '_' + (device.power ? '1' : '0') + '_' + device.level.toString())
        }
        .width('100%')

        Row() {
          Row()
            .width(5)
            .height(5)
            .borderRadius(3)
            .backgroundColor('#7E9585')
            .margin({ right: 6 })
          Text('数据保存在本机 Preferences · 关闭应用后重新打开自动恢复')
            .fontSize(10)
            .fontColor('#969184')
        }
        .width('100%')
        .justifyContent(FlexAlign.Center)
        .margin({ top: 4 })
        .alignItems(VerticalAlign.Center)
      }
      .width('100%')
      .padding({ left: 18, right: 18, top: 22, bottom: 28 })
      .constraintSize({ minHeight: '100%' })
      .alignItems(HorizontalAlign.Start)
    }
    .width('100%')
    .height('100%')
    .scrollBar(BarState.Off)
    .edgeEffect(EdgeEffect.Spring)
  }

  // ------------------------------------------------------------------
  // 规则
  // ------------------------------------------------------------------
  @Builder
  RulesTab() {
    Scroll() {
      Column() {
        Row() {
          Column() {
            Text('规则编排')
              .fontSize(28)
              .fontWeight(FontWeight.Bold)
              .fontColor(COLOR_INK)
            Text('当条件满足，就按优先级执行设备动作')
              .fontSize(11)
              .fontColor(COLOR_MUTED)
              .margin({ top: 5 })
          }
          .alignItems(HorizontalAlign.Start)
          .layoutWeight(1)

          Button('＋ 新建规则')
            .fontSize(12)
            .fontWeight(FontWeight.Medium)
            .fontColor('#FFFDF8')
            .backgroundColor(COLOR_FOREST)
            .height(38)
            .padding({ left: 15, right: 15 })
            .borderRadius(19)
            .onClick(() => {
              this.openNewRule();
            })
        }
        .width('100%')
        .margin({ bottom: 18 })
        .alignItems(VerticalAlign.Center)

        if (this.snapshot.rules.length === 0) {
          this.EmptyState('规', '还没有规则', '点击右上角「新建规则」，让设备自己动起来。')
        } else {
          ForEach(this.snapshot.rules, (rule: AutomationRule) => {
            RuleCard({
              rule: rule,
              devices: this.snapshot.devices,
              onToggle: (enabled: boolean) => {
                this.onRuleToggle(rule.id, enabled);
              },
              onEdit: () => {
                this.openEditRule(rule.id);
              },
              onDelete: () => {
                this.confirmDeleteRule(rule);
              }
            })
          }, (rule: AutomationRule) => rule.id + '_' + rule.updatedAt.toString() + '_' + (rule.enabled ? '1' : '0'))
        }

        Column() {
          Text('仲裁小抄')
            .fontSize(11)
            .fontWeight(FontWeight.Bold)
            .fontColor('#486A5A')
            .margin({ bottom: 5 })
          Text('多条规则同时命中同一台设备时，优先级高者生效；优先级相同，规则列表中靠前者生效。高优先级只占用它实际下发动作的设备，不会连带屏蔽其他设备。')
            .fontSize(11)
            .fontColor('#6F7A70')
            .lineHeight(18)
        }
        .width('100%')
        .padding(14)
        .backgroundColor('#F0EADF')
        .borderRadius(16)
        .alignItems(HorizontalAlign.Start)
        .margin({ top: 4 })
      }
      .width('100%')
      .padding({ left: 18, right: 18, top: 24, bottom: 28 })
      .constraintSize({ minHeight: '100%' })
      .alignItems(HorizontalAlign.Start)
    }
    .width('100%')
    .height('100%')
    .scrollBar(BarState.Off)
    .edgeEffect(EdgeEffect.Spring)
  }

  // ------------------------------------------------------------------
  // 日志
  // ------------------------------------------------------------------
  @Builder
  LogsTab() {
    Scroll() {
      Column() {
        Row() {
          Column() {
            Text('执行记录')
              .fontSize(28)
              .fontWeight(FontWeight.Bold)
              .fontColor(COLOR_INK)
            Text('每次规则命中，都留下可追溯的现场')
              .fontSize(11)
              .fontColor(COLOR_MUTED)
              .margin({ top: 5 })
          }
          .alignItems(HorizontalAlign.Start)
          .layoutWeight(1)

          if (this.snapshot.logs.length > 0) {
            Button('清空')
              .fontSize(11)
              .fontColor('#A64E39')
              .backgroundColor('#FBE9E1')
              .height(34)
              .padding({ left: 15, right: 15 })
              .borderRadius(17)
              .onClick(() => {
                this.confirmClearLogs();
              })
          }
        }
        .width('100%')
        .margin({ bottom: 18 })
        .alignItems(VerticalAlign.Center)

        if (this.snapshot.logs.length === 0) {
          this.EmptyState('记', '还没有执行记录', '去「沙盘」拖动环境，或在总览点一下「立即评估」。')
        } else {
          ForEach(this.snapshot.logs, (log: ExecutionLog) => {
            Column() {
              Row() {
                Text(log.trigger)
                  .fontSize(11)
                  .fontWeight(FontWeight.Medium)
                  .fontColor('#2C6655')
                  .padding({ left: 10, right: 10, top: 5, bottom: 5 })
                  .backgroundColor('#E8F0E9')
                  .borderRadius(10)
                  .maxLines(1)
                  .textOverflow({ overflow: TextOverflow.Ellipsis })
                  .layoutWeight(1)
                Text(formatDateTime(log.timestamp))
                  .fontSize(10)
                  .fontColor('#969184')
                  .margin({ left: 10 })
              }
              .width('100%')
              .alignItems(VerticalAlign.Center)

              Text('命中：' + log.matchedRuleNames.join('、'))
                .fontSize(12)
                .fontWeight(FontWeight.Medium)
                .fontColor('#374F46')
                .margin({ top: 12, bottom: 6 })

              ForEach(log.actionLogs, (action: LogAction, index: number) => {
                Row() {
                  Row()
                    .width(4)
                    .height(4)
                    .borderRadius(2)
                    .backgroundColor(COLOR_ACCENT)
                    .margin({ right: 8 })
                  Text(action.text)
                    .fontSize(12)
                    .fontColor('#555349')
                    .lineHeight(19)
                    .layoutWeight(1)
                }
                .width('100%')
                .margin({ top: 3 })
                .alignItems(VerticalAlign.Center)
              }, (action: LogAction, index: number) => log.id + '_' + index.toString())

              if (log.skippedCount > 0) {
                Text('优先级仲裁：跳过 ' + log.skippedCount.toString() + ' 项低优先级动作')
                  .fontSize(10)
                  .fontColor('#B06B37')
                  .margin({ top: 8 })
              }
            }
            .width('100%')
            .padding(15)
            .backgroundColor(COLOR_CARD)
            .borderRadius(20)
            .margin({ bottom: 10 })
            .alignItems(HorizontalAlign.Start)
          }, (log: ExecutionLog) => log.id)

          Text('保留最近 40 条记录；日志随应用重启一并恢复。')
            .fontSize(10)
            .fontColor('#969184')
            .width('100%')
            .textAlign(TextAlign.Center)
            .margin({ top: 4 })
        }
      }
      .width('100%')
      .padding({ left: 18, right: 18, top: 24, bottom: 28 })
      .constraintSize({ minHeight: '100%' })
      .alignItems(HorizontalAlign.Start)
    }
    .width('100%')
    .height('100%')
    .scrollBar(BarState.Off)
    .edgeEffect(EdgeEffect.Spring)
  }

  // ------------------------------------------------------------------
  // 沙盘
  // ------------------------------------------------------------------
  @Builder
  SandboxTab() {
    Scroll() {
      Column() {
        Column() {
          Text('环境沙盘')
            .fontSize(28)
            .fontWeight(FontWeight.Bold)
            .fontColor(COLOR_INK)
          Text('所有传感器都由 Mock 数据驱动。拖动滑块或点击预设，松开后立即评估规则。')
            .fontSize(11)
            .fontColor(COLOR_MUTED)
            .lineHeight(18)
            .margin({ top: 5 })
        }
        .width('100%')
        .alignItems(HorizontalAlign.Start)
        .margin({ bottom: 18 })

        Column() {
          Row() {
            Text('模拟传感器')
              .fontSize(12)
              .fontWeight(FontWeight.Bold)
              .fontColor('#496458')
              .letterSpacing(1)
            Blank()
            Text('MOCK')
              .fontSize(9)
              .fontWeight(FontWeight.Bold)
              .fontColor('#A17645')
              .padding({ left: 8, right: 8, top: 4, bottom: 4 })
              .backgroundColor('#F8EAD7')
              .borderRadius(8)
              .letterSpacing(1)
          }
          .width('100%')
          .alignItems(VerticalAlign.Center)

          EnvSlider({
            label: '室内温度', value: this.snapshot.environment.temperature,
            min: 16, max: 40, step: 1, unit: '°C', tint: '#E78A59',
            onCommit: (value: number) => {
              this.setTemperature(value);
            }
          })

          Divider().strokeWidth(1).color('#EEE6D8')

          EnvSlider({
            label: '室内湿度', value: this.snapshot.environment.humidity,
            min: 20, max: 90, step: 1, unit: '%', tint: '#4F9D92',
            onCommit: (value: number) => {
              this.setHumidity(value);
            }
          })

          Divider().strokeWidth(1).color('#EEE6D8')

          EnvSlider({
            label: '光照度', value: this.snapshot.environment.illuminance,
            min: 0, max: 2000, step: 50, unit: ' lux', tint: '#D8A23D',
            onCommit: (value: number) => {
              this.setIlluminance(value);
            }
          })

          Divider().strokeWidth(1).color('#EEE6D8')

          EnvSlider({
            label: '当前时刻', value: this.snapshot.environment.hour,
            min: 0, max: 23, step: 1, unit: '', tint: '#7B6FB0', clockMode: true,
            onCommit: (value: number) => {
              this.setHour(value);
            }
          })

          Row() {
            Column() {
              Text('人员状态')
                .fontSize(13)
                .fontWeight(FontWeight.Medium)
                .fontColor('#30483F')
              Text('影响归家迎宾、离家节能、书房补光')
                .fontSize(10)
                .fontColor('#979184')
                .margin({ top: 3 })
            }
            .alignItems(HorizontalAlign.Start)

            Blank()

            Button(this.snapshot.environment.occupied ? '有人在家' : '离家无人')
              .fontSize(12)
              .fontWeight(FontWeight.Medium)
              .fontColor('#FFFDF8')
              .backgroundColor(this.snapshot.environment.occupied ? COLOR_FOREST : '#B5523B')
              .height(36)
              .padding({ left: 17, right: 17 })
              .borderRadius(18)
              .onClick(() => {
                this.setOccupied(!this.snapshot.environment.occupied);
              })
          }
          .width('100%')
          .margin({ top: 8, bottom: 4 })
          .alignItems(VerticalAlign.Center)
        }
        .width('100%')
        .padding({ left: 16, right: 16, top: 16, bottom: 14 })
        .backgroundColor(COLOR_CARD)
        .borderRadius(24)
        .alignItems(HorizontalAlign.Start)
        .margin({ bottom: 20 })

        Text('演示预设')
          .fontSize(18)
          .fontWeight(FontWeight.Bold)
          .fontColor(COLOR_INK)
          .margin({ bottom: 4 })
        Text('点击一个情境，观察不同规则的命中、冲突与优先级仲裁。')
          .fontSize(11)
          .fontColor(COLOR_MUTED)
          .margin({ bottom: 12 })

        Flex({ wrap: FlexWrap.Wrap }) {
          ForEach(ENV_PRESETS, (preset: EnvironmentPreset) => {
            OptionChip({
              label: preset.name,
              selected: false,
              tint: COLOR_FOREST,
              onTap: () => {
                this.applyPreset(preset);
              }
            })
          }, (preset: EnvironmentPreset) => preset.id)
        }
        .width('100%')
        .margin({ bottom: 4 })

        Column() {
          Text('推荐观察顺序')
            .fontSize(11)
            .fontWeight(FontWeight.Bold)
            .fontColor('#486A5A')
            .margin({ bottom: 5 })
          Text('酷暑 · 午后 → 深夜 · 安睡 → 离家 · 无人。前两个场景能直接看到日志里的「跳过 n 项低优先级动作」。')
            .fontSize(11)
            .fontColor('#6F7A70')
            .lineHeight(18)
        }
        .width('100%')
        .padding(14)
        .backgroundColor('#F0EADF')
        .borderRadius(16)
        .alignItems(HorizontalAlign.Start)
        .margin({ bottom: 20 })

        Button('恢复初始沙盘')
          .fontSize(12)
          .fontWeight(FontWeight.Medium)
          .fontColor('#A84F3A')
          .backgroundColor('#FBE9E1')
          .height(40)
          .width('100%')
          .borderRadius(20)
          .onClick(() => {
            this.confirmReset();
          })

        Text('会恢复默认环境、5 台设备、6 条规则，并清空日志')
          .fontSize(10)
          .fontColor('#9B9588')
          .width('100%')
          .textAlign(TextAlign.Center)
          .margin({ top: 7 })
      }
      .width('100%')
      .padding({ left: 18, right: 18, top: 24, bottom: 28 })
      .constraintSize({ minHeight: '100%' })
      .alignItems(HorizontalAlign.Start)
    }
    .width('100%')
    .height('100%')
    .scrollBar(BarState.Off)
    .edgeEffect(EdgeEffect.Spring)
  }
}
