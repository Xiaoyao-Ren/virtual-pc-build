// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { defaultSelection, selectedParts } from '../content/catalog'
import { resolveBuildRoute } from '../app/config-route'
import { BuildPicker } from './BuildPicker'

afterEach(cleanup)

it('allows either upgrade separately or both together without opening the 3D scene', () => {
  const { container } = render(<BuildPicker initialSelection={defaultSelection} initialGuide={true} />)
  const launch = screen.getByRole('link', { name: '开始装机' })
  const selected = () => resolveBuildRoute(launch.getAttribute('href')!).selection
  const choose = (value: string) => fireEvent.click(container.querySelector('input[value="' + value + '"]')!)
  expect(selected()).toEqual(defaultSelection)
  choose('pulse9060xt')
  expect(selected()).toEqual({ ...defaultSelection, gpu: 'pulse9060xt' })
  expect(screen.getByText('450')).toBeTruthy()
  choose('rm1000x')
  expect(screen.getByText('1000')).toBeTruthy()
  expect(selected()).toEqual({ ...defaultSelection, gpu: 'pulse9060xt', psu: 'rm1000x' })
  choose('dual5060ti')
  expect(selected()).toEqual({ ...defaultSelection, psu: 'rm1000x' })
  fireEvent.click(screen.getByRole('checkbox', { name: '开启安装引导' }))
  expect(launch.getAttribute('href')).toContain('guide=0')
  expect(container.querySelector('canvas')).toBeNull()
  expect(container.querySelector('img[src*=".glb"]')).toBeNull()
})

it('keeps selected parts visible while correcting the 5090 build, with guide mode preserved', () => {
  const { container } = render(<BuildPicker initialSelection={defaultSelection} initialGuide={false} />)
  fireEvent.click(container.querySelector('input[value="rtx5090fe"]')!)
  expect(screen.queryByRole('link', { name: '开始装机' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: '换用 RM1000x' }))
  fireEvent.click(screen.getByRole('button', { name: '选择 North XL 机箱' }))
  const href = screen.getByRole('link', { name: '开始装机' }).getAttribute('href')!
  expect(selectedParts(resolveBuildRoute(href).selection)).toMatchObject({ platform: 'am5', chassis: 'northxl', cooler: 'ba120', gpu: 'rtx5090fe', psu: 'rm1000x' })
  expect(href).toContain('guide=0')
  expect(container.querySelector('.build-list')?.textContent).toContain('BA120 SE')
  fireEvent.click(screen.getByRole('button', { name: '载入 i7 + RTX 5090 配置' }))
  expect(screen.getByRole('link', { name: '开始装机' }).getAttribute('href')).toContain('v2.z790.rtx5090fe.rm1000x')
})


it('keeps the selected hardware when fixing a roof conflict and restores a custom configuration', () => {
  const { container } = render(<BuildPicker initialSelection={defaultSelection} initialGuide={true} />)
  const pick = (name: string, value: string) => fireEvent.change(container.querySelector('select[name="' + name + '"]')!, { target: { value } })
  pick('storage', 'nm790-dm008')
  pick('memory', 'fury64')
  pick('cpu', 'i514400f')
  pick('cooler', 'nautilus360')
  expect(screen.queryByRole('link', { name: '开始装机' })).toBeNull()
  expect(screen.getByRole('button', { name: '换用 North XL' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: '改用 240 mm 水冷' }))
  const selected = resolveBuildRoute(screen.getByRole('link', { name: '开始装机' }).getAttribute('href')!)
  expect(selected.selection).toMatchObject({ cpu: 'i514400f', platform: 'z790', chassis: 'north', cooler: 'nautilus240', memory: 'fury64', storage: 'nm790-dm008' })
  expect(container.querySelector('.build-list')?.textContent).toContain('ST2000DM008')
})

it('shows the PRO memory advisory and repairs the training PSU restriction in one click', () => {
  const { container } = render(<BuildPicker initialSelection={defaultSelection} initialGuide />)
  fireEvent.click(screen.getByRole('radio', { name: /RTX PRO 6000/ }))
  expect(screen.getByText(/本演练.*32 GB.*96 GB.*192 GB/)).toBeTruthy()
  fireEvent.change(container.querySelector('select[name="memory"]')!, { target: { value: 'fury64' } })
  expect(screen.getByText(/本演练.*64 GB.*96 GB/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: '换用 RM1000x' }))
  expect(resolveBuildRoute(screen.getByRole('link', { name: '开始装机' }).getAttribute('href')!).selection.gpu).toBe('rtxpro6000')
})
