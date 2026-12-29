import {
  ActionProperty,
  ActionPropertyMeta,
  DeviceKind,
  DeviceState,
  RuleAction,
  findActionPropertyMeta,
  getDeviceProperties
} from '../../domain/Models';
import { OptionChip } from '../OptionChip';
import { COLOR_CARD, COLOR_FOREST, COLOR_INK } from '../../ui/Theme';

@Component
export struct ActionEditorCard {
  @Prop action: RuleAction = {
    id: '', deviceId: '', property: ActionProperty.POWER, value: 1
  };
  @Prop devices: DeviceState[] = [];
  @Prop index: number = 0;
  @Prop canRemove: boolean = false;
  onRemove: () => void = () => {
  };
  onDeviceChange: (deviceId: string) => void = () => {
  };
  onPropertyChange: (property: ActionProperty) => void = () => {
  };
  onValueChange: (value: number) => void = () => {
  };
  onPowerChange: (on: boolean) => void = () => {
  };

  private deviceKind(): DeviceKind {
    for (let i = 0; i < this.devices.length; i++) {
      if (this.devices[i].id === this.action.deviceId) {
        return this.devices[i].kind;
      }
    }
    return DeviceKind.LIGHT;
  }

  private properties(): ActionProperty[] {
    return getDeviceProperties(this.deviceKind());
  }

  private meta(): ActionPropertyMeta {
    return findActionPropertyMeta(this.action.property);
  }

  build() {
    Column() {
      Row() {
        Text('动作 ' + (this.index + 1).toString())
          .fontSize(11)
          .fontWeight(FontWeight.Bold)
          .fontColor('#8A7561')
          .letterSpacing(0.5)
        Blank()
        if (this.canRemove) {
          Text('移除')
            .fontSize(11)
            .fontColor('#B5523B')
            .padding({ left: 8, right: 4, top: 2, bottom: 2 })
            .onClick(() => {
              this.onRemove();
            })
        }
      }
      .width('100%')
      .margin({ bottom: 10 })
      .alignItems(VerticalAlign.Center)

      Text('控制设备')
        .fontSize(10)
        .fontColor('#989284')

      Flex({ wrap: FlexWrap.Wrap }) {
        ForEach(this.devices, (device: DeviceState) => {
          OptionChip({
            label: device.name,
            selected: this.action.deviceId === device.id,
            dense: true,
            tint: COLOR_FOREST,
            onTap: () => {
              this.onDeviceChange(device.id);
            }
          })
        }, (device: DeviceState) => device.id + '_' + (this.action.deviceId === device.id ? '1' : '0'))
      }
      .width('100%')
      .margin({ top: 8 })

      Text('执行属性')
        .fontSize(10)
        .fontColor('#989284')

      Flex({ wrap: FlexWrap.Wrap }) {
        ForEach(this.properties(), (property: ActionProperty) => {
          OptionChip({
            label: findActionPropertyMeta(property).label,
            selected: this.action.property === property,
            dense: true,
            tint: '#B9694F',
            onTap: () => {
              this.onPropertyChange(property);
            }
          })
        }, (property: ActionProperty) => property + '_' + (this.action.property === property ? '1' : '0'))
      }
      .width('100%')
      .margin({ top: 8 })

      if (this.action.property === ActionProperty.POWER) {
        Row() {
          Text('开关值')
            .fontSize(11)
            .fontColor('#54655C')
          Blank()
          OptionChip({
            label: '开启',
            selected: this.action.value === 1,
            dense: true,
            tint: COLOR_FOREST,
            onTap: () => {
              this.onPowerChange(true);
            }
          })
          OptionChip({
            label: '关闭',
            selected: this.action.value === 0,
            dense: true,
            tint: '#B5523B',
            onTap: () => {
              this.onPowerChange(false);
            }
          })
        }
        .width('100%')
        .margin({ top: 6 })
        .alignItems(VerticalAlign.Center)
      } else {
        Row() {
          Text(this.meta().label)
            .fontSize(11)
            .fontColor('#54655C')
          Blank()
          Text(this.action.value.toString() + this.meta().unit)
            .fontSize(19)
            .fontWeight(FontWeight.Bold)
            .fontColor(COLOR_INK)
        }
        .width('100%')
        .margin({ top: 4 })
        .alignItems(VerticalAlign.Center)

        Slider({
          value: this.action.value,
          min: this.meta().min,
          max: this.meta().max,
          step: this.meta().step,
          style: SliderStyle.InSet
        })
          .width('100%')
          .selectedColor('#B9694F')
          .trackColor('#EDE5D7')
          .blockColor('#FFFDF8')
          .trackThickness(4)
          .onChange((value: number) => {
            this.onValueChange(value);
          })
      }
    }
    .width('100%')
    .padding(14)
    .backgroundColor(COLOR_CARD)
    .borderRadius(20)
    .margin({ bottom: 10 })
    .alignItems(HorizontalAlign.Start)
  }
}
