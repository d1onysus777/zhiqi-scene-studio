import { preferences } from '@kit.ArkData';
import { common } from '@kit.AbilityKit';

const STORE_NAME: string = 'zhiqi_scene_store';
const SNAPSHOT_KEY: string = 'snapshot_json_v1';

/**
 * 唯一接触 ArkData 的存储适配器。
 * 业务层只看到 loadRaw / saveRaw 两个字符串接口，便于替换与测试。
 */
export class PreferencesRepository {
  private context: common.UIAbilityContext;
  private prefs: preferences.Preferences | null = null;

  constructor(context: common.UIAbilityContext) {
    this.context = context;
  }

  private async ensurePreferences(): Promise<preferences.Preferences> {
    if (this.prefs !== null) {
      return this.prefs;
    }
    const instance: preferences.Preferences =
      await preferences.getPreferences(this.context, { name: STORE_NAME });
    this.prefs = instance;
    return instance;
  }

  async loadRaw(): Promise<string> {
    const instance: preferences.Preferences = await this.ensurePreferences();
    const value: preferences.ValueType = await instance.get(SNAPSHOT_KEY, '');
    if (typeof value === 'string') {
      return value;
    }
    return '';
  }

  async saveRaw(json: string): Promise<void> {
    const instance: preferences.Preferences = await this.ensurePreferences();
    await instance.put(SNAPSHOT_KEY, json);
    // put 只写入内存缓存；必须 await flush 才真正落盘。
    await instance.flush();
  }
}
