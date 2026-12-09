import { describe, expect, it } from 'vitest'
import * as detectionStrategy from '@/utils/detectionStrategy'
import { cloneDetectionItems, resolveRobotImageDetectionItems } from '@/utils/detectionStrategy'
import type { DetectionItem, RobotInspectionImage, Route } from '@/types'

const image = {
  routeId: 'route-1',
  checkpointId: 'checkpoint-1',
} as RobotInspectionImage

describe('cloneDetectionItems', () => {
  it('upgrades legacy preset items with fields required by template saving', () => {
    const cloned = cloneDetectionItems([{
      type: 'SWITCH',
      enabled: true,
      displayLabel: '',
      threshold: 0.75,
    }])

    expect(cloned[0]).toMatchObject({
      itemId: 'SWITCH',
      name: '设备开关状态',
      displayLabel: '设备开关',
      prompt: '设备开关的操作手柄、连杆和状态标识所在区域',
      alarmMode: 'OFF',
      alarmSeverity: 'MEDIUM',
      alarmMessage: '',
    })
  })

  it('upgrades legacy alarm switches to the canonical alarm mode', () => {
    const cloned = cloneDetectionItems([{
      type: 'FIRE',
      enabled: true,
      displayLabel: '火焰',
      threshold: 0.75,
      alarmEnabled: true,
      alarmOnFinding: true,
      alarmSeverity: 'CRITICAL',
      alarmMessage: '发现明火，请立即处置',
    }])

    expect(cloned[0]).toMatchObject({
      alarmMode: 'ON_FINDING',
      alarmSeverity: 'CRITICAL',
      alarmMessage: '发现明火，请立即处置',
    })
    expect(cloned[0]).not.toHaveProperty('alarmEnabled')
    expect(cloned[0]).not.toHaveProperty('alarmOnFinding')
  })

  it('rejects an invalid alarm severity from runtime data', () => {
    expect(() => cloneDetectionItems([{
      type: 'FIRE',
      enabled: true,
      displayLabel: '火焰',
      threshold: 0.75,
      alarmSeverity: 'URGENT',
    } as unknown as DetectionItem])).toThrow('非法告警级别')
  })
})

describe('resolveRobotImageDetectionItems', () => {
  it('loads a cloned detection configuration from the image checkpoint', () => {
    const route = {
      id: 'route-1',
      checkpoints: [{
        id: 'checkpoint-1',
        detections: [{
          type: 'SWITCH',
          enabled: true,
          displayLabel: '设备开关',
          prompt: '检查设备开关手柄',
          threshold: 0.75,
        }],
      }],
    } as Route

    const resolved = resolveRobotImageDetectionItems(image, route)

    expect(resolved[0]).toMatchObject(route.checkpoints[0].detections[0])
    expect(resolved[0]).toMatchObject({ itemId: 'SWITCH', name: '设备开关状态' })
    expect(resolved).not.toBe(route.checkpoints[0].detections)
    resolved[0].prompt = '本次临时修改'
    expect(route.checkpoints[0].detections[0].prompt).toBe('检查设备开关手柄')
  })

  it('falls back to the five default checkpoint detections when no configuration exists', () => {
    const resolved = resolveRobotImageDetectionItems(image, undefined)

    expect(resolved.map((item) => item.type)).toEqual([
      'SWITCH_STATE',
      'METER_READING',
      'OIL_LEAK',
      'FIRE_SMOKE',
      'FOREIGN_OBJECT',
    ])
    expect(resolved.every((item) => item.enabled && item.displayLabel && item.prompt)).toBe(true)
    expect(resolved.every((item) => (
      item.alarmMode === 'OFF'
      && item.alarmSeverity === 'MEDIUM'
      && item.alarmMessage === ''
    ))).toBe(true)
  })
})

describe('formatDetectionElapsed', () => {
  const formatDetectionElapsed = (detectionStrategy as unknown as Record<string, unknown>).formatDetectionElapsed

  it('shows elapsed seconds while detection is running', () => {
    expect(formatDetectionElapsed).toBeTypeOf('function')
    if (typeof formatDetectionElapsed !== 'function') return

    expect(formatDetectionElapsed('2026-07-21T00:00:00Z', Date.parse('2026-07-21T00:00:12Z')))
      .toBe('已运行 12 秒')
  })

  it('shows minutes and seconds for longer detections', () => {
    expect(formatDetectionElapsed).toBeTypeOf('function')
    if (typeof formatDetectionElapsed !== 'function') return

    expect(formatDetectionElapsed('2026-07-21T00:00:00Z', Date.parse('2026-07-21T00:01:05Z')))
      .toBe('已运行 1 分 5 秒')
  })
})
