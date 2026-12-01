import type { Cond, Content } from '../types'

const boxInB: Cond = { placed: 'box', in: 'room.b' }

export const route: Content = {
  parts: [
    { id: 'room', kind: 'bench', model: 'room', name: 'Room', slotKinds: [], fixed: true },
    { id: 'box', kind: 'box', model: 'box', name: 'Box', slotKinds: ['mount'], anchored: true },
    { id: 'lead', kind: 'lead', model: 'lead', name: 'Lead', slotKinds: ['power'] },
    { id: 'tip', kind: 'tip', model: 'tip', name: 'Tip', slotKinds: ['header'],
      tether: { host: 'lead', node: 'CABLE_lead.out', lengthMm: 300,
        route: [{ part: 'room', node: 'ROUTE_room.hole', when: boxInB }], routeRest: [0.01, 0, 0] } },
  ],
  slots: [
    { id: 'room.a', host: 'room', kind: 'mount' }, { id: 'room.b', host: 'room', kind: 'mount' },
    { id: 'box.out', host: 'box', kind: 'power' },
    { id: 'room.header', host: 'room', kind: 'header', invariant: boxInB, snapOffsets: [[-.07, 0, 0]] },
  ],
  initialPlacements: { box: { slot: 'room.a', rotation: 0 }, lead: { slot: 'box.out', rotation: 0 } },
  initialFlags: {}, oneHot: [], actions: [], steps: [], gestures: [], holds: [], poses: [], mistakes: [], postRules: [], sources: [],
}
