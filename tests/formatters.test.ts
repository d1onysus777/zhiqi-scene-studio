import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  ActionProperty,
  CompareOp,
  FieldKey,
  MatchMode
} from '../entry/src/main/ets/domain/Models';
import {
  deviceGlyph,
  formatAction,
  formatClock,
  formatCondition,
  formatDateTime,
  formatDeviceLevel,
  formatDeviceStatus,
  formatRuleActions,
  formatRuleConditions,
  operatorSymbol
} from '../entry/src/main/ets/domain/Formatters';
import {
  RULE_COOL_DOWN,
  RULE_HOME,
  RULE_MUGGY
} from '../entry/src/main/ets/domain/SeedData';
import { act, cond, fresh } from './helpers';

test('时间格式：小时补零、日期补零', () => {
  assert.equal(formatClock(0), '00:00');
  assert.equal(formatClock(7), '07:00');
  assert.equal(formatClock(23), '23:00');
  assert.equal(formatDateTime(new Date(2026, 11, 23, 9, 5, 7).getTime()), '12-23 09:05:07');
});

test('条件摘要：数值、布尔与比较符', () => {
  assert.equal(formatCondition(cond('c', FieldKey.TEMPERATURE, CompareOp.GT, 30)), '室内温度 > 30°C');
  assert.equal(formatCondition(cond('c', FieldKey.ILLUMINANCE, CompareOp.LT, 350)), '光照度 < 350 lux');
  assert.equal(formatCondition(cond('c', FieldKey.OCCUPIED, CompareOp.EQ, 1)), '有人在家 = 是');
  assert.equal(formatCondition(cond('c', FieldKey.OCCUPIED, CompareOp.EQ, 0)), '有人在家 = 否');
  assert.equal(formatCondition(cond('c', FieldKey.OCCUPIED, CompareOp.NEQ, 1)), '有人在家 ≠ 是');
  assert.equal(operatorSymbol(CompareOp.LTE), '≤');
});

test('种子规则摘要符合界面预期', () => {
  const s = fresh();
  const home = s.rules.find((r) => r.id === RULE_HOME)!;
  const cool = s.rules.find((r) => r.id === RULE_COOL_DOWN)!;
  const muggy = s.rules.find((r) => r.id === RULE_MUGGY)!;
  assert.equal(formatRuleConditions(home), '有人在家 = 是 且 光照度 < 350 lux');
  assert.equal(formatRuleConditions(cool), '室内温度 > 30°C');
  assert.equal(formatRuleConditions(muggy), '室内湿度 > 75% 或 室内温度 > 32°C');
  assert.equal(formatRuleActions(cool, s.devices), '客厅空调 · 开启；客厅空调 · 目标温度 24°C；卧室风扇 · 风速 2 档');
  assert.equal(formatAction(act('a', s.devices[0].id, ActionProperty.POWER, 0), s.devices), '客厅主灯 · 关闭');
});

test('设备读数与状态展示', () => {
  const s = fresh();
  assert.equal(formatDeviceLevel(s.devices[0]), '80%');
  assert.equal(formatDeviceLevel(s.devices[3]), '2 档');
  assert.equal(formatDeviceStatus(s.devices[0]), '运行中');
  assert.equal(formatDeviceStatus(s.devices[1]), '已关闭');
  assert.equal(formatDeviceStatus(s.devices[2]), '开合 40%');
  assert.equal(deviceGlyph(s.devices[3].kind), '风');
  const anyRule = { ...s.rules[0], matchMode: MatchMode.ANY };
  assert.ok(formatRuleConditions(anyRule).includes(' 或 '));
});
