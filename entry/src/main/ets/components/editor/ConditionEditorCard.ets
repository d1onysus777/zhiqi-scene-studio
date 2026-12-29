import {
  CompareOp,
  FieldKey,
  FieldMeta,
  FIELD_METAS,
  NUMERIC_OPERATOR_OPTIONS,
  OperatorOption,
  RuleCondition,
  findFieldMeta
} from '../../domain/Models';
import { OptionChip } from '../OptionChip';
import { COLOR_CARD, COLOR_FOREST, COLOR_INK } from '../../ui/Theme';

@Component
export struct ConditionEditorCard {
  @Prop condition: RuleCondition = {
    id: '', field: FieldKey.TEMPERATURE, operator: CompareOp.GT, value: 30
  };
  @Prop index: number = 0;
  @Prop canRemove: boolean = false;
  onRemove: () => void = () => {
  };
  onFieldChange: (field: FieldKey) => void = () => {
  };
  onOperatorChange: (operator: CompareOp) => void = () => {
  };
  onValueChange: (value: number) => void = () => {
  };
  onOccupiedChange: (occupied: boolean) => void = () => {
  };

  private meta(): FieldMeta {
    return findFieldMeta(this.condition.field);
  }

  build() {
    Column() {
      Row() {
        Text('条件 ' + (this.index + 1).toString())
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

      Text('监测什么')
        .fontSize(10)
        .fontColor('#989284')

      Flex({ wrap: FlexWrap.Wrap }) {
        ForEach(FIELD_METAS, (meta: FieldMeta) => {
          OptionChip({
            label: meta.chipLabel,
            selected: this.condition.field === meta.key,
            dense: true,
            tint: COLOR_FOREST,
            onTap: () => {
              this.onFieldChange(meta.key);
            }
          })
        }, (meta: FieldMeta) => meta.key + '_' + (this.condition.field === meta.key ? '1' : '0'))
      }
      .width('100%')
      .margin({ top: 8 })

      if (this.condition.field !== FieldKey.OCCUPIED) {
        Text('比较关系')
          .fontSize(10)
          .fontColor('#989284')

        Flex({ wrap: FlexWrap.Wrap }) {
          ForEach(NUMERIC_OPERATOR_OPTIONS, (option: OperatorOption) => {
            OptionChip({
              label: option.symbol,
              selected: this.condition.operator === option.operator,
              dense: true,
              tint: '#2D6B62',
              onTap: () => {
                this.onOperatorChange(option.operator);
              }
            })
          }, (option: OperatorOption) => option.operator + '_' + (this.condition.operator === option.operator ? '1' : '0'))
        }
        .width('100%')
        .margin({ top: 8 })

        Row() {
          Text(this.meta().label + '阈值')
            .fontSize(11)
            .fontColor('#54655C')
          Blank()
          Text(this.condition.value.toString() + this.meta().unit)
            .fontSize(19)
            .fontWeight(FontWeight.Bold)
            .fontColor(COLOR_INK)
        }
        .width('100%')
        .margin({ top: 4 })
        .alignItems(VerticalAlign.Center)

        Slider({
          value: this.condition.value,
          min: this.meta().min,
          max: this.meta().max,
          step: this.meta().step,
          style: SliderStyle.InSet
        })
          .width('100%')
          .selectedColor('#2D6B62')
          .trackColor('#EDE5D7')
          .blockColor('#FFFDF8')
          .trackThickness(4)
          .onChange((value: number) => {
            this.onValueChange(value);
          })
      } else {
        Text('人员状态')
          .fontSize(10)
          .fontColor('#989284')
          .margin({ top: 4 })

        Row() {
          OptionChip({
            label: '有人在家',
            selected: this.condition.value === 1,
            dense: true,
            tint: '#2D6B62',
            onTap: () => {
              this.onOccupiedChange(true);
            }
          })
          OptionChip({
            label: '无人离家',
            selected: this.condition.value === 0,
            dense: true,
            tint: '#2D6B62',
            onTap: () => {
              this.onOccupiedChange(false);
            }
          })
        }
        .width('100%')
        .margin({ top: 8 })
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
