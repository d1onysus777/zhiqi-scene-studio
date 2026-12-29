import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  AppSnapshot,
  ExecutionLog,
  MAX_LOG_COUNT,
  SCHEMA_VERSION
} from '../entry/src/main/ets/domain/Models';
import { SnapshotCodec } from '../entry/src/main/ets/domain/SnapshotCodec';
import { SceneService } from '../entry/src/main/ets/domain/SceneService';
import { ENV_PRESETS } from '../entry/src/main/ets/domain/SeedData';
import { NOW, env, fresh } from './helpers';

test('编码后可完整解码还原最新状态', () => {
  const morning = ENV_PRESETS.find((p) => p.id === 'preset_morning')!;
  const updated = SceneService.updateEnvironment(fresh(), morning.environment, '测试 · 清早', NOW);
  assert.equal(updated.ok, true);
  const encoded = SnapshotCodec.encode(updated.snapshot);
  assert.equal(typeof encoded, 'string');
  const decoded = SnapshotCodec.decode(encoded, fresh(NOW + 1));
  assert.equal(decoded.status, 'loaded');
  assert.equal(decoded.message, '已从本地存档恢复');
  assert.deepEqual(decoded.snapshot, updated.snapshot);
  assert.equal(decoded.snapshot.logs.length, 1);
});

test('首次启动：null、undefined、空串、纯空白均返回演示快照', () => {
  for (const raw of [null, undefined, '', '   \n\t']) {
    const fallback = fresh();
    const decoded = SnapshotCodec.decode(raw, fallback);
    assert.equal(decoded.status, 'first_run');
    assert.equal(decoded.snapshot, fallback);
  }
});

test('损坏 JSON、非对象根节点、错误版本均回退演示数据', () => {
  let r = SnapshotCodec.decode('{not json', fresh());
  assert.equal(r.status, 'recovered');
  assert.ok(r.message.includes('不是合法 JSON'));
  r = SnapshotCodec.decode('null', fresh());
  assert.equal(r.status, 'recovered');
  r = SnapshotCodec.decode('[]', fresh());
  assert.equal(r.status, 'recovered');
  const wrongVersion = { ...fresh(), schemaVersion: 2 };
  r = SnapshotCodec.decode(JSON.stringify(wrongVersion), fresh());
  assert.equal(r.status, 'recovered');
  assert.ok(r.message.includes('版本不兼容'));
});

test('缺少列表或环境对象时拒绝加载', () => {
  const withoutRules = { ...fresh() } as Partial<AppSnapshot>;
  delete withoutRules.rules;
  let r = SnapshotCodec.decode(JSON.stringify(withoutRules), fresh());
  assert.equal(r.status, 'recovered');
  const noEnv = { ...fresh() } as Partial<AppSnapshot>;
  delete noEnv.environment;
  r = SnapshotCodec.decode(JSON.stringify(noEnv), fresh());
  assert.equal(r.status, 'recovered');
});

test('字段越界或业务约束损坏时拒绝整份存档', () => {
  const badEnv = fresh();
  badEnv.environment = env(41, 55, 500, 12, true);
  assert.equal(SnapshotCodec.decode(JSON.stringify(badEnv), fresh()).status, 'recovered');

  const badRule = fresh();
  badRule.rules[0].priority = 0;
  assert.equal(SnapshotCodec.decode(JSON.stringify(badRule), fresh()).status, 'recovered');

  const badDevice = fresh();
  badDevice.devices[0].level = 5;
  assert.equal(SnapshotCodec.decode(JSON.stringify(badDevice), fresh()).status, 'recovered');

  const dupRule = fresh();
  dupRule.rules[1].id = dupRule.rules[0].id;
  assert.equal(SnapshotCodec.decode(JSON.stringify(dupRule), fresh()).status, 'recovered');
});

test('执行日志结构损坏时拒绝加载；超过上限的日志被截断到 40 条', () => {
  const badLog = fresh() as AppSnapshot;
  badLog.logs = [{ id: 'broken' } as ExecutionLog];
  assert.equal(SnapshotCodec.decode(JSON.stringify(badLog), fresh()).status, 'recovered');

  const many = fresh();
  const logs: ExecutionLog[] = [];
  for (let i = 0; i < 45; i++) {
    logs.push({
      id: 'log_' + i,
      timestamp: NOW + i,
      trigger: '容量测试',
      matchedRuleIds: ['r'],
      matchedRuleNames: ['规则'],
      actionLogs: [],
      skippedCount: 0
    });
  }
  many.logs = logs;
  assert.equal(many.schemaVersion, SCHEMA_VERSION);
  const decoded = SnapshotCodec.decode(JSON.stringify(many), fresh());
  assert.equal(decoded.status, 'loaded');
  assert.equal(decoded.snapshot.logs.length, MAX_LOG_COUNT);
  assert.equal(decoded.snapshot.logs[0].id, 'log_0');
  assert.equal(decoded.snapshot.logs[39].id, 'log_39');
});
