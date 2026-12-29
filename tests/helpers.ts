import {
  ActionProperty,
  AppSnapshot,
  AutomationRule,
  CompareOp,
  DeviceState,
  EnvironmentState,
  FieldKey,
  MatchMode,
  RuleAction,
  RuleCondition
} from '../entry/src/main/ets/domain/Models';
import { SceneService } from '../entry/src/main/ets/domain/SceneService';

export const NOW: number = 1795000000000;

export function fresh(now: number = NOW): AppSnapshot {
  return SceneService.createDefault(now);
}

export function env(
  temperature: number = 26,
  humidity: number = 55,
  illuminance: number = 520,
  hour: number = 15,
  occupied: boolean = true
): EnvironmentState {
  return {
    temperature: temperature,
    humidity: humidity,
    illuminance: illuminance,
    hour: hour,
    occupied: occupied
  };
}

export function cond(id: string, field: FieldKey, operator: CompareOp, value: number): RuleCondition {
  return { id: id, field: field, operator: operator, value: value };
}

export function act(id: string, deviceId: string, property: ActionProperty, value: number): RuleAction {
  return { id: id, deviceId: deviceId, property: property, value: value };
}

export function rule(
  id: string,
  name: string,
  priority: number,
  enabled: boolean,
  mode: MatchMode,
  conditions: RuleCondition[],
  actions: RuleAction[]
): AutomationRule {
  return {
    id: id,
    name: name,
    enabled: enabled,
    matchMode: mode,
    priority: priority,
    conditions: conditions,
    actions: actions,
    createdAt: 1,
    updatedAt: 1
  };
}

export function deviceById(snapshot: AppSnapshot, id: string): DeviceState {
  for (let i = 0; i < snapshot.devices.length; i++) {
    if (snapshot.devices[i].id === id) {
      return snapshot.devices[i];
    }
  }
  throw new Error('device not found: ' + id);
}
