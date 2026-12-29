@Component
export struct OptionChip {
  @Prop label: string = '';
  @Prop selected: boolean = false;
  @Prop tint: string = '#1E3A34';
  @Prop dense: boolean = false;
  onTap: () => void = () => {
  };

  build() {
    Text(this.label)
      .fontSize(this.dense ? 11 : 12)
      .fontColor(this.selected ? '#FFFDF7' : '#4A5A52')
      .fontWeight(this.selected ? FontWeight.Medium : FontWeight.Normal)
      .padding({
        left: this.dense ? 9 : 12,
        right: this.dense ? 9 : 12,
        top: this.dense ? 5 : 7,
        bottom: this.dense ? 5 : 7
      })
      .backgroundColor(this.selected ? this.tint : '#F0EADF')
      .borderRadius(this.dense ? 12 : 16)
      .margin({ right: 8, bottom: 8 })
      .onClick(() => {
        this.onTap();
      })
  }
}
