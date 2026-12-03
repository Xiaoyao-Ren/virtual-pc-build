import type { Cond, Content, PartDef } from '../../engine/types'

// A long card extends past the board's right edge. Park the lower front-fan
// plug beyond its front corner so it can still be picked up after installing the card.
export function withNorthFanRouting(content: Content): Content {
  const model = (id: string) => content.parts.find((part) => part.id === id)?.model
  const intel = model('motherboard') === 'motherboard_z790_atx'
  const xl = model('case') === 'case_north_xl'
  const liquid = Boolean(model('aioRadiator'))
  const stock = !xl && !intel && !liquid && ['gpu_dual5060ti', 'gpu_pulse9060xt'].includes(model('gpu')!)
  if (stock) return content
  const via = (tag: string, when: Cond) => ({ part: 'case', node: 'ROUTE_case.pwm' + tag, when })
  function fanRoute(part: PartDef): PartDef {
    const tether = part.tether
    if (!tether?.route) return part
    if (part.id === 'rearFanPlug') {
      const route = tether.route.flatMap(point => {
        if (point.node === 'ROUTE_case.rearFanLower' && xl) return [via('RearRim', point.when)]
        if (point.node.startsWith('ROUTE_case.rearFanGpu')) {
          const lane = ['RearGlass', 'RearSouth', ...(intel ? ['RearHeader'] : [])]
          return lane.map(tag => via(tag, point.when))
        }
        return [point]
      })
      return { ...part, tether: { ...tether, route } }
    }
    if (part.id === 'frontFanLowerPlug' && xl && intel)
      return { ...part, tether: { ...tether, routeRest: [-.008, .012, -.010] } }
    if (part.id === 'frontFanUpperPlug' && xl) {
      const seated = { placed: part.id, in: 'case.frontFan.chain' }
      const route = [...tether.route.map(point => ({ ...point, when: { not: seated } })),
        ...['HubFront', 'HubReturn', 'HubRail', 'HubIn'].map(tag => via(tag, seated))]
      return { ...part, tether: { ...tether, route, approaches: { 'case.frontFan.chain': [0, 0.003, 0.006] } } }
    }
    if (liquid && ((!xl && part.id === 'aioFan1Plug') || part.id === 'aioFan3Plug')) {
      const third = part.id === 'aioFan3Plug'
      const when = { placed: part.id, in: third ? 'mb.fan.CHA_FAN1' : 'mb.fan.CPU_OPT' }
      const route = [...tether.route, ...(third ? ['RadThird'] : ['RadEdge', 'RadDown']).map(tag => via(tag, when))]
      return { ...part, tether: { ...tether, route } }
    }
    return part
  }
  content = { ...content, parts: content.parts.map(fanRoute) }
  if (model('case') !== 'case_north' || (!intel && !['gpu_pulse9070xt', 'gpu_rtx5070_fe', 'gpu_rtx_pro6000'].includes(model('gpu')!)))
    return content
  return {
    ...content,
    parts: content.parts.map((part) => {
      if (part.id !== 'frontFanLowerPlug') return part
      const tether = part.tether!
      const route = tether.route!.map((point) => {
        if (!intel || point.node !== 'ROUTE_case.frontFanSouth') return point
        return { ...point, when: { placed: part.id, in: ['mb.fan.CHA_FAN2', 'mb.fan.CHA_FAN3', 'mb.fan.CHA_FAN4'] } }
      })
      if (intel) route.push(via('FrontHeader', { placed: part.id, in: 'mb.fan.CHA_FAN2' }))
      return { ...part, tether: { ...tether, route, routeRest: [0.062, 0.012, 0.003] } }
    }),
    steps: content.steps.map((step) =>
      step.id === 's.frontFanHeader'
        ? {
            ...step,
            body:
              '从显卡前端与机箱前扇之间拾起下前扇的四孔插头。' +
              (intel ? '沿主板底边找到 CHA_FAN2。' : '沿主板右缘找到 CHA_FAN2。') +
              '对准塑料导向舌后压入。两把 0.24 A 前扇合计 0.48 A，可用本板的一路 1 A 针座供电。',
          }
        : step,
    ),
  }
}
