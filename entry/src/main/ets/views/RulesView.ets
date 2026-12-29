import { AutomationRule, DeviceState } from '../domain/Models';
import { RuleCard } from '../components/RuleCard';
import { EmptyState } from '../components/EmptyState';
import { COLOR_FOREST, COLOR_INK, COLOR_MUTED } from '../ui/Theme';

@Component
export struct RulesView {
  @Prop rules: AutomationRule[] = [];
  @Prop devices: DeviceState[] = [];
  onCreate: () => void = () => {
  };
  onToggle: (ruleId: string, enabled: boolean) => void = () => {
  };
  onEdit: (ruleId: string) => void = () => {
  };
  onDelete: (rule: AutomationRule) => void = () => {
  };

  build() {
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
              this.onCreate();
            })
        }
        .width('100%')
        .margin({ bottom: 18 })
        .alignItems(VerticalAlign.Center)

        if (this.rules.length === 0) {
          EmptyState({
            glyph: '规',
            title: '还没有规则',
            description: '点击右上角「新建规则」，让设备自己动起来。'
          })
        } else {
          ForEach(this.rules, (rule: AutomationRule) => {
            RuleCard({
              rule: rule,
              devices: this.devices,
              onToggle: (enabled: boolean) => {
                this.onToggle(rule.id, enabled);
              },
              onEdit: () => {
                this.onEdit(rule.id);
              },
              onDelete: () => {
                this.onDelete(rule);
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
}
