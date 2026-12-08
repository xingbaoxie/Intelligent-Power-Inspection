import { describe, expect, it } from 'vitest'
import { createDefaultMapState, mapToPixel, parseYaml, pixelToMap } from './rosMap'

describe('parseYaml', () => {
  it('支持 origin 多行列表中的空行', () => {
    expect(parseYaml(`
image: floor.pgm
resolution: 0.05
origin:
  - -2.89

  - -6.37
  - 0
`)).toMatchObject({
      image: 'floor.pgm',
      resolution: 0.05,
      origin: [-2.89, -6.37, 0],
    })
  })

  it('不把含非法值或缺少 yaw 的 origin 规范化为另一组坐标', () => {
    expect(parseYaml('origin: [1, invalid, 3]')).not.toHaveProperty('origin')
    expect(parseYaml('origin: [1, 2]')).not.toHaveProperty('origin')
  })
})

it('保留带有 90 度原点旋转的栅格方向和往返坐标', () => {
  const map = createDefaultMapState()
  Object.assign(map, { height: 100, resolution: 0.5, origin: [3, 4, Math.PI / 2] })
  const pixel = mapToPixel(map, 2, 6)
  expect(pixel.x).toBeCloseTo(4)
  expect(pixel.y).toBeCloseTo(98)
  expect(pixelToMap(map, pixel.x, pixel.y)).toEqual({ x: 2, y: 6 })
})
