/**
 * 「栖居」智能场景沙盘 —— 领域模型与元数据
 *
 * 本文件只包含可序列化的数据结构、枚举和纯函数元数据查询，
 * 不依赖任何 HarmonyOS 页面或设备 API，可直接在 Node.js 中做单元测试。
 */

export const SCHEMA_VERSION: number = 1;
export const MAX_LOG_COUNT: number = 40;
export const MAX_CONDITIONS: number = 4;
export const MAX_ACTIONS: number = 6;
export const MAX_RULES: number = 30;
export const MIN_PRIORITY: number = 1;
export const MAX_PRIORITY: number = 99;
export const MAX_RULE_NAME_LENGTH: number = 24;

export enum DeviceKind {
  LIGHT = 'light',
  FAN = 'fan',
  CURTAIN = 'curtain',
  AIR_CONDITIONER = 'air_conditioner'
}

export enum FieldKey {
  TEMPERATURE = 'temperature',
  HUMIDITY = 'humidity',
  ILLUMINANCE = 'illuminance',
  HOUR = 'hour',
  OCCUPIED = 'occupied'
}

export enum CompareOp {
  GT = 'gt',
  GTE = 'gte',
  LT = 'lt',
  LTE = 'lte',
  EQ = 'eq',
  NEQ = 'neq'
}

export enum MatchMode {
  ALL = 'all',
  ANY = 'any'
}

export enum ActionProperty {
  POWER = 'power',
  BRIGHTNESS = 'brightness',
  FAN_SPEED = 'fan_speed',
  CURTAIN_POSITION = 'curtain_position',
  AC_TARGET = 'ac_target'
}

/** 环境传感器快照（均由沙盘 Mock 产生） */
export interface EnvironmentState {
  temperature: number;
  humidity: number;
  illuminance: number;
  hour: number;
  occupied: boolean;
}

/** 受控设备状态。level 的含义由 kind 决定。 */
export interface DeviceState {
  id: string;
  name: string;
  room: string;
  kind: DeviceKind;
  power: boolean;
  level: number;
  online: boolean;
}

export interface RuleCondition {
  id: string;
  field: FieldKey;
  operator: CompareOp;
  value: number;
}

export interface RuleAction {
  id: string;
  deviceId: string;
  property: ActionProperty;
  value: number;
}

export interface AutomationRule {
  id: string;
  name: string;
  enabled: boolean;
  matchMode: MatchMode;
  priority: number;
  conditions: RuleCondition[];
  actions: RuleAction[];
  createdAt: number;
  updatedAt: number;
}

export interface LogAction {
  deviceId: string;
  deviceName: string;
  property: ActionProperty;
  text: string;
}

export interface ExecutionLog {
  id: string;
  timestamp: number;
  trigger: string;
  matchedRuleIds: string[];
  matchedRuleNames: string[];
  actionLogs: LogAction[];
  skippedCount: number;
}

export interface AppSnapshot {
  schemaVersion: number;
  environment: EnvironmentState;
  devices: DeviceState[];
  rules: AutomationRule[];
  logs: ExecutionLog[];
}

export interface ActionResult {
  snapshot: AppSnapshot;
  ok: boolean;
  changed: boolean;
  message: string;
  matchedRuleCount: number;
  affectedDeviceCount: number;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export interface FieldMeta {
  key: FieldKey;
  label: string;
  chipLabel: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  booleanField: boolean;
  defaultValue: number;
  defaultOperator: CompareOp;
}

export interface ActionPropertyMeta {
  property: ActionProperty;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
}

export interface OperatorOption {
  operator: CompareOp;
  symbol: string;
}

export const FIELD_METAS: FieldMeta[] = [
  {
    key: FieldKey.TEMPERATURE, label: '室内温度', chipLabel: '温度', unit: '°C',
    min: 16, max: 40, step: 1, booleanField: false, defaultValue: 30, defaultOperator: CompareOp.GT
  },
  {
    key: FieldKey.HUMIDITY, label: '室内湿度', chipLabel: '湿度', unit: '%',
    min: 20, max: 90, step: 1, booleanField: false, defaultValue: 75, defaultOperator: CompareOp.GT
  },
  {
    key: FieldKey.ILLUMINANCE, label: '光照度', chipLabel: '光照', unit: ' lux',
    min: 0, max: 2000, step: 50, booleanField: false, defaultValue: 150, defaultOperator: CompareOp.LT
  },
  {
    key: FieldKey.HOUR, label: '当前时刻', chipLabel: '时刻', unit: ' 时',
    min: 0, max: 23, step: 1, booleanField: false, defaultValue: 23, defaultOperator: CompareOp.GTE
  },
  {
    key: FieldKey.OCCUPIED, label: '有人在家', chipLabel: '有人', unit: '',
    min: 0, max: 1, step: 1, booleanField: true, defaultValue: 1, defaultOperator: CompareOp.EQ
  }
];

export const ACTION_PROPERTY_METAS: ActionPropertyMeta[] = [
  { property: ActionProperty.POWER, label: '开关', unit: '', min: 0, max: 1, step: 1, defaultValue: 1 },
  { property: ActionProperty.BRIGHTNESS, label: '亮度', unit: '%', min: 10, max: 100, step: 5, defaultValue: 80 },
  { property: ActionProperty.FAN_SPEED, label: '风速', unit: ' 档', min: 1, max: 3, step: 1, defaultValue: 2 },
  { property: ActionProperty.CURTAIN_POSITION, label: '开合度', unit: '%', min: 0, max: 100, step: 5, defaultValue: 80 },
  { property: ActionProperty.AC_TARGET, label: '目标温度', unit: '°C', min: 16, max: 30, step: 1, defaultValue: 24 }
];

export const NUMERIC_OPERATOR_OPTIONS: OperatorOption[] = [
  { operator: CompareOp.GT, symbol: '>' },
  { operator: CompareOp.GTE, symbol: '≥' },
  { operator: CompareOp.LT, symbol: '<' },
  { operator: CompareOp.LTE, symbol: '≤' },
  { operator: CompareOp.EQ, symbol: '=' },
  { operator: CompareOp.NEQ, symbol: '≠' }
];

export function findFieldMeta(key: FieldKey): FieldMeta {
  for (let i = 0; i < FIELD_METAS.length; i++) {
    if (FIELD_METAS[i].key === key) {
      return FIELD_METAS[i];
    }
  }
  return FIELD_METAS[0];
}

export function findActionPropertyMeta(property: ActionProperty): ActionPropertyMeta {
  for (let i = 0; i < ACTION_PROPERTY_METAS.length; i++) {
    if (ACTION_PROPERTY_METAS[i].property === property) {
      return ACTION_PROPERTY_METAS[i];
    }
  }
  return ACTION_PROPERTY_METAS[0];
}

export function isDeviceKind(value: string): boolean {
  return value === DeviceKind.LIGHT || value === DeviceKind.FAN ||
    value === DeviceKind.CURTAIN || value === DeviceKind.AIR_CONDITIONER;
}

export function isFieldKey(value: string): boolean {
  return value === FieldKey.TEMPERATURE || value === FieldKey.HUMIDITY ||
    value === FieldKey.ILLUMINANCE || value === FieldKey.HOUR || value === FieldKey.OCCUPIED;
}

export function isCompareOp(value: string): boolean {
  return value === CompareOp.GT || value === CompareOp.GTE || value === CompareOp.LT ||
    value === CompareOp.LTE || value === CompareOp.EQ || value === CompareOp.NEQ;
}

export function isActionProperty(value: string): boolean {
  return value === ActionProperty.POWER || value === ActionProperty.BRIGHTNESS ||
    value === ActionProperty.FAN_SPEED || value === ActionProperty.CURTAIN_POSITION ||
    value === ActionProperty.AC_TARGET;
}

/** 返回某类设备支持的动作属性（有序） */
export function getDeviceProperties(kind: DeviceKind): ActionProperty[] {
  if (kind === DeviceKind.LIGHT) {
    return [ActionProperty.POWER, ActionProperty.BRIGHTNESS];
  }
  if (kind === DeviceKind.FAN) {
    return [ActionProperty.POWER, ActionProperty.FAN_SPEED];
  }
  if (kind === DeviceKind.CURTAIN) {
    return [ActionProperty.CURTAIN_POSITION];
  }
  if (kind === DeviceKind.AIR_CONDITIONER) {
    return [ActionProperty.POWER, ActionProperty.AC_TARGET];
  }
  return [];
}

/** 某类设备的默认（非开关）属性 */
export function getLevelProperty(kind: DeviceKind): ActionProperty {
  if (kind === DeviceKind.LIGHT) {
    return ActionProperty.BRIGHTNESS;
  }
  if (kind === DeviceKind.FAN) {
    return ActionProperty.FAN_SPEED;
  }
  if (kind === DeviceKind.CURTAIN) {
    return ActionProperty.CURTAIN_POSITION;
  }
  return ActionProperty.AC_TARGET;
}

export function propertyAllowed(kind: DeviceKind, property: ActionProperty): boolean {
  const props: ActionProperty[] = getDeviceProperties(kind);
  for (let i = 0; i < props.length; i++) {
    if (props[i] === property) {
      return true;
    }
  }
  return false;
}

/** 规则编辑页的新增条件默认模板 */
export function createDefaultCondition(id: string, slot: number): RuleCondition {
  const templates: RuleCondition[] = [
    { id: id, field: FieldKey.TEMPERATURE, operator: CompareOp.GT, value: 30 },
    { id: id, field: FieldKey.HUMIDITY, operator: CompareOp.GT, value: 75 },
    { id: id, field: FieldKey.ILLUMINANCE, operator: CompareOp.LT, value: 150 },
    { id: id, field: FieldKey.HOUR, operator: CompareOp.GTE, value: 23 }
  ];
  const template: RuleCondition = templates[slot % templates.length];
  return { id: template.id, field: template.field, operator: template.operator, value: template.value };
}

/** 切换监测字段时恢复为该字段的推荐阈值 */
export function createConditionForField(id: string, field: FieldKey): RuleCondition {
  const meta: FieldMeta = findFieldMeta(field);
  return { id: id, field: field, operator: meta.booleanField ? CompareOp.EQ : meta.defaultOperator, value: meta.defaultValue };
}

/** 页面路由参数，必须可序列化 */
export class RuleEditorParams {
  ruleId: string;

  constructor(ruleId: string) {
    this.ruleId = ruleId;
  }
}
