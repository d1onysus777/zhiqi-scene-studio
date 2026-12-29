/**
 * 场景应用服务：所有业务状态的入口。
 *
 * - 不修改传入的 snapshot，每次成功操作都返回新快照（不可变更新）；
 * - 环境变化、立即评估、启用规则、保存启用规则会触发规则评估；
 * - 手动控制设备不会反向触发规则，避免用户刚调好的设备被立刻覆盖。
 */

import {
  ActionProperty,
  ActionPropertyMeta,
  ActionResult,
  AppSnapshot,
  AutomationRule,
  DeviceKind,
  DeviceState,
  EnvironmentState,
  ExecutionLog,
  LogAction,
  MAX_LOG_COUNT,
  MAX_RULES,
  RuleAction,
  RuleCondition,
  ValidationResult,
  findActionPropertyMeta,
  getLevelProperty
} from './Models';
import {
  EvaluationPlan,
  PlannedAction,
  RuleEngine,
  validateEnvironment,
  validateRule
} from './RuleEngine';
import { createSeedSnapshot } from './SeedData';
import { formatAction } from './Formatters';

function copyEnvironment(environment: EnvironmentState): EnvironmentState {
  return {
    temperature: environment.temperature,
    humidity: environment.humidity,
    illuminance: environment.illuminance,
    hour: environment.hour,
    occupied: environment.occupied
  };
}

function copyDevice(device: DeviceState): DeviceState {
  return {
    id: device.id,
    name: device.name,
    room: device.room,
    kind: device.kind,
    power: device.power,
    level: device.level,
    online: device.online
  };
}

function copyDevices(devices: DeviceState[]): DeviceState[] {
  const copies: DeviceState[] = [];
  for (let i = 0; i < devices.length; i++) {
    copies.push(copyDevice(devices[i]));
  }
  return copies;
}

function copyCondition(condition: RuleCondition): RuleCondition {
  return { id: condition.id, field: condition.field, operator: condition.operator, value: condition.value };
}

function copyAction(action: RuleAction): RuleAction {
  return { id: action.id, deviceId: action.deviceId, property: action.property, value: action.value };
}

function copyRuleWith(rule: AutomationRule, conditions: RuleCondition[], actions: RuleAction[]): AutomationRule {
  return {
    id: rule.id,
    name: rule.name,
    enabled: rule.enabled,
    matchMode: rule.matchMode,
    priority: rule.priority,
    conditions: conditions,
    actions: actions,
    createdAt: rule.createdAt,
    updatedAt: rule.updatedAt
  };
}

function sameEnvironment(a: EnvironmentState, b: EnvironmentState): boolean {
  return a.temperature === b.temperature && a.humidity === b.humidity &&
    a.illuminance === b.illuminance && a.hour === b.hour && a.occupied === b.occupied;
}

function fail(snapshot: AppSnapshot, message: string): ActionResult {
  return {
    snapshot: snapshot,
    ok: false,
    changed: false,
    message: message,
    matchedRuleCount: 0,
    affectedDeviceCount: 0
  };
}

function findDeviceIndex(devices: DeviceState[], deviceId: string): number {
  for (let i = 0; i < devices.length; i++) {
    if (devices[i].id === deviceId) {
      return i;
    }
  }
  return -1;
}

function findRuleIndex(rules: AutomationRule[], ruleId: string): number {
  for (let i = 0; i < rules.length; i++) {
    if (rules[i].id === ruleId) {
      return i;
    }
  }
  return -1;
}

function uniqueLogId(logs: ExecutionLog[], now: number): string {
  const base: string = 'log_' + now.toString();
  let candidate: string = base;
  let suffix: number = 1;
  let exists: boolean = true;
  while (exists) {
    exists = false;
    for (let i = 0; i < logs.length; i++) {
      if (logs[i].id === candidate) {
        exists = true;
        break;
      }
    }
    if (exists) {
      candidate = base + '_' + suffix.toString();
      suffix++;
    }
  }
  return candidate;
}

function uniqueRuleId(rules: AutomationRule[], now: number): string {
  const base: string = 'rule_' + now.toString();
  let candidate: string = base;
  let suffix: number = 1;
  let exists: boolean = true;
  while (exists) {
    exists = false;
    for (let i = 0; i < rules.length; i++) {
      if (rules[i].id === candidate) {
        exists = true;
        break;
      }
    }
    if (exists) {
      candidate = base + '_' + suffix.toString();
      suffix++;
    }
  }
  return candidate;
}

function applyProperty(device: DeviceState, property: ActionProperty, value: number): void {
  if (property === ActionProperty.POWER) {
    device.power = value === 1;
    return;
  }
  if (property === ActionProperty.BRIGHTNESS) {
    device.level = value;
    device.power = true;
    return;
  }
  if (property === ActionProperty.FAN_SPEED) {
    device.level = value;
    device.power = true;
    return;
  }
  if (property === ActionProperty.CURTAIN_POSITION) {
    device.level = value;
    device.power = value > 0;
    return;
  }
  if (property === ActionProperty.AC_TARGET) {
    device.level = value;
    device.power = true;
  }
}

interface InternalRun {
  snapshot: AppSnapshot;
  plan: EvaluationPlan;
  actionLogs: LogAction[];
  affectedDeviceCount: number;
}

function runPlan(
  current: AppSnapshot,
  environment: EnvironmentState,
  devices: DeviceState[],
  rules: AutomationRule[],
  logs: ExecutionLog[],
  trigger: string,
  now: number
): InternalRun {
  const plan: EvaluationPlan = RuleEngine.plan(environment, rules, devices);
  const nextDevices: DeviceState[] = copyDevices(devices);
  const actionLogs: LogAction[] = [];
  const affected: Set<string> = new Set<string>();
  for (let i = 0; i < plan.plannedActions.length; i++) {
    const planned: PlannedAction = plan.plannedActions[i];
    const index: number = findDeviceIndex(nextDevices, planned.deviceId);
    if (index < 0) {
      continue;
    }
    applyProperty(nextDevices[index], planned.property, planned.value);
    affected.add(planned.deviceId);
    const sourceAction: RuleAction = {
      id: 'planned_' + i.toString(),
      deviceId: planned.deviceId,
      property: planned.property,
      value: planned.value
    };
    actionLogs.push({
      deviceId: planned.deviceId,
      deviceName: planned.deviceName,
      property: planned.property,
      text: formatAction(sourceAction, devices)
    });
  }

  let nextLogs: ExecutionLog[] = logs;
  if (plan.matchedRuleIds.length > 0) {
    const newLog: ExecutionLog = {
      id: uniqueLogId(logs, now),
      timestamp: now,
      trigger: trigger,
      matchedRuleIds: plan.matchedRuleIds,
      matchedRuleNames: plan.matchedRuleNames,
      actionLogs: actionLogs,
      skippedCount: plan.skippedActions.length
    };
    nextLogs = [newLog];
    const keep: number = Math.min(logs.length, MAX_LOG_COUNT - 1);
    for (let i = 0; i < keep; i++) {
      nextLogs.push(logs[i]);
    }
  }

  return {
    snapshot: {
      schemaVersion: current.schemaVersion,
      environment: environment,
      devices: nextDevices,
      rules: rules,
      logs: nextLogs
    },
    plan: plan,
    actionLogs: actionLogs,
    affectedDeviceCount: affected.size
  };
}

function resultFromRun(run: InternalRun, baseMessage: string, environmentChanged: boolean): ActionResult {
  const count: number = run.plan.matchedRuleIds.length;
  let message: string = baseMessage;
  if (count === 0) {
    message = environmentChanged ? '环境已更新，暂无规则命中' : '当前条件未命中任何规则';
  } else if (message.length === 0) {
    message = '已执行 ' + count.toString() + ' 条规则，更新 ' + run.affectedDeviceCount.toString() + ' 台设备';
    if (run.plan.skippedActions.length > 0) {
      message += '，因优先级跳过 ' + run.plan.skippedActions.length.toString() + ' 项动作';
    }
  }
  return {
    snapshot: run.snapshot,
    ok: true,
    changed: environmentChanged || count > 0,
    message: message,
    matchedRuleCount: count,
    affectedDeviceCount: run.affectedDeviceCount
  };
}

export class SceneService {
  static createDefault(now: number = Date.now()): AppSnapshot {
    return createSeedSnapshot(now);
  }

  /** 模拟环境变化，并立即评估规则、生成日志 */
  static updateEnvironment(current: AppSnapshot, nextEnvironment: EnvironmentState, trigger: string, now: number = Date.now()): ActionResult {
    const validation: ValidationResult = validateEnvironment(nextEnvironment);
    if (!validation.valid) {
      return fail(current, '环境数据不合法：' + validation.errors.join('；'));
    }
    if (sameEnvironment(current.environment, nextEnvironment)) {
      return {
        snapshot: current, ok: true, changed: false, message: '环境未变化',
        matchedRuleCount: 0, affectedDeviceCount: 0
      };
    }
    const environment: EnvironmentState = copyEnvironment(nextEnvironment);
    const run: InternalRun = runPlan(current, environment, current.devices, current.rules, current.logs, trigger, now);
    return resultFromRun(run, '', true);
  }

  /** 不改变环境，只按当前环境重新评估一次 */
  static evaluate(current: AppSnapshot, trigger: string, now: number = Date.now()): ActionResult {
    const environment: EnvironmentState = copyEnvironment(current.environment);
    const run: InternalRun = runPlan(current, environment, current.devices, current.rules, current.logs, trigger, now);
    return resultFromRun(run, '', false);
  }

  /** 手动切换灯/风扇/空调的电源；窗帘请使用开合度 */
  static toggleDevicePower(current: AppSnapshot, deviceId: string): ActionResult {
    const index: number = findDeviceIndex(current.devices, deviceId);
    if (index < 0) {
      return fail(current, '设备不存在：' + deviceId);
    }
    const original: DeviceState = current.devices[index];
    if (original.kind === DeviceKind.CURTAIN) {
      return fail(current, '窗帘没有开关，请调节开合度');
    }
    const devices: DeviceState[] = copyDevices(current.devices);
    devices[index].power = !devices[index].power;
    const message: string = devices[index].name + (devices[index].power ? '已开启' : '已关闭');
    return {
      snapshot: {
        schemaVersion: current.schemaVersion,
        environment: current.environment,
        devices: devices,
        rules: current.rules,
        logs: current.logs
      },
      ok: true,
      changed: true,
      message: message,
      matchedRuleCount: 0,
      affectedDeviceCount: 1
    };
  }

  /** 手动调光灯的亮度、风扇档位、空调温度或窗帘开合度 */
  static setDeviceLevel(current: AppSnapshot, deviceId: string, value: number): ActionResult {
    const index: number = findDeviceIndex(current.devices, deviceId);
    if (index < 0) {
      return fail(current, '设备不存在：' + deviceId);
    }
    const original: DeviceState = current.devices[index];
    const property: ActionProperty = getLevelProperty(original.kind);
    const meta: ActionPropertyMeta = findActionPropertyMeta(property);
    if (!Number.isInteger(value) || value < meta.min || value > meta.max) {
      return fail(current, meta.label + '必须为 ' + meta.min.toString() + '–' + meta.max.toString() + ' 的整数');
    }
    const devices: DeviceState[] = copyDevices(current.devices);
    const target: DeviceState = devices[index];
    const oldPower: boolean = target.power;
    const oldLevel: number = target.level;
    applyProperty(target, property, value);
    if (oldPower === target.power && oldLevel === target.level) {
      return {
        snapshot: current, ok: true, changed: false,
        message: target.name + '的' + meta.label + '未变化',
        matchedRuleCount: 0, affectedDeviceCount: 0
      };
    }
    return {
      snapshot: {
        schemaVersion: current.schemaVersion,
        environment: current.environment,
        devices: devices,
        rules: current.rules,
        logs: current.logs
      },
      ok: true,
      changed: true,
      message: target.name + ' · ' + meta.label + '已设为 ' + value.toString() + meta.unit,
      matchedRuleCount: 0,
      affectedDeviceCount: 1
    };
  }

  /** 启停规则。启用时会立即按当前环境评估一次；停用不会撤销已下发的动作。 */
  static toggleRule(current: AppSnapshot, ruleId: string, enabled: boolean, now: number = Date.now()): ActionResult {
    const index: number = findRuleIndex(current.rules, ruleId);
    if (index < 0) {
      return fail(current, '规则不存在：' + ruleId);
    }
    const original: AutomationRule = current.rules[index];
    if (original.enabled === enabled) {
      return {
        snapshot: current, ok: true, changed: false, message: '规则状态未变化',
        matchedRuleCount: 0, affectedDeviceCount: 0
      };
    }
    const changedRule: AutomationRule = {
      id: original.id,
      name: original.name,
      enabled: enabled,
      matchMode: original.matchMode,
      priority: original.priority,
      conditions: original.conditions,
      actions: original.actions,
      createdAt: original.createdAt,
      updatedAt: now
    };
    const rules: AutomationRule[] = [];
    for (let i = 0; i < current.rules.length; i++) {
      rules.push(i === index ? changedRule : current.rules[i]);
    }
    const next: AppSnapshot = {
      schemaVersion: current.schemaVersion,
      environment: current.environment,
      devices: current.devices,
      rules: rules,
      logs: current.logs
    };
    if (!enabled) {
      return {
        snapshot: next, ok: true, changed: true, message: '已停用规则「' + original.name + '」',
        matchedRuleCount: 0, affectedDeviceCount: 0
      };
    }
    const evaluation: ActionResult = SceneService.evaluate(next, '启用规则 · ' + original.name, now);
    if (!evaluation.changed) {
      return {
        snapshot: next, ok: true, changed: true,
        message: '已启用规则「' + original.name + '」；当前环境暂未命中',
        matchedRuleCount: 0, affectedDeviceCount: 0
      };
    }
    return {
      snapshot: evaluation.snapshot,
      ok: true,
      changed: true,
      message: '已启用规则「' + original.name + '」；' + evaluation.message,
      matchedRuleCount: evaluation.matchedRuleCount,
      affectedDeviceCount: evaluation.affectedDeviceCount
    };
  }

  /** 新建或修改规则；保存启用规则后立即评估一次 */
  static saveRule(current: AppSnapshot, draft: AutomationRule, now: number = Date.now()): ActionResult {
    const validation: ValidationResult = validateRule(draft, current.devices);
    if (!validation.valid) {
      return fail(current, '规则校验失败：' + validation.errors.join('；'));
    }
    const trimmedName: string = draft.name.trim();
    for (let i = 0; i < current.rules.length; i++) {
      if (current.rules[i].id !== draft.id && current.rules[i].name === trimmedName) {
        return fail(current, '规则名称已存在：' + trimmedName);
      }
    }
    const existingIndex: number = draft.id.length > 0 ? findRuleIndex(current.rules, draft.id) : -1;
    if (existingIndex < 0 && current.rules.length >= MAX_RULES) {
      return fail(current, '规则数量已达上限 ' + MAX_RULES.toString() + ' 条');
    }
    const id: string = draft.id.length > 0 ? draft.id : uniqueRuleId(current.rules, now);
    const conditions: RuleCondition[] = [];
    for (let c = 0; c < draft.conditions.length; c++) {
      conditions.push(copyCondition(draft.conditions[c]));
    }
    const actions: RuleAction[] = [];
    for (let a = 0; a < draft.actions.length; a++) {
      actions.push(copyAction(draft.actions[a]));
    }
    const createdAt: number = existingIndex >= 0 ? current.rules[existingIndex].createdAt : now;
    const normalized: AutomationRule = {
      id: id,
      name: trimmedName,
      enabled: draft.enabled,
      matchMode: draft.matchMode,
      priority: draft.priority,
      conditions: conditions,
      actions: actions,
      createdAt: createdAt,
      updatedAt: now
    };
    const rules: AutomationRule[] = [];
    if (existingIndex >= 0) {
      for (let i = 0; i < current.rules.length; i++) {
        rules.push(i === existingIndex ? normalized : current.rules[i]);
      }
    } else {
      for (let i = 0; i < current.rules.length; i++) {
        rules.push(current.rules[i]);
      }
      rules.push(normalized);
    }
    const next: AppSnapshot = {
      schemaVersion: current.schemaVersion,
      environment: current.environment,
      devices: current.devices,
      rules: rules,
      logs: current.logs
    };
    if (!normalized.enabled) {
      return {
        snapshot: next, ok: true, changed: true, message: '规则「' + normalized.name + '」已保存（未启用）',
        matchedRuleCount: 0, affectedDeviceCount: 0
      };
    }
    const evaluation: ActionResult = SceneService.evaluate(next, '保存规则 · ' + normalized.name, now);
    if (!evaluation.changed) {
      return {
        snapshot: next, ok: true, changed: true,
        message: '规则「' + normalized.name + '」已保存；当前环境暂未命中',
        matchedRuleCount: 0, affectedDeviceCount: 0
      };
    }
    return {
      snapshot: evaluation.snapshot,
      ok: true,
      changed: true,
      message: '规则「' + normalized.name + '」已保存并执行；' + evaluation.message,
      matchedRuleCount: evaluation.matchedRuleCount,
      affectedDeviceCount: evaluation.affectedDeviceCount
    };
  }

  static deleteRule(current: AppSnapshot, ruleId: string): ActionResult {
    const index: number = findRuleIndex(current.rules, ruleId);
    if (index < 0) {
      return fail(current, '规则不存在：' + ruleId);
    }
    const removedName: string = current.rules[index].name;
    const rules: AutomationRule[] = [];
    for (let i = 0; i < current.rules.length; i++) {
      if (i !== index) {
        rules.push(current.rules[i]);
      }
    }
    return {
      snapshot: {
        schemaVersion: current.schemaVersion,
        environment: current.environment,
        devices: current.devices,
        rules: rules,
        logs: current.logs
      },
      ok: true,
      changed: true,
      message: '已删除规则「' + removedName + '」',
      matchedRuleCount: 0,
      affectedDeviceCount: 0
    };
  }

  static clearLogs(current: AppSnapshot): ActionResult {
    if (current.logs.length === 0) {
      return {
        snapshot: current, ok: true, changed: false, message: '暂无执行记录',
        matchedRuleCount: 0, affectedDeviceCount: 0
      };
    }
    return {
      snapshot: {
        schemaVersion: current.schemaVersion,
        environment: current.environment,
        devices: current.devices,
        rules: current.rules,
        logs: []
      },
      ok: true,
      changed: true,
      message: '执行记录已清空',
      matchedRuleCount: 0,
      affectedDeviceCount: 0
    };
  }

  static resetAll(now: number = Date.now()): ActionResult {
    return {
      snapshot: createSeedSnapshot(now),
      ok: true,
      changed: true,
      message: '已恢复初始沙盘',
      matchedRuleCount: 0,
      affectedDeviceCount: 0
    };
  }
}
