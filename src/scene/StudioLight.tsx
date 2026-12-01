import { useLayoutEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { BackSide, BoxGeometry, DoubleSide, type DirectionalLight, Mesh, MeshBasicMaterial, PlaneGeometry, PMREMGenerator, Scene, type WebGLRenderTarget } from 'three'

// Most parts are dark metal. Metal shows only what it reflects, so without a
// studio around it the case, PSU and heatsinks render as black silhouettes.
const panels: { at: [number, number, number]; size: [number, number]; glow: number }[] = [
  { at: [0, 5, 0], size: [5, 5], glow: 1.8 },
  { at: [-5, 1.5, 2], size: [4, 5], glow: 1.8 },
  { at: [5, 2, -1], size: [3, 5], glow: 1.3 },
  { at: [0, 2, 5], size: [6, 2.5], glow: 1.4 },
  { at: [1, 2.5, -5], size: [6, 2.5], glow: 1.2 },
]

function studioScene() {
  const studio = new Scene()
  const room = new Mesh(new BoxGeometry(11, 11, 11), new MeshBasicMaterial({ color: '#8b9398', side: BackSide }))
  studio.add(room)
  for (const { at, size, glow } of panels) {
    const panel = new Mesh(new PlaneGeometry(...size), new MeshBasicMaterial({ side: DoubleSide }))
    panel.material.color.setScalar(glow)
    panel.position.set(...at)
    panel.lookAt(0, 0, 0)
    studio.add(panel)
  }
  return studio
}

// Light that stays over the viewer's left shoulder, so the face being worked on
// is lit from every view, including inside the case.
const overShoulder = [-0.45, 0.6, 1] as const

export function StudioLight() {
  const get = useThree(state => state.get)
  const key = useRef<DirectionalLight>(null)
  useLayoutEffect(() => {
    const { gl, scene, invalidate } = get()
    let target: WebGLRenderTarget
    function light() {
      const generator = new PMREMGenerator(gl)
      const studio = studioScene()
      target = generator.fromScene(studio, 0.03)
      generator.dispose()
      studio.traverse(node => {
        if (!(node instanceof Mesh)) return
        node.geometry.dispose()
        node.material.dispose()
      })
      scene.environment = target.texture
      scene.environmentIntensity = 0.7
      invalidate()
    }
    function relight() {
      target.dispose()
      light()
    }
    light()
    // The reflections live only on the GPU. A phone can drop them in the background.
    gl.domElement.addEventListener('webglcontextrestored', relight)
    return () => {
      gl.domElement.removeEventListener('webglcontextrestored', relight)
      scene.environment = null
      target.dispose()
    }
  }, [get])
  useFrame(({ camera }) => {
    key.current?.position.set(...overShoulder).applyQuaternion(camera.quaternion)
  })
  return <>
    <hemisphereLight args={['#fffdf7', '#a7b4bb', 1.1]} />
    <directionalLight position={[-0.3, 0.6, 0.4]} intensity={1.1} />
    <directionalLight position={[0.4, 0.3, -0.4]} intensity={0.6} />
    <directionalLight ref={key} intensity={0.6} />
  </>
}
