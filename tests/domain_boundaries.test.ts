import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  ActionProperty,
  AppSnapshot,
  AutomationRule,
  CompareOp,
  DeviceKind,
  DeviceState,
  EnvironmentState,
  ExecutionLog,
  FieldKey,
  MAX_RULES,
  MatchMode
} from '../entry/src/main/ets/domain/Models';
import {
  RuleEngine,
  compareValues,
  conditionsMatch,
  getFieldValue,
  validateDeviceState,
  validateEnvironment,
  validateRule,
  validateSnapshot
} from '../entry/src/main/ets/domain/RuleEngine';
import {
  SnapshotCodec,
  SnapshotDecodeResult
} from '../entry/src/main/ets/domain/SnapshotCodec';
import {
  deviceAccent,
  deviceGlyph,
  deviceNameOf,
  formatAction,
  formatClock,
  formatCondition,
  formatDeviceLevel,
  formatDeviceLevelLabel,
  formatDeviceStatus,
  formatRuleActions,
  formatRuleConditions,
  operatorSymbol
} from '../entry/src/main/ets/domain/Formatters';
import { act, cond, env, fresh, rule, NOW } from './helpers';

function deviceOf(kind: DeviceKind): DeviceState {
  const found: DeviceState | undefined = fresh().devices.find((item: DeviceState): boolean => item.kind === kind);
  if (found === undefined) {
    throw new Error('设备类型缺失：' + kind);
  }
  return found;
}

test('格式化边界：时间裁剪、未知运算符与未知设备安全回退', () => {
  assert.equal(formatClock(-3), '00:00');
  assert.equal(formatClock(25.4), '23:00');
  assert.equal(operatorSymbol('ge' as CompareOp), '?');
  assert.equal(formatCondition(cond('c_hour', FieldKey.HOUR, CompareOp.GTE, 22)), '当前时刻 ≥ 22 时');
  const unknownOperator = cond('c_bad_op', FieldKey.TEMPERATURE, 'ge' as CompareOp, 30);
  assert.equal(formatCondition(unknownOperator), '室内温度 ? 30°C');
  const ghost: AutomationRule = rule('r_ghost', '未知设备', 10, false, MatchMode.ALL, [
    unknownOperator
  ], [act('a_ghost', 'dev_missing', ActionProperty.POWER, 1)]);
  assert.equal(formatRuleConditions(ghost), '室内温度 ? 30°C');
  assert.equal(formatRuleActions(ghost, fresh().devices), 'dev_missing · 开启');
  assert.equal(deviceNameOf('dev_missing', fresh().devices), 'dev_missing');
  assert.equal(formatAction(act('a_off', 'dev_missing', ActionProperty.POWER, 0), fresh().devices),
    'dev_missing · 关闭');
});

test('格式化边界：四种设备类型的读数、状态、图标与颜色', () => {
  const light: DeviceState = deviceOf(DeviceKind.LIGHT);
  const fan: DeviceState = deviceOf(DeviceKind.FAN);
  const curtain: DeviceState = deviceOf(DeviceKind.CURTAIN);
  const ac: DeviceState = deviceOf(DeviceKind.AIR_CONDITIONER);

  assert.equal(formatDeviceLevel(light), '80%');
  assert.equal(formatDeviceLevel(fan), '2 档');
  assert.equal(formatDeviceLevel({ ...curtain, level: 40 }), '40%');
  assert.equal(formatDeviceLevel(ac), '26°C');
  assert.equal(formatDeviceLevelLabel(fan), '风速 2 档');
  assert.equal(formatDeviceLevelLabel(ac), '目标温度 26°C');

  assert.equal(formatDeviceStatus({ ...fan, online: false, power: true }), '离线');
  assert.equal(formatDeviceStatus({ ...curtain, online: true, level: 0 }), '已合上');
  assert.equal(formatDeviceStatus({ ...curtain, online: true, level: 100 }), '全开');
  assert.equal(formatDeviceStatus({ ...curtain, online: true, level: 40 }), '开合 40%');
  assert.equal(formatDeviceStatus({ ...light, online: true, power: true }), '运行中');
  assert.equal(formatDeviceStatus({ ...ac, online: true, power: false }), '已关闭');

  assert.deepEqual(
    [light.kind, fan.kind, curtain.kind, ac.kind].map((kind: DeviceKind): string => deviceGlyph(kind)),
    ['灯', '风', '帘', '冷']);
  assert.deepEqual(
    [light.kind, fan.kind, curtain.kind, ac.kind].map((kind: DeviceKind): string => deviceAccent(kind)),
    ['#D9853F', '#3E948A', '#8068B3', '#4A82B8']);
});

test('求值边界：未知字段、非法比较符与非法组合方式均安全返回', () => {
  assert.equal(getFieldValue(env(), 'rain' as FieldKey), 0);
  assert.equal(compareValues(30, 'ge' as CompareOp, 30), false);
  const invalidMode: AutomationRule = rule('r_mode', '非法组合', 10, true, 'xor' as MatchMode, [
    cond('c_mode', FieldKey.TEMPERATURE, CompareOp.GT, 30)
  ], [act('a_mode', fresh().devices[0].id, ActionProperty.POWER, 1)]);
  assert.equal(conditionsMatch(invalidMode, env(35, 50, 500, 12, true)), false);
  assert.equal(RuleEngine.ruleMatches(invalidMode, env(35, 50, 500, 12, true)), false);
});

test('执行计划边界：动作引用未知设备时保留设备 id 作为显示名', () => {
  const ghost: AutomationRule = rule('r_ghost_device', '未知设备动作', 50, true, MatchMode.ALL, [
    cond('c_ghost', FieldKey.OCCUPIED, CompareOp.EQ, 1)
  ], [act('a_ghost', 'dev_missing', ActionProperty.POWER, 1)]);
  const plan = RuleEngine.plan(env(26, 55, 520, 15, true), [ghost], fresh().devices);
  assert.deepEqual(plan.matchedRuleIds, ['r_ghost_device']);
  assert.equal(plan.plannedActions.length, 1);
  assert.equal(plan.plannedActions[0].deviceName, 'dev_missing');
});

test('校验入口边界：null、undefined 与非对象返回明确错误而不是抛出', () => {
  for (const invalid of [null, undefined, 5, 'bad']) {
    assert.deepEqual(validateEnvironment(invalid as unknown as EnvironmentState),
      { valid: false, errors: ['环境数据缺失'] });
    assert.deepEqual(validateDeviceState(invalid as unknown as DeviceState),
      { valid: false, errors: ['设备数据缺失'] });
    assert.deepEqual(validateRule(invalid as unknown as AutomationRule, fresh().devices),
      { valid: false, errors: ['规则数据缺失'] });
    assert.deepEqual(validateSnapshot(invalid as unknown as AppSnapshot),
      { valid: false, errors: ['快照数据缺失'] });
  }
});

test('设备边界：身份字段、类型、布尔值与档位类型任一缺失或非法都被拒绝', () => {
  const base: DeviceState = fresh().devices[0];
  const badDevices: DeviceState[] = [
    { ...base, id: '' },
    { ...base, id: 5 as unknown as string },
    { ...base, name: '' },
    { ...base, room: '' },
    { ...base, room: 5 as unknown as string },
    { ...base, kind: 'toaster' as DeviceKind },
    { ...base, kind: 5 as unknown as DeviceKind },
    { ...base, power: 'yes' as unknown as boolean },
    { ...base, online: 'yes' as unknown as boolean },
    { ...base, level: 2.5 },
    { ...base, level: '80' as unknown as number }
  ];
  for (const bad of badDevices) {
    assert.equal(validateDeviceState(bad).valid, false);
  }
  assert.equal(validateDeviceState({ ...base, id: '', name: '', room: '', online: 'no' as unknown as boolean }).valid, false);
});

test('规则边界：缺失条目的条件/动作、非法字段与非法值均按条报错', () => {
  const devices: DeviceState[] = fresh().devices;
  const validCondition = cond('c_valid', FieldKey.TEMPERATURE, CompareOp.GT, 30);
  const validAction = act('a_valid', devices[0].id, ActionProperty.POWER, 1);
  const base: AutomationRule = rule('r_edges', '规则边界', 10, false, MatchMode.ALL,
    [validCondition], [validAction]);
  const badRules: AutomationRule[] = [
    { ...base, name: 5 as unknown as string },
    { ...base, enabled: 'yes' as unknown as boolean },
    { ...base, matchMode: 'xor' as MatchMode },
    { ...base, conditions: 'none' as unknown as AutomationRule['conditions'] },
    { ...base, conditions: [null as unknown as AutomationRule['conditions'][number]] },
    { ...base, conditions: [{ ...validCondition, id: '' }] },
    { ...base, conditions: [{ ...validCondition, value: Number.NaN }] },
    { ...base, conditions: [{ ...validCondition, value: '30' as unknown as number }] },
    { ...base, conditions: [{ ...validCondition, value: 30.5 }] },
    { ...base, actions: 'none' as unknown as AutomationRule['actions'] },
    { ...base, actions: [null as unknown as AutomationRule['actions'][number]] },
    { ...base, actions: [{ ...validAction, id: '' }] },
    { ...base, actions: [{ ...validAction, property: 'spin' as ActionProperty }] },
    { ...base, actions: [{ ...validAction, value: 1.5 }] },
    { ...base, actions: [{ ...validAction, value: '1' as unknown as number }] }
  ];
  for (const bad of badRules) {
    assert.equal(validateRule(bad, devices).valid, false);
  }
  assert.equal(validateRule(base, []).valid, false);
  assert.equal(validateRule(base, null as unknown as DeviceState[]).valid, false);
});

test('快照边界：设备重复、规则缺失 id、规则超上限、列表缺失均被拒绝', () => {
  const good: AppSnapshot = fresh();
  assert.equal(validateSnapshot(good).valid, true);

  const duplicateDevice: AppSnapshot = {
    ...good,
    devices: [good.devices[0], { ...good.devices[0] }]
  };
  assert.equal(validateSnapshot(duplicateDevice).valid, false);

  const tooManyRules: AppSnapshot = {
    ...good,
    rules: Array.from({ length: MAX_RULES + 1 }, (_unused: unknown, index: number): AutomationRule => ({
      ...good.rules[0], id: 'rule_' + index, name: '规则' + index
    }))
  };
  const tooManyResult = validateSnapshot(tooManyRules);
  assert.equal(tooManyResult.valid, false);
  assert.ok(tooManyResult.errors.some((message: string): boolean => message.includes('规则数量超过上限')));

  const ruleWithoutId: AppSnapshot = { ...good, rules: [{ ...good.rules[0], id: '' }] };
  assert.equal(validateSnapshot(ruleWithoutId).valid, false);
  const nullRule: AppSnapshot = {
    ...good, rules: [null as unknown as AutomationRule]
  };
  assert.equal(validateSnapshot(nullRule).valid, false);

  const missingRules = { ...good } as unknown as Record<string, unknown>;
  delete missingRules['rules'];
  assert.equal(validateSnapshot(missingRules as unknown as AppSnapshot).valid, false);
  const missingLogs = { ...good } as unknown as Record<string, unknown>;
  delete missingLogs['logs'];
  assert.equal(validateSnapshot(missingLogs as unknown as AppSnapshot).valid, false);
  assert.equal(validateSnapshot({ ...good, devices: [] }).valid, false);
  assert.equal(validateSnapshot({ ...good, devices: null as unknown as DeviceState[] }).valid, false);
});

function validLog(): ExecutionLog {
  return {
    id: 'log_boundary',
    timestamp: NOW,
    trigger: '边界测试',
    matchedRuleIds: ['rule_boundary'],
    matchedRuleNames: ['边界规则'],
    actionLogs: [],
    skippedCount: 0
  };
}

function decodeLog(log: unknown): SnapshotDecodeResult {
  const snapshot: AppSnapshot = fresh();
  snapshot.logs = [log as ExecutionLog];
  return SnapshotCodec.decode(JSON.stringify(snapshot), fresh());
}

test('存档边界：根节点类型与三类列表/环境对象缺失均安全回退', () => {
  for (const raw of ['5', '"text"', 'true']) {
    const result = SnapshotCodec.decode(raw, fresh());
    assert.equal(result.status, 'recovered');
    assert.ok(result.message.includes('根节点不是对象'));
  }
  for (const key of ['devices', 'rules', 'logs']) {
    const damaged = { ...fresh() } as unknown as Record<string, unknown>;
    delete damaged[key];
    const result = SnapshotCodec.decode(JSON.stringify(damaged), fresh());
    assert.equal(result.status, 'recovered', key);
    assert.ok(result.message.includes('缺少设备、规则或日志列表'), key);
  }
  for (const environment of [null, 5, 'x', []]) {
    const damaged = { ...fresh(), environment: environment };
    const result = SnapshotCodec.decode(JSON.stringify(damaged), fresh());
    assert.equal(result.status, 'recovered');
  }
});

test('存档边界：设备条目为 null 时校验异常被兜底为恢复演示数据', () => {
  const damaged = { ...fresh(), devices: [null] };
  const result = SnapshotCodec.decode(JSON.stringify(damaged), fresh());
  assert.equal(result.status, 'recovered');
  assert.ok(result.message.includes('数据结构异常'));
});

test('存档边界：执行日志的 id、时间、触发源、数组与长度损坏均被拒绝', () => {
  const invalidLogs: Array<Record<string, unknown>> = [
    { ...validLog(), id: '' },
    { ...validLog(), id: 5 },
    { ...validLog(), timestamp: 'now' },
    { ...validLog(), trigger: 5 },
    { ...validLog(), matchedRuleIds: 'not-array' },
    { ...validLog(), matchedRuleNames: 'not-array' },
    { ...validLog(), actionLogs: 'not-array' },
    { ...validLog(), matchedRuleNames: [] },
    { ...validLog(), matchedRuleIds: [1] },
    { ...validLog(), matchedRuleNames: [1] },
    { ...validLog(), skippedCount: -1 },
    { ...validLog(), skippedCount: 1.5 },
    { ...validLog(), skippedCount: '0' }
  ];
  for (const bad of invalidLogs) {
    const result = decodeLog(bad);
    assert.equal(result.status, 'recovered', JSON.stringify(bad));
    assert.ok(result.message.includes('执行日志损坏'));
  }
  for (const bad of [null, 7, 'bad', []]) {
    const result = decodeLog(bad);
    assert.equal(result.status, 'recovered');
    assert.ok(result.message.includes('执行日志损坏'));
  }
  const overflow: AppSnapshot = fresh();
  overflow.logs = [validLog()];
  const raw = JSON.stringify(overflow).replace('"timestamp":' + NOW.toString(), '"timestamp":1e999');
  const overflowResult = SnapshotCodec.decode(raw, fresh());
  assert.equal(overflowResult.status, 'recovered');
  assert.ok(overflowResult.message.includes('执行日志损坏'));
});

test('存档边界：执行日志子结构缺失、属性非法、跳过数为负时被拒绝，合法子结构正常恢复', () => {
  const goodAction = {
    deviceId: 'dev_boundary',
    deviceName: '边界设备',
    property: ActionProperty.POWER,
    text: '边界设备 · 开启'
  };
  const invalidActions: unknown[] = [
    null,
    5,
    { ...goodAction, deviceId: 5 },
    { ...goodAction, deviceName: 5 },
    { ...goodAction, property: 'spin' },
    { ...goodAction, property: 5 },
    { ...goodAction, text: 5 },
    { ...goodAction, text: undefined }
  ];
  for (const action of invalidActions) {
    const result = decodeLog({ ...validLog(), actionLogs: [action] });
    assert.equal(result.status, 'recovered');
    assert.ok(result.message.includes('执行日志损坏'));
  }
  const valid: AppSnapshot = fresh();
  valid.logs = [{
    ...validLog(),
    actionLogs: [goodAction],
    matchedRuleIds: ['rule_boundary'],
    matchedRuleNames: ['边界规则']
  }];
  const decoded = SnapshotCodec.decode(JSON.stringify(valid), fresh());
  assert.equal(decoded.status, 'loaded');
  assert.equal(decoded.snapshot.logs[0].actionLogs.length, 1);
});
