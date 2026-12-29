import { AppSnapshot, DeviceState } from '../domain/Models';
import { SceneService } from '../domain/SceneService';
import { formatClock } from '../domain/Formatters';
import { DeviceCard } from '../components/DeviceCard';
import { COLOR_CARD, COLOR_FOREST, COLOR_INK } from '../ui/Theme';

@Component
export struct HomeView {
  @Prop snapshot: AppSnapshot = SceneService.createDefault();
  onEvaluate: () => void = () => {
  };
  onOpenSandbox: () => void = () => {
  };
  onDevicePower: (deviceId: string) => void = () => {
  };
  onDeviceLevel: (deviceId: string, value: number) => void = () => {
  };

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

  build() {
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
                this.onOpenSandbox();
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
}
