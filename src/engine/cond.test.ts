import { expect, test } from 'vitest'
import { condRefs, evalCond } from './cond'
import type { BuildState } from './types'

const s: BuildState = { placements: { cpu: { slot: 'mb.cpuSocket', rotation: 0 } }, flags: { 'mb.socket.open': true } };

test('evaluates placement and occupancy', () => {
  expect(evalCond({ placed: 'cpu' }, s)).toBe(true);
  expect(evalCond({ placed: 'cpu', in: 'mb.dimm.A2' }, s)).toBe(false);
  expect(evalCond({ placed: 'cpu', in: ['mb.dimm.A2', 'mb.cpuSocket'] }, s)).toBe(true);
  expect(evalCond({ occupied: 'mb.cpuSocket' }, s)).toBe(true);
  expect(evalCond({ occupied: 'mb.dimm.A2' }, s)).toBe(false);
});

test('evaluates flags and treats missing flags as false', () => {
  expect(evalCond({ flag: 'mb.socket.open', is: false }, s)).toBe(false);
  expect(evalCond({ flag: 'never.set', is: false }, s)).toBe(true);
});

test('evaluates nested and empty logical conditions', () => {
  expect(evalCond({ not: { placed: 'ram1' } }, s)).toBe(true);
  expect(evalCond({ all: [] }, s)).toBe(true);
  expect(evalCond({ any: [] }, s)).toBe(false);
  expect(evalCond({ all: [{ placed: 'cpu' }, { any: [{ placed: 'ram1' }, { occupied: 'mb.cpuSocket' }] }] }, s)).toBe(true);
  expect(evalCond({ all: [{ placed: 'cpu' }, { placed: 'ram1' }] }, s)).toBe(false);
});

test('collects part, slot and flag references', () => {
  expect(condRefs({ all: [{ placed: 'cpu', in: 'mb.cpuSocket' }, { not: { flag: 'f', is: true } }, { occupied: 'mb.dimm.A2' }] }))
    .toEqual({ parts: ['cpu'], slots: ['mb.cpuSocket', 'mb.dimm.A2'], flags: ['f'] });
});

test('deduplicates each kind of reference in first-seen order', () => {
  expect(condRefs({ any: [
    { placed: 'ram1', in: ['mb.dimm.A2', 'mb.dimm.A1'] },
    { flag: 'z', is: false },
    { all: [{ placed: 'cpu' }, { flag: 'a', is: true }, { occupied: 'mb.dimm.A2' }] },
    { placed: 'ram1', in: 'mb.dimm.A1' },
    { not: { flag: 'z', is: true } },
  ] })).toEqual({ parts: ['ram1', 'cpu'], slots: ['mb.dimm.A2', 'mb.dimm.A1'], flags: ['z', 'a'] });
});
