/**
 * Photorealistic Blue-and-Gold Macaw photographic fallback
 * used while no rigged GLB/GLTF macaw model is provided.
 * Strictly classified as: TEMPORARY PHOTOGRAPHIC FALLBACK (not a rigged 3D model).
 */
export function MacawFallback({ className = '', style = {}, onClick = null }) {
  return (
    <img
      src="/assets/v5/hero-macaw.png"
      alt=""
      aria-hidden="true"
      fetchPriority="high"
      draggable="false"
      onClick={onClick || undefined}
      className={`mp-macaw-photo ${className}`.trim()}
      style={{
        width: '100%',
        height: '100%',
        objectFit: 'contain',
        filter: 'drop-shadow(0 18px 26px rgba(11, 11, 11, 0.28))',
        userSelect: 'none',
        pointerEvents: 'none',
        ...style,
      }}
    />
  )
}
