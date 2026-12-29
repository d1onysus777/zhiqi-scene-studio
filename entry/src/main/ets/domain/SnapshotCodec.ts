/**
 * 快照编解码与恢复策略。
 *
 * 本地存档是带 schemaVersion 的 JSON。解码时做完整的结构与业务校验：
 * - 首次启动（空字符串）：返回调用方提供的演示快照；
 * - 解析失败、版本不兼容、字段越界、规则损坏：返回演示快照并由上层提示用户。
 */

import {
  ActionProperty,
  AppSnapshot,
  ExecutionLog,
  LogAction,
  MAX_LOG_COUNT,
  SCHEMA_VERSION,
  ValidationResult,
  isActionProperty
} from './Models';
import { validateSnapshot } from './RuleEngine';

export type DecodeStatus = 'loaded' | 'first_run' | 'recovered';

export interface SnapshotDecodeResult {
  snapshot: AppSnapshot;
  status: DecodeStatus;
  message: string;
}

function isStringArray(value: Object): boolean {
  if (!Array.isArray(value)) {
    return false;
  }
  const array: Object[] = value as Object[];
  for (let i = 0; i < array.length; i++) {
    if (typeof array[i] !== 'string') {
      return false;
    }
  }
  return true;
}

function validLogAction(action: LogAction): boolean {
  if (action === null || action === undefined || typeof action !== 'object') {
    return false;
  }
  return typeof action.deviceId === 'string' && typeof action.deviceName === 'string' &&
    typeof action.property === 'string' && isActionProperty(action.property) &&
    typeof action.text === 'string';
}

function validLog(log: ExecutionLog): boolean {
  if (log === null || log === undefined || typeof log !== 'object') {
    return false;
  }
  if (typeof log.id !== 'string' || log.id.length === 0 ||
    typeof log.timestamp !== 'number' || !Number.isFinite(log.timestamp) ||
    typeof log.trigger !== 'string') {
    return false;
  }
  if (!Array.isArray(log.matchedRuleIds) || !Array.isArray(log.matchedRuleNames) ||
    !Array.isArray(log.actionLogs)) {
    return false;
  }
  if (log.matchedRuleIds.length !== log.matchedRuleNames.length) {
    return false;
  }
  for (let i = 0; i < log.matchedRuleIds.length; i++) {
    if (typeof log.matchedRuleIds[i] !== 'string' || typeof log.matchedRuleNames[i] !== 'string') {
      return false;
    }
  }
  for (let i = 0; i < log.actionLogs.length; i++) {
    if (!validLogAction(log.actionLogs[i])) {
      return false;
    }
  }
  return typeof log.skippedCount === 'number' && Number.isInteger(log.skippedCount) && log.skippedCount >= 0;
}

function recovered(fallback: AppSnapshot, detail: string): SnapshotDecodeResult {
  const snapshot: AppSnapshot = fallback;
  return {
    snapshot: snapshot,
    status: 'recovered',
    message: '本地存档校验失败（' + detail + '），已恢复演示沙盘'
  };
}

export class SnapshotCodec {
  static encode(snapshot: AppSnapshot): string {
    return JSON.stringify(snapshot);
  }

  static decode(raw: string | null | undefined, fallback: AppSnapshot): SnapshotDecodeResult {
    if (raw === null || raw === undefined || raw.trim().length === 0) {
      return { snapshot: fallback, status: 'first_run', message: '首次启动，已载入演示沙盘' };
    }
    let parsed: AppSnapshot;
    try {
      parsed = JSON.parse(raw) as AppSnapshot;
    } catch (error) {
      return recovered(fallback, '不是合法 JSON');
    }
    if (parsed === null || parsed === undefined || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return recovered(fallback, '根节点不是对象');
    }
    if (parsed.schemaVersion !== SCHEMA_VERSION) {
      return recovered(fallback, '存档版本不兼容');
    }
    if (!Array.isArray(parsed.devices) || !Array.isArray(parsed.rules) || !Array.isArray(parsed.logs)) {
      return recovered(fallback, '缺少设备、规则或日志列表');
    }
    if (parsed.environment === null || parsed.environment === undefined || typeof parsed.environment !== 'object') {
      return recovered(fallback, '缺少环境数据');
    }
    let validation: ValidationResult;
    try {
      validation = validateSnapshot(parsed);
    } catch (error) {
      return recovered(fallback, '数据结构异常');
    }
    if (!validation.valid) {
      return recovered(fallback, validation.errors.length > 0 ? validation.errors[0] : '字段不合法');
    }
    for (let i = 0; i < parsed.logs.length; i++) {
      if (!validLog(parsed.logs[i])) {
        return recovered(fallback, '执行日志损坏');
      }
    }
    let logs: ExecutionLog[] = parsed.logs;
    if (parsed.logs.length > MAX_LOG_COUNT) {
      logs = [];
      for (let i = 0; i < MAX_LOG_COUNT; i++) {
        logs.push(parsed.logs[i]);
      }
    }
    const snapshot: AppSnapshot = {
      schemaVersion: parsed.schemaVersion,
      environment: parsed.environment,
      devices: parsed.devices,
      rules: parsed.rules,
      logs: logs
    };
    return { snapshot: snapshot, status: 'loaded', message: '已从本地存档恢复' };
  }
}
