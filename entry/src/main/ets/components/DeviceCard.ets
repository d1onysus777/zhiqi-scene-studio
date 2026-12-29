import {
  ActionPropertyMeta,
  DeviceKind,
  DeviceState,
  findActionPropertyMeta,
  getLevelProperty
} from '../domain/Models';
import {
  deviceAccent,
  deviceGlyph,
  formatDeviceLevel,
  formatDeviceStatus
} from '../domain/Formatters';

@Component
export struct DeviceCard {
  @Prop device: DeviceState = {
    id: '',
    name: '',
    room: '',
    kind: DeviceKind.LIGHT,
    power: false,
    level: 50,
    online: false
  };
  onPowerChange: (deviceId: string) => void = () => {
  };
  onLevelChange: (deviceId: string, value: number) => void = () => {
  };

  private levelMeta(): ActionPropertyMeta {
    return findActionPropertyMeta(getLevelProperty(this.device.kind));
  }

  private isCurtain(): boolean {
    return this.device.kind === DeviceKind.CURTAIN;
  }

  private statusColor(): string {
    if (!this.device.online) {
      return '#9C978A';
    }
    if (this.isCurtain()) {
      return this.device.level > 0 ? '#1E3A34' : '#8B877C';
    }
    return this.device.power ? '#1E3A34' : '#8B877C';
  }

  build() {
    Column() {
      Row() {
        Column() {
          Text(this.device.room)
            .fontSize(10)
            .fontColor('#8C897C')
            .letterSpacing(1)
          Text(this.device.name)
            .fontSize(16)
            .fontWeight(FontWeight.Bold)
            .fontColor('#203830')
            .margin({ top: 2 })
            .maxLines(1)
            .textOverflow({ overflow: TextOverflow.Ellipsis })
        }
        .alignItems(HorizontalAlign.Start)
        .layoutWeight(1)

        Text(deviceGlyph(this.device.kind))
          .fontSize(17)
          .fontWeight(FontWeight.Bold)
          .fontColor(deviceAccent(this.device.kind))
          .width(38)
          .height(38)
          .textAlign(TextAlign.Center)
          .backgroundColor('#F5EFE3')
          .borderRadius(13)
      }
      .width('100%')
      .alignItems(VerticalAlign.Top)

      Row() {
        Row() {
          Row()
            .width(6)
            .height(6)
            .borderRadius(3)
            .backgroundColor(this.statusColor())
            .margin({ right: 5 })
          Text(formatDeviceStatus(this.device))
            .fontSize(11)
            .fontColor(this.statusColor())
        }
        .alignItems(VerticalAlign.Center)

        Blank()

        if (!this.isCurtain()) {
          Button(this.device.power ? '关闭' : '开启')
            .fontSize(10)
            .fontWeight(FontWeight.Medium)
            .fontColor(this.device.power ? '#596960' : '#FFFDF8')
            .backgroundColor(this.device.power ? '#EFE8DB' : '#1E3A34')
            .height(28)
            .padding({ left: 11, right: 11 })
            .borderRadius(14)
            .onClick(() => {
              this.onPowerChange(this.device.id);
            })
        }
      }
      .width('100%')
      .margin({ top: 12, bottom: 9 })
      .alignItems(VerticalAlign.Center)

      Row() {
        Text(this.levelMeta().label)
          .fontSize(10)
          .fontColor('#8C897C')
          .letterSpacing(0.5)
        Blank()
        Text(formatDeviceLevel(this.device))
          .fontSize(12)
          .fontWeight(FontWeight.Bold)
          .fontColor('#263F37')
      }
      .width('100%')
      .alignItems(VerticalAlign.Center)

      Slider({
        value: this.device.level,
        min: this.levelMeta().min,
        max: this.levelMeta().max,
        step: this.levelMeta().step,
        style: SliderStyle.InSet
      })
        .width('100%')
        .selectedColor(deviceAccent(this.device.kind))
        .trackColor('#EEE6D8')
        .blockColor('#FFFDF8')
        .trackThickness(3)
        .onChange((value: number, mode: SliderChangeMode) => {
          if (mode === SliderChangeMode.End || mode === SliderChangeMode.Click) {
            this.onLevelChange(this.device.id, Math.round(value));
          }
        })
    }
    .width('48%')
    .padding(14)
    .backgroundColor('#FFFDF8')
    .borderRadius(22)
    .margin({ bottom: 12 })
    .alignItems(HorizontalAlign.Start)
  }
}
