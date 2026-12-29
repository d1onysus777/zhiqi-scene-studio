/**
 * 规则求值、动作仲裁与数据校验（纯函数，无平台依赖）。
 *
 * 仲裁规则：
 * 1. 只有 enabled === true 的规则参与匹配；
 * 2. 命中规则按 priority 从高到低排序，同优先级按 rules 数组中的先后顺序；
 * 3. 采用“设备级”占用：高优先级命中规则已下发的设备，低优先级规则不能再改；
 * 4. 同一条规则对同一设备的多个动作（如空调开机 + 设定温度）全部生效。
 */

import {
  ACTION_PROPERTY_METAS,
  ActionProperty,
  ActionPropertyMeta,
  AppSnapshot,
  AutomationRule,
  CompareOp,
  DeviceKind,
  DeviceState,
  EnvironmentState,
  FieldKey,
  FieldMeta,
  MAX_ACTIONS,
  MAX_CONDITIONS,
  MAX_PRIORITY,
  MAX_RULE_NAME_LENGTH,
  MAX_RULES,
  MIN_PRIORITY,
  MatchMode,
  RuleAction,
  RuleCondition,
  ValidationResult,
  findActionPropertyMeta,
  findFieldMeta,
  getDeviceProperties,
  getLevelProperty,
  isActionProperty,
  isCompareOp,
  isDeviceKind,
  isFieldKey,
  propertyAllowed
} from './Models';

export interface IndexedRule {
  rule: AutomationRule;
  index: number;
}

export interface PlannedAction {
  ruleId: string;
  ruleName: string;
  deviceId: string;
  deviceName: string;
  property: ActionProperty;
  value: number;
  priority: number;
}

export interface SkippedAction {
  ruleId: string;
  ruleName: string;
  deviceId: string;
  property: ActionProperty;
  value: number;
  blockedByRuleId: string;
  blockedByRuleName: string;
}

export interface EvaluationPlan {
  matchedRuleIds: string[];
  matchedRuleNames: string[];
  plannedActions: PlannedAction[];
  skippedActions: SkippedAction[];
}

export function getFieldValue(environment: EnvironmentState, field: FieldKey): number {
  switch (field) {
    case FieldKey.TEMPERATURE:
      return environment.temperature;
    case FieldKey.HUMIDITY:
      return environment.humidity;
    case FieldKey.ILLUMINANCE:
      return environment.illuminance;
    case FieldKey.HOUR:
      return environment.hour;
    case FieldKey.OCCUPIED:
      return environment.occupied ? 1 : 0;
    default:
      return 0;
  }
}

export function compareValues(actual: number, operator: CompareOp, expected: number): boolean {
  switch (operator) {
    case CompareOp.GT:
      return actual > expected;
    case CompareOp.GTE:
      return actual >= expected;
    case CompareOp.LT:
      return actual < expected;
    case CompareOp.LTE:
      return actual <= expected;
    case CompareOp.EQ:
      return actual === expected;
    case CompareOp.NEQ:
      return actual !== expected;
    default:
      return false;
  }
}

export function evaluateCondition(environment: EnvironmentState, condition: RuleCondition): boolean {
  return compareValues(getFieldValue(environment, condition.field), condition.operator, condition.value);
}

export function conditionsMatch(rule: AutomationRule, environment: EnvironmentState): boolean {
  if (rule.conditions.length === 0) {
    return false;
  }
  if (rule.matchMode === MatchMode.ALL) {
    for (let i = 0; i < rule.conditions.length; i++) {
      if (!evaluateCondition(environment, rule.conditions[i])) {
        return false;
      }
    }
    return true;
  }
  if (rule.matchMode === MatchMode.ANY) {
    for (let i = 0; i < rule.conditions.length; i++) {
      if (evaluateCondition(environment, rule.conditions[i])) {
        return true;
      }
    }
    return false;
  }
  return false;
}

export class RuleEngine {
  /** 只做条件求值，不处理优先级 */
  static ruleMatches(rule: AutomationRule, environment: EnvironmentState): boolean {
    return rule.enabled && conditionsMatch(rule, environment);
  }

  /** 生成一次评估的执行计划：命中规则、将下发的动作、被优先级拦下的动作 */
  static plan(environment: EnvironmentState, rules: AutomationRule[], devices: DeviceState[]): EvaluationPlan {
    const matched: AutomationRule[] = [];
    const deviceNameById: Map<string, string> = new Map<string, string>();
    for (let d = 0; d < devices.length; d++) {
      deviceNameById.set(devices[d].id, devices[d].name);
    }

    for (let i = 0; i < rules.length; i++) {
      const rule: AutomationRule = rules[i];
      if (rule.enabled && conditionsMatch(rule, environment)) {
        matched.push(rule);
      }
    }

    matched.sort((a: AutomationRule, b: AutomationRule): number => {
      if (b.priority !== a.priority) {
        return b.priority - a.priority;
      }
      // 同优先级时保持原数组顺序：使用显式索引查找，避免依赖引擎排序稳定性。
      const ia: number = rules.indexOf(a);
      const ib: number = rules.indexOf(b);
      return ia - ib;
    });

    const matchedRuleIds: string[] = [];
    const matchedRuleNames: string[] = [];
    const plannedActions: PlannedAction[] = [];
    const skippedActions: SkippedAction[] = [];
    // deviceId -> 第一条实际下发该设备动作的规则
    const deviceOwner: Map<string, AutomationRule> = new Map<string, AutomationRule>();

    for (let i = 0; i < matched.length; i++) {
      const rule: AutomationRule = matched[i];
      matchedRuleIds.push(rule.id);
      matchedRuleNames.push(rule.name);
      for (let a = 0; a < rule.actions.length; a++) {
        const action: RuleAction = rule.actions[a];
        const owner: AutomationRule | undefined = deviceOwner.get(action.deviceId);
        if (owner !== undefined && owner.id !== rule.id) {
          skippedActions.push({
            ruleId: rule.id,
            ruleName: rule.name,
            deviceId: action.deviceId,
            property: action.property,
            value: action.value,
            blockedByRuleId: owner.id,
            blockedByRuleName: owner.name
          });
          continue;
        }
        if (owner === undefined) {
          deviceOwner.set(action.deviceId, rule);
        }
        let deviceName: string = action.deviceId;
        const foundName: string | undefined = deviceNameById.get(action.deviceId);
        if (foundName !== undefined) {
          deviceName = foundName;
        }
        plannedActions.push({
          ruleId: rule.id,
          ruleName: rule.name,
          deviceId: action.deviceId,
          deviceName: deviceName,
          property: action.property,
          value: action.value,
          priority: rule.priority
        });
      }
    }

    return {
      matchedRuleIds: matchedRuleIds,
      matchedRuleNames: matchedRuleNames,
      plannedActions: plannedActions,
      skippedActions: skippedActions
    };
  }
}

export function validateEnvironment(environment: EnvironmentState): ValidationResult {
  const errors: string[] = [];
  if (environment === null || environment === undefined || typeof environment !== 'object') {
    errors.push('环境数据缺失');
    return { valid: false, errors: errors };
  }
  const temperature: number = environment.temperature;
  const humidity: number = environment.humidity;
  const illuminance: number = environment.illuminance;
  const hour: number = environment.hour;
  if (!Number.isInteger(temperature) || temperature < 16 || temperature > 40) {
    errors.push('温度必须为 16–40°C 的整数');
  }
  if (!Number.isInteger(humidity) || humidity < 20 || humidity > 90) {
    errors.push('湿度必须为 20–90% 的整数');
  }
  if (!Number.isInteger(illuminance) || illuminance < 0 || illuminance > 2000) {
    errors.push('光照度必须为 0–2000 lux 的整数');
  }
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
    errors.push('时刻必须为 0–23 的整数');
  }
  if (typeof environment.occupied !== 'boolean') {
    errors.push('人员状态必须为布尔值');
  }
  return { valid: errors.length === 0, errors: errors };
}

export function validateDeviceState(device: DeviceState): ValidationResult {
  const errors: string[] = [];
  if (device === null || device === undefined || typeof device !== 'object') {
    return { valid: false, errors: ['设备数据缺失'] };
  }
  if (typeof device.id !== 'string' || device.id.length === 0) {
    errors.push('设备缺少 id');
  }
  if (typeof device.name !== 'string' || device.name.length === 0) {
    errors.push('设备缺少名称');
  }
  if (typeof device.room !== 'string' || device.room.length === 0) {
    errors.push('设备缺少房间');
  }
  if (typeof device.kind !== 'string' || !isDeviceKind(device.kind)) {
    errors.push('设备类型不合法');
  }
  if (typeof device.power !== 'boolean') {
    errors.push('设备电源状态必须为布尔值');
  }
  if (typeof device.online !== 'boolean') {
    errors.push('设备在线状态必须为布尔值');
  }
  if (typeof device.level !== 'number' || !Number.isInteger(device.level)) {
    errors.push('设备档位/数值必须为整数');
  } else if (typeof device.kind === 'string' && isDeviceKind(device.kind)) {
    const prop: ActionProperty = getLevelProperty(device.kind);
    const meta: ActionPropertyMeta = findActionPropertyMeta(prop);
    if (device.level < meta.min || device.level > meta.max) {
      errors.push('设备档位/数值超出范围');
    }
  }
  return { valid: errors.length === 0, errors: errors };
}

function validateCondition(condition: RuleCondition, index: number, errors: string[]): void {
  const prefix: string = '条件' + (index + 1).toString();
  if (condition === null || condition === undefined || typeof condition !== 'object') {
    errors.push(prefix + '缺失');
    return;
  }
  if (typeof condition.id !== 'string' || condition.id.length === 0) {
    errors.push(prefix + '缺少 id');
  }
  if (typeof condition.field !== 'string' || !isFieldKey(condition.field)) {
    errors.push(prefix + '的监测字段不合法');
    return;
  }
  if (typeof condition.operator !== 'string' || !isCompareOp(condition.operator)) {
    errors.push(prefix + '的比较符不合法');
    return;
  }
  if (typeof condition.value !== 'number' || !Number.isFinite(condition.value)) {
    errors.push(prefix + '的阈值必须为数字');
    return;
  }
  const meta: FieldMeta = findFieldMeta(condition.field);
  if (meta.booleanField) {
    if (condition.operator !== CompareOp.EQ && condition.operator !== CompareOp.NEQ) {
      errors.push(prefix + '：人员状态只支持等于/不等于');
    }
    if (condition.value !== 0 && condition.value !== 1) {
      errors.push(prefix + '：人员状态的值只能为 0（无人）或 1（有人）');
    }
    return;
  }
  if (!Number.isInteger(condition.value)) {
    errors.push(prefix + '：阈值必须为整数');
    return;
  }
  if (condition.value < meta.min || condition.value > meta.max) {
    errors.push(prefix + '：阈值超出' + meta.label + '范围（' + meta.min.toString() + '–' + meta.max.toString() + '）');
  }
}

function validateAction(action: RuleAction, index: number, deviceById: Map<string, DeviceState>, errors: string[]): void {
  const prefix: string = '动作' + (index + 1).toString();
  if (action === null || action === undefined || typeof action !== 'object') {
    errors.push(prefix + '缺失');
    return;
  }
  if (typeof action.id !== 'string' || action.id.length === 0) {
    errors.push(prefix + '缺少 id');
  }
  if (typeof action.deviceId !== 'string' || !deviceById.has(action.deviceId)) {
    errors.push(prefix + '引用了不存在的设备');
    return;
  }
  if (typeof action.property !== 'string' || !isActionProperty(action.property)) {
    errors.push(prefix + '的动作属性不合法');
    return;
  }
  const device: DeviceState | undefined = deviceById.get(action.deviceId);
  if (device === undefined) {
    errors.push(prefix + '引用了不存在的设备');
    return;
  }
  if (!propertyAllowed(device.kind, action.property)) {
    errors.push(prefix + '：' + device.name + '不支持该动作属性');
    return;
  }
  if (typeof action.value !== 'number' || !Number.isInteger(action.value)) {
    errors.push(prefix + '的值必须为整数');
    return;
  }
  const meta: ActionPropertyMeta = findActionPropertyMeta(action.property);
  if (action.property === ActionProperty.POWER) {
    if (action.value !== 0 && action.value !== 1) {
      errors.push(prefix + '：开关值只能为 0 或 1');
    }
    return;
  }
  if (action.value < meta.min || action.value > meta.max) {
    errors.push(prefix + '：' + meta.label + '超出范围（' + meta.min.toString() + '–' + meta.max.toString() + '）');
  }
}

/** 校验一条规则的结构、范围、设备引用与属性合法性 */
export function validateRule(rule: AutomationRule, devices: DeviceState[]): ValidationResult {
  const errors: string[] = [];
  if (rule === null || rule === undefined || typeof rule !== 'object') {
    return { valid: false, errors: ['规则数据缺失'] };
  }
  if (typeof rule.name !== 'string' || rule.name.trim().length === 0) {
    errors.push('规则名称不能为空');
  } else if (rule.name.trim().length > MAX_RULE_NAME_LENGTH) {
    errors.push('规则名称不能超过 ' + MAX_RULE_NAME_LENGTH.toString() + ' 个字符');
  }
  if (typeof rule.enabled !== 'boolean') {
    errors.push('启用状态必须为布尔值');
  }
  if (rule.matchMode !== MatchMode.ALL && rule.matchMode !== MatchMode.ANY) {
    errors.push('条件组合方式必须为全部满足或任一满足');
  }
  if (!Number.isInteger(rule.priority) || rule.priority < MIN_PRIORITY || rule.priority > MAX_PRIORITY) {
    errors.push('优先级必须为 ' + MIN_PRIORITY.toString() + '–' + MAX_PRIORITY.toString() + ' 的整数');
  }
  if (!Array.isArray(devices) || devices.length === 0) {
    errors.push('设备列表为空，无法校验动作');
  }
  const deviceById: Map<string, DeviceState> = new Map<string, DeviceState>();
  if (Array.isArray(devices)) {
    for (let i = 0; i < devices.length; i++) {
      deviceById.set(devices[i].id, devices[i]);
    }
  }
  if (!Array.isArray(rule.conditions) || rule.conditions.length === 0) {
    errors.push('至少需要 1 个条件');
  } else if (rule.conditions.length > MAX_CONDITIONS) {
    errors.push('条件数量不能超过 ' + MAX_CONDITIONS.toString() + ' 个');
  } else {
    for (let c = 0; c < rule.conditions.length; c++) {
      validateCondition(rule.conditions[c], c, errors);
    }
  }
  if (!Array.isArray(rule.actions) || rule.actions.length === 0) {
    errors.push('至少需要 1 个动作');
  } else if (rule.actions.length > MAX_ACTIONS) {
    errors.push('动作数量不能超过 ' + MAX_ACTIONS.toString() + ' 个');
  } else {
    const targets: Set<string> = new Set<string>();
    for (let a = 0; a < rule.actions.length; a++) {
      const action: RuleAction = rule.actions[a];
      validateAction(action, a, deviceById, errors);
      if (action !== null && action !== undefined) {
        const key: string = action.deviceId + '|' + action.property;
        if (targets.has(key)) {
          errors.push('动作' + (a + 1).toString() + '与前面的动作重复控制同一设备的同一属性');
        }
        targets.add(key);
      }
    }
  }
  return { valid: errors.length === 0, errors: errors };
}

/** 对完整快照做一致性校验，供本地存档恢复与测试使用 */
export function validateSnapshot(snapshot: AppSnapshot): ValidationResult {
  const errors: string[] = [];
  if (snapshot === null || snapshot === undefined || typeof snapshot !== 'object') {
    return { valid: false, errors: ['快照数据缺失'] };
  }
  const envResult: ValidationResult = validateEnvironment(snapshot.environment);
  for (let i = 0; i < envResult.errors.length; i++) {
    errors.push(envResult.errors[i]);
  }
  if (!Array.isArray(snapshot.devices) || snapshot.devices.length === 0) {
    errors.push('设备列表为空');
  } else {
    const ids: Set<string> = new Set<string>();
    for (let d = 0; d < snapshot.devices.length; d++) {
      const result: ValidationResult = validateDeviceState(snapshot.devices[d]);
      for (let k = 0; k < result.errors.length; k++) {
        errors.push('设备' + (d + 1).toString() + '：' + result.errors[k]);
      }
      if (ids.has(snapshot.devices[d].id)) {
        errors.push('设备 id 重复：' + snapshot.devices[d].id);
      }
      ids.add(snapshot.devices[d].id);
    }
  }
  if (!Array.isArray(snapshot.rules)) {
    errors.push('规则列表缺失');
  } else if (snapshot.rules.length > MAX_RULES) {
    errors.push('规则数量超过上限 ' + MAX_RULES.toString());
  } else {
    const ruleIds: Set<string> = new Set<string>();
    for (let r = 0; r < snapshot.rules.length; r++) {
      const rule: AutomationRule = snapshot.rules[r];
      if (rule === null || rule === undefined || typeof rule.id !== 'string' || rule.id.length === 0) {
        errors.push('规则' + (r + 1).toString() + '缺少 id');
      } else {
        if (ruleIds.has(rule.id)) {
          errors.push('规则 id 重复：' + rule.id);
        }
        ruleIds.add(rule.id);
      }
      const result: ValidationResult = validateRule(rule, snapshot.devices);
      for (let k = 0; k < result.errors.length; k++) {
        errors.push('规则' + (r + 1).toString() + '：' + result.errors[k]);
      }
    }
  }
  if (!Array.isArray(snapshot.logs)) {
    errors.push('执行日志列表缺失');
  }
  return { valid: errors.length === 0, errors: errors };
}
