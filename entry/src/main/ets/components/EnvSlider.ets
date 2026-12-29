import { formatClock } from '../domain/Formatters';

@Component
export struct EnvSlider {
  @Prop label: string = '';
  @Prop value: number = 0;
  @Prop min: number = 0;
  @Prop max: number = 100;
  @Prop step: number = 1;
  @Prop unit: string = '';
  @Prop tint: string = '#E87556';
  @Prop clockMode: boolean = false;
  onCommit: (value: number) => void = () => {
  };

  private valueText(): string {
    if (this.clockMode) {
      return formatClock(this.value);
    }
    return this.value.toString() + this.unit;
  }

  build() {
    Column() {
      Row() {
        Text(this.label)
          .fontSize(13)
          .fontWeight(FontWeight.Medium)
          .fontColor('#30483F')
        Blank()
        Text(this.valueText())
          .fontSize(19)
          .fontWeight(FontWeight.Bold)
          .fontColor('#203830')
      }
      .width('100%')
      .alignItems(VerticalAlign.Center)

      Slider({
        value: this.value,
        min: this.min,
        max: this.max,
        step: this.step,
        style: SliderStyle.InSet
      })
        .width('100%')
        .selectedColor(this.tint)
        .trackColor('#EDE5D7')
        .blockColor('#FFFDF8')
        .trackThickness(4)
        .onChange((value: number, mode: SliderChangeMode) => {
          if (mode === SliderChangeMode.End || mode === SliderChangeMode.Click) {
            this.onCommit(Math.round(value));
          }
        })
    }
    .width('100%')
    .padding({ top: 8, bottom: 8 })
    .alignItems(HorizontalAlign.Start)
  }
}
