import { ExecutionLog, LogAction } from '../domain/Models';
import { formatDateTime } from '../domain/Formatters';
import { EmptyState } from '../components/EmptyState';
import { COLOR_ACCENT, COLOR_CARD, COLOR_INK, COLOR_MUTED } from '../ui/Theme';

@Component
export struct LogsView {
  @Prop logs: ExecutionLog[] = [];
  onClear: () => void = () => {
  };

  build() {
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

          if (this.logs.length > 0) {
            Button('清空')
              .fontSize(11)
              .fontColor('#A64E39')
              .backgroundColor('#FBE9E1')
              .height(34)
              .padding({ left: 15, right: 15 })
              .borderRadius(17)
              .onClick(() => {
                this.onClear();
              })
          }
        }
        .width('100%')
        .margin({ bottom: 18 })
        .alignItems(VerticalAlign.Center)

        if (this.logs.length === 0) {
          EmptyState({
            glyph: '记',
            title: '还没有执行记录',
            description: '去「沙盘」拖动环境，或在总览点一下「立即评估」。'
          })
        } else {
          ForEach(this.logs, (log: ExecutionLog) => {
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
}
