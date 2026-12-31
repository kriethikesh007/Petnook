/**
 * MacawFlightPath — Smooth 16-second looping 3D flight trajectory
 * alternating active wingbeats and natural gliding phases.
 * Kept strictly within the upper safe zone above the headline.
 */
export const FLIGHT_DURATION_SEC = 16

export function sampleMacawFlight(THREE, phase01, { compact = false } = {}) {
  const t = ((phase01 % 1) + 1) % 1
  const a = t * Math.PI * 2

  const xAmp = compact ? 1.05 : 2.35
  const yAmp = compact ? 0.14 : 0.24
  const zAmp = compact ? 0.22 : 0.55

  // Smooth figure-8 inspired sweeping path that stays graceful and non-mechanical
  const x = Math.sin(a) * xAmp + Math.sin(a * 2) * (compact ? 0.08 : 0.18)
  const y = Math.sin(a * 2) * yAmp + Math.cos(a) * (compact ? 0.05 : 0.09)
  const z = Math.cos(a) * zAmp

  // Forward tangent for natural heading & yaw
  const eps = 0.005
  const a2 = a + eps * Math.PI * 2
  const nx = Math.sin(a2) * xAmp + Math.sin(a2 * 2) * (compact ? 0.08 : 0.18)
  const ny = Math.sin(a2 * 2) * yAmp + Math.cos(a2) * (compact ? 0.05 : 0.09)
  const nz = Math.cos(a2) * zAmp

  const position = new THREE.Vector3(x, y, z)
  const nextPos = new THREE.Vector3(nx, ny, nz)
  const dir = nextPos.sub(position).normalize()

  // Yaw faces direction of travel, gently biased forward toward viewer during center glide
  const yaw = Math.atan2(dir.x, dir.z)
  const pitch = Math.asin(Math.max(-0.35, Math.min(0.35, -dir.y))) * 0.45

  // Natural banking roll proportional to turning curve
  const bank = -Math.cos(a) * (compact ? 0.22 : 0.34)

  // Alternate active flapping bursts with smooth centre glides
  // Glides gently when passing near centre (|sin(a)| small)
  const nearCenter = Math.max(0, 1 - Math.abs(Math.sin(a)) * 1.45)
  const isGliding = nearCenter > 0.32

  return {
    position,
    yaw,
    pitch,
    bank,
    isGliding,
    nearCenter,
  }
}
