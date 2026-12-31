import { useEffect, useRef, useState } from 'react'
import { attachStudioLighting } from './SceneLighting'
import { SceneErrorBoundary } from './SceneErrorBoundary'
import { MacawFallback } from './MacawFallback'
import { useSceneVisibility } from '../../hooks/useSceneVisibility'
import { useMotionPreference } from '../../hooks/useMotionPreference'

const GLIDE_DURATION_SEC = 14

/**
 * MacawScene — Petnook V5.12.2 Cinematic Photorealistic Blue-and-Gold Macaw
 *
 * Implementation classification:
 *   - Default (no `modelUrl`): C. STATIC IMAGE WITH RESTRAINED MOVEMENT
 *     Preserves the approved transparent `/assets/v5/hero-macaw.png` verbatim with
 *     zero stretching, skewing, or distortion — driven by a 14-second seamless
 *     rigid-body glide curve, damped pointer depth, and non-stacking hover/tap sweep.
 *   - With licensed rigged `.glb`/`.gltf` `modelUrl`: A. GENUINE RIGGED 3D MODEL
 *     Lazy-loads Three.js + GLTFLoader + AnimationMixer automatically.
 *
 * Zero React re-renders per frame (direct DOM ref transform updates).
 */
function MacawSceneInner({
  modelUrl = '',
  compact = false,
  enabled = true,
  maxDpr = 1.75,
  pointerTargetRef = null,
  onInteract = null,
  className = '',
}) {
  const hostRef = useRef(null)
  const canvasWrapRef = useRef(null)
  const glideNodeRef = useRef(null)
  const hoverRef = useRef(false)
  const sweepProgressRef = useRef(0) // 0 = inactive, >0..1 active non-stacking manoeuvre
  const pointerSmoothRef = useRef({ x: 0, y: 0 })
  const [webglReady, setWebglReady] = useState(false)

  const { isActive } = useSceneVisibility(hostRef)
  const { reducedMotion } = useMotionPreference()

  const triggerSweep = () => {
    if (!reducedMotion && sweepProgressRef.current <= 0.05) {
      sweepProgressRef.current = 1
    }
    onInteract?.()
  }

  // Smooth 14-second rigid-body soaring glide (direct DOM ref mutation, zero distortion)
  useEffect(() => {
    const node = glideNodeRef.current
    if (!node || webglReady) return undefined

    if (reducedMotion) {
      node.style.transform = 'translate3d(0, 0, 0)'
      return undefined
    }

    if (!isActive) return undefined

    let rafId = 0
    const startTime = performance.now()
    let lastTime = startTime
    let hoverBlend = 0

    const xAmp = compact ? 7 : 26
    const yAmp = compact ? 4 : 9
    const bankAmp = compact ? 2.2 : 3.2

    const tick = () => {
      const now = performance.now()
      const dt = Math.min((now - lastTime) / 1000, 0.05)
      lastTime = now
      const t = (now - startTime) / 1000
      const a = ((t % GLIDE_DURATION_SEC) / GLIDE_DURATION_SEC) * Math.PI * 2

      // Smooth pointer damping (restrained directional influence)
      const targetX = (pointerTargetRef?.current?.x || 0) * (compact ? 4 : 16)
      const targetY = (pointerTargetRef?.current?.y || 0) * (compact ? 2.5 : 8)
      const p = pointerSmoothRef.current
      p.x += (targetX - p.x) * Math.min(1, dt * 4.5)
      p.y += (targetY - p.y) * Math.min(1, dt * 4.5)

      // Smooth hover flourish blend
      const hoverTarget = hoverRef.current ? 1 : 0
      hoverBlend += (hoverTarget - hoverBlend) * Math.min(1, dt * 5)

      // Non-stacking click/tap banking sweep
      let sweepLift = 0
      let sweepBank = 0
      let sweepScale = 0
      if (sweepProgressRef.current > 0) {
        sweepProgressRef.current = Math.max(0, sweepProgressRef.current - dt / 1.15)
        const s = Math.sin(sweepProgressRef.current * Math.PI)
        sweepLift = -s * (compact ? 10 : 20)
        sweepBank = -s * (compact ? 4.5 : 6.5)
        sweepScale = s * 0.055
      }

      // Seamless 14s glide choreography (alternates subtle approach, bank & return)
      const glideX = Math.sin(a) * xAmp
      const glideY = Math.sin(a * 2) * yAmp + Math.cos(a) * (compact ? 1.5 : 3)
      const glideBank = -Math.cos(a) * bankAmp
      const glideScale = 1 + Math.max(0, Math.sin(a - Math.PI * 0.25)) * (compact ? 0.025 : 0.05)

      const x = glideX + p.x
      const y = glideY + p.y + sweepLift - hoverBlend * (compact ? 3 : 6)
      const rot = glideBank + sweepBank - hoverBlend * 1.8
      const scale = glideScale + sweepScale + hoverBlend * 0.035

      node.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(4)})`
      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [reducedMotion, isActive, webglReady, pointerTargetRef, compact])

  // Priority A slot: genuine rigged GLB/GLTF loader when `modelUrl` is provided
  useEffect(() => {
    if (!modelUrl || !enabled || !isActive || reducedMotion) return undefined
    const container = canvasWrapRef.current
    if (!container) return undefined

    let disposed = false
    let rafId = 0
    let cleanup = () => {}

    Promise.all([
      import('three'),
      import('three/examples/jsm/loaders/GLTFLoader.js'),
    ])
      .then(([THREE, { GLTFLoader }]) => {
        if (disposed || !container) return

        const width = Math.max(120, container.clientWidth)
        const height = Math.max(90, container.clientHeight)
        const scene = new THREE.Scene()
        const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 60)
        camera.position.set(0, 0.3, 5.2)

        const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
        renderer.setPixelRatio(Math.min(maxDpr, window.devicePixelRatio || 1))
        renderer.setSize(width, height)
        renderer.outputColorSpace = THREE.SRGBColorSpace

        const lighting = attachStudioLighting(THREE, scene, { enableShadows: false })
        const loader = new GLTFLoader()

        loader.load(
          modelUrl,
          (gltf) => {
            if (disposed) return
            scene.add(gltf.scene)
            const mixer = gltf.animations?.length ? new THREE.AnimationMixer(gltf.scene) : null
            if (mixer && gltf.animations[0]) {
              mixer.clipAction(gltf.animations[0]).play()
            }

            const domCanvas = renderer.domElement
            domCanvas.style.width = '100%'
            domCanvas.style.height = '100%'
            domCanvas.style.display = 'block'
            container.innerHTML = ''
            container.appendChild(domCanvas)
            setWebglReady(true)

            let lastTime = performance.now()
            const animate = () => {
              if (disposed) return
              const now = performance.now()
              const dt = Math.min((now - lastTime) / 1000, 0.05)
              lastTime = now
              if (mixer) mixer.update(dt)
              renderer.render(scene, camera)
              rafId = requestAnimationFrame(animate)
            }
            animate()

            cleanup = () => {
              lighting.dispose()
              renderer.dispose()
              if (domCanvas.parentNode === container) {
                container.removeChild(domCanvas)
              }
            }
          },
          undefined,
          () => {
            if (!disposed) setWebglReady(false)
          },
        )
      })
      .catch(() => {
        if (!disposed) setWebglReady(false)
      })

    return () => {
      disposed = true
      if (rafId) cancelAnimationFrame(rafId)
      cleanup()
      setWebglReady(false)
    }
  }, [modelUrl, enabled, isActive, reducedMotion, maxDpr])

  return (
    <div
      ref={hostRef}
      role="button"
      tabIndex={0}
      aria-label="Blue-and-gold macaw — press Enter or Space for a gentle banking glide"
      data-scene-mode={webglReady ? 'realtime-rigged-3d' : 'photographic-glide'}
      className={`mp-macaw-scene ${reducedMotion ? 'is-reduced' : 'is-gliding'} ${className}`.trim()}
      onPointerEnter={() => {
        hoverRef.current = true
      }}
      onPointerLeave={() => {
        hoverRef.current = false
      }}
      onClick={triggerSweep}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          triggerSweep()
        }
      }}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        cursor: 'pointer',
        pointerEvents: 'auto',
      }}
    >
      {modelUrl && (
        <div
          ref={canvasWrapRef}
          style={{
            width: '100%',
            height: '100%',
            display: webglReady ? 'block' : 'none',
          }}
        />
      )}
      {!webglReady && (
        <div
          ref={glideNodeRef}
          style={{
            width: '100%',
            height: '100%',
            willChange: reducedMotion ? 'auto' : 'transform',
            transformOrigin: 'center center',
          }}
        >
          <MacawFallback />
        </div>
      )}
    </div>
  )
}

export function MacawScene(props) {
  return (
    <SceneErrorBoundary fallback={<MacawFallback />}>
      <MacawSceneInner {...props} />
    </SceneErrorBoundary>
  )
}
