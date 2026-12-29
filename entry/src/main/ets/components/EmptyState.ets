import { COLOR_INK, COLOR_MUTED } from '../ui/Theme';

@Component
export struct EmptyState {
  @Prop glyph: string = '';
  @Prop title: string = '';
  @Prop description: string = '';

  build() {
    Column() {
      Text(this.glyph)
        .fontSize(24)
        .fontWeight(FontWeight.Bold)
        .fontColor('#7D937F')
        .width(58)
        .height(58)
        .textAlign(TextAlign.Center)
        .backgroundColor('#ECE9DA')
        .borderRadius(22)
      Text(this.title)
        .fontSize(17)
        .fontWeight(FontWeight.Bold)
        .fontColor(COLOR_INK)
        .margin({ top: 16 })
      Text(this.description)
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
}
