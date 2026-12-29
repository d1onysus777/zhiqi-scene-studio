/**
 * 纯展示格式化：规则摘要、设备读数、时间文本。
 */

import {
  ActionProperty,
  ActionPropertyMeta,
  AutomationRule,
  CompareOp,
  DeviceKind,
  DeviceState,
  FieldKey,
  FieldMeta,
  MatchMode,
  NUMERIC_OPERATOR_OPTIONS,
  RuleAction,
  RuleCondition,
  findActionPropertyMeta,
  findFieldMeta,
  getLevelProperty
} from './Models';

function pad2(value: number): string {
  return value < 10 ? '0' + value.toString() : value.toString();
}

export function formatClock(hour: number): string {
  const safe: number = Math.max(0, Math.min(23, Math.round(hour)));
  return pad2(safe) + ':00';
}

export function formatDateTime(timestamp: number): string {
  const date: Date = new Date(timestamp);
  return pad2(date.getMonth() + 1) + '-' + pad2(date.getDate()) + ' ' +
    pad2(date.getHours()) + ':' + pad2(date.getMinutes()) + ':' + pad2(date.getSeconds());
}

export function operatorSymbol(operator: CompareOp): string {
  for (let i = 0; i < NUMERIC_OPERATOR_OPTIONS.length; i++) {
    if (NUMERIC_OPERATOR_OPTIONS[i].operator === operator) {
      return NUMERIC_OPERATOR_OPTIONS[i].symbol;
    }
  }
  return '?';
}

export function formatCondition(condition: RuleCondition): string {
  const meta: FieldMeta = findFieldMeta(condition.field);
  if (meta.booleanField) {
    const symbol: string = condition.operator === CompareOp.NEQ ? '≠' : '=';
    return meta.label + ' ' + symbol + ' ' + (condition.value === 1 ? '是' : '否');
  }
  const valueText: string = condition.field === FieldKey.HOUR ?
    condition.value.toString() + ' 时' : condition.value.toString() + meta.unit;
  return meta.label + ' ' + operatorSymbol(condition.operator) + ' ' + valueText;
}

export function formatRuleConditions(rule: AutomationRule): string {
  const parts: string[] = [];
  for (let i = 0; i < rule.conditions.length; i++) {
    parts.push(formatCondition(rule.conditions[i]));
  }
  return parts.join(rule.matchMode === MatchMode.ANY ? ' 或 ' : ' 且 ');
}

export function deviceNameOf(deviceId: string, devices: DeviceState[]): string {
  for (let i = 0; i < devices.length; i++) {
    if (devices[i].id === deviceId) {
      return devices[i].name;
    }
  }
  return deviceId;
}

export function formatAction(action: RuleAction, devices: DeviceState[]): string {
  const name: string = deviceNameOf(action.deviceId, devices);
  const meta: ActionPropertyMeta = findActionPropertyMeta(action.property);
  if (action.property === ActionProperty.POWER) {
    return name + ' · ' + (action.value === 1 ? '开启' : '关闭');
  }
  return name + ' · ' + meta.label + ' ' + action.value.toString() + meta.unit;
}

export function formatRuleActions(rule: AutomationRule, devices: DeviceState[]): string {
  const parts: string[] = [];
  for (let i = 0; i < rule.actions.length; i++) {
    parts.push(formatAction(rule.actions[i], devices));
  }
  return parts.join('；');
}

export function formatDeviceLevel(device: DeviceState): string {
  if (device.kind === DeviceKind.LIGHT) {
    return device.level.toString() + '%';
  }
  if (device.kind === DeviceKind.FAN) {
    return device.level.toString() + ' 档';
  }
  if (device.kind === DeviceKind.CURTAIN) {
    return device.level.toString() + '%';
  }
  return device.level.toString() + '°C';
}

export function formatDeviceLevelLabel(device: DeviceState): string {
  const meta: ActionPropertyMeta = findActionPropertyMeta(getLevelProperty(device.kind));
  return meta.label + ' ' + formatDeviceLevel(device);
}

export function formatDeviceStatus(device: DeviceState): string {
  if (!device.online) {
    return '离线';
  }
  if (device.kind === DeviceKind.CURTAIN) {
    if (device.level <= 0) {
      return '已合上';
    }
    if (device.level >= 100) {
      return '全开';
    }
    return '开合 ' + device.level.toString() + '%';
  }
  return device.power ? '运行中' : '已关闭';
}

export function deviceGlyph(kind: DeviceKind): string {
  if (kind === DeviceKind.LIGHT) {
    return '灯';
  }
  if (kind === DeviceKind.FAN) {
    return '风';
  }
  if (kind === DeviceKind.CURTAIN) {
    return '帘';
  }
  return '冷';
}

export function deviceAccent(kind: DeviceKind): string {
  if (kind === DeviceKind.LIGHT) {
    return '#D9853F';
  }
  if (kind === DeviceKind.FAN) {
    return '#3E948A';
  }
  if (kind === DeviceKind.CURTAIN) {
    return '#8068B3';
  }
  return '#4A82B8';
}
