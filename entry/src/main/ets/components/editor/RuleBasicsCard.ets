import {
  MatchMode,
  MAX_PRIORITY,
  MAX_RULE_NAME_LENGTH,
  MIN_PRIORITY
} from '../../domain/Models';
import { OptionChip } from '../OptionChip';
import { COLOR_ACCENT, COLOR_CARD, COLOR_FOREST, COLOR_INK } from '../../ui/Theme';

@Component
export struct RuleBasicsCard {
  @Prop ruleName: string = '';
  @Prop ruleEnabled: boolean = true;
  @Prop matchMode: MatchMode = MatchMode.ALL;
  @Prop priority: number = 50;
  onNameChange: (name: string) => void = () => {
  };
  onPriorityChange: (priority: number) => void = () => {
  };
  onEnabledChange: (enabled: boolean) => void = () => {
  };
  onMatchModeChange: (mode: MatchMode) => void = () => {
  };

  build() {
    Column() {
      Text('01  基本信息')
        .fontSize(12)
        .fontWeight(FontWeight.Bold)
        .fontColor('#486458')
        .letterSpacing(1)
        .margin({ bottom: 14 })
      Text('规则名称')
        .fontSize(11)
        .fontColor('#8B8578')
      TextInput({ placeholder: '给这条规则起个名字', text: this.ruleName })
        .fontSize(14)
        .fontColor(COLOR_INK)
        .placeholderColor('#A8A193')
        .maxLength(MAX_RULE_NAME_LENGTH)
        .backgroundColor('#F7F2E7')
        .height(46)
        .borderRadius(14)
        .padding({ left: 12, right: 12 })
        .margin({ top: 7 })
        .onChange((value: string) => {
          this.onNameChange(value);
        })

      Row() {
        Text('优先级')
          .fontSize(12)
          .fontWeight(FontWeight.Medium)
          .fontColor('#30483F')
        Blank()
        Text('P' + this.priority.toString())
          .fontSize(19)
          .fontWeight(FontWeight.Bold)
          .fontColor('#B7543D')
      }
      .width('100%')
      .margin({ top: 16 })
      .alignItems(VerticalAlign.Center)

      Slider({
        value: this.priority, min: MIN_PRIORITY, max: MAX_PRIORITY,
        step: 1, style: SliderStyle.InSet
      })
        .width('100%')
        .selectedColor(COLOR_ACCENT)
        .trackColor('#EDE5D7')
        .blockColor('#FFFDF8')
        .trackThickness(4)
        .onChange((value: number) => {
          this.onPriorityChange(Math.round(value));
        })

      Row() {
        Text('数值越大越优先，范围 ' + MIN_PRIORITY.toString() + '–' + MAX_PRIORITY.toString())
          .fontSize(10)
          .fontColor('#989284')
        Blank()
        Text('冲突时先占用设备')
          .fontSize(10)
          .fontColor('#B7543D')
      }
      .width('100%')
      .margin({ top: -2, bottom: 8 })

      Row() {
        Column() {
          Text('启用规则')
            .fontSize(13)
            .fontWeight(FontWeight.Medium)
            .fontColor('#30483F')
          Text('启用状态下保存，会立即按当前环境评估一次')
            .fontSize(10)
            .fontColor('#989284')
            .margin({ top: 3 })
        }
        .alignItems(HorizontalAlign.Start)
        .layoutWeight(1)

        Toggle({ type: ToggleType.Switch, isOn: this.ruleEnabled })
          .selectedColor('#E87556')
          .switchPointColor('#FFFDF8')
          .onChange((isOn: boolean) => {
            this.onEnabledChange(isOn);
          })
      }
      .width('100%')
      .padding({ top: 12 })
      .alignItems(VerticalAlign.Center)

      Text('条件组合方式')
        .fontSize(11)
        .fontColor('#8B8578')
        .margin({ top: 16, bottom: 8 })

      Flex({ wrap: FlexWrap.Wrap }) {
        OptionChip({
          label: '全部满足（AND）',
          selected: this.matchMode === MatchMode.ALL,
          tint: COLOR_FOREST,
          onTap: () => {
            this.onMatchModeChange(MatchMode.ALL);
          }
        })
        OptionChip({
          label: '任一满足（OR）',
          selected: this.matchMode === MatchMode.ANY,
          tint: COLOR_FOREST,
          onTap: () => {
            this.onMatchModeChange(MatchMode.ANY);
          }
        })
      }
      .width('100%')
    }
    .width('100%')
    .padding(16)
    .backgroundColor(COLOR_CARD)
    .borderRadius(22)
    .alignItems(HorizontalAlign.Start)
  }
}
