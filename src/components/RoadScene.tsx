import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'

// Original geometry; no remote models or textures are required.
export default function RoadScene() {
  const host = useRef<HTMLDivElement>(null)
  const [unavailable, setUnavailable] = useState(false)
  useEffect(() => {
    const container = host.current
    if (!container) return
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      const fallback = requestAnimationFrame(() => setUnavailable(true))
      return () => cancelAnimationFrame(fallback)
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.setClearColor(0, 0)
    container.appendChild(renderer.domElement)
    const scene = new THREE.Scene()
    const camera = new THREE.OrthographicCamera(-8, 8, 7, -7, 0.1, 100)
    camera.position.set(11, 10, 13)
    camera.lookAt(0, 0, 0)
    scene.add(new THREE.AmbientLight(0xfff5e6, 2.2))
    const sun = new THREE.DirectionalLight(0xffe1b4, 4)
    sun.position.set(-4, 12, 6)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10 })
    sun.shadow.normalBias = 0.04
    scene.add(sun)
    const fill = new THREE.DirectionalLight(0xffffff, 1.3)
    fill.position.set(8, 4, -6)
    scene.add(fill)
    const world = new THREE.Group()
    scene.add(world)
    const materials: THREE.MeshStandardMaterial[] = []
    const material = (color: string, metalness = 0, roughness = 0.65) => {
      const mat = new THREE.MeshStandardMaterial({ color, metalness, roughness })
      materials.push(mat)
      return mat
    }
    const cream = material('#ded6c4'),
      light = material('#f5f2eb'),
      orange = material('#FF6B35', 0.25, 0.28)
    const ink = material('#242726'),
      rubber = material('#161817'),
      glass = material('#425853', 0.5, 0.2)
    const peach = material('#FF9F73'),
      silver = material('#a8aaa3', 0.55, 0.3),
      green = material('#777e55')
    const mesh = (
      geometry: THREE.BufferGeometry,
      mat: THREE.Material,
      parent: THREE.Object3D,
      x: number,
      y: number,
      z: number,
    ) => {
      const object = new THREE.Mesh(geometry, mat)
      object.position.set(x, y, z)
      object.castShadow = true
      object.receiveShadow = true
      parent.add(object)
      return object
    }
    const box = (
      w: number,
      h: number,
      d: number,
      mat: THREE.Material,
      parent: THREE.Object3D,
      x: number,
      y: number,
      z: number,
    ) => mesh(new THREE.BoxGeometry(w, h, d), mat, parent, x, y, z)
    box(11.6, 0.55, 8.1, cream, world, 0, -0.42, 0)
    box(11.6, 0.12, 3.7, ink, world, 0, -0.1, 0.5)
    for (let x = -5; x < 6; x += 1.35)
      box(0.72, 0.025, 0.06, light, world, x, -0.025, 0.5)
    for (const z of [-1.28, 2.28]) box(11.5, 0.1, 0.2, light, world, 0, -0.02, z)
    for (const [x, z, w, h] of [
      [-3.7, -2.9, 2.1, 1.45],
      [-1.7, -3, 1.4, 0.8],
      [3.8, -3, 1.3, 1.8],
    ]) {
      box(w, h, 1.25, light, world, x, h / 2 - 0.13, z)
      box(w + 0.12, 0.1, 1.4, cream, world, x, h - 0.07, z)
      for (let i = 0; i < 2; i++)
        box(0.3, 0.45, 0.025, glass, world, x - 0.3 + i * 0.65, h * 0.55, z + 0.635)
    }
    const palm = (x: number, z: number, height: number) => {
      const tree = new THREE.Group()
      tree.position.set(x, 0, z)
      world.add(tree)
      mesh(
        new THREE.CylinderGeometry(0.07, 0.13, height, 7),
        cream,
        tree,
        0,
        height / 2,
        0,
      )
      for (let i = 0; i < 7; i++) {
        const leaf = mesh(
          new THREE.SphereGeometry(1, 8, 6),
          green,
          tree,
          Math.cos(i) * 0.42,
          height,
          Math.sin(i) * 0.42,
        )
        leaf.scale.set(0.16, 0.07, 0.85)
        leaf.rotation.set(0.2, -i + Math.PI / 2, 0.12)
      }
    }
    palm(-4.6, 3.05, 2.35)
    palm(4.6, 2.9, 2.9)
    palm(1.2, -2.8, 2.5)
    const truck = new THREE.Group()
    truck.position.set(0, 0, 1.12)
    world.add(truck)
    const wheel = (
      parent: THREE.Object3D,
      x: number,
      y: number,
      z: number,
      radius: number,
    ) => {
      mesh(
        new THREE.CylinderGeometry(radius, radius, 0.19, 16),
        rubber,
        parent,
        x,
        y,
        z,
      ).rotation.x = Math.PI / 2
      mesh(
        new THREE.CylinderGeometry(radius * 0.48, radius * 0.48, 0.205, 12),
        silver,
        parent,
        x,
        y,
        z,
      ).rotation.x = Math.PI / 2
    }
    box(4.5, 0.24, 1.35, ink, truck, 0, 0.43, 0)
    box(3.05, 0.13, 1.65, silver, truck, -0.66, 0.73, 0)
    for (const z of [-0.8, 0.8]) box(3.05, 0.13, 0.07, orange, truck, -0.66, 0.82, z)
    box(1.35, 0.9, 1.42, orange, truck, 1.53, 0.94, 0)
    box(1.05, 0.65, 1.34, orange, truck, 1.38, 1.65, 0)
    box(0.035, 0.43, 1.13, glass, truck, 1.92, 1.66, 0)
    for (const z of [-0.68, 0.68]) {
      box(0.8, 0.39, 0.025, glass, truck, 1.34, 1.68, z)
      box(0.29, 0.04, 0.04, ink, truck, 1.06, 1.17, z * 1.06)
      box(0.15, 0.24, 0.15, ink, truck, 1.91, 1.5, z * 1.2)
    }
    box(0.1, 0.18, 1.5, silver, truck, 2.23, 0.65, 0)
    box(0.08, 0.16, 0.7, ink, truck, 2.23, 1, 0)
    for (const z of [-0.53, 0.53]) box(0.09, 0.17, 0.25, light, truck, 2.23, 1, z)
    box(0.25, 0.09, 0.85, ink, truck, 1.36, 2.03, 0)
    const beacon = material('#FF9F73')
    beacon.emissive.set('#FF6B35')
    for (const z of [-0.31, 0.31])
      mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.14, 12), beacon, truck, 1.36, 2.14, z)
    for (const x of [-1.65, -0.65, 1.55])
      for (const z of [-0.72, 0.72]) wheel(truck, x, 0.36, z, 0.35)
    const car = new THREE.Group()
    car.position.set(-0.65, 0.87, 0)
    truck.add(car)
    box(2.35, 0.38, 1.02, light, car, 0, 0.35, 0)
    box(1.28, 0.4, 0.92, glass, car, -0.06, 0.73, 0)
    box(1.35, 0.06, 0.97, light, car, -0.06, 0.96, 0)
    for (const z of [-0.47, 0.47]) box(0.06, 0.4, 0.025, light, car, -0.05, 0.73, z)
    for (const x of [-0.77, 0.78])
      for (const z of [-0.51, 0.51]) wheel(car, x, 0.22, z, 0.21)
    const pin = new THREE.Group()
    pin.position.set(-0.5, 3.6, 0.8)
    world.add(pin)
    mesh(new THREE.TorusGeometry(0.3, 0.105, 8, 24), orange, pin, 0, 0, 0).rotation.y =
      0.55
    mesh(new THREE.ConeGeometry(0.16, 0.37, 3), orange, pin, 0, -0.4, 0).rotation.z =
      Math.PI
    for (const x of [-4, -3.4]) {
      mesh(new THREE.ConeGeometry(0.13, 0.37, 8), orange, world, x, 0.18, -0.8)
      box(0.32, 0.05, 0.32, ink, world, x, 0.025, -0.8)
    }
    box(1.5, 0.06, 0.5, peach, world, 2.7, 0.45, 3.1)
    for (const x of [2.15, 3.25]) box(0.08, 0.5, 0.35, ink, world, x, 0.2, 3.1)
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reduced = motionQuery.matches,
      visible = true,
      frame = 0,
      last = 0,
      time = 0,
      pointerX = 0,
      pointerY = 0
    const render = () => renderer.render(scene, camera)
    const resize = () => {
      const { width, height } = container.getBoundingClientRect()
      renderer.setSize(width, height)
      const aspect = width / Math.max(height, 1),
        size = aspect < 1 ? 7.8 : 6.4
      camera.left = -size * aspect
      camera.right = size * aspect
      camera.top = size
      camera.bottom = -size
      camera.updateProjectionMatrix()
      render()
    }
    const animate = (now: number) => {
      if (!visible || document.hidden || reduced) {
        frame = 0
        return
      }
      const delta = Math.min((now - last) / 1000, 0.05)
      last = now
      time += delta
      world.rotation.y += (pointerX * 0.11 - world.rotation.y) * Math.min(delta * 3, 1)
      world.rotation.x += (pointerY * 0.025 - world.rotation.x) * Math.min(delta * 3, 1)
      truck.position.x = Math.sin(time * 0.38) * 0.65
      pin.position.x = truck.position.x - 0.5
      pin.position.y = 3.6 + Math.sin(time * 1.5) * 0.1
      beacon.emissiveIntensity = 0.45 + Math.sin(time * 3) * 0.25
      render()
      frame = requestAnimationFrame(animate)
    }
    const start = () => {
      if (!frame && visible && !document.hidden && !reduced) {
        last = performance.now()
        frame = requestAnimationFrame(animate)
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      start()
    })
    observer.observe(container)
    const resizer = new ResizeObserver(resize)
    resizer.observe(container)
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return
      const rect = container.getBoundingClientRect()
      pointerX = (event.clientX - rect.left) / rect.width - 0.5
      pointerY = (event.clientY - rect.top) / rect.height - 0.5
    }
    const leave = () => {
      pointerX = 0
      pointerY = 0
    }
    const motionChange = () => {
      reduced = motionQuery.matches
      start()
      render()
    }
    const lost = (event: Event) => {
      event.preventDefault()
      setUnavailable(true)
      visible = false
    }
    container.addEventListener('pointermove', move)
    container.addEventListener('pointerleave', leave)
    renderer.domElement.addEventListener('webglcontextlost', lost)
    motionQuery.addEventListener('change', motionChange)
    document.addEventListener('visibilitychange', start)
    resize()
    start()
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      resizer.disconnect()
      container.removeEventListener('pointermove', move)
      container.removeEventListener('pointerleave', leave)
      motionQuery.removeEventListener('change', motionChange)
      document.removeEventListener('visibilitychange', start)
      renderer.domElement.removeEventListener('webglcontextlost', lost)
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) object.geometry.dispose()
      })
      materials.forEach((mat) => mat.dispose())
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [])
  return (
    <div
      ref={host}
      className="road-canvas"
      role="img"
      aria-label="Orange recovery truck carrying a car through a miniature palm-lined streetscape"
    >
      {unavailable && (
        <div className="scene-fallback">
          <span>↗</span>
          <strong>
            A little help.
            <br />A lot of relief.
          </strong>
          <p>TowNow roadside recovery</p>
        </div>
      )}
    </div>
  )
}
