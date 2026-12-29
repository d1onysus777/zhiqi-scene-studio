import {
  AutomationRule,
  DeviceState,
  MatchMode
} from '../domain/Models';
import {
  formatRuleActions,
  formatRuleConditions
} from '../domain/Formatters';

@Component
export struct RuleCard {
  @Prop rule: AutomationRule = {
    id: '',
    name: '',
    enabled: false,
    matchMode: MatchMode.ALL,
    priority: 1,
    conditions: [],
    actions: [],
    createdAt: 0,
    updatedAt: 0
  };
  @Prop devices: DeviceState[] = [];
  onToggle: (enabled: boolean) => void = () => {
  };
  onEdit: () => void = () => {
  };
  onDelete: () => void = () => {
  };

  build() {
    Column() {
      Row() {
        Column() {
          Row() {
            Text('P' + this.rule.priority.toString())
              .fontSize(10)
              .fontWeight(FontWeight.Bold)
              .fontColor(this.rule.enabled ? '#B7543D' : '#8C897C')
              .padding({ left: 7, right: 7, top: 3, bottom: 3 })
              .backgroundColor(this.rule.enabled ? '#FBE7DE' : '#EFEADF')
              .borderRadius(8)
              .margin({ right: 8 })
            Text(this.rule.name)
              .fontSize(17)
              .fontWeight(FontWeight.Bold)
              .fontColor('#203830')
              .maxLines(1)
              .textOverflow({ overflow: TextOverflow.Ellipsis })
          }
          .alignItems(VerticalAlign.Center)

          Text(this.rule.enabled ? '运行中 · 满足' +
            (this.rule.matchMode === MatchMode.ALL ? '全部条件' : '任一条件') : '已停用 · 不参与匹配')
            .fontSize(10)
            .fontColor(this.rule.enabled ? '#4D7B67' : '#969183')
            .margin({ top: 5 })
        }
        .alignItems(HorizontalAlign.Start)
        .layoutWeight(1)

        Toggle({ type: ToggleType.Switch, isOn: this.rule.enabled })
          .selectedColor('#E87556')
          .switchPointColor('#FFFDF8')
          .onChange((isOn: boolean) => {
            if (isOn !== this.rule.enabled) {
              this.onToggle(isOn);
            }
          })
      }
      .width('100%')
      .alignItems(VerticalAlign.Center)

      Row() {
        Text('当')
          .fontSize(10)
          .fontWeight(FontWeight.Bold)
          .fontColor('#2C6655')
          .width(24)
          .height(24)
          .textAlign(TextAlign.Center)
          .backgroundColor('#E8F0E9')
          .borderRadius(8)
        Text(formatRuleConditions(this.rule))
          .fontSize(12)
          .fontColor('#334B43')
          .lineHeight(19)
          .layoutWeight(1)
          .margin({ left: 8 })
      }
      .width('100%')
      .alignItems(VerticalAlign.Top)
      .padding({ left: 12, right: 12, top: 10, bottom: 10 })
      .backgroundColor('#F8F4EA')
      .borderRadius(14)
      .margin({ top: 14 })

      Row() {
        Text('做')
          .fontSize(10)
          .fontWeight(FontWeight.Bold)
          .fontColor('#A64D38')
          .width(24)
          .height(24)
          .textAlign(TextAlign.Center)
          .backgroundColor('#FBE9DF')
          .borderRadius(8)
        Text(formatRuleActions(this.rule, this.devices))
          .fontSize(12)
          .fontColor('#4F4A40')
          .lineHeight(19)
          .layoutWeight(1)
          .margin({ left: 8 })
      }
      .width('100%')
      .alignItems(VerticalAlign.Top)
      .padding({ left: 12, right: 12, top: 10, bottom: 10 })
      .margin({ top: 8 })

      Row() {
        Text('更改立即保存')
          .fontSize(10)
          .fontColor('#A29C8F')
        Blank()
        Button('编辑')
          .fontSize(11)
          .fontColor('#1E3A34')
          .backgroundColor('#EFEADD')
          .height(30)
          .padding({ left: 14, right: 14 })
          .borderRadius(15)
          .onClick(() => {
            this.onEdit();
          })
        Button('删除')
          .fontSize(11)
          .fontColor('#B5523B')
          .backgroundColor('#FBECE5')
          .height(30)
          .padding({ left: 14, right: 14 })
          .borderRadius(15)
          .margin({ left: 8 })
          .onClick(() => {
            this.onDelete();
          })
      }
      .width('100%')
      .margin({ top: 12 })
      .alignItems(VerticalAlign.Center)
    }
    .width('100%')
    .padding(16)
    .backgroundColor('#FFFDF8')
    .borderRadius(22)
    .margin({ bottom: 12 })
    .alignItems(HorizontalAlign.Start)
  }
}
