import { common } from '@kit.AbilityKit';
import { AppSnapshot } from '../domain/Models';
import { SceneService } from '../domain/SceneService';
import { SnapshotCodec, SnapshotDecodeResult } from '../domain/SnapshotCodec';
import { SnapshotWriteQueue } from '../domain/SnapshotWriteQueue';
import { PreferencesRepository } from './PreferencesRepository';

/**
 * 页面间共享的运行时单例：
 * - 启动时从 Preferences 恢复快照，首次启动或存档损坏时回退演示数据；
 * - commit 先更新内存并递增 revision，再写回 Preferences；
 * - 首页在 onPageShow 时比较 revision，重新取出编辑页保存后的快照。
 */
export class SceneRuntime {
  private static instance: SceneRuntime | null = null;
  private repository: PreferencesRepository | null = null;
  private writeQueue: SnapshotWriteQueue | null = null;
  private initialized: boolean = false;

  snapshot: AppSnapshot = SceneService.createDefault();
  revision: number = 0;
  notice: string = '';

  static getInstance(): SceneRuntime {
    if (SceneRuntime.instance === null) {
      SceneRuntime.instance = new SceneRuntime();
    }
    return SceneRuntime.instance;
  }

  async initialize(context: common.UIAbilityContext): Promise<void> {
    if (this.initialized) {
      return;
    }
    this.initialized = true;
    const repository: PreferencesRepository = new PreferencesRepository(context);
    this.repository = repository;
    this.writeQueue = new SnapshotWriteQueue((payload: string): Promise<void> => {
      return repository.saveRaw(payload);
    });
    this.notice = '';
    try {
      const raw: string = await repository.loadRaw();
      const fallback: AppSnapshot = SceneService.createDefault();
      const decoded: SnapshotDecodeResult = SnapshotCodec.decode(raw, fallback);
      this.snapshot = decoded.snapshot;
      this.revision++;
      if (decoded.status === 'recovered') {
        this.notice = decoded.message;
        try {
          await repository.saveRaw(SnapshotCodec.encode(this.snapshot));
        } catch (saveError) {
          this.notice = decoded.message + '；修复存档写回失败';
        }
      }
    } catch (readError) {
      this.notice = '读取本地存档失败，已使用演示沙盘；本次修改可能无法保存';
    }
  }

  /** 先同步更新内存状态，再返回持久化 Promise（由调用页面处理失败提示） */
  commit(next: AppSnapshot): Promise<void> {
    this.snapshot = next;
    this.revision++;
    if (this.repository === null || this.writeQueue === null) {
      return Promise.resolve();
    }
    return this.writeQueue.enqueue(SnapshotCodec.encode(next));
  }
}
