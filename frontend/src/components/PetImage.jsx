import { useMemo, useState } from 'react'
import { resolveMediaUrl } from '../services/api'
import { resolveSpeciesArtwork } from '../utils/speciesArtwork'

const FALLBACK_BACKGROUNDS = {
  DOG: 'var(--pn-rose-soft)',
  CAT: 'var(--pn-lavender-soft)',
  BIRD: 'var(--pn-sage-soft)',
  OTHER: 'var(--pn-apricot-soft)',
}

const KNOWN_PLACEHOLDER_PATHS = [
  '/assets/species-dog.jpg',
  '/assets/species-cat.jpg',
  '/assets/species-bird.jpg',
  '/assets/species-other.jpg',
  '/assets/species-turtle.jpg',
  '/assets/origami-heart.jpg',
]

function isKnownPlaceholderUrl(url) {
  if (!url || typeof url !== 'string') return false
  const lower = url.toLowerCase()
  return KNOWN_PLACEHOLDER_PATHS.some((path) => lower.endsWith(path))
}

/**
 * Adaptive image well for user-uploaded pet photographs.
 * - Distinguishes known application-owned placeholder artwork from genuine user
 *   uploads so seeded placeholder listings never masquerade as real photos.
 * - Supports fallback chaining across multiple images before showing the
 *   coordinated pastel origami fallback with a discreet "Photo unavailable" note.
 * - Supports optional `ambientBackdrop` (for detail galleries) which extends
 *   mismatched aspect ratios with a subtle blurred copy of the same photo.
 */
export function PetImage({
  src,
  fallbackImages = [],
  alt,
  species = 'OTHER',
  breed = '',
  fit = 'contain',
  objectPosition = 'center',
  aspectRatio = '4 / 3',
  ambientBackdrop = false,
  className = '',
  loading = 'lazy',
}) {
  const candidates = useMemo(() => {
    const rawList = [src, ...(Array.isArray(fallbackImages) ? fallbackImages : [])]
    const valid = []
    const seen = new Set()
    rawList.forEach((item) => {
      const url = typeof item === 'string' ? item : item?.url || ''
      const resolved = resolveMediaUrl(url)
      if (resolved && !isKnownPlaceholderUrl(url) && !seen.has(resolved)) {
        seen.add(resolved)
        valid.push(resolved)
      }
    })
    return valid
  }, [src, fallbackImages])

  const [failedUrls, setFailedUrls] = useState(() => new Set())
  const [loadedUrl, setLoadedUrl] = useState('')

  const activeUrl = candidates.find((u) => !failedUrls.has(u)) || ''
  const isUnavailable = !activeUrl
  const isLoaded = activeUrl && loadedUrl === activeUrl
  const artwork = resolveSpeciesArtwork(species, breed)
  const fallbackBg =
    FALLBACK_BACKGROUNDS[String(species || '').toUpperCase()] || FALLBACK_BACKGROUNDS.OTHER

  const handleError = (badUrl) => {
    setFailedUrls((prev) => {
      if (prev.has(badUrl)) return prev
      const next = new Set(prev)
      next.add(badUrl)
      return next
    })
  }

  return (
    <div
      className={`pet-image-well ${className}`}
      style={{
        position: 'relative',
        width: '100%',
        aspectRatio,
        overflow: 'hidden',
        borderRadius: '14px',
        background: isUnavailable ? fallbackBg : 'var(--pn-well)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {isUnavailable ? (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            padding: '16px',
            textAlign: 'center',
            color: 'var(--pn-ink-soft)',
            width: '100%',
            height: '100%',
          }}
        >
          <img
            src={artwork.asset}
            alt={artwork.alt}
            style={{
              maxWidth: '52%',
              maxHeight: '52%',
              objectFit: 'contain',
              mixBlendMode: 'multiply',
              filter: 'brightness(1.04) contrast(1.06)',
              opacity: 0.92,
            }}
          />
          <span
            style={{
              fontSize: '0.74rem',
              fontWeight: 600,
              letterSpacing: '0.02em',
              opacity: 0.86,
            }}
          >
            Photo unavailable
          </span>
        </div>
      ) : (
        <>
          {!isLoaded && (
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                background:
                  'linear-gradient(90deg, var(--pn-well) 25%, #f3ede4 50%, var(--pn-well) 75%)',
                backgroundSize: '200% 100%',
                animation: 'shimmer 1.4s ease infinite',
              }}
            />
          )}

          {ambientBackdrop && fit === 'contain' && isLoaded && (
            <img
              src={activeUrl}
              alt=""
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: '-12px',
                width: 'calc(100% + 24px)',
                height: 'calc(100% + 24px)',
                objectFit: 'cover',
                filter: 'blur(20px) brightness(0.84) saturate(0.95)',
                transform: 'scale(1.08)',
                pointerEvents: 'none',
              }}
            />
          )}

          <img
            src={activeUrl}
            alt={alt}
            loading={loading}
            decoding="async"
            onLoad={() => setLoadedUrl(activeUrl)}
            onError={() => handleError(activeUrl)}
            style={{
              position: 'relative',
              zIndex: 1,
              width: '100%',
              height: '100%',
              objectFit: fit,
              objectPosition,
              display: 'block',
              opacity: isLoaded ? 1 : 0,
              transition: 'opacity 260ms var(--ease-paper), transform 320ms var(--ease-paper)',
            }}
          />
        </>
      )}
    </div>
  )
}
