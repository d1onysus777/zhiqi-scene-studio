import { hilog } from '@kit.PerformanceAnalysisKit';
import { common } from '@kit.AbilityKit';
import {
  ActionResult,
  AppSnapshot,
  AutomationRule,
  EnvironmentState,
  RuleEditorParams
} from '../domain/Models';
import { SceneService } from '../domain/SceneService';
import { EnvironmentPreset } from '../domain/SeedData';
import { formatClock } from '../domain/Formatters';
import { SceneRuntime } from '../service/SceneRuntime';
import { HomeView } from '../views/HomeView';
import { RulesView } from '../views/RulesView';
import { LogsView } from '../views/LogsView';
import { SandboxView } from '../views/SandboxView';
import {
  COLOR_ACCENT,
  COLOR_CARD,
  COLOR_FOREST,
  COLOR_INK,
  COLOR_MUTED,
  COLOR_PAGE
} from '../ui/Theme';
import { showConfirmDialog, showToastMessage } from '../ui/Feedback';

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
    showToastMessage(this.getUIContext(), message, 2000);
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
    showConfirmDialog(
      this.getUIContext(),
      '删除规则',
      '确定删除「' + rule.name + '」吗？该操作不会撤销已经执行的动作。',
      '删除',
      () => {
        this.apply(SceneService.deleteRule(this.snapshot, rule.id));
      },
      () => {
        this.toast('打开确认对话框失败');
      }
    );
  }

  private confirmClearLogs(): void {
    showConfirmDialog(
      this.getUIContext(),
      '清空执行记录',
      '清空后无法恢复，设备与规则状态不受影响。',
      '清空',
      () => {
        this.apply(SceneService.clearLogs(this.snapshot));
      },
      () => {
        this.toast('打开确认对话框失败');
      }
    );
  }

  private confirmReset(): void {
    showConfirmDialog(
      this.getUIContext(),
      '恢复初始沙盘',
      '将恢复 5 台设备、6 条演示规则和默认环境，并清空执行记录。确定继续吗？',
      '恢复',
      () => {
        this.apply(SceneService.resetAll(Date.now()));
      },
      () => {
        this.toast('打开确认对话框失败');
      }
    );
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
        HomeView({
          snapshot: this.snapshot,
          onEvaluate: () => {
            this.onEvaluate();
          },
          onOpenSandbox: () => {
            this.currentTab = 3;
          },
          onDevicePower: (deviceId: string) => {
            this.onDevicePower(deviceId);
          },
          onDeviceLevel: (deviceId: string, value: number) => {
            this.onDeviceLevel(deviceId, value);
          }
        })
      }
      .tabBar(this.TabItem('总览', 0))

      TabContent() {
        RulesView({
          rules: this.snapshot.rules,
          devices: this.snapshot.devices,
          onCreate: () => {
            this.openNewRule();
          },
          onToggle: (ruleId: string, enabled: boolean) => {
            this.onRuleToggle(ruleId, enabled);
          },
          onEdit: (ruleId: string) => {
            this.openEditRule(ruleId);
          },
          onDelete: (rule: AutomationRule) => {
            this.confirmDeleteRule(rule);
          }
        })
      }
      .tabBar(this.TabItem('规则', 1))

      TabContent() {
        LogsView({
          logs: this.snapshot.logs,
          onClear: () => {
            this.confirmClearLogs();
          }
        })
      }
      .tabBar(this.TabItem('日志', 2))

      TabContent() {
        SandboxView({
          environment: this.snapshot.environment,
          onTemperature: (value: number) => {
            this.setTemperature(value);
          },
          onHumidity: (value: number) => {
            this.setHumidity(value);
          },
          onIlluminance: (value: number) => {
            this.setIlluminance(value);
          },
          onHour: (value: number) => {
            this.setHour(value);
          },
          onOccupied: (occupied: boolean) => {
            this.setOccupied(occupied);
          },
          onPreset: (preset: EnvironmentPreset) => {
            this.applyPreset(preset);
          },
          onReset: () => {
            this.confirmReset();
          }
        })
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
}
