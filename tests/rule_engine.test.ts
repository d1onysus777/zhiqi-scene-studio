import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  ActionProperty,
  CompareOp,
  FieldKey,
  MatchMode
} from '../entry/src/main/ets/domain/Models';
import {
  RuleEngine,
  compareValues,
  evaluateCondition,
  getFieldValue
} from '../entry/src/main/ets/domain/RuleEngine';
import {
  DEVICE_LIVING_AC,
  DEVICE_LIVING_LIGHT,
  DEVICE_STUDY_LIGHT,
  RULE_COOL_DOWN,
  RULE_MUGGY
} from '../entry/src/main/ets/domain/SeedData';
import { act, cond, env, fresh, rule } from './helpers';

test('比较运算：6 种运算符在阈值相等时的结果符合定义', () => {
  assert.equal(compareValues(30, CompareOp.GT, 30), false);
  assert.equal(compareValues(30, CompareOp.GTE, 30), true);
  assert.equal(compareValues(30, CompareOp.LT, 30), false);
  assert.equal(compareValues(30, CompareOp.LTE, 30), true);
  assert.equal(compareValues(30, CompareOp.EQ, 30), true);
  assert.equal(compareValues(30, CompareOp.NEQ, 30), false);
  assert.equal(compareValues(31, CompareOp.GT, 30), true);
  assert.equal(compareValues(29, CompareOp.LT, 30), true);
});

test('环境取值：有人映射为 1，无人映射为 0', () => {
  assert.equal(getFieldValue(env(26, 55, 520, 15, true), FieldKey.OCCUPIED), 1);
  assert.equal(getFieldValue(env(26, 55, 520, 15, false), FieldKey.OCCUPIED), 0);
  assert.equal(evaluateCondition(env(26, 55, 520, 15, false), cond('c', FieldKey.OCCUPIED, CompareOp.EQ, 0)), true);
});

test('ALL：所有条件都成立才命中', () => {
  const r = rule('r_all', '全部满足', 10, true, MatchMode.ALL, [
    cond('c1', FieldKey.TEMPERATURE, CompareOp.GT, 30),
    cond('c2', FieldKey.HUMIDITY, CompareOp.GT, 70)
  ], [act('a1', DEVICE_LIVING_LIGHT, ActionProperty.POWER, 1)]);
  assert.equal(RuleEngine.ruleMatches(r, env(31, 75, 500, 12, true)), true);
  assert.equal(RuleEngine.ruleMatches(r, env(31, 65, 500, 12, true)), false);
  assert.equal(RuleEngine.ruleMatches(r, env(29, 75, 500, 12, true)), false);
});

test('ANY：任一条件成立即命中；全部不成立才失败', () => {
  const r = rule('r_any', '任一满足', 10, true, MatchMode.ANY, [
    cond('c1', FieldKey.TEMPERATURE, CompareOp.GT, 30),
    cond('c2', FieldKey.HUMIDITY, CompareOp.GT, 70)
  ], [act('a1', DEVICE_LIVING_LIGHT, ActionProperty.POWER, 1)]);
  assert.equal(RuleEngine.ruleMatches(r, env(35, 50, 500, 12, true)), true);
  assert.equal(RuleEngine.ruleMatches(r, env(25, 80, 500, 12, true)), true);
  assert.equal(RuleEngine.ruleMatches(r, env(25, 50, 500, 12, true)), false);
});

test('停用规则永不命中；空条件规则也不命中', () => {
  const disabled = rule('r_off', '停用', 10, false, MatchMode.ALL, [
    cond('c1', FieldKey.TEMPERATURE, CompareOp.GT, 30)
  ], [act('a1', DEVICE_LIVING_LIGHT, ActionProperty.POWER, 1)]);
  assert.equal(RuleEngine.ruleMatches(disabled, env(35, 50, 500, 12, true)), false);
  const empty = rule('r_empty', '空条件', 10, true, MatchMode.ALL, [], [
    act('a1', DEVICE_LIVING_LIGHT, ActionProperty.POWER, 1)
  ]);
  assert.equal(RuleEngine.ruleMatches(empty, env(35, 50, 500, 12, true)), false);
});

test('优先级仲裁：酷暑降温 P80 占用风扇，梅雨通风 P40 对风扇的动作被跳过', () => {
  const s = fresh();
  const plan = RuleEngine.plan(env(34, 82, 900, 14, true), s.rules, s.devices);
  assert.deepEqual(plan.matchedRuleIds, [RULE_COOL_DOWN, RULE_MUGGY]);
  assert.equal(plan.plannedActions.length, 3);
  assert.equal(plan.skippedActions.length, 1);
  assert.equal(plan.skippedActions[0].ruleId, RULE_MUGGY);
  assert.equal(plan.skippedActions[0].blockedByRuleId, RULE_COOL_DOWN);
  assert.equal(plan.skippedActions[0].property, ActionProperty.FAN_SPEED);
  assert.equal(plan.skippedActions[0].value, 3);
  const coolAcPower = plan.plannedActions.filter((a) => a.deviceId === DEVICE_LIVING_AC);
  assert.equal(coolAcPower.length, 2);
  assert.deepEqual(coolAcPower.map((a) => a.property), [ActionProperty.POWER, ActionProperty.AC_TARGET]);
});

test('同优先级：rules 数组中靠前的规则优先；后一条规则仍可控制其他未被占用的设备', () => {
  const devices = fresh().devices;
  const first = rule('r_first', '靠前', 50, true, MatchMode.ALL, [
    cond('c1', FieldKey.OCCUPIED, CompareOp.EQ, 1)
  ], [act('a1', DEVICE_LIVING_LIGHT, ActionProperty.BRIGHTNESS, 30)]);
  const second = rule('r_second', '靠后', 50, true, MatchMode.ALL, [
    cond('c2', FieldKey.OCCUPIED, CompareOp.EQ, 1)
  ], [
    act('a2', DEVICE_LIVING_LIGHT, ActionProperty.BRIGHTNESS, 90),
    act('a3', DEVICE_STUDY_LIGHT, ActionProperty.BRIGHTNESS, 50)
  ]);
  const plan = RuleEngine.plan(env(26, 55, 520, 15, true), [first, second], devices);
  assert.deepEqual(plan.matchedRuleIds, ['r_first', 'r_second']);
  assert.equal(plan.plannedActions.length, 2);
  assert.equal(plan.skippedActions.length, 1);
  const living = plan.plannedActions.filter((a) => a.deviceId === DEVICE_LIVING_LIGHT);
  assert.equal(living.length, 1);
  assert.equal(living[0].ruleId, 'r_first');
  assert.equal(living[0].value, 30);
  const study = plan.plannedActions.filter((a) => a.deviceId === DEVICE_STUDY_LIGHT);
  assert.equal(study.length, 1);
  assert.equal(study[0].ruleId, 'r_second');
  assert.equal(plan.skippedActions[0].blockedByRuleId, 'r_first');
});

test('停用的高优先级规则不会占用设备', () => {
  const devices = fresh().devices;
  const highOff = rule('r_high', '高但停用', 99, false, MatchMode.ALL, [
    cond('c1', FieldKey.OCCUPIED, CompareOp.EQ, 1)
  ], [act('a1', DEVICE_LIVING_LIGHT, ActionProperty.POWER, 0)]);
  const lowOn = rule('r_low', '低但启用', 10, true, MatchMode.ALL, [
    cond('c2', FieldKey.OCCUPIED, CompareOp.EQ, 1)
  ], [act('a2', DEVICE_LIVING_LIGHT, ActionProperty.BRIGHTNESS, 60)]);
  const plan = RuleEngine.plan(env(26, 55, 520, 15, true), [highOff, lowOn], devices);
  assert.deepEqual(plan.matchedRuleIds, ['r_low']);
  assert.equal(plan.skippedActions.length, 0);
  assert.equal(plan.plannedActions.length, 1);
  assert.equal(plan.plannedActions[0].ruleId, 'r_low');
  assert.equal(plan.plannedActions[0].value, 60);
});

test('多规则仲裁回归：混合优先级按序排列，同优先级保持原始下标，停用规则不占位', () => {
  const devices = fresh().devices;
  const screen = fresh().devices[0].id;
  const trigger = cond('c_reg', FieldKey.OCCUPIED, CompareOp.EQ, 1);
  const offHighest = rule('r_off_highest', '停用最高', 99, false, MatchMode.ALL, [trigger],
    [act('a_off', screen, ActionProperty.BRIGHTNESS, 10)]);
  const lowA = rule('r_low_a', '低 A', 50, true, MatchMode.ALL, [trigger],
    [act('a_low_a', screen, ActionProperty.BRIGHTNESS, 30)]);
  const highA = rule('r_high_a', '高 A', 80, true, MatchMode.ALL, [trigger], [
    act('a_high_a_power', screen, ActionProperty.POWER, 1),
    act('a_high_a_brightness', screen, ActionProperty.BRIGHTNESS, 80)
  ]);
  const lowB = rule('r_low_b', '低 B', 50, true, MatchMode.ALL, [trigger],
    [act('a_low_b', screen, ActionProperty.BRIGHTNESS, 60)]);
  const highB = rule('r_high_b', '高 B', 80, true, MatchMode.ALL, [trigger],
    [act('a_high_b', screen, ActionProperty.POWER, 0)]);

  const plan = RuleEngine.plan(env(26, 55, 520, 15, true),
    [offHighest, lowA, highA, lowB, highB], devices);
  assert.deepEqual(plan.matchedRuleIds, ['r_high_a', 'r_high_b', 'r_low_a', 'r_low_b']);
  // 高 A 先占用设备；同规则对同一设备的多个动作均生效。
  assert.deepEqual(plan.plannedActions.map((action) => action.value), [1, 80]);
  assert.deepEqual(plan.skippedActions.map((action) => action.ruleId),
    ['r_high_b', 'r_low_a', 'r_low_b']);
  for (const skipped of plan.skippedActions) {
    assert.equal(skipped.blockedByRuleId, 'r_high_a');
  }
});
