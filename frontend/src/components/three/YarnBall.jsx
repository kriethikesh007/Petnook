import { useEffect, useRef, useState } from 'react'
import { attachStudioLighting } from './SceneLighting'
import { SceneErrorBoundary } from './SceneErrorBoundary'
import { useSceneVisibility } from '../../hooks/useSceneVisibility'

/**
 * Generates procedural knitted wool bump & color-variation textures on an offscreen canvas.
 * Produces rich tactile yarn fiber detail with zero external network downloads.
 */
function createYarnTextures(THREE) {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = '#f3f1ee'
  ctx.fillRect(0, 0, size, size)

  // Layered diagonal wool strand strokes
  for (let i = 0; i < 420; i += 1) {
    const y = (i / 420) * size
    const shade = 224 + Math.floor(Math.sin(i * 0.7) * 16)
    ctx.strokeStyle = `rgb(${shade}, ${shade - 2}, ${shade - 4})`
    ctx.lineWidth = 3 + (i % 4)
    ctx.beginPath()
    ctx.moveTo(0, y)
    for (let x = 0; x <= size; x += 32) {
      const wave = Math.sin((x / size) * Math.PI * 6 + i * 0.35) * 4.5
      ctx.lineTo(x, y + wave)
    }
    ctx.stroke()
  }

  // Subtle cross-woven wool fibers
  for (let j = 0; j < 260; j += 1) {
    const x = (j / 260) * size
    ctx.strokeStyle = j % 2 === 0 ? 'rgba(255,255,255,0.45)' : 'rgba(180,175,170,0.22)'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x + (j % 2 === 0 ? 18 : -18), size)
    ctx.stroke()
  }

  const map = new THREE.CanvasTexture(canvas)
  map.wrapS = THREE.RepeatWrapping
  map.wrapT = THREE.RepeatWrapping
  map.repeat.set(2, 2)
  map.colorSpace = THREE.SRGBColorSpace

  const bumpMap = new THREE.CanvasTexture(canvas)
  bumpMap.wrapS = THREE.RepeatWrapping
  bumpMap.wrapT = THREE.RepeatWrapping
  bumpMap.repeat.set(2, 2)

  return { map, bumpMap }
}

/**
 * YarnBall — Genuine REAL-TIME 3D interactive white wool yarn ball powered by Three.js.
 *
 * Features:
 * - Real spherical geometry + 11 layered angled torus yarn wrap bands
 * - Procedural 512x512 knitted wool bump & albedo canvas textures
 * - Loose trailing 3D curved wool thread (`CatmullRomCurve3` + `TubeGeometry`)
 * - Studio key / fill / rim lighting matching the #D0101A red hero
 * - Gentle continuous idle rotation, pointer hover spin boost, click/tap bounce spring
 * - Keyboard accessible (`Enter` / `Space` triggers playful bounce)
 * - Automatic WebGL loss recovery, off-screen suspension, and static `hero-yarn.jpg` fallback
 */
function YarnBallInner({
  size = 132,
  enabled = true,
  maxDpr = 1.75,
  enableShadows = false,
  pointerTargetRef = null,
  onInteract = null,
  className = '',
}) {
  const hostRef = useRef(null)
  const canvasWrapRef = useRef(null)
  const [webglActive, setWebglActive] = useState(false)
  const hoveredRef = useRef(false)
  const bounceVelRef = useRef(0)
  const bounceYRef = useRef(0)
  const spinBoostRef = useRef(0)
  const { isActive } = useSceneVisibility(hostRef)

  const triggerBounce = () => {
    bounceVelRef.current = 0.095
    spinBoostRef.current = 0.12
    onInteract?.('yarn')
  }

  useEffect(() => {
    if (!enabled || !isActive) return undefined
    const container = canvasWrapRef.current
    if (!container) return undefined

    let disposed = false
    let rafId = 0
    let renderer = null
    let cleanupResources = () => {}

    import('three')
      .then((THREE) => {
        if (disposed || !container) return

        const width = Math.max(48, container.clientWidth || size)
        const height = Math.max(48, container.clientHeight || size)

        const scene = new THREE.Scene()
        const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40)
        camera.position.set(0, 0.15, 3.85)

        renderer = new THREE.WebGLRenderer({
          alpha: true,
          antialias: true,
          powerPreference: 'high-performance',
        })
        renderer.setPixelRatio(Math.min(maxDpr, window.devicePixelRatio || 1))
        renderer.setSize(width, height)
        renderer.outputColorSpace = THREE.SRGBColorSpace

        const lighting = attachStudioLighting(THREE, scene, { enableShadows })
        const { map, bumpMap } = createYarnTextures(THREE)

        const yarnGroup = new THREE.Group()
        scene.add(yarnGroup)

        const coreMat = new THREE.MeshStandardMaterial({
          color: 0xf7f5f2,
          map,
          bumpMap,
          bumpScale: 0.045,
          roughness: 0.88,
          metalness: 0.02,
        })

        const coreGeo = new THREE.SphereGeometry(0.86, 36, 28)
        const coreMesh = new THREE.Mesh(coreGeo, coreMat)
        yarnGroup.add(coreMesh)

        const strandGeo = new THREE.TorusGeometry(0.875, 0.058, 12, 52)
        const strandMeshes = []
        const wrapAngles = [
          [0.2, 0.1, 0.0],
          [0.85, 0.4, 0.3],
          [-0.65, 0.9, 0.1],
          [1.25, -0.35, 0.65],
          [-1.1, -0.5, 0.4],
          [0.45, 1.35, -0.5],
          [-0.35, 1.1, 1.2],
          [1.55, 0.75, -0.2],
          [0.05, -1.25, 0.8],
          [-0.85, 0.2, 1.45],
          [0.95, -0.95, -0.8],
        ]

        wrapAngles.forEach(([rx, ry, rz], idx) => {
          const mat = new THREE.MeshStandardMaterial({
            color: idx % 2 === 0 ? 0xffffff : 0xebe6e0,
            bumpMap,
            bumpScale: 0.032,
            roughness: 0.92,
            metalness: 0.01,
          })
          const mesh = new THREE.Mesh(strandGeo, mat)
          mesh.rotation.set(rx, ry, rz)
          mesh.scale.setScalar(0.99 + (idx % 3) * 0.018)
          yarnGroup.add(mesh)
          strandMeshes.push({ mesh, mat })
        })

        // Trailing loose wool thread
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.18, -0.78, 0.36),
          new THREE.Vector3(0.32, -1.04, 0.48),
          new THREE.Vector3(0.08, -1.22, 0.24),
          new THREE.Vector3(-0.22, -1.16, 0.12),
        ])
        const tailGeo = new THREE.TubeGeometry(curve, 20, 0.032, 8, false)
        const tailMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.92,
          metalness: 0.0,
        })
        const tailMesh = new THREE.Mesh(tailGeo, tailMat)
        yarnGroup.add(tailMesh)

        const domCanvas = renderer.domElement
        domCanvas.style.width = '100%'
        domCanvas.style.height = '100%'
        domCanvas.style.display = 'block'
        domCanvas.setAttribute('aria-hidden', 'true')

        const onContextLost = (e) => {
          e.preventDefault()
          setWebglActive(false)
        }
        domCanvas.addEventListener('webglcontextlost', onContextLost, false)

        container.innerHTML = ''
        container.appendChild(domCanvas)
        setWebglActive(true)

        const startTime = performance.now()
        let lastTime = startTime

        const animate = () => {
          if (disposed) return
          const now = performance.now()
          const dt = Math.min((now - lastTime) / 1000, 0.05)
          lastTime = now
          const t = (now - startTime) / 1000

          // Hover + click spring bounce physics
          const gravity = -0.0068
          bounceVelRef.current += gravity
          bounceYRef.current += bounceVelRef.current
          if (bounceYRef.current < 0) {
            bounceYRef.current = 0
            if (Math.abs(bounceVelRef.current) > 0.012) {
              bounceVelRef.current *= -0.42
            } else {
              bounceVelRef.current = 0
            }
          }

          spinBoostRef.current *= 0.94
          const hoverSpeed = hoveredRef.current ? 0.95 : 0.34
          const ptrX = pointerTargetRef?.current?.x || 0
          const ptrY = pointerTargetRef?.current?.y || 0

          yarnGroup.rotation.y += (hoverSpeed + spinBoostRef.current) * dt
          yarnGroup.rotation.x = Math.sin(t * 0.7) * 0.14 + ptrY * 0.18
          yarnGroup.rotation.z = Math.cos(t * 0.55) * 0.08 - ptrX * 0.12
          yarnGroup.position.y = Math.sin(t * 1.45) * 0.06 + bounceYRef.current * 2.2
          yarnGroup.position.x = ptrX * 0.14

          renderer.render(scene, camera)
          rafId = requestAnimationFrame(animate)
        }
        animate()

        cleanupResources = () => {
          domCanvas.removeEventListener('webglcontextlost', onContextLost)
          coreGeo.dispose()
          coreMat.dispose()
          strandGeo.dispose()
          strandMeshes.forEach(({ mat }) => mat.dispose())
          tailGeo.dispose()
          tailMat.dispose()
          map.dispose()
          bumpMap.dispose()
          lighting.dispose()
          renderer.dispose()
          if (domCanvas.parentNode === container) {
            container.removeChild(domCanvas)
          }
        }
      })
      .catch(() => {
        if (!disposed) setWebglActive(false)
      })

    return () => {
      disposed = true
      if (rafId) cancelAnimationFrame(rafId)
      cleanupResources()
      setWebglActive(false)
    }
  }, [enabled, isActive, maxDpr, enableShadows, pointerTargetRef, size])

  return (
    <div
      ref={hostRef}
      role="button"
      tabIndex={0}
      aria-label="Interactive 3D yarn ball — press Enter or Space to bounce"
      className={`mp-yarn-ball ${className}`.trim()}
      data-scene-mode={webglActive ? 'realtime-3d' : 'static-fallback'}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        cursor: 'pointer',
        pointerEvents: 'auto',
        borderRadius: '50%',
        touchAction: 'manipulation',
      }}
      onPointerEnter={() => {
        hoveredRef.current = true
      }}
      onPointerLeave={() => {
        hoveredRef.current = false
      }}
      onClick={triggerBounce}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          triggerBounce()
        }
      }}
    >
      <div
        ref={canvasWrapRef}
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          zIndex: 2,
          opacity: webglActive ? 1 : 0,
          transition: 'opacity 280ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      />
      {!webglActive && (
        <img
          src="/assets/v5/hero-yarn.jpg"
          alt=""
          aria-hidden="true"
          fetchPriority="high"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            WebkitMaskImage: 'radial-gradient(circle at 50% 50%, #000 58%, transparent 74%)',
            maskImage: 'radial-gradient(circle at 50% 50%, #000 58%, transparent 74%)',
            pointerEvents: 'none',
          }}
        />
      )}
    </div>
  )
}

export function YarnBall(props) {
  const fallback = (
    <img
      src="/assets/v5/hero-yarn.jpg"
      alt=""
      aria-hidden="true"
      style={{
        width: '100%',
        height: '100%',
        objectFit: 'contain',
        WebkitMaskImage: 'radial-gradient(circle at 50% 50%, #000 58%, transparent 74%)',
        maskImage: 'radial-gradient(circle at 50% 50%, #000 58%, transparent 74%)',
      }}
    />
  )

  return (
    <SceneErrorBoundary fallback={fallback}>
      <YarnBallInner {...props} />
    </SceneErrorBoundary>
  )
}
