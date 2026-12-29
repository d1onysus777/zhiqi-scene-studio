import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  ActionProperty,
  AutomationRule,
  CompareOp,
  FieldKey,
  MAX_LOG_COUNT,
  MatchMode
} from '../entry/src/main/ets/domain/Models';
import { RuleEngine } from '../entry/src/main/ets/domain/RuleEngine';
import { SceneService } from '../entry/src/main/ets/domain/SceneService';
import {
  DEVICE_BEDROOM_CURTAIN,
  DEVICE_BEDROOM_FAN,
  DEVICE_LIVING_AC,
  DEVICE_LIVING_LIGHT,
  DEVICE_STUDY_LIGHT,
  ENV_PRESETS,
  RULE_AWAY,
  RULE_COOL_DOWN,
  RULE_HOME,
  RULE_MUGGY,
  RULE_READING,
  RULE_SLEEP
} from '../entry/src/main/ets/domain/SeedData';
import { NOW, act, cond, deviceById, env, fresh, rule } from './helpers';

function preset(id: string): typeof ENV_PRESETS[number] {
  const found = ENV_PRESETS.find((p) => p.id === id);
  if (!found) {
    throw new Error('preset not found: ' + id);
  }
  return found;
}

test('环境更新会立即评估规则：清早触发归家迎宾，开灯并拉开窗帘', () => {
  const original = fresh();
  const r = SceneService.updateEnvironment(original, preset('preset_morning').environment, '预设 · 清早', NOW + 1);
  assert.equal(r.ok, true);
  assert.equal(r.changed, true);
  assert.equal(r.matchedRuleCount, 1);
  assert.equal(r.affectedDeviceCount, 2);
  assert.equal(r.message, '已执行 1 条规则，更新 2 台设备');
  assert.equal(deviceById(r.snapshot, DEVICE_LIVING_LIGHT).power, true);
  assert.equal(deviceById(r.snapshot, DEVICE_LIVING_LIGHT).level, 80);
  assert.equal(deviceById(r.snapshot, DEVICE_BEDROOM_CURTAIN).level, 100);
  assert.equal(deviceById(r.snapshot, DEVICE_LIVING_AC).power, false);
  assert.equal(r.snapshot.logs.length, 1);
  assert.equal(r.snapshot.logs[0].trigger, '预设 · 清早');
  assert.deepEqual(r.snapshot.logs[0].matchedRuleNames, ['归家迎宾']);
  assert.equal(r.snapshot.logs[0].actionLogs.length, 2);
  assert.equal(r.snapshot.logs[0].skippedCount, 0);
  // 不可变更新
  assert.equal(original.logs.length, 0);
  assert.equal(original.environment.temperature, 26);
  assert.equal(deviceById(original, DEVICE_BEDROOM_CURTAIN).level, 40);
});

test('酷暑午后：高优先级酷暑降温占用设备，低优先级梅雨通风的冗余动作被跳过', () => {
  const r = SceneService.updateEnvironment(fresh(), preset('preset_hot_afternoon').environment, '预设 · 酷暑', NOW + 2);
  assert.equal(r.ok, true);
  assert.equal(r.matchedRuleCount, 2);
  assert.equal(r.affectedDeviceCount, 2); // 客厅空调（3 个动作中的 2 个）与卧室风扇
  assert.equal(r.message, '已执行 2 条规则，更新 2 台设备，因优先级跳过 1 项动作');
  const ac = deviceById(r.snapshot, DEVICE_LIVING_AC);
  assert.equal(ac.power, true);
  assert.equal(ac.level, 24);
  const fan = deviceById(r.snapshot, DEVICE_BEDROOM_FAN);
  assert.equal(fan.power, true);
  assert.equal(fan.level, 2); // 风扇档位取高优先级规则的 2，而不是低优先级的 3
  assert.deepEqual(r.snapshot.logs[0].matchedRuleNames, ['酷暑降温', '梅雨通风']);
  assert.equal(r.snapshot.logs[0].actionLogs.length, 3);
  assert.equal(r.snapshot.logs[0].skippedCount, 1);
});

test('梅雨闷热：ANY 条件命中，风扇自动开机并设为 3 档', () => {
  const r = SceneService.updateEnvironment(fresh(), preset('preset_muggy').environment, '预设 · 梅雨', NOW + 3);
  assert.equal(r.matchedRuleCount, 1);
  assert.equal(r.affectedDeviceCount, 1);
  const fan = deviceById(r.snapshot, DEVICE_BEDROOM_FAN);
  assert.equal(fan.power, true);
  assert.equal(fan.level, 3);
  assert.deepEqual(r.snapshot.logs[0].matchedRuleIds, [RULE_MUGGY]);
});

test('白天阅读：迎宾规则和阅读补光规则同时命中，书房台灯自动开启并设为 60%', () => {
  const r = SceneService.updateEnvironment(fresh(), preset('preset_reading').environment, '预设 · 阅读', NOW + 4);
  assert.equal(r.matchedRuleCount, 2);
  assert.equal(r.affectedDeviceCount, 3);
  assert.deepEqual(r.snapshot.logs[0].matchedRuleIds, [RULE_HOME, RULE_READING]);
  const study = deviceById(r.snapshot, DEVICE_STUDY_LIGHT);
  assert.equal(study.power, true);
  assert.equal(study.level, 60);
});

test('深夜安睡：P70 的关机/合帘覆盖 P50 的开灯/开帘，并为风扇设定 1 档', () => {
  const r = SceneService.updateEnvironment(fresh(), preset('preset_sleep').environment, '预设 · 深夜', NOW + 5);
  assert.equal(r.matchedRuleCount, 2);
  assert.equal(r.affectedDeviceCount, 3);
  assert.equal(r.message, '已执行 2 条规则，更新 3 台设备，因优先级跳过 2 项动作');
  assert.deepEqual(r.snapshot.logs[0].matchedRuleIds, [RULE_SLEEP, RULE_HOME]);
  assert.equal(r.snapshot.logs[0].skippedCount, 2);
  assert.equal(deviceById(r.snapshot, DEVICE_LIVING_LIGHT).power, false);
  assert.equal(deviceById(r.snapshot, DEVICE_BEDROOM_CURTAIN).level, 0);
  assert.equal(deviceById(r.snapshot, DEVICE_BEDROOM_CURTAIN).power, false);
  const fan = deviceById(r.snapshot, DEVICE_BEDROOM_FAN);
  assert.equal(fan.power, true);
  assert.equal(fan.level, 1);
  assert.equal(deviceById(r.snapshot, DEVICE_STUDY_LIGHT).power, false);
});

test('离家无人：最高优先级 P90 关闭照明、空调、风扇并合上窗帘', () => {
  const r = SceneService.updateEnvironment(fresh(), preset('preset_away').environment, '预设 · 离家', NOW + 6);
  assert.equal(r.matchedRuleCount, 1);
  assert.equal(r.affectedDeviceCount, 5);
  assert.deepEqual(r.snapshot.logs[0].matchedRuleIds, [RULE_AWAY]);
  for (const d of r.snapshot.devices) {
    assert.equal(d.power, false, d.name);
  }
  assert.equal(deviceById(r.snapshot, DEVICE_BEDROOM_CURTAIN).level, 0);
  assert.equal(deviceById(r.snapshot, DEVICE_LIVING_AC).level, 26); // 关机不会重置上次目标温度
});

test('环境已更新但无规则命中：不写日志', () => {
  const r = SceneService.updateEnvironment(fresh(), env(27, 60, 500, 12, true), '手动调节', NOW + 7);
  assert.equal(r.ok, true);
  assert.equal(r.changed, true);
  assert.equal(r.matchedRuleCount, 0);
  assert.equal(r.message, '环境已更新，暂无规则命中');
  assert.equal(r.snapshot.logs.length, 0);
  assert.equal(r.snapshot.environment.temperature, 27);
});

test('环境数据非法或未变化：安全拒绝/不重复评估', () => {
  const s = fresh();
  const bad = SceneService.updateEnvironment(s, env(41, 55, 500, 12, true), '坏数据', NOW + 8);
  assert.equal(bad.ok, false);
  assert.equal(bad.changed, false);
  assert.equal(bad.snapshot, s);
  assert.ok(bad.message.startsWith('环境数据不合法'));
  const same = SceneService.updateEnvironment(s, env(26, 55, 520, 15, true), '未变化', NOW + 8);
  assert.equal(same.ok, true);
  assert.equal(same.changed, false);
  assert.equal(same.snapshot, s);
  assert.equal(same.message, '环境未变化');
});

test('立即评估：无命中时不产生变化；反复评估命中会追加日志并按新到旧排序', () => {
  const s = fresh();
  const none = SceneService.evaluate(s, '首次评估', NOW + 9);
  assert.equal(none.ok, true);
  assert.equal(none.changed, false);
  assert.equal(none.matchedRuleCount, 0);
  assert.equal(none.snapshot.logs.length, 0);

  const hot = SceneService.updateEnvironment(s, env(34, 60, 900, 14, true), '温度上升', NOW + 10);
  assert.equal(hot.matchedRuleCount, 2); // 酷暑降温 + 梅雨通风（温度 > 32 分支）
  const again = SceneService.evaluate(hot.snapshot, '手动立即评估', NOW + 20);
  assert.equal(again.changed, true);
  assert.equal(again.matchedRuleCount, 2);
  assert.equal(again.snapshot.logs.length, 2);
  assert.equal(again.snapshot.logs[0].trigger, '手动立即评估');
  assert.equal(again.snapshot.logs[0].timestamp, NOW + 20);
  assert.equal(again.snapshot.logs[1].trigger, '温度上升');
});

test('日志容量上限 40 条：超过后保留最新 40 条，ID 仍唯一', () => {
  let s = fresh();
  for (let i = 0; i < 45; i++) {
    const t = i % 2 === 0 ? 31 : 32; // 大于 30 触发酷暑降温，但不超过 32，不会触发梅雨通风
    const r = SceneService.updateEnvironment(s, env(t, 55, 900, 14, true), '压力测试 ' + i, NOW + 100 + i);
    assert.equal(r.ok, true);
    assert.equal(r.matchedRuleCount, 1);
    s = r.snapshot;
  }
  assert.equal(s.logs.length, MAX_LOG_COUNT);
  assert.equal(s.logs[0].trigger, '压力测试 44');
  assert.equal(s.logs[39].trigger, '压力测试 5');
  const ids = new Set(s.logs.map((l) => l.id));
  assert.equal(ids.size, 40);
});

test('手动开关：翻转设备、保持其余状态与日志；窗帘拒绝开关操作', () => {
  const s = fresh();
  const on = SceneService.toggleDevicePower(s, DEVICE_LIVING_AC);
  assert.equal(on.ok, true);
  assert.equal(on.changed, true);
  assert.equal(deviceById(on.snapshot, DEVICE_LIVING_AC).power, true);
  assert.equal(deviceById(s, DEVICE_LIVING_AC).power, false);
  assert.equal(on.snapshot.logs.length, 0);
  assert.equal(on.message, '客厅空调已开启');
  const off = SceneService.toggleDevicePower(on.snapshot, DEVICE_LIVING_AC);
  assert.equal(deviceById(off.snapshot, DEVICE_LIVING_AC).power, false);
  assert.equal(off.message, '客厅空调已关闭');
  const curtain = SceneService.toggleDevicePower(s, DEVICE_BEDROOM_CURTAIN);
  assert.equal(curtain.ok, false);
  assert.equal(curtain.snapshot, s);
  assert.ok(curtain.message.includes('窗帘没有开关'));
  assert.equal(SceneService.toggleDevicePower(s, 'missing').ok, false);
});

test('手动档位：调整亮度会自动开启灯具；非法值/不存在设备被拒绝', () => {
  const s = fresh();
  const r = SceneService.setDeviceLevel(s, DEVICE_STUDY_LIGHT, 65);
  assert.equal(r.ok, true);
  assert.equal(r.changed, true);
  const study = deviceById(r.snapshot, DEVICE_STUDY_LIGHT);
  assert.equal(study.power, true);
  assert.equal(study.level, 65);
  assert.equal(r.message, '书房台灯 · 亮度已设为 65%');
  assert.equal(deviceById(s, DEVICE_STUDY_LIGHT).power, false);
  assert.equal(r.snapshot.logs.length, 0);

  assert.equal(SceneService.setDeviceLevel(s, DEVICE_STUDY_LIGHT, 9).ok, false);
  assert.equal(SceneService.setDeviceLevel(s, DEVICE_STUDY_LIGHT, 101).ok, false);
  assert.equal(SceneService.setDeviceLevel(s, DEVICE_STUDY_LIGHT, 65.5).ok, false);
  assert.equal(SceneService.setDeviceLevel(s, 'missing', 60).ok, false);
});

test('手动档位边界：亮度 10/100、风速 1/3、窗帘 0/100、空调 16/30', () => {
  let s = fresh();
  let r = SceneService.setDeviceLevel(s, DEVICE_STUDY_LIGHT, 10);
  assert.equal(deviceById(r.snapshot, DEVICE_STUDY_LIGHT).level, 10);
  r = SceneService.setDeviceLevel(r.snapshot, DEVICE_STUDY_LIGHT, 100);
  assert.equal(deviceById(r.snapshot, DEVICE_STUDY_LIGHT).level, 100);
  r = SceneService.setDeviceLevel(r.snapshot, DEVICE_BEDROOM_FAN, 1);
  assert.equal(deviceById(r.snapshot, DEVICE_BEDROOM_FAN).power, true);
  assert.equal(deviceById(r.snapshot, DEVICE_BEDROOM_FAN).level, 1);
  r = SceneService.setDeviceLevel(r.snapshot, DEVICE_BEDROOM_FAN, 3);
  assert.equal(deviceById(r.snapshot, DEVICE_BEDROOM_FAN).level, 3);
  r = SceneService.setDeviceLevel(r.snapshot, DEVICE_BEDROOM_CURTAIN, 0);
  assert.equal(deviceById(r.snapshot, DEVICE_BEDROOM_CURTAIN).level, 0);
  assert.equal(deviceById(r.snapshot, DEVICE_BEDROOM_CURTAIN).power, false);
  r = SceneService.setDeviceLevel(r.snapshot, DEVICE_BEDROOM_CURTAIN, 100);
  assert.equal(deviceById(r.snapshot, DEVICE_BEDROOM_CURTAIN).level, 100);
  assert.equal(deviceById(r.snapshot, DEVICE_BEDROOM_CURTAIN).power, true);
  r = SceneService.setDeviceLevel(r.snapshot, DEVICE_LIVING_AC, 30);
  assert.equal(deviceById(r.snapshot, DEVICE_LIVING_AC).level, 30);
  assert.equal(deviceById(r.snapshot, DEVICE_LIVING_AC).power, true);
  r = SceneService.setDeviceLevel(r.snapshot, DEVICE_LIVING_AC, 16);
  assert.equal(deviceById(r.snapshot, DEVICE_LIVING_AC).level, 16);
  assert.equal(SceneService.setDeviceLevel(s, DEVICE_BEDROOM_FAN, 0).ok, false);
  assert.equal(SceneService.setDeviceLevel(s, DEVICE_BEDROOM_FAN, 4).ok, false);
  assert.equal(SceneService.setDeviceLevel(s, DEVICE_BEDROOM_CURTAIN, -1).ok, false);
  assert.equal(SceneService.setDeviceLevel(s, DEVICE_LIVING_AC, 15).ok, false);
  assert.equal(SceneService.setDeviceLevel(s, DEVICE_LIVING_AC, 31).ok, false);
});

test('手动档位：值未变化时返回 changed=false；关机状态调到原档位会自动开机', () => {
  const s = fresh();
  const same = SceneService.setDeviceLevel(s, DEVICE_LIVING_LIGHT, 80);
  assert.equal(same.ok, true);
  assert.equal(same.changed, false);
  assert.equal(same.snapshot, s);
  // 风扇默认关机、档位 2；设置为 2 应自动开机
  const wake = SceneService.setDeviceLevel(s, DEVICE_BEDROOM_FAN, 2);
  assert.equal(wake.ok, true);
  assert.equal(wake.changed, true);
  assert.equal(deviceById(wake.snapshot, DEVICE_BEDROOM_FAN).power, true);
  assert.equal(deviceById(wake.snapshot, DEVICE_BEDROOM_FAN).level, 2);
});

test('新建停用规则：校验、生成 ID、去除名称首尾空格，不触发执行', () => {
  const s = fresh();
  const draft = rule('', '  节能小实验  ', 10, false, MatchMode.ALL,
    [cond('c_new', FieldKey.TEMPERATURE, CompareOp.GT, 30)],
    [act('a_new', DEVICE_STUDY_LIGHT, ActionProperty.BRIGHTNESS, 50)]);
  const r = SceneService.saveRule(s, draft, NOW + 30);
  assert.equal(r.ok, true);
  assert.equal(r.changed, true);
  assert.equal(r.snapshot.rules.length, 7);
  const saved = r.snapshot.rules[6];
  assert.ok(saved.id.startsWith('rule_' + (NOW + 30)));
  assert.equal(saved.name, '节能小实验');
  assert.equal(saved.createdAt, NOW + 30);
  assert.equal(saved.updatedAt, NOW + 30);
  assert.notEqual(saved.conditions, draft.conditions);
  assert.notEqual(saved.actions, draft.actions);
  assert.equal(r.snapshot.logs.length, 0);
  assert.equal(r.message, '规则「节能小实验」已保存（未启用）');
  assert.equal(s.rules.length, 6);
});

test('保存启用规则：当前环境命中时立即执行并写日志', () => {
  const s = fresh();
  const draft = rule('', '入屋亮灯', 45, true, MatchMode.ALL,
    [cond('c_new', FieldKey.OCCUPIED, CompareOp.EQ, 1)],
    [act('a_new', DEVICE_STUDY_LIGHT, ActionProperty.BRIGHTNESS, 55)]);
  const r = SceneService.saveRule(s, draft, NOW + 31);
  assert.equal(r.ok, true);
  assert.equal(r.matchedRuleCount, 1);
  assert.equal(r.affectedDeviceCount, 1);
  assert.equal(deviceById(r.snapshot, DEVICE_STUDY_LIGHT).power, true);
  assert.equal(deviceById(r.snapshot, DEVICE_STUDY_LIGHT).level, 55);
  assert.equal(r.snapshot.logs.length, 1);
  assert.equal(r.snapshot.logs[0].trigger, '保存规则 · 入屋亮灯');
  assert.ok(r.message.includes('已保存并执行'));
});

test('保存启用规则但当前环境不命中：仍保存，不写日志', () => {
  const s = fresh();
  const draft = rule('', '只对付酷暑', 45, true, MatchMode.ALL,
    [cond('c_new', FieldKey.TEMPERATURE, CompareOp.GT, 35)],
    [act('a_new', DEVICE_LIVING_AC, ActionProperty.POWER, 1)]);
  const r = SceneService.saveRule(s, draft, NOW + 32);
  assert.equal(r.ok, true);
  assert.equal(r.changed, true);
  assert.equal(r.matchedRuleCount, 0);
  assert.equal(r.snapshot.rules.length, 7);
  assert.equal(r.snapshot.logs.length, 0);
  assert.ok(r.message.includes('当前环境暂未命中'));
});

test('编辑规则：保留 createdAt、更新 updatedAt、原位替换，不改变规则总数', () => {
  const s = fresh();
  const original = s.rules.find((x) => x.id === RULE_HOME)!;
  const draft: AutomationRule = {
    id: original.id,
    name: '归家迎宾 Pro',
    enabled: false,
    matchMode: original.matchMode,
    priority: 55,
    conditions: [cond('c_home_edit', FieldKey.OCCUPIED, CompareOp.EQ, 1)],
    actions: [act('a_home_edit', DEVICE_LIVING_LIGHT, ActionProperty.BRIGHTNESS, 90)],
    createdAt: 123, // 服务端应忽略草稿中的 createdAt，保留原值
    updatedAt: 456
  };
  const r = SceneService.saveRule(s, draft, NOW + 33);
  assert.equal(r.ok, true);
  assert.equal(r.snapshot.rules.length, s.rules.length);
  const index = s.rules.findIndex((x) => x.id === RULE_HOME);
  const saved = r.snapshot.rules[index];
  assert.equal(saved.id, RULE_HOME);
  assert.equal(saved.name, '归家迎宾 Pro');
  assert.equal(saved.enabled, false);
  assert.equal(saved.priority, 55);
  assert.equal(saved.createdAt, original.createdAt);
  assert.equal(saved.updatedAt, NOW + 33);
  assert.equal(r.snapshot.logs.length, 0);
  assert.equal(s.rules[index].name, '归家迎宾');
});

test('规则保存异常：非法规则、重名、同时间新建的 ID 冲突处理', () => {
  const s = fresh();
  const bad = rule('', '', 10, false, MatchMode.ALL,
    [cond('c', FieldKey.TEMPERATURE, CompareOp.GT, 30)],
    [act('a', DEVICE_LIVING_LIGHT, ActionProperty.POWER, 1)]);
  const r = SceneService.saveRule(s, bad, NOW + 34);
  assert.equal(r.ok, false);
  assert.equal(r.snapshot, s);
  assert.ok(r.message.startsWith('规则校验失败：'));

  const duplicateName = rule('', '归家迎宾', 10, false, MatchMode.ALL,
    [cond('c', FieldKey.TEMPERATURE, CompareOp.GT, 30)],
    [act('a', DEVICE_LIVING_LIGHT, ActionProperty.POWER, 1)]);
  const dup = SceneService.saveRule(s, duplicateName, NOW + 35);
  assert.equal(dup.ok, false);
  assert.ok(dup.message.includes('规则名称已存在'));

  const d1 = rule('', '同毫秒规则一', 10, false, MatchMode.ALL,
    [cond('c1', FieldKey.TEMPERATURE, CompareOp.GT, 30)],
    [act('a1', DEVICE_LIVING_LIGHT, ActionProperty.POWER, 1)]);
  const d2 = rule('', '同毫秒规则二', 10, false, MatchMode.ALL,
    [cond('c2', FieldKey.TEMPERATURE, CompareOp.GT, 30)],
    [act('a2', DEVICE_LIVING_LIGHT, ActionProperty.POWER, 1)]);
  const first = SceneService.saveRule(s, d1, NOW + 36);
  const second = SceneService.saveRule(first.snapshot, d2, NOW + 36);
  assert.equal(first.snapshot.rules[6].id, 'rule_' + (NOW + 36));
  assert.equal(second.snapshot.rules[7].id, 'rule_' + (NOW + 36) + '_1');
  assert.notEqual(second.snapshot.rules[7].id, second.snapshot.rules[6].id);
});

test('新建写入失败后的重试：回填已生成 id 后按编辑保存，不再报重名且规则数不增', () => {
  const s = fresh();
  const draft = rule('', '失败后重试', 20, false, MatchMode.ALL,
    [cond('c_retry', FieldKey.TEMPERATURE, CompareOp.GT, 30)],
    [act('a_retry', DEVICE_STUDY_LIGHT, ActionProperty.BRIGHTNESS, 50)]);
  // 第一次保存已同步更新运行时内存，但页面尚未记住服务生成的 id。
  const first = SceneService.saveRule(s, draft, NOW + 37);
  assert.equal(first.ok, true);
  const saved = first.snapshot.rules[first.snapshot.rules.length - 1];
  assert.equal(saved.name, '失败后重试');
  assert.equal(first.snapshot.rules.length, 7);

  // 若仍以空 id 重试，服务会把它当作第二条同名规则而拒绝。
  const duplicate = SceneService.saveRule(first.snapshot, draft, NOW + 38);
  assert.equal(duplicate.ok, false);
  assert.ok(duplicate.message.includes('规则名称已存在'));
  assert.equal(duplicate.snapshot, first.snapshot);

  // 页面回填真实 id 后，重试是原位更新同一条规则。
  const retryDraft: AutomationRule = {
    ...draft, id: saved.id, createdAt: saved.createdAt, updatedAt: NOW + 38
  };
  const retry = SceneService.saveRule(first.snapshot, retryDraft, NOW + 38);
  assert.equal(retry.ok, true);
  assert.equal(retry.snapshot.rules.length, first.snapshot.rules.length);
  assert.equal(retry.snapshot.rules[6].id, saved.id);
  assert.equal(retry.snapshot.rules[6].createdAt, saved.createdAt);
  assert.equal(retry.snapshot.rules[6].updatedAt, NOW + 38);
});

test('启停规则：停用立即生效但不撤销动作；重复设置不变化；启用命中时立即执行', () => {
  const s = fresh();
  const noop = SceneService.toggleRule(s, RULE_HOME, true, NOW + 40);
  assert.equal(noop.ok, true);
  assert.equal(noop.changed, false);
  assert.equal(noop.snapshot, s);

  const off = SceneService.toggleRule(s, RULE_COOL_DOWN, false, NOW + 41);
  assert.equal(off.ok, true);
  assert.equal(off.changed, true);
  assert.equal(off.snapshot.rules.find((x) => x.id === RULE_COOL_DOWN)!.enabled, false);
  assert.equal(off.snapshot.logs.length, 0);
  assert.equal(deviceById(off.snapshot, DEVICE_LIVING_AC).power, false);

  const hot = SceneService.updateEnvironment(off.snapshot, env(34, 62, 900, 14, true), '酷暑到来', NOW + 42);
  // 酷暑降温已停用，只剩梅雨通风（温度 > 32 分支）把风扇开到 3 档
  assert.equal(hot.matchedRuleCount, 1);
  assert.deepEqual(hot.snapshot.logs[0].matchedRuleIds, [RULE_MUGGY]);
  assert.equal(deviceById(hot.snapshot, DEVICE_BEDROOM_FAN).level, 3);
  assert.equal(deviceById(hot.snapshot, DEVICE_LIVING_AC).power, false);

  const on = SceneService.toggleRule(hot.snapshot, RULE_COOL_DOWN, true, NOW + 43);
  assert.equal(on.ok, true);
  assert.equal(on.changed, true);
  assert.equal(on.matchedRuleCount, 2);
  assert.equal(deviceById(on.snapshot, DEVICE_LIVING_AC).power, true);
  assert.equal(deviceById(on.snapshot, DEVICE_LIVING_AC).level, 24);
  assert.equal(deviceById(on.snapshot, DEVICE_BEDROOM_FAN).level, 2);
  assert.equal(on.snapshot.logs.length, 2);
  assert.equal(on.snapshot.logs[0].trigger, '启用规则 · 酷暑降温');
  assert.ok(on.message.includes('已启用规则「酷暑降温」'));
});

test('启用未命中的规则：状态改变但无日志；停用/启用不存在规则被拒绝', () => {
  let s = fresh();
  s = SceneService.toggleRule(s, RULE_READING, false, NOW + 44).snapshot;
  const enabled = SceneService.toggleRule(s, RULE_READING, true, NOW + 45);
  assert.equal(enabled.ok, true);
  assert.equal(enabled.changed, true);
  assert.equal(enabled.matchedRuleCount, 0);
  assert.equal(enabled.snapshot.logs.length, 0);
  assert.ok(enabled.message.includes('暂未命中'));
  assert.equal(enabled.snapshot.rules.find((x) => x.id === RULE_READING)!.enabled, true);
  assert.equal(SceneService.toggleRule(s, 'rule_missing', false, NOW).ok, false);
});

test('删除规则、清空日志与恢复初始沙盘', () => {
  const s = fresh();
  const morning = SceneService.updateEnvironment(s, preset('preset_morning').environment, '清早', NOW + 50).snapshot;
  const deleted = SceneService.deleteRule(morning, RULE_HOME);
  assert.equal(deleted.ok, true);
  assert.equal(deleted.snapshot.rules.length, 5);
  assert.equal(deleted.snapshot.rules.some((x) => x.id === RULE_HOME), false);
  assert.equal(deleted.snapshot.logs.length, 1); // 历史日志保留
  assert.ok(deleted.message.includes('归家迎宾'));
  assert.equal(SceneService.deleteRule(s, 'rule_missing').ok, false);

  assert.equal(SceneService.clearLogs(s).changed, false);
  const cleared = SceneService.clearLogs(morning);
  assert.equal(cleared.ok, true);
  assert.equal(cleared.changed, true);
  assert.equal(cleared.snapshot.logs.length, 0);
  assert.equal(cleared.snapshot.devices, morning.devices);

  const reset = SceneService.resetAll(NOW + 99);
  assert.equal(reset.ok, true);
  assert.equal(reset.changed, true);
  assert.equal(reset.snapshot.logs.length, 0);
  assert.equal(reset.snapshot.rules.length, 6);
  assert.equal(reset.snapshot.environment.temperature, 26);
  assert.equal(reset.message, '已恢复初始沙盘');
});

test('初始沙盘在默认环境下不触发任何规则，规则优先级数值符合演示设计', () => {
  const s = fresh();
  const plan = RuleEngine.plan(s.environment, s.rules, s.devices);
  assert.equal(plan.matchedRuleIds.length, 0);
  const priorities = s.rules.map((r) => r.priority);
  assert.deepEqual(priorities, [50, 80, 70, 90, 40, 30]);
  assert.equal(s.rules.filter((r) => r.enabled).length, 6);
});
