import { EnvironmentState } from '../domain/Models';
import {
  createDefaultEnvironment,
  ENV_PRESETS,
  EnvironmentPreset
} from '../domain/SeedData';
import { EnvSlider } from '../components/EnvSlider';
import { OptionChip } from '../components/OptionChip';
import { COLOR_CARD, COLOR_FOREST, COLOR_INK, COLOR_MUTED } from '../ui/Theme';

@Component
export struct SandboxView {
  @Prop environment: EnvironmentState = createDefaultEnvironment();
  onTemperature: (value: number) => void = () => {
  };
  onHumidity: (value: number) => void = () => {
  };
  onIlluminance: (value: number) => void = () => {
  };
  onHour: (value: number) => void = () => {
  };
  onOccupied: (occupied: boolean) => void = () => {
  };
  onPreset: (preset: EnvironmentPreset) => void = () => {
  };
  onReset: () => void = () => {
  };

  build() {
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
            label: '室内温度', value: this.environment.temperature,
            min: 16, max: 40, step: 1, unit: '°C', tint: '#E78A59',
            onCommit: (value: number) => {
              this.onTemperature(value);
            }
          })

          Divider().strokeWidth(1).color('#EEE6D8')

          EnvSlider({
            label: '室内湿度', value: this.environment.humidity,
            min: 20, max: 90, step: 1, unit: '%', tint: '#4F9D92',
            onCommit: (value: number) => {
              this.onHumidity(value);
            }
          })

          Divider().strokeWidth(1).color('#EEE6D8')

          EnvSlider({
            label: '光照度', value: this.environment.illuminance,
            min: 0, max: 2000, step: 50, unit: ' lux', tint: '#D8A23D',
            onCommit: (value: number) => {
              this.onIlluminance(value);
            }
          })

          Divider().strokeWidth(1).color('#EEE6D8')

          EnvSlider({
            label: '当前时刻', value: this.environment.hour,
            min: 0, max: 23, step: 1, unit: '', tint: '#7B6FB0', clockMode: true,
            onCommit: (value: number) => {
              this.onHour(value);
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

            Button(this.environment.occupied ? '有人在家' : '离家无人')
              .fontSize(12)
              .fontWeight(FontWeight.Medium)
              .fontColor('#FFFDF8')
              .backgroundColor(this.environment.occupied ? COLOR_FOREST : '#B5523B')
              .height(36)
              .padding({ left: 17, right: 17 })
              .borderRadius(18)
              .onClick(() => {
                this.onOccupied(!this.environment.occupied);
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
                this.onPreset(preset);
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
            this.onReset();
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
