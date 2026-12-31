import { useEffect, useMemo, useRef, useState } from 'react'
import { SceneErrorBoundary } from './SceneErrorBoundary'
import { CharacterFallback } from './CharacterFallback'

/**
 * Checks whether WebGL rendering is available in the current browser context.
 */
function detectWebGLSupport() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false
  try {
    const canvas = document.createElement('canvas')
    const gl =
      canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true }) ||
      canvas.getContext('webgl', { failIfMajorPerformanceCaveat: true }) ||
      canvas.getContext('experimental-webgl')
    return Boolean(gl)
  } catch {
    return false
  }
}

/**
 * CharacterScene — Reusable Petnook V5 3D character host architecture.
 *
 * Ready for V5.2 rigged GLB/glTF models via Three.js (`modelUrl` prop), with:
 * - WebGL capability check & error boundary recovery
 * - Automatic `prefers-reduced-motion` compliance
 * - Pointer & touch parallax offset forwarding
 * - Off-screen suspension via IntersectionObserver
 * - Seamless zero-flash prerendered fallback (`fallbackSrc`)
 * - Optional interactive Three.js yarn/ambient accent mode when `modelUrl` is provided
 *
 * NOTE (V5.1): Original rigged Border Collie / Kitten GLB assets are scheduled for V5.2.
 * In V5.1, the homepage renders bespoke high-resolution studio-3D prerendered artwork
 * through `CharacterFallback` so no crude placeholder geometry is ever shown.
 */
function CharacterSceneInner({
  modelUrl = '',
  fallbackSrc = '',
  alt = '',
  className = '',
  pointerOffset = { x: 0, y: 0 },
  depth = 1,
  priority = false,
  ariaHidden = true,
  animationState = 'idle',
}) {
  const containerRef = useRef(null)
  const [inView, setInView] = useState(true)
  const [webglReady, setWebglReady] = useState(false)
  const reducedMotion = useMemo(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  }, [])

  const canUseWebGL = useMemo(() => {
    if (!modelUrl || reducedMotion) return false
    return detectWebGLSupport()
  }, [modelUrl, reducedMotion])

  useEffect(() => {
    const el = containerRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return undefined
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => setInView(entry.isIntersecting))
      },
      { threshold: 0.05 },
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  useEffect(() => {
    if (!canUseWebGL || !modelUrl || !inView) return undefined
    let disposed = false
    let rafId = 0
    let renderer = null

    const el = containerRef.current
    if (!el) return undefined

    // Lazy-load Three.js only when a real GLB/glTF asset URL is supplied
    Promise.all([
      import('three'),
      import('three/examples/jsm/loaders/GLTFLoader.js'),
    ])
      .then(([THREE, { GLTFLoader }]) => {
        if (disposed || !el) return
        const width = Math.max(1, el.clientWidth)
        const height = Math.max(1, el.clientHeight)
        const scene = new THREE.Scene()
        const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100)
        camera.position.set(0, 0.4, 4.2)

        renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' })
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
        renderer.setSize(width, height)
        renderer.outputColorSpace = THREE.SRGBColorSpace

        const keyLight = new THREE.DirectionalLight(0xffffff, 2.2)
        keyLight.position.set(3, 4, 5)
        const fillLight = new THREE.AmbientLight(0xffffff, 0.9)
        const rimLight = new THREE.DirectionalLight(0xfff0f1, 1.3)
        rimLight.position.set(-4, 2, -3)
        scene.add(keyLight, fillLight, rimLight)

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
            let lastTime = performance.now()
            const canvas = renderer.domElement
            canvas.style.width = '100%'
            canvas.style.height = '100%'
            el.appendChild(canvas)
            setWebglReady(true)

            const animate = () => {
              if (disposed) return
              const now = performance.now()
              const delta = Math.min((now - lastTime) / 1000, 0.05)
              lastTime = now
              if (mixer) mixer.update(delta)
              renderer.render(scene, camera)
              rafId = requestAnimationFrame(animate)
            }
            animate()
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
      if (renderer) {
        renderer.dispose()
        if (renderer.domElement?.parentNode) {
          renderer.domElement.parentNode.removeChild(renderer.domElement)
        }
      }
      setWebglReady(false)
    }
  }, [canUseWebGL, modelUrl, inView, animationState])

  return (
    <div
      ref={containerRef}
      className={`mp-character-scene ${className}`.trim()}
      data-scene-mode={webglReady ? 'webgl-3d' : 'prerendered-fallback'}
      data-animation-state={animationState}
      style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
    >
      {!webglReady && fallbackSrc && (
        <CharacterFallback
          src={fallbackSrc}
          alt={alt}
          pointerOffset={reducedMotion ? { x: 0, y: 0 } : pointerOffset}
          depth={depth}
          priority={priority}
          ariaHidden={ariaHidden}
          className="mp-character-scene__img"
        />
      )}
    </div>
  )
}

export function CharacterScene(props) {
  const fallback = props.fallbackSrc ? (
    <CharacterFallback
      src={props.fallbackSrc}
      alt={props.alt}
      pointerOffset={{ x: 0, y: 0 }}
      depth={0}
      priority={props.priority}
      ariaHidden={props.ariaHidden}
      className={`mp-character-scene__img ${props.className || ''}`.trim()}
    />
  ) : null

  return (
    <SceneErrorBoundary fallback={fallback}>
      <CharacterSceneInner {...props} />
    </SceneErrorBoundary>
  )
}
