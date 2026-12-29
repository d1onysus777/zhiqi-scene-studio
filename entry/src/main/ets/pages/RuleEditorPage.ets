import { hilog } from '@kit.PerformanceAnalysisKit';
import {
  ActionProperty,
  ActionPropertyMeta,
  AutomationRule,
  CompareOp,
  DeviceKind,
  DeviceState,
  FieldKey,
  FieldMeta,
  FIELD_METAS,
  MAX_ACTIONS,
  MAX_CONDITIONS,
  MAX_PRIORITY,
  MAX_RULE_NAME_LENGTH,
  MIN_PRIORITY,
  MatchMode,
  NUMERIC_OPERATOR_OPTIONS,
  OperatorOption,
  RuleAction,
  RuleCondition,
  RuleEditorParams,
  createConditionForField,
  createDefaultCondition,
  findActionPropertyMeta,
  findFieldMeta,
  getDeviceProperties,
  getLevelProperty
} from '../domain/Models';
import { SceneService } from '../domain/SceneService';
import { SceneRuntime } from '../service/SceneRuntime';
import { OptionChip } from '../components/OptionChip';

const UIColorPage: string = '#F7F3EA';
const UIColorCard: string = '#FFFDF8';
const UIColorInk: string = '#203830';
const UIColorMuted: string = '#8A867A';
const UIColorForest: string = '#1E3A34';
const UIColorAccent: string = '#E87556';
const HILOG_DOMAIN: number = 0x5A51;
const HILOG_TAG: string = 'ZhiQi';

@Entry
@Component
struct RuleEditorPage {
  @State editingId: string = '';
  @State ruleName: string = '';
  @State ruleEnabled: boolean = true;
  @State matchMode: MatchMode = MatchMode.ALL;
  @State priority: number = 50;
  @State conditions: RuleCondition[] = [];
  @State actions: RuleAction[] = [];
  @State devices: DeviceState[] = [];
  @State loaded: boolean = false;
  @State errorText: string = '';
  @State saving: boolean = false;

  private runtime: SceneRuntime = SceneRuntime.getInstance();
  private createdAt: number = 0;
  private idSeed: number = 0;

  aboutToAppear(): void {
    this.devices = this.runtime.snapshot.devices;
    let requestedId: string = '';
    try {
      const params = this.getUIContext().getRouter().getParams() as RuleEditorParams;
      if (params !== undefined && params !== null && typeof params.ruleId === 'string') {
        requestedId = params.ruleId;
      }
    } catch (error) {
      hilog.warn(HILOG_DOMAIN, HILOG_TAG, '读取规则编辑参数失败，按新建处理');
      requestedId = '';
    }
    let found: AutomationRule | null = null;
    if (requestedId.length > 0) {
      for (let i = 0; i < this.runtime.snapshot.rules.length; i++) {
        if (this.runtime.snapshot.rules[i].id === requestedId) {
          found = this.runtime.snapshot.rules[i];
          break;
        }
      }
    }
    if (found !== null) {
      this.loadExisting(found);
    } else {
      if (requestedId.length > 0) {
        this.errorText = '未找到要编辑的规则，已切换为新建模式。';
      }
      this.initNew();
    }
    this.loaded = true;
  }

  private nextId(prefix: string): string {
    this.idSeed++;
    return prefix + '_' + Date.now().toString() + '_' + this.idSeed.toString();
  }

  private toast(message: string): void {
    if (message.length === 0) {
      return;
    }
    try {
      this.getUIContext().getPromptAction().showToast({ message: message, duration: 2200 });
    } catch (error) {
      hilog.warn(HILOG_DOMAIN, HILOG_TAG, '显示提示消息失败');
    }
  }

  private initNew(): void {
    this.editingId = '';
    this.ruleName = '我的新规则';
    this.ruleEnabled = true;
    this.matchMode = MatchMode.ALL;
    this.priority = 50;
    this.createdAt = 0;
    this.conditions = [createDefaultCondition(this.nextId('cond'), 0)];
    if (this.devices.length > 0) {
      const first: DeviceState = this.devices[0];
      const property: ActionProperty = getLevelProperty(first.kind);
      const meta: ActionPropertyMeta = findActionPropertyMeta(property);
      this.actions = [{
        id: this.nextId('act'),
        deviceId: first.id,
        property: property,
        value: meta.defaultValue
      }];
    } else {
      this.actions = [];
    }
  }

  private loadExisting(rule: AutomationRule): void {
    this.editingId = rule.id;
    this.ruleName = rule.name;
    this.ruleEnabled = rule.enabled;
    this.matchMode = rule.matchMode;
    this.priority = rule.priority;
    this.createdAt = rule.createdAt;
    const conditionCopies: RuleCondition[] = [];
    for (let c = 0; c < rule.conditions.length; c++) {
      const item: RuleCondition = rule.conditions[c];
      conditionCopies.push({
        id: item.id, field: item.field, operator: item.operator, value: item.value
      });
    }
    this.conditions = conditionCopies;
    const actionCopies: RuleAction[] = [];
    for (let a = 0; a < rule.actions.length; a++) {
      const item: RuleAction = rule.actions[a];
      actionCopies.push({
        id: item.id, deviceId: item.deviceId, property: item.property, value: item.value
      });
    }
    this.actions = actionCopies;
  }

  private touch(): void {
    if (this.errorText.length > 0) {
      this.errorText = '';
    }
  }

  private findDevice(deviceId: string): DeviceState | null {
    for (let i = 0; i < this.devices.length; i++) {
      if (this.devices[i].id === deviceId) {
        return this.devices[i];
      }
    }
    return null;
  }

  private conditionMeta(index: number): FieldMeta {
    return findFieldMeta(this.conditions[index].field);
  }

  private actionDeviceKind(index: number): DeviceKind {
    const device: DeviceState | null = this.findDevice(this.actions[index].deviceId);
    return device !== null ? device.kind : DeviceKind.LIGHT;
  }

  private actionProperties(index: number): ActionProperty[] {
    return getDeviceProperties(this.actionDeviceKind(index));
  }

  private actionMeta(index: number): ActionPropertyMeta {
    return findActionPropertyMeta(this.actions[index].property);
  }

  private replaceCondition(index: number, next: RuleCondition): void {
    const copy: RuleCondition[] = [];
    for (let i = 0; i < this.conditions.length; i++) {
      copy.push(i === index ? next : this.conditions[i]);
    }
    this.conditions = copy;
    this.touch();
  }

  private changeConditionField(index: number, field: FieldKey): void {
    if (index < 0 || index >= this.conditions.length) {
      return;
    }
    if (this.conditions[index].field === field) {
      return;
    }
    this.replaceCondition(index, createConditionForField(this.conditions[index].id, field));
  }

  private changeConditionOperator(index: number, operator: CompareOp): void {
    if (index < 0 || index >= this.conditions.length) {
      return;
    }
    const old: RuleCondition = this.conditions[index];
    if (old.operator === operator) {
      return;
    }
    this.replaceCondition(index, {
      id: old.id, field: old.field, operator: operator, value: old.value
    });
  }

  private changeConditionValue(index: number, raw: number): void {
    if (index < 0 || index >= this.conditions.length) {
      return;
    }
    const old: RuleCondition = this.conditions[index];
    const meta: FieldMeta = findFieldMeta(old.field);
    let value: number = Math.round(raw);
    if (value < meta.min) {
      value = meta.min;
    }
    if (value > meta.max) {
      value = meta.max;
    }
    if (old.value === value) {
      return;
    }
    this.replaceCondition(index, {
      id: old.id, field: old.field, operator: old.operator, value: value
    });
  }

  private changeConditionOccupied(index: number, occupied: boolean): void {
    if (index < 0 || index >= this.conditions.length) {
      return;
    }
    const old: RuleCondition = this.conditions[index];
    const value: number = occupied ? 1 : 0;
    if (old.operator === CompareOp.EQ && old.value === value) {
      return;
    }
    this.replaceCondition(index, {
      id: old.id, field: old.field, operator: CompareOp.EQ, value: value
    });
  }

  private addCondition(): void {
    if (this.conditions.length >= MAX_CONDITIONS) {
      this.errorText = '最多只能添加 ' + MAX_CONDITIONS.toString() + ' 个条件';
      return;
    }
    const next: RuleCondition = createDefaultCondition(this.nextId('cond'), this.conditions.length);
    const copy: RuleCondition[] = [];
    for (let i = 0; i < this.conditions.length; i++) {
      copy.push(this.conditions[i]);
    }
    copy.push(next);
    this.conditions = copy;
    this.touch();
  }

  private removeCondition(index: number): void {
    if (this.conditions.length <= 1) {
      this.errorText = '至少需要保留 1 个条件';
      return;
    }
    const copy: RuleCondition[] = [];
    for (let i = 0; i < this.conditions.length; i++) {
      if (i !== index) {
        copy.push(this.conditions[i]);
      }
    }
    this.conditions = copy;
    this.touch();
  }

  private replaceAction(index: number, next: RuleAction): void {
    const copy: RuleAction[] = [];
    for (let i = 0; i < this.actions.length; i++) {
      copy.push(i === index ? next : this.actions[i]);
    }
    this.actions = copy;
    this.touch();
  }

  private changeActionDevice(index: number, deviceId: string): void {
    if (index < 0 || index >= this.actions.length) {
      return;
    }
    const old: RuleAction = this.actions[index];
    if (old.deviceId === deviceId) {
      return;
    }
    const device: DeviceState | null = this.findDevice(deviceId);
    if (device === null) {
      return;
    }
    const property: ActionProperty = getLevelProperty(device.kind);
    const meta: ActionPropertyMeta = findActionPropertyMeta(property);
    this.replaceAction(index, {
      id: old.id, deviceId: deviceId, property: property, value: meta.defaultValue
    });
  }

  private changeActionProperty(index: number, property: ActionProperty): void {
    if (index < 0 || index >= this.actions.length) {
      return;
    }
    const old: RuleAction = this.actions[index];
    if (old.property === property) {
      return;
    }
    const meta: ActionPropertyMeta = findActionPropertyMeta(property);
    this.replaceAction(index, {
      id: old.id, deviceId: old.deviceId, property: property, value: meta.defaultValue
    });
  }

  private changeActionValue(index: number, raw: number): void {
    if (index < 0 || index >= this.actions.length) {
      return;
    }
    const old: RuleAction = this.actions[index];
    const meta: ActionPropertyMeta = findActionPropertyMeta(old.property);
    let value: number = Math.round(raw);
    if (value < meta.min) {
      value = meta.min;
    }
    if (value > meta.max) {
      value = meta.max;
    }
    if (old.value === value) {
      return;
    }
    this.replaceAction(index, {
      id: old.id, deviceId: old.deviceId, property: old.property, value: value
    });
  }

  private changeActionPower(index: number, on: boolean): void {
    if (index < 0 || index >= this.actions.length) {
      return;
    }
    const old: RuleAction = this.actions[index];
    const value: number = on ? 1 : 0;
    if (old.property === ActionProperty.POWER && old.value === value) {
      return;
    }
    this.replaceAction(index, {
      id: old.id, deviceId: old.deviceId, property: ActionProperty.POWER, value: value
    });
  }

  private addAction(): void {
    if (this.actions.length >= MAX_ACTIONS) {
      this.errorText = '最多只能添加 ' + MAX_ACTIONS.toString() + ' 个动作';
      return;
    }
    if (this.devices.length === 0) {
      this.errorText = '设备列表为空，无法添加动作';
      return;
    }
    const device: DeviceState = this.devices[this.actions.length % this.devices.length];
    const property: ActionProperty = getLevelProperty(device.kind);
    const meta: ActionPropertyMeta = findActionPropertyMeta(property);
    const next: RuleAction = {
      id: this.nextId('act'), deviceId: device.id, property: property, value: meta.defaultValue
    };
    const copy: RuleAction[] = [];
    for (let i = 0; i < this.actions.length; i++) {
      copy.push(this.actions[i]);
    }
    copy.push(next);
    this.actions = copy;
    this.touch();
  }

  private removeAction(index: number): void {
    if (this.actions.length <= 1) {
      this.errorText = '至少需要保留 1 个动作';
      return;
    }
    const copy: RuleAction[] = [];
    for (let i = 0; i < this.actions.length; i++) {
      if (i !== index) {
        copy.push(this.actions[i]);
      }
    }
    this.actions = copy;
    this.touch();
  }

  private async saveDraft(): Promise<void> {
    if (this.saving) {
      return;
    }
    this.saving = true;
    try {
      const now: number = Date.now();
      const draft: AutomationRule = {
        id: this.editingId,
        name: this.ruleName,
        enabled: this.ruleEnabled,
        matchMode: this.matchMode,
        priority: this.priority,
        conditions: this.conditions,
        actions: this.actions,
        createdAt: this.createdAt,
        updatedAt: now
      };
      const result = SceneService.saveRule(this.runtime.snapshot, draft, now);
      if (!result.ok) {
        this.errorText = result.message;
        this.toast(result.message);
        return;
      }
      if (this.editingId.length === 0) {
        // 新建时服务会把规则追加到末尾。先记住真实 id，写入失败后的重试才会按编辑处理。
        const saved: AutomationRule = result.snapshot.rules[result.snapshot.rules.length - 1];
        this.editingId = saved.id;
        this.createdAt = saved.createdAt;
      }
      try {
        await this.runtime.commit(result.snapshot);
      } catch (error) {
        this.errorText = '写入本地存储失败，请稍后重试保存';
        this.toast(this.errorText);
        return;
      }
      this.toast(result.message);
      this.getUIContext().getRouter().back();
    } finally {
      this.saving = false;
    }
  }

  build() {
    Column() {
      Row() {
        Button('返回')
          .fontSize(12)
          .fontWeight(FontWeight.Medium)
          .fontColor('#425A50')
          .backgroundColor('#ECE6D8')
          .height(36)
          .padding({ left: 15, right: 15 })
          .borderRadius(18)
          .onClick(() => {
            this.getUIContext().getRouter().back();
          })
        Text(this.editingId.length > 0 ? '编辑规则' : '新建规则')
          .fontSize(19)
          .fontWeight(FontWeight.Bold)
          .fontColor(UIColorInk)
          .margin({ left: 12 })
          .layoutWeight(1)
        Button('保存')
          .fontSize(12)
          .fontWeight(FontWeight.Bold)
          .fontColor('#FFFDF8')
          .backgroundColor(UIColorForest)
          .height(36)
          .padding({ left: 20, right: 20 })
          .borderRadius(18)
          .enabled(!this.saving)
          .opacity(this.saving ? 0.55 : 1)
          .onClick(() => {
            this.saveDraft();
          })
      }
      .width('100%')
      .padding({ left: 16, right: 16, top: 24, bottom: 12 })
      .alignItems(VerticalAlign.Center)

      if (!this.loaded) {
        Column() {
          LoadingProgress().width(32).height(32).color(UIColorForest)
          Text('正在读取规则…').fontSize(12).fontColor(UIColorMuted).margin({ top: 12 })
        }
        .width('100%')
        .layoutWeight(1)
        .justifyContent(FlexAlign.Center)
      } else {
        Scroll() {
          Column() {
            if (this.errorText.length > 0) {
              Row() {
                Text('!')
                  .fontSize(12)
                  .fontWeight(FontWeight.Bold)
                  .fontColor('#FFFDF8')
                  .width(22)
                  .height(22)
                  .textAlign(TextAlign.Center)
                  .backgroundColor('#C86A51')
                  .borderRadius(11)
                Text(this.errorText)
                  .fontSize(12)
                  .fontColor('#8E412C')
                  .lineHeight(19)
                  .layoutWeight(1)
                  .margin({ left: 9 })
              }
              .width('100%')
              .padding(12)
              .backgroundColor('#FCE7DF')
              .borderRadius(16)
              .margin({ bottom: 12 })
              .alignItems(VerticalAlign.Top)
            }

            // 01 基本信息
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
                .fontColor(UIColorInk)
                .placeholderColor('#A8A193')
                .maxLength(MAX_RULE_NAME_LENGTH)
                .backgroundColor('#F7F2E7')
                .height(46)
                .borderRadius(14)
                .padding({ left: 12, right: 12 })
                .margin({ top: 7 })
                .onChange((value: string) => {
                  this.ruleName = value;
                  this.touch();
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
                .selectedColor(UIColorAccent)
                .trackColor('#EDE5D7')
                .blockColor('#FFFDF8')
                .trackThickness(4)
                .onChange((value: number) => {
                  this.priority = Math.round(value);
                  this.touch();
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
                    this.ruleEnabled = isOn;
                    this.touch();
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
                  tint: UIColorForest,
                  onTap: () => {
                    this.matchMode = MatchMode.ALL;
                    this.touch();
                  }
                })
                OptionChip({
                  label: '任一满足（OR）',
                  selected: this.matchMode === MatchMode.ANY,
                  tint: UIColorForest,
                  onTap: () => {
                    this.matchMode = MatchMode.ANY;
                    this.touch();
                  }
                })
              }
              .width('100%')
            }
            .width('100%')
            .padding(16)
            .backgroundColor(UIColorCard)
            .borderRadius(22)
            .alignItems(HorizontalAlign.Start)

            // 02 条件
            Row() {
              Column() {
                Text('02  条件')
                  .fontSize(20)
                  .fontWeight(FontWeight.Bold)
                  .fontColor(UIColorInk)
                Text('设置触发规则要监测的环境')
                  .fontSize(10)
                  .fontColor(UIColorMuted)
                  .margin({ top: 3 })
              }
              .alignItems(HorizontalAlign.Start)
              .layoutWeight(1)

              Button('＋ 条件')
                .fontSize(11)
                .fontWeight(FontWeight.Medium)
                .fontColor(this.conditions.length < MAX_CONDITIONS ? '#FFFDF8' : '#A8A294')
                .backgroundColor(this.conditions.length < MAX_CONDITIONS ? UIColorForest : '#E8E2D6')
                .height(34)
                .padding({ left: 14, right: 14 })
                .borderRadius(17)
                .onClick(() => {
                  this.addCondition();
                })
            }
            .width('100%')
            .margin({ top: 20, bottom: 10 })
            .alignItems(VerticalAlign.Center)

            if (this.conditions.length > 0) {
              this.ConditionEditor(0)
            }
            if (this.conditions.length > 1) {
              this.ConditionEditor(1)
            }
            if (this.conditions.length > 2) {
              this.ConditionEditor(2)
            }
            if (this.conditions.length > 3) {
              this.ConditionEditor(3)
            }

            // 03 动作
            Row() {
              Column() {
                Text('03  动作')
                  .fontSize(20)
                  .fontWeight(FontWeight.Bold)
                  .fontColor(UIColorInk)
                Text('条件满足后，要下发的设备指令')
                  .fontSize(10)
                  .fontColor(UIColorMuted)
                  .margin({ top: 3 })
              }
              .alignItems(HorizontalAlign.Start)
              .layoutWeight(1)

              Button('＋ 动作')
                .fontSize(11)
                .fontWeight(FontWeight.Medium)
                .fontColor(this.actions.length < MAX_ACTIONS ? '#FFFDF8' : '#A8A294')
                .backgroundColor(this.actions.length < MAX_ACTIONS ? UIColorForest : '#E8E2D6')
                .height(34)
                .padding({ left: 14, right: 14 })
                .borderRadius(17)
                .onClick(() => {
                  this.addAction();
                })
            }
            .width('100%')
            .margin({ top: 20, bottom: 10 })
            .alignItems(VerticalAlign.Center)

            if (this.actions.length > 0) {
              this.ActionEditor(0)
            }
            if (this.actions.length > 1) {
              this.ActionEditor(1)
            }
            if (this.actions.length > 2) {
              this.ActionEditor(2)
            }
            if (this.actions.length > 3) {
              this.ActionEditor(3)
            }
            if (this.actions.length > 4) {
              this.ActionEditor(4)
            }
            if (this.actions.length > 5) {
              this.ActionEditor(5)
            }

            Column() {
              Text('保存后会立即生效')
                .fontSize(11)
                .fontWeight(FontWeight.Bold)
                .fontColor('#486A5A')
                .margin({ bottom: 5 })
              Text('规则按优先级统一仲裁；同一条规则可以同时给一台设备下发多个动作，例如空调开机并设定目标温度。停用或删除规则不会自动撤销已经执行的动作。')
                .fontSize(11)
                .fontColor('#6F7A70')
                .lineHeight(18)
            }
            .width('100%')
            .padding(14)
            .backgroundColor('#F0EADF')
            .borderRadius(16)
            .alignItems(HorizontalAlign.Start)
            .margin({ top: 6 })
          }
          .width('100%')
          .padding({ left: 18, right: 18, top: 4, bottom: 32 })
          .alignItems(HorizontalAlign.Start)
        }
        .layoutWeight(1)
        .width('100%')
        .scrollBar(BarState.Off)
        .edgeEffect(EdgeEffect.Spring)
      }
    }
    .width('100%')
    .height('100%')
    .backgroundColor(UIColorPage)
  }

  @Builder
  ConditionEditor(index: number) {
    Column() {
      Row() {
        Text('条件 ' + (index + 1).toString())
          .fontSize(11)
          .fontWeight(FontWeight.Bold)
          .fontColor('#8A7561')
          .letterSpacing(0.5)
        Blank()
        if (this.conditions.length > 1) {
          Text('移除')
            .fontSize(11)
            .fontColor('#B5523B')
            .padding({ left: 8, right: 4, top: 2, bottom: 2 })
            .onClick(() => {
              this.removeCondition(index);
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
            selected: this.conditions[index].field === meta.key,
            dense: true,
            tint: UIColorForest,
            onTap: () => {
              this.changeConditionField(index, meta.key);
            }
          })
        }, (meta: FieldMeta) => meta.key + '_' + (this.conditions[index].field === meta.key ? '1' : '0'))
      }
      .width('100%')
      .margin({ top: 8 })

      if (this.conditions[index].field !== FieldKey.OCCUPIED) {
        Text('比较关系')
          .fontSize(10)
          .fontColor('#989284')

        Flex({ wrap: FlexWrap.Wrap }) {
          ForEach(NUMERIC_OPERATOR_OPTIONS, (option: OperatorOption) => {
            OptionChip({
              label: option.symbol,
              selected: this.conditions[index].operator === option.operator,
              dense: true,
              tint: '#2D6B62',
              onTap: () => {
                this.changeConditionOperator(index, option.operator);
              }
            })
          }, (option: OperatorOption) => option.operator + '_' + (this.conditions[index].operator === option.operator ? '1' : '0'))
        }
        .width('100%')
        .margin({ top: 8 })

        Row() {
          Text(this.conditionMeta(index).label + '阈值')
            .fontSize(11)
            .fontColor('#54655C')
          Blank()
          Text(this.conditions[index].value.toString() + this.conditionMeta(index).unit)
            .fontSize(19)
            .fontWeight(FontWeight.Bold)
            .fontColor(UIColorInk)
        }
        .width('100%')
        .margin({ top: 4 })
        .alignItems(VerticalAlign.Center)

        Slider({
          value: this.conditions[index].value,
          min: this.conditionMeta(index).min,
          max: this.conditionMeta(index).max,
          step: this.conditionMeta(index).step,
          style: SliderStyle.InSet
        })
          .width('100%')
          .selectedColor('#2D6B62')
          .trackColor('#EDE5D7')
          .blockColor('#FFFDF8')
          .trackThickness(4)
          .onChange((value: number) => {
            this.changeConditionValue(index, value);
          })
      } else {
        Text('人员状态')
          .fontSize(10)
          .fontColor('#989284')
          .margin({ top: 4 })

        Row() {
          OptionChip({
            label: '有人在家',
            selected: this.conditions[index].value === 1,
            dense: true,
            tint: '#2D6B62',
            onTap: () => {
              this.changeConditionOccupied(index, true);
            }
          })
          OptionChip({
            label: '无人离家',
            selected: this.conditions[index].value === 0,
            dense: true,
            tint: '#2D6B62',
            onTap: () => {
              this.changeConditionOccupied(index, false);
            }
          })
        }
        .width('100%')
        .margin({ top: 8 })
      }
    }
    .width('100%')
    .padding(14)
    .backgroundColor(UIColorCard)
    .borderRadius(20)
    .margin({ bottom: 10 })
    .alignItems(HorizontalAlign.Start)
  }

  @Builder
  ActionEditor(index: number) {
    Column() {
      Row() {
        Text('动作 ' + (index + 1).toString())
          .fontSize(11)
          .fontWeight(FontWeight.Bold)
          .fontColor('#8A7561')
          .letterSpacing(0.5)
        Blank()
        if (this.actions.length > 1) {
          Text('移除')
            .fontSize(11)
            .fontColor('#B5523B')
            .padding({ left: 8, right: 4, top: 2, bottom: 2 })
            .onClick(() => {
              this.removeAction(index);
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
            selected: this.actions[index].deviceId === device.id,
            dense: true,
            tint: UIColorForest,
            onTap: () => {
              this.changeActionDevice(index, device.id);
            }
          })
        }, (device: DeviceState) => device.id + '_' + (this.actions[index].deviceId === device.id ? '1' : '0'))
      }
      .width('100%')
      .margin({ top: 8 })

      Text('执行属性')
        .fontSize(10)
        .fontColor('#989284')

      Flex({ wrap: FlexWrap.Wrap }) {
        ForEach(this.actionProperties(index), (property: ActionProperty) => {
          OptionChip({
            label: findActionPropertyMeta(property).label,
            selected: this.actions[index].property === property,
            dense: true,
            tint: '#B9694F',
            onTap: () => {
              this.changeActionProperty(index, property);
            }
          })
        }, (property: ActionProperty) => property + '_' + (this.actions[index].property === property ? '1' : '0'))
      }
      .width('100%')
      .margin({ top: 8 })

      if (this.actions[index].property === ActionProperty.POWER) {
        Row() {
          Text('开关值')
            .fontSize(11)
            .fontColor('#54655C')
          Blank()
          OptionChip({
            label: '开启',
            selected: this.actions[index].value === 1,
            dense: true,
            tint: UIColorForest,
            onTap: () => {
              this.changeActionPower(index, true);
            }
          })
          OptionChip({
            label: '关闭',
            selected: this.actions[index].value === 0,
            dense: true,
            tint: '#B5523B',
            onTap: () => {
              this.changeActionPower(index, false);
            }
          })
        }
        .width('100%')
        .margin({ top: 6 })
        .alignItems(VerticalAlign.Center)
      } else {
        Row() {
          Text(this.actionMeta(index).label)
            .fontSize(11)
            .fontColor('#54655C')
          Blank()
          Text(this.actions[index].value.toString() + this.actionMeta(index).unit)
            .fontSize(19)
            .fontWeight(FontWeight.Bold)
            .fontColor(UIColorInk)
        }
        .width('100%')
        .margin({ top: 4 })
        .alignItems(VerticalAlign.Center)

        Slider({
          value: this.actions[index].value,
          min: this.actionMeta(index).min,
          max: this.actionMeta(index).max,
          step: this.actionMeta(index).step,
          style: SliderStyle.InSet
        })
          .width('100%')
          .selectedColor('#B9694F')
          .trackColor('#EDE5D7')
          .blockColor('#FFFDF8')
          .trackThickness(4)
          .onChange((value: number) => {
            this.changeActionValue(index, value);
          })
      }
    }
    .width('100%')
    .padding(14)
    .backgroundColor(UIColorCard)
    .borderRadius(20)
    .margin({ bottom: 10 })
    .alignItems(HorizontalAlign.Start)
  }
}
