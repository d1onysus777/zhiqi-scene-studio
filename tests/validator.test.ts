import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  ActionProperty,
  AutomationRule,
  CompareOp,
  DeviceKind,
  FieldKey,
  MatchMode
} from '../entry/src/main/ets/domain/Models';
import {
  validateDeviceState,
  validateEnvironment,
  validateRule,
  validateSnapshot
} from '../entry/src/main/ets/domain/RuleEngine';
import {
  DEVICE_BEDROOM_CURTAIN,
  DEVICE_LIVING_AC,
  DEVICE_LIVING_LIGHT,
  DEVICE_STUDY_LIGHT
} from '../entry/src/main/ets/domain/SeedData';
import { act, cond, env, fresh, rule } from './helpers';

test('初始快照及其中全部种子规则均合法', () => {
  const s = fresh();
  assert.deepEqual(validateSnapshot(s), { valid: true, errors: [] });
  for (const r of s.rules) {
    assert.deepEqual(validateRule(r, s.devices), { valid: true, errors: [] }, r.name);
  }
  for (const d of s.devices) {
    assert.deepEqual(validateDeviceState(d), { valid: true, errors: [] }, d.name);
  }
});

test('环境边界：最小和最大允许值均合法', () => {
  assert.equal(validateEnvironment(env(16, 20, 0, 0, false)).valid, true);
  assert.equal(validateEnvironment(env(40, 90, 2000, 23, true)).valid, true);
});

test('环境异常：越界、非整数、错误类型均被拒绝', () => {
  assert.equal(validateEnvironment(env(15, 55, 500, 12, true)).valid, false);
  assert.equal(validateEnvironment(env(41, 55, 500, 12, true)).valid, false);
  assert.equal(validateEnvironment(env(26, 19, 500, 12, true)).valid, false);
  assert.equal(validateEnvironment(env(26, 91, 500, 12, true)).valid, false);
  assert.equal(validateEnvironment(env(26, 55, -1, 12, true)).valid, false);
  assert.equal(validateEnvironment(env(26, 55, 2001, 12, true)).valid, false);
  assert.equal(validateEnvironment(env(26, 55, 500, 24, true)).valid, false);
  assert.equal(validateEnvironment(env(26.5, 55, 500, 12, true)).valid, false);
  const wrongBool = env();
  (wrongBool as unknown as { occupied: string }).occupied = 'yes';
  assert.equal(validateEnvironment(wrongBool).valid, false);
});

test('合法规则边界：4 个条件、6 个动作、优先级 1/99 与各范围端点', () => {
  const devices = fresh().devices;
  const r: AutomationRule = rule('r_bound', '边界合法', 99, true, MatchMode.ALL, [
    cond('c1', FieldKey.TEMPERATURE, CompareOp.GTE, 16),
    cond('c2', FieldKey.HUMIDITY, CompareOp.LTE, 90),
    cond('c3', FieldKey.ILLUMINANCE, CompareOp.EQ, 2000),
    cond('c4', FieldKey.HOUR, CompareOp.NEQ, 23)
  ], [
    act('a1', DEVICE_LIVING_LIGHT, ActionProperty.POWER, 0),
    act('a2', DEVICE_LIVING_LIGHT, ActionProperty.BRIGHTNESS, 10),
    act('a3', DEVICE_BEDROOM_CURTAIN, ActionProperty.CURTAIN_POSITION, 100),
    act('a4', 'dev_bedroom_fan', ActionProperty.FAN_SPEED, 1),
    act('a5', DEVICE_LIVING_AC, ActionProperty.AC_TARGET, 16),
    act('a6', DEVICE_STUDY_LIGHT, ActionProperty.BRIGHTNESS, 100)
  ]);
  assert.deepEqual(validateRule(r, devices), { valid: true, errors: [] });
  const minPriority = rule('r_min', '最低优先级', 1, false, MatchMode.ANY, [
    cond('c9', FieldKey.OCCUPIED, CompareOp.EQ, 1)
  ], [act('a9', DEVICE_LIVING_AC, ActionProperty.AC_TARGET, 30)]);
  assert.deepEqual(validateRule(minPriority, devices), { valid: true, errors: [] });
});

test('规则名、优先级、数量与空列表校验', () => {
  const devices = fresh().devices;
  const base = (): AutomationRule => rule('r1', '正常', 10, true, MatchMode.ALL, [
    cond('c1', FieldKey.TEMPERATURE, CompareOp.GT, 30)
  ], [act('a1', DEVICE_LIVING_LIGHT, ActionProperty.BRIGHTNESS, 80)]);
  const emptyName = base();
  emptyName.name = '   ';
  assert.equal(validateRule(emptyName, devices).valid, false);
  const longName = base();
  longName.name = '规'.repeat(25);
  assert.equal(validateRule(longName, devices).valid, false);
  for (const priority of [0, 100, 1.5]) {
    const bad = base();
    bad.priority = priority;
    assert.equal(validateRule(bad, devices).valid, false, 'priority=' + priority);
  }
  const noConditions = base();
  noConditions.conditions = [];
  assert.equal(validateRule(noConditions, devices).valid, false);
  const fiveConditions = base();
  fiveConditions.conditions = [
    cond('c1', FieldKey.TEMPERATURE, CompareOp.GT, 30),
    cond('c2', FieldKey.TEMPERATURE, CompareOp.GT, 29),
    cond('c3', FieldKey.TEMPERATURE, CompareOp.GT, 28),
    cond('c4', FieldKey.TEMPERATURE, CompareOp.GT, 27),
    cond('c5', FieldKey.TEMPERATURE, CompareOp.GT, 26)
  ];
  assert.equal(validateRule(fiveConditions, devices).valid, false);
  const noActions = base();
  noActions.actions = [];
  assert.equal(validateRule(noActions, devices).valid, false);
  const sevenActions = base();
  sevenActions.actions = [];
  for (let i = 0; i < 7; i++) {
    sevenActions.actions.push(act('a' + i, i === 0 ? DEVICE_LIVING_LIGHT : DEVICE_LIVING_AC,
      i === 0 ? ActionProperty.POWER : ActionProperty.POWER, i === 0 ? 1 : 1));
  }
  assert.equal(validateRule(sevenActions, devices).valid, false);
});

test('条件字段/阈值异常被拒绝', () => {
  const devices = fresh().devices;
  const withCondition = (condition: ReturnType<typeof cond>): AutomationRule =>
    rule('r1', '测试', 10, true, MatchMode.ALL, [condition],
      [act('a1', DEVICE_LIVING_LIGHT, ActionProperty.POWER, 1)]);
  assert.equal(validateRule(withCondition(cond('c1', FieldKey.TEMPERATURE, CompareOp.GT, 41)), devices).valid, false);
  assert.equal(validateRule(withCondition(cond('c1', FieldKey.TEMPERATURE, CompareOp.GT, 15)), devices).valid, false);
  assert.equal(validateRule(withCondition(cond('c1', FieldKey.TEMPERATURE, CompareOp.GT, 30.5)), devices).valid, false);
  assert.equal(validateRule(withCondition(cond('c1', FieldKey.ILLUMINANCE, CompareOp.LT, 2001)), devices).valid, false);
  assert.equal(validateRule(withCondition(cond('c1', FieldKey.HOUR, 'ge' as CompareOp, 23)), devices).valid, false);
  assert.equal(validateRule(withCondition(cond('c1', FieldKey.OCCUPIED, CompareOp.GT, 1)), devices).valid, false);
  assert.equal(validateRule(withCondition(cond('c1', FieldKey.OCCUPIED, CompareOp.EQ, 2)), devices).valid, false);
  const badField = cond('c1', 'rain' as FieldKey, CompareOp.EQ, 1);
  assert.equal(validateRule(withCondition(badField), devices).valid, false);
});

test('动作设备引用、属性匹配、取值与重复目标校验', () => {
  const devices = fresh().devices;
  const withActions = (actions: ReturnType<typeof act>[]): AutomationRule =>
    rule('r1', '测试', 10, true, MatchMode.ALL, [cond('c1', FieldKey.OCCUPIED, CompareOp.EQ, 1)], actions);
  assert.equal(validateRule(withActions([act('a1', 'dev_missing', ActionProperty.POWER, 1)]), devices).valid, false);
  assert.equal(validateRule(withActions([act('a1', DEVICE_LIVING_LIGHT, ActionProperty.FAN_SPEED, 2)]), devices).valid, false);
  assert.equal(validateRule(withActions([act('a1', DEVICE_BEDROOM_CURTAIN, ActionProperty.POWER, 1)]), devices).valid, false);
  assert.equal(validateRule(withActions([act('a1', DEVICE_LIVING_LIGHT, ActionProperty.POWER, 2)]), devices).valid, false);
  assert.equal(validateRule(withActions([act('a1', DEVICE_LIVING_LIGHT, ActionProperty.BRIGHTNESS, 5)]), devices).valid, false);
  assert.equal(validateRule(withActions([act('a1', DEVICE_LIVING_LIGHT, ActionProperty.BRIGHTNESS, 105)]), devices).valid, false);
  assert.equal(validateRule(withActions([act('a1', 'dev_bedroom_fan', ActionProperty.FAN_SPEED, 4)]), devices).valid, false);
  assert.equal(validateRule(withActions([act('a1', DEVICE_LIVING_AC, ActionProperty.AC_TARGET, 31)]), devices).valid, false);
  assert.equal(validateRule(withActions([act('a1', DEVICE_BEDROOM_CURTAIN, ActionProperty.CURTAIN_POSITION, 101)]), devices).valid, false);
  assert.equal(validateRule(withActions([
    act('a1', DEVICE_LIVING_LIGHT, ActionProperty.BRIGHTNESS, 80),
    act('a2', DEVICE_LIVING_LIGHT, ActionProperty.BRIGHTNESS, 60)
  ]), devices).valid, false);
});

test('设备状态异常被拒绝', () => {
  const s = fresh();
  const light = s.devices[0];
  assert.equal(validateDeviceState(light).valid, true);
  const badLevel = { ...light, level: 5 };
  assert.equal(validateDeviceState(badLevel).valid, false);
  const badKind = { ...light, kind: 'toaster' as unknown as DeviceKind };
  assert.equal(validateDeviceState(badKind).valid, false);
  const badPower = { ...light, power: 'on' as unknown as boolean };
  assert.equal(validateDeviceState(badPower).valid, false);
});
