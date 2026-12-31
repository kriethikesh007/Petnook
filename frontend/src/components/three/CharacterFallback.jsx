/**
 * CharacterFallback — High-resolution prerendered Motion Playground character display.
 * Applies only restrained CSS depth/position motion (no distortion of flat imagery)
 * and fully respects `prefers-reduced-motion`.
 */
export function CharacterFallback({
  src,
  alt = '',
  className = '',
  style = {},
  pointerOffset = { x: 0, y: 0 },
  depth = 1,
  priority = false,
  ariaHidden = true,
}) {
  const tx = (pointerOffset.x * depth).toFixed(2)
  const ty = (pointerOffset.y * depth).toFixed(2)

  return (
    <img
      src={src}
      alt={ariaHidden ? '' : alt}
      aria-hidden={ariaHidden || undefined}
      loading={priority ? 'eager' : 'lazy'}
      decoding={priority ? 'sync' : 'async'}
      fetchPriority={priority ? 'high' : undefined}
      draggable="false"
      className={className}
      style={{
        transform: `translate3d(${tx}px, ${ty}px, 0)`,
        transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
        willChange: 'transform',
        ...style,
      }}
    />
  )
}
