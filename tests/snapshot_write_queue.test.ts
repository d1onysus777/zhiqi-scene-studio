import { test } from 'node:test';
import assert from 'node:assert/strict';

import { SnapshotWriteQueue } from '../entry/src/main/ets/domain/SnapshotWriteQueue';

interface Deferred {
  promise: Promise<void>;
  resolve: () => void;
  reject: (reason: Error) => void;
}

function deferred(): Deferred {
  let resolve!: () => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function tick(): Promise<void> {
  for (let i = 0; i < 4; i++) {
    await Promise.resolve();
  }
}

test('写入队列：同一时刻只允许一个 writer，上一个完成后再写下一次', async () => {
  const gates: Deferred[] = [];
  const started: string[] = [];
  const queue = new SnapshotWriteQueue((payload: string): Promise<void> => {
    started.push(payload);
    const gate = deferred();
    gates.push(gate);
    return gate.promise;
  });

  let firstDone = false;
  let secondDone = false;
  const first = queue.enqueue('A').then(() => {
    firstDone = true;
  });
  const second = queue.enqueue('B').then(() => {
    secondDone = true;
  });

  await tick();
  assert.deepEqual(started, ['A']);
  assert.equal(firstDone, false);
  assert.equal(secondDone, false);

  gates[0].resolve();
  await first;
  await tick();
  assert.deepEqual(started, ['A', 'B']);
  assert.equal(firstDone, true);
  assert.equal(secondDone, false);

  gates[1].resolve();
  await second;
  assert.equal(secondDone, true);
});

test('写入队列：活动写期间的多个快照合并，最新 payload 胜出且所有等待者都完成', async () => {
  const gates: Deferred[] = [];
  const writes: string[] = [];
  const queue = new SnapshotWriteQueue((payload: string): Promise<void> => {
    writes.push(payload);
    const gate = deferred();
    gates.push(gate);
    return gate.promise;
  });

  const completed: string[] = [];
  const a = queue.enqueue('A').then(() => completed.push('A'));
  const b = queue.enqueue('B').then(() => completed.push('B'));
  const c = queue.enqueue('C').then(() => completed.push('C'));
  await tick();
  assert.deepEqual(writes, ['A']);

  gates[0].resolve();
  await tick();
  // B 被合并掉，只写包含 B/C 状态的最新 C。
  assert.deepEqual(writes, ['A', 'C']);
  assert.deepEqual(completed, ['A']);

  gates[1].resolve();
  await Promise.all([a, b, c]);
  assert.deepEqual(completed, ['A', 'B', 'C']);
});

test('写入队列：写入失败只拒绝该批等待者，后续排队的新版本继续成功', async () => {
  const gates: Deferred[] = [];
  const writes: string[] = [];
  const queue = new SnapshotWriteQueue((payload: string): Promise<void> => {
    writes.push(payload);
    const gate = deferred();
    gates.push(gate);
    return gate.promise;
  });

  const first = queue.enqueue('A');
  const second = queue.enqueue('B');
  await tick();
  assert.deepEqual(writes, ['A']);
  gates[0].reject(new Error('disk full'));
  await assert.rejects(first, /disk full/);
  // 即使 A 失败，队列也要继续尝试排队中的 B。
  await tick();
  assert.deepEqual(writes, ['A', 'B']);
  gates[1].resolve();
  await second;

  const third = queue.enqueue('C');
  await tick();
  assert.deepEqual(writes, ['A', 'B', 'C']);
  gates[2].resolve();
  await third;
});

test('写入队列：失败后队列可恢复，重新入队的版本正常落盘', async () => {
  const gates: Deferred[] = [];
  const writes: string[] = [];
  const queue = new SnapshotWriteQueue((payload: string): Promise<void> => {
    writes.push(payload);
    const gate = deferred();
    gates.push(gate);
    return gate.promise;
  });

  const failed = queue.enqueue('bad');
  await tick();
  gates[0].reject(new Error('io error'));
  await assert.rejects(failed, /io error/);

  const recovered = queue.enqueue('good');
  await tick();
  assert.deepEqual(writes, ['bad', 'good']);
  gates[1].resolve();
  await recovered;
  assert.deepEqual(writes, ['bad', 'good']);
});

test('写入队列：空闲后可再次使用，连续合并期间不会丢失最后一次快照', async () => {
  const gates: Deferred[] = [];
  const writes: string[] = [];
  const queue = new SnapshotWriteQueue((payload: string): Promise<void> => {
    writes.push(payload);
    const gate = deferred();
    gates.push(gate);
    return gate.promise;
  });

  const first = queue.enqueue('v1');
  await tick();
  gates[0].resolve();
  await first;

  const second = queue.enqueue('v2');
  await tick();
  gates[1].resolve();
  await second;
  assert.deepEqual(writes, ['v1', 'v2']);

  const third = queue.enqueue('v3');
  const fourth = queue.enqueue('v4');
  const fifth = queue.enqueue('v5');
  await tick();
  assert.deepEqual(writes, ['v1', 'v2', 'v3']);
  gates[2].resolve();
  await tick();
  assert.deepEqual(writes, ['v1', 'v2', 'v3', 'v5']);
  gates[3].resolve();
  await Promise.all([third, fourth, fifth]);
});

test('写入队列：同步 throw 也按该批失败处理，不使队列永久卡死', async () => {
  const writes: string[] = [];
  const queue = new SnapshotWriteQueue((payload: string): Promise<void> => {
    writes.push(payload);
    if (payload === 'sync-bad') {
      throw new Error('sync failure');
    }
    return Promise.resolve();
  });

  await assert.rejects(queue.enqueue('sync-bad'), /sync failure/);
  await queue.enqueue('ok');
  assert.deepEqual(writes, ['sync-bad', 'ok']);
});
