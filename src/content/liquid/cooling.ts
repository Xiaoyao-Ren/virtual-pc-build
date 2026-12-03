import type { Content } from '../../engine/types'
import { headerSolutions } from '../am5/fans'
import { all } from '../am5/cooler'
import { rearCableShot } from '../am5/shots'
import { withSourceMap } from '../source-map'
import { withIntelAir } from './intel-air'
import { inSlot, makeLiquidKit, type LiquidKit } from './nautilus'
import { liquidSources, withNorthXLLiquid, withXLPart } from './north-xl'

const kits = new Map<string, LiquidKit>()

function withXLAir(content: Content, intel: boolean): Content {
  const references = [{ id: 'fractal.northXL.hub' }]
  const lowerOn = { placed: 'frontFanLowerPlug' }
  const chainOn = inSlot('frontFanUpperPlug', 'case.frontFan.chain')
  return withSourceMap(
    {
      ...content,
      parts: [
        ...content.parts.map(withXLPart),
        { id: 'topPanel', name: 'North XL 顶盖', model: 'case_north_xl_top', kind: 'xlLid', slotKinds: ['xlLid'], anchored: true },
      ],
      slots: [
        ...content.slots.map((s) =>
          s.id === 'case.frontFan.chain' ? { ...s, acceptsPart: 'frontFanUpperPlug', sources: references } : s,
        ),
        {
          id: 'case.top',
          kind: 'xlLid',
          host: 'case',
          removeRequires: { any: [] },
          removeBlockedReason: '风冷装配可将顶盖留在机箱上。',
          sources: [{ id: 'fractal.northXL' }],
        },
      ],
      initialPlacements: { ...content.initialPlacements, topPanel: { slot: 'case.top', rotation: 0 } },
      steps: content.steps.map((s) => {
        if (s.id === 's.frontFanChain')
          return {
            ...s,
            title: '将上前扇接到集线器 FAN1',
            body: '握住第一把前扇的四针插头，沿键位接入原配 PWM 集线器的 FAN1。其余两把前扇已在集线器上。',
            sources: references,
          }
        if (s.id === 's.frontFanHeader')
          return {
            ...s,
            title: '为机箱前扇集线器接线',
            ...headerSolutions('frontFanLowerPlug', intel ? 'mb.fan.CHA_FAN2' : 'mb.fan.CHA_FAN3'),
            body: '将集线器的总线接到 CHA_FAN。三把 Aspect 14 PWM 共用调速，合计额定电流 0.72 A。',
            sources: references,
          }
        if (s.id === 's.acIn') return { ...s, shot: rearCableShot('acPlug', 'psu.ac', 0.55, 0.74) }
        return s
      }),
      postEffects: {
        ...content.postEffects!,
        fans: {
          ...content.postEffects!.fans,
          'PIVOT_case.frontFanUpper.rotor': all(chainOn, lowerOn),
          'PIVOT_case.frontFanMiddle.rotor': lowerOn,
          'PIVOT_case.frontFanLower.rotor': lowerOn,
        },
      },
    },
    {
      'fractal.north': 'fractal.northXL',
      'fractal.northTop': 'fractal.northXL.spec',
      'fractal.northSpec': 'fractal.northXL.spec',
      'community.northLocator': 'fractal.northXL',
    },
    liquidSources.filter((s) => s.id.startsWith('fractal.northXL')),
  )
}

export function withCooling(
  content: Content,
  platform: 'am5' | 'z790',
  chassis: 'north' | 'northxl',
  cooler: 'ba120' | 'nautilus240' | 'nautilus360',
): Content {
  const intel = platform === 'z790',
    xl = chassis === 'northxl'
  if (cooler === 'ba120') {
    const air = intel ? withIntelAir(content) : content
    return xl ? withXLAir(air, intel) : air
  }
  const count = cooler === 'nautilus240' ? 2 : 3
  if (count === 3 && !xl) throw Error('North 机顶支持 240 mm 冷排；360 mm 需选择 North XL。')
  const key = [platform, chassis, count].join('.')
  let kit = kits.get(key)
  if (!kit) {
    kit = makeLiquidKit(intel, xl, count)
    kits.set(key, kit)
  }
  return withNorthXLLiquid(content, kit)
}
