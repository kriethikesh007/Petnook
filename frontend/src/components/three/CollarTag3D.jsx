import { useEffect, useRef, useState } from 'react'
import { attachStudioLighting } from './SceneLighting'
import { SceneErrorBoundary } from './SceneErrorBoundary'
import { useSceneVisibility } from '../../hooks/useSceneVisibility'
import { useMotionPreference } from '../../hooks/useMotionPreference'

function StaticCollarTagFallback({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Petnook collar tag"
      style={{
        width: '100%',
        height: '100%',
        border: 0,
        padding: 0,
        background: 'transparent',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
      }}
    >
      <svg width="64" height="78" viewBox="0 0 64 78" fill="none" aria-hidden="true">
        <circle cx="32" cy="11" r="7" stroke="#D4D4D8" strokeWidth="3.5" fill="none" />
        <defs>
          <radialGradient id="collarRedGrad" cx="35%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#FF4F59" />
            <stop offset="52%" stopColor="#D0101A" />
            <stop offset="100%" stopColor="#8A0810" />
          </radialGradient>
        </defs>
        <circle cx="32" cy="44" r="24" fill="url(#collarRedGrad)" stroke="#E4E4E7" strokeWidth="2.6" />
        <g fill="#FFFFFF" opacity="0.96">
          <ellipse cx="22" cy="39" rx="3" ry="4" transform="rotate(-18 22 39)" />
          <ellipse cx="28.5" cy="34.5" rx="2.9" ry="4.1" transform="rotate(-6 28.5 34.5)" />
          <ellipse cx="35.5" cy="34.7" rx="2.9" ry="4.1" transform="rotate(8 35.5 34.7)" />
          <ellipse cx="42" cy="39.5" rx="3" ry="4" transform="rotate(20 42 39.5)" />
          <path d="M32 41.5c-4.8 0-8.6 3.9-8.6 7.9 0 2.8 2 4.8 4.6 4.8 1.5 0 2.6-.6 4-.6s2.5.6 4 .6c2.6 0 4.6-2 4.6-4.8 0-4-3.8-7.9-8.6-7.9Z" />
        </g>
      </svg>
    </button>
  )
}

/**
 * CollarTag3D — Signature REAL-TIME STATIC 3D metallic red Petnook collar tag.
 *
 * Built procedurally in Three.js (zero external GLB downloads):
 * - Glossy bevelled crimson-red metallic disc (`MeshPhysicalMaterial`)
 * - Polished silver outer rim + jump ring
 * - Embossed white 3D paw pad geometry on the front face
 * - Gentle pendulum swing, hover tilt, and click/tap swing physics
 * - Automatically falls back to crisp SVG under reduced motion or WebGL loss
 */
function CollarTag3DInner({ className = '' }) {
  const hostRef = useRef(null)
  const canvasWrapRef = useRef(null)
  const [webglActive, setWebglActive] = useState(false)
  const swingVelRef = useRef(0.032) // gentle initial settling pendulum
  const swingAngleRef = useRef(0)
  const hoverRef = useRef(false)
  const { isActive } = useSceneVisibility(hostRef)
  const { reducedMotion } = useMotionPreference()

  const triggerSwing = () => {
    if (!reducedMotion) {
      swingVelRef.current = 0.085
    }
  }

  useEffect(() => {
    if (reducedMotion || !isActive) return undefined
    const container = canvasWrapRef.current
    if (!container) return undefined

    let disposed = false
    let rafId = 0
    let cleanup = () => {}

    import('three')
      .then((THREE) => {
        if (disposed || !container) return

        const width = Math.max(56, container.clientWidth || 78)
        const height = Math.max(68, container.clientHeight || 96)

        const scene = new THREE.Scene()
        const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 30)
        camera.position.set(0, -0.05, 4.4)

        const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
        renderer.setSize(width, height)
        renderer.outputColorSpace = THREE.SRGBColorSpace

        const lighting = attachStudioLighting(THREE, scene, { enableShadows: false })

        // Pivot sits at top of the silver jump ring for authentic pendulum physics
        const pivot = new THREE.Group()
        pivot.position.set(0, 0.92, 0)
        scene.add(pivot)

        const silverMat = new THREE.MeshStandardMaterial({
          color: 0xe6e6ea,
          metalness: 0.92,
          roughness: 0.18,
        })

        const redMat = new THREE.MeshPhysicalMaterial({
          color: 0xd0101a,
          metalness: 0.35,
          roughness: 0.22,
          clearcoat: 1.0,
          clearcoatRoughness: 0.12,
        })

        const whiteMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          metalness: 0.08,
          roughness: 0.28,
        })

        const ringGeo = new THREE.TorusGeometry(0.24, 0.055, 16, 36)
        const ringMesh = new THREE.Mesh(ringGeo, silverMat)
        ringMesh.position.set(0, -0.18, 0)
        pivot.add(ringMesh)

        const discGeo = new THREE.CylinderGeometry(0.76, 0.76, 0.16, 48)
        const discMesh = new THREE.Mesh(discGeo, redMat)
        discMesh.rotation.x = Math.PI / 2
        discMesh.position.set(0, -1.04, 0)
        pivot.add(discMesh)

        const rimGeo = new THREE.TorusGeometry(0.76, 0.055, 16, 48)
        const rimMesh = new THREE.Mesh(rimGeo, silverMat)
        rimMesh.position.set(0, -1.04, 0)
        pivot.add(rimMesh)

        // Embossed white 3D paw on front face
        const pawGroup = new THREE.Group()
        pawGroup.position.set(0, -1.05, 0.085)
        const padGeo = new THREE.SphereGeometry(0.22, 20, 14)
        const mainPad = new THREE.Mesh(padGeo, whiteMat)
        mainPad.scale.set(1.25, 0.92, 0.28)
        mainPad.position.set(0, -0.1, 0)
        pawGroup.add(mainPad)

        const toeGeo = new THREE.SphereGeometry(0.11, 16, 12)
        const toes = [
          [-0.27, 0.12, 0.35],
          [-0.1, 0.26, 0.1],
          [0.11, 0.26, -0.1],
          [0.27, 0.12, -0.35],
        ]
        toes.forEach(([x, y, rot]) => {
          const toe = new THREE.Mesh(toeGeo, whiteMat)
          toe.scale.set(0.85, 1.12, 0.32)
          toe.position.set(x, y, 0)
          toe.rotation.z = rot
          pawGroup.add(toe)
        })
        pivot.add(pawGroup)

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

        const animate = () => {
          if (disposed) return
          const t = (performance.now() - startTime) / 1000

          // Damped spring pendulum equation
          const stiffness = -0.025
          const damping = 0.95
          const acc = stiffness * swingAngleRef.current
          swingVelRef.current = (swingVelRef.current + acc) * damping
          swingAngleRef.current += swingVelRef.current

          const gentleIdle = Math.sin(t * 1.1) * 0.045
          pivot.rotation.z = swingAngleRef.current + gentleIdle
          pivot.rotation.y = (hoverRef.current ? 0.36 : 0) + Math.sin(t * 0.7) * 0.16

          renderer.render(scene, camera)
          rafId = requestAnimationFrame(animate)
        }
        animate()

        cleanup = () => {
          domCanvas.removeEventListener('webglcontextlost', onContextLost)
          ringGeo.dispose()
          discGeo.dispose()
          rimGeo.dispose()
          padGeo.dispose()
          toeGeo.dispose()
          silverMat.dispose()
          redMat.dispose()
          whiteMat.dispose()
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
      cleanup()
      setWebglActive(false)
    }
  }, [reducedMotion, isActive])

  return (
    <div
      ref={hostRef}
      role="button"
      tabIndex={0}
      aria-label="Interactive 3D Petnook collar tag — press Enter or Space to swing"
      data-scene-mode={webglActive ? 'realtime-3d' : 'static-fallback'}
      className={`mp-collar-tag ${className}`.trim()}
      onPointerEnter={() => {
        hoverRef.current = true
      }}
      onPointerLeave={() => {
        hoverRef.current = false
      }}
      onClick={triggerSwing}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          triggerSwing()
        }
      }}
      style={{
        width: '78px',
        height: '96px',
        cursor: 'pointer',
        position: 'relative',
      }}
    >
      <div
        ref={canvasWrapRef}
        style={{
          width: '100%',
          height: '100%',
          opacity: webglActive ? 1 : 0,
          transition: 'opacity 240ms ease',
        }}
      />
      {!webglActive && (
        <div style={{ position: 'absolute', inset: 0 }}>
          <StaticCollarTagFallback onClick={triggerSwing} />
        </div>
      )}
    </div>
  )
}

export function CollarTag3D(props) {
  return (
    <SceneErrorBoundary fallback={<StaticCollarTagFallback />}>
      <CollarTag3DInner {...props} />
    </SceneErrorBoundary>
  )
}
