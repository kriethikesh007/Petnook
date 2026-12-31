/**
 * Soft contact shadow rendered cleanly via CSS radial gradient (zero extra WebGL draw calls).
 */
export function GroundShadow({ className = '', opacity = 0.24, width = '72%', height = '22px' }) {
  return (
    <div
      aria-hidden="true"
      className={className}
      style={{
        width,
        height,
        marginInline: 'auto',
        borderRadius: '50%',
        background: `radial-gradient(ellipse at center, rgba(11, 11, 11, ${opacity}) 0%, rgba(11, 11, 11, 0) 72%)`,
        pointerEvents: 'none',
      }}
    />
  )
}
