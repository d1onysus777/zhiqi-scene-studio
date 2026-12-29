/**
 * 演示沙盘的初始设备、规则与环境预设。
 * 每次调用 createSeedSnapshot() 都会返回全新的对象，避免测试间互相污染。
 */

import {
  ActionProperty,
  AppSnapshot,
  AutomationRule,
  CompareOp,
  DeviceKind,
  DeviceState,
  EnvironmentState,
  FieldKey,
  MatchMode,
  RuleAction,
  RuleCondition,
  SCHEMA_VERSION
} from './Models';

export const DEVICE_LIVING_LIGHT: string = 'dev_living_light';
export const DEVICE_LIVING_AC: string = 'dev_living_ac';
export const DEVICE_BEDROOM_CURTAIN: string = 'dev_bedroom_curtain';
export const DEVICE_BEDROOM_FAN: string = 'dev_bedroom_fan';
export const DEVICE_STUDY_LIGHT: string = 'dev_study_light';

export const RULE_HOME: string = 'rule_home_welcome';
export const RULE_COOL_DOWN: string = 'rule_hot_cool_down';
export const RULE_SLEEP: string = 'rule_sleep_night';
export const RULE_AWAY: string = 'rule_away_saving';
export const RULE_MUGGY: string = 'rule_muggy_ventilation';
export const RULE_READING: string = 'rule_reading_fill_light';

export interface EnvironmentPreset {
  id: string;
  name: string;
  hint: string;
  environment: EnvironmentState;
}

export const ENV_PRESETS: EnvironmentPreset[] = [
  {
    id: 'preset_morning',
    name: '清早 · 有人',
    hint: '回家迎宾：开客厅灯、拉开窗帘',
    environment: { temperature: 22, humidity: 55, illuminance: 280, hour: 7, occupied: true }
  },
  {
    id: 'preset_hot_afternoon',
    name: '酷暑 · 午后',
    hint: '高温优先：空调 24°C + 风速 2 档',
    environment: { temperature: 34, humidity: 62, illuminance: 900, hour: 14, occupied: true }
  },
  {
    id: 'preset_muggy',
    name: '梅雨 · 闷热',
    hint: '任一条件命中：湿度 > 75% 自动通风',
    environment: { temperature: 29, humidity: 82, illuminance: 600, hour: 15, occupied: true }
  },
  {
    id: 'preset_reading',
    name: '白天 · 阅读',
    hint: '迎宾规则 + 书房台灯补光',
    environment: { temperature: 25, humidity: 55, illuminance: 100, hour: 10, occupied: true }
  },
  {
    id: 'preset_sleep',
    name: '深夜 · 安睡',
    hint: '深夜助眠优先于回家的开灯动作',
    environment: { temperature: 24, humidity: 50, illuminance: 0, hour: 23, occupied: true }
  },
  {
    id: 'preset_away',
    name: '离家 · 无人',
    hint: '最高优先级：关闭照明、空调、风扇并合上窗帘',
    environment: { temperature: 26, humidity: 55, illuminance: 300, hour: 9, occupied: false }
  }
];

export function createDefaultEnvironment(): EnvironmentState {
  return { temperature: 26, humidity: 55, illuminance: 520, hour: 15, occupied: true };
}

export function createSeedDevices(): DeviceState[] {
  return [
    {
      id: DEVICE_LIVING_LIGHT, name: '客厅主灯', room: '客厅', kind: DeviceKind.LIGHT,
      power: true, level: 80, online: true
    },
    {
      id: DEVICE_LIVING_AC, name: '客厅空调', room: '客厅', kind: DeviceKind.AIR_CONDITIONER,
      power: false, level: 26, online: true
    },
    {
      id: DEVICE_BEDROOM_CURTAIN, name: '卧室窗帘', room: '卧室', kind: DeviceKind.CURTAIN,
      power: true, level: 40, online: true
    },
    {
      id: DEVICE_BEDROOM_FAN, name: '卧室风扇', room: '卧室', kind: DeviceKind.FAN,
      power: false, level: 2, online: true
    },
    {
      id: DEVICE_STUDY_LIGHT, name: '书房台灯', room: '书房', kind: DeviceKind.LIGHT,
      power: false, level: 70, online: true
    }
  ];
}

function cond(id: string, field: FieldKey, operator: CompareOp, value: number): RuleCondition {
  return { id: id, field: field, operator: operator, value: value };
}

function act(id: string, deviceId: string, property: ActionProperty, value: number): RuleAction {
  return { id: id, deviceId: deviceId, property: property, value: value };
}

export function createSeedRules(now: number): AutomationRule[] {
  return [
    {
      id: RULE_HOME,
      name: '归家迎宾',
      enabled: true,
      matchMode: MatchMode.ALL,
      priority: 50,
      conditions: [
        cond('cond_home_1', FieldKey.OCCUPIED, CompareOp.EQ, 1),
        cond('cond_home_2', FieldKey.ILLUMINANCE, CompareOp.LT, 350)
      ],
      actions: [
        act('act_home_1', DEVICE_LIVING_LIGHT, ActionProperty.BRIGHTNESS, 80),
        act('act_home_2', DEVICE_BEDROOM_CURTAIN, ActionProperty.CURTAIN_POSITION, 100)
      ],
      createdAt: now - 600000,
      updatedAt: now
    },
    {
      id: RULE_COOL_DOWN,
      name: '酷暑降温',
      enabled: true,
      matchMode: MatchMode.ALL,
      priority: 80,
      conditions: [
        cond('cond_cool_1', FieldKey.TEMPERATURE, CompareOp.GT, 30)
      ],
      actions: [
        act('act_cool_1', DEVICE_LIVING_AC, ActionProperty.POWER, 1),
        act('act_cool_2', DEVICE_LIVING_AC, ActionProperty.AC_TARGET, 24),
        act('act_cool_3', DEVICE_BEDROOM_FAN, ActionProperty.FAN_SPEED, 2)
      ],
      createdAt: now - 500000,
      updatedAt: now
    },
    {
      id: RULE_SLEEP,
      name: '深夜助眠',
      enabled: true,
      matchMode: MatchMode.ALL,
      priority: 70,
      conditions: [
        cond('cond_sleep_1', FieldKey.HOUR, CompareOp.GTE, 23),
        cond('cond_sleep_2', FieldKey.OCCUPIED, CompareOp.EQ, 1)
      ],
      actions: [
        act('act_sleep_1', DEVICE_LIVING_LIGHT, ActionProperty.POWER, 0),
        act('act_sleep_2', DEVICE_BEDROOM_CURTAIN, ActionProperty.CURTAIN_POSITION, 0),
        act('act_sleep_3', DEVICE_BEDROOM_FAN, ActionProperty.FAN_SPEED, 1)
      ],
      createdAt: now - 400000,
      updatedAt: now
    },
    {
      id: RULE_AWAY,
      name: '离家节能',
      enabled: true,
      matchMode: MatchMode.ALL,
      priority: 90,
      conditions: [
        cond('cond_away_1', FieldKey.OCCUPIED, CompareOp.EQ, 0)
      ],
      actions: [
        act('act_away_1', DEVICE_LIVING_LIGHT, ActionProperty.POWER, 0),
        act('act_away_2', DEVICE_LIVING_AC, ActionProperty.POWER, 0),
        act('act_away_3', DEVICE_BEDROOM_FAN, ActionProperty.POWER, 0),
        act('act_away_4', DEVICE_STUDY_LIGHT, ActionProperty.POWER, 0),
        act('act_away_5', DEVICE_BEDROOM_CURTAIN, ActionProperty.CURTAIN_POSITION, 0)
      ],
      createdAt: now - 300000,
      updatedAt: now
    },
    {
      id: RULE_MUGGY,
      name: '梅雨通风',
      enabled: true,
      matchMode: MatchMode.ANY,
      priority: 40,
      conditions: [
        cond('cond_muggy_1', FieldKey.HUMIDITY, CompareOp.GT, 75),
        cond('cond_muggy_2', FieldKey.TEMPERATURE, CompareOp.GT, 32)
      ],
      actions: [
        act('act_muggy_1', DEVICE_BEDROOM_FAN, ActionProperty.FAN_SPEED, 3)
      ],
      createdAt: now - 200000,
      updatedAt: now
    },
    {
      id: RULE_READING,
      name: '书房阅读补光',
      enabled: true,
      matchMode: MatchMode.ALL,
      priority: 30,
      conditions: [
        cond('cond_read_1', FieldKey.OCCUPIED, CompareOp.EQ, 1),
        cond('cond_read_2', FieldKey.ILLUMINANCE, CompareOp.LT, 150),
        cond('cond_read_3', FieldKey.HOUR, CompareOp.GTE, 8),
        cond('cond_read_4', FieldKey.HOUR, CompareOp.LTE, 20)
      ],
      actions: [
        act('act_read_1', DEVICE_STUDY_LIGHT, ActionProperty.BRIGHTNESS, 60)
      ],
      createdAt: now - 100000,
      updatedAt: now
    }
  ];
}

export function createSeedSnapshot(now: number): AppSnapshot {
  return {
    schemaVersion: SCHEMA_VERSION,
    environment: createDefaultEnvironment(),
    devices: createSeedDevices(),
    rules: createSeedRules(now),
    logs: []
  };
}
