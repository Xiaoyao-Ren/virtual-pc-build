import { fanPivot } from './post-timeline'
import { useContext, useLayoutEffect, useMemo, useRef } from 'react'
import { Html } from '@react-three/drei'
import { createPortal, useFrame, useThree } from '@react-three/fiber'
import { CanvasTexture, Frustum, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, SRGBColorSpace, Vector3, type Material, type Object3D } from 'three'
import { evalCond } from '../engine/cond'
import { drawMonitorScreen, monitorImage, screenHeight, screenWidth } from './monitor-screen'
import { setFanMoving } from './sound'
import { postLeds, PostTimelineContext, type PostTimeline } from './post-timeline'

function isVisible(node: Object3D): boolean {
  for (let parent: Object3D | null = node; parent; parent = parent.parent) if (!parent.visible) return false
  return true
}

// The instance owns its runtime material. The cached GLB and precompile copies keep theirs.
function bindMaterial(mesh: Mesh, material: Material) {
  const original = mesh.material
  mesh.material = material
  return () => { mesh.material = original; material.dispose() }
}

function Lamp({ mesh, on }: { mesh: Mesh; on: boolean }) {
  const invalidate = useThree(state => state.invalidate)
  useLayoutEffect(() => {
    if (!on || !(mesh.material instanceof MeshStandardMaterial)) return
    const lit = mesh.material.clone()
    lit.emissive.set(lit.userData.litColor)
    const restore = bindMaterial(mesh, lit)
    invalidate()
    return () => { restore(); invalidate() }
  }, [mesh, on, invalidate])
  return null
}

function Screen({ mesh, timeline }: { mesh: Mesh; timeline: PostTimeline }) {
  const invalidate = useThree(state => state.invalidate)
  const surface = useRef<{ ctx: CanvasRenderingContext2D; texture: CanvasTexture; lastImage?: string } | null>(null)
  useLayoutEffect(() => {
    const canvas = document.createElement('canvas')
    canvas.width = screenWidth
    canvas.height = screenHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const texture = new CanvasTexture(canvas)
    texture.flipY = false
    texture.colorSpace = SRGBColorSpace
    const restore = bindMaterial(mesh, new MeshBasicMaterial({ map: texture, toneMapped: false }))
    surface.current = { ctx, texture }
    return () => {
      surface.current = null
      restore()
      texture.dispose()
    }
  }, [mesh])
  const { screen, build, content } = timeline
  const image = useMemo(() => monitorImage(screen, build, content.bios), [screen, build, content.bios])
  useLayoutEffect(() => {
    const lcd = surface.current
    if (!lcd) return
    // Repeated commands may create a new build with identical visible fields.
    const key = JSON.stringify(image)
    if (key === lcd.lastImage) return
    drawMonitorScreen(lcd.ctx, image)
    lcd.texture.needsUpdate = true
    lcd.lastImage = key
    invalidate()
  }, [mesh, image, invalidate])
  return null
}

export function PostEffects({ nodes, timeline, part }: { part?: string; nodes: Map<string, Object3D>; timeline: PostTimeline }) {
  const invalidate = useThree(state => state.invalidate)
  const { build, post, content } = timeline
  const effects = content.postEffects
  const rotors = useMemo(() => Object.entries(effects?.fans ?? {}).flatMap(([name, path]) => {
    const pivotName = fanPivot(name, part)
    const pivot = pivotName ? nodes.get(pivotName) : undefined
    const rawAxis = pivot?.userData.axis
    if (!pivot || !Array.isArray(rawAxis) || rawAxis.length !== 3 || !rawAxis.every(Number.isFinite)) return []
    const axis = new Vector3().fromArray(rawAxis)
    if (Math.abs(axis.lengthSq() - 1) > 1e-6) return []
    const blades: Mesh[] = []
    pivot.traverse(node => { if (node instanceof Mesh) blades.push(node) })
    return [{ pivot, blades, axis, path }]
  }), [nodes, effects, part])
  const powered = useMemo(() => build.flags['power.on'] && (post.outcome === 'ok' || post.outcome === 'no-display')
    ? rotors.filter(rotor => evalCond(rotor.path, build)) : [], [build, post.outcome, rotors])
  useLayoutEffect(() => () => setFanMoving(nodes, false), [nodes])
  useLayoutEffect(() => {
    const wake = () => {
      if (!document.hidden && powered.some(({ pivot }) => isVisible(pivot))) invalidate()
      else setFanMoving(nodes, false)
    }
    wake()
    if (!powered.length) return
    document.addEventListener('visibilitychange', wake)
    return () => document.removeEventListener('visibilitychange', wake)
  }, [nodes, powered, invalidate])
  const projection = useMemo(() => new Matrix4(), [])
  const frustum = useMemo(() => new Frustum(), [])
  useFrame(({ camera }, delta) => {
    if (!powered.length || document.hidden) return
    camera.updateWorldMatrix(true, false)
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem)
    let moving = false
    for (const { pivot, axis, blades } of powered) {
      if (!isVisible(pivot)) continue
      pivot.updateWorldMatrix(true, true)
      if (!blades.some(mesh => mesh.visible && frustum.intersectsObject(mesh))) continue
      // A slow illustrative rotation keeps individual blades legible and avoids aliasing.
      pivot.rotateOnAxis(axis, Math.min(delta, 1 / 30) * 12)
      moving = true
    }
    setFanMoving(nodes, moving)
    if (moving) invalidate()
  })
  const dram = nodes.get('LED_mb.qled.DRAM')
  const powerLamp = nodes.get('LED_case.power')
  const screen = nodes.get('SCREEN_monitor')
  return <>
    {postLeds.map(led => {
      const mesh = nodes.get('LED_mb.qled.' + led)
      return mesh instanceof Mesh && <Lamp key={led} mesh={mesh} on={timeline.lit === led} />
    })}
    {timeline.training && timeline.checking && timeline.lit === 'DRAM' && dram && createPortal(
      <Html wrapperClass="post-training-label" zIndexRange={[1, 0]} style={{ pointerEvents: 'none' }}>
        <span>演练已加速</span>
      </Html>, dram)}
    {effects && powerLamp instanceof Mesh && <Lamp mesh={powerLamp} on={post.outcome !== 'no-post' && evalCond(effects.casePowerLight, build)} />}
    {screen instanceof Mesh && <Screen mesh={screen} timeline={timeline} />}
  </>
}

// Canvas bridges the application context into R3F, including nested part portals.
export function ModelPostEffects({ nodes, part }: { part?: string; nodes: Map<string, Object3D> }) {
  const timeline = useContext(PostTimelineContext)
  return timeline && <PostEffects nodes={nodes} timeline={timeline} part={part} />
}
