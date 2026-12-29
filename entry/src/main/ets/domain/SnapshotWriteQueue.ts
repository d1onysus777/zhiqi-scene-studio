/**
 * 快照持久化的单飞写队列（纯 TypeScript，可用假 writer 独立测试）。
 *
 * 写入规则：
 * 1. 同一时刻至多执行一次 writer；
 * 2. writer 进行期间新到的快照只保留最新一个，当前写完成后合并为一次写入；
 * 3. 同一批等待者共享“包含它们变更的最新快照已落盘”的结果；写入失败时整批 reject；
 * 4. 一批失败不会中断队列，之后入队的新快照仍会被尝试写入。
 */

export type SnapshotWriter = (payload: string) => Promise<void>;

interface PendingWrite {
  payload: string;
  resolve: () => void;
  reject: (reason: Error) => void;
}

export class SnapshotWriteQueue {
  private writer: SnapshotWriter;
  private pending: PendingWrite[] = [];
  private draining: boolean = false;

  constructor(writer: SnapshotWriter) {
    this.writer = writer;
  }

  enqueue(payload: string): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      this.pending.push({ payload: payload, resolve: resolve, reject: reject });
      if (!this.draining) {
        this.drain();
      }
    });
  }

  private async drain(): Promise<void> {
    this.draining = true;
    try {
      while (this.pending.length > 0) {
        const batch: PendingWrite[] = this.pending;
        this.pending = [];
        const latest: PendingWrite = batch[batch.length - 1];
        try {
          await this.writer(latest.payload);
          for (let i = 0; i < batch.length; i++) {
            batch[i].resolve();
          }
        } catch (error) {
          const reason: Error = error instanceof Error ? error : new Error('Snapshot write failed');
          for (let i = 0; i < batch.length; i++) {
            batch[i].reject(reason);
          }
        }
      }
    } finally {
      this.draining = false;
    }
  }
}
