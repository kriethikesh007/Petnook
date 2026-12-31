import { useMemo, useState } from 'react'
import { resolveMediaUrl } from '../services/api'
import { PawMark } from './Logo'

const FALLBACK_SURFACES = {
  DOG: { bg: '#FFF0F1', accent: '#D0101A', label: 'Dog' },
  CAT: { bg: '#F5F5F5', accent: '#0B0B0B', label: 'Cat' },
  BIRD: { bg: '#FFF0F1', accent: '#A80D16', label: 'Bird' },
  OTHER: { bg: '#F5F5F5', accent: '#626262', label: 'Pet' },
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
 * Adaptive image well for real-world user-uploaded pet photographs.
 * Preserves V4.1.2 URL resolution, multi-image fallback chaining, safe cropping,
 * lazy loading, and optional ambient blurred backdrop while replacing retired
 * origami artwork with crisp Motion Playground V5.1 fallback surfaces.
 */
export function PetImage({
  src,
  fallbackImages = [],
  alt,
  species = 'OTHER',
  fit = 'contain',
  objectPosition = 'center',
  aspectRatio = '4 / 3',
  ambientBackdrop = false,
  fallbackSize = 'card',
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
  const fallbackMeta =
    FALLBACK_SURFACES[String(species || '').toUpperCase()] || FALLBACK_SURFACES.OTHER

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
      className={`pet-image-well ${className}`.trim()}
      style={{
        position: 'relative',
        width: '100%',
        aspectRatio,
        overflow: 'hidden',
        borderRadius: '16px',
        background: isUnavailable ? fallbackMeta.bg : 'var(--mp-grey, #F5F5F5)',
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
            gap: fallbackSize === 'profile' ? '14px' : '8px',
            padding: fallbackSize === 'profile' ? '32px' : '16px',
            textAlign: 'center',
            color: 'var(--mp-text-secondary, #626262)',
            width: '100%',
            height: '100%',
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: fallbackSize === 'profile' ? '82px' : '58px',
              height: fallbackSize === 'profile' ? '82px' : '58px',
              borderRadius: '50%',
              background: '#FFFFFF',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 8px 20px -10px rgba(11, 11, 11, 0.16)',
            }}
          >
            <PawMark
              size={fallbackSize === 'profile' ? 40 : 28}
              color={fallbackMeta.accent}
            />
          </span>
          <span
            style={{
              fontFamily: 'var(--font-heading)',
              fontSize: fallbackSize === 'profile' ? '0.94rem' : '0.8rem',
              fontWeight: 700,
              letterSpacing: '-0.01em',
              color: 'var(--mp-text-secondary, #626262)',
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
                background: 'linear-gradient(90deg, #EFEFEF 25%, #F8F8F8 50%, #EFEFEF 75%)',
                backgroundSize: '200% 100%',
                animation: 'mp-shimmer 1.35s ease infinite',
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
                inset: '-14px',
                width: 'calc(100% + 28px)',
                height: 'calc(100% + 28px)',
                objectFit: 'cover',
                filter: 'blur(22px) brightness(0.86) saturate(0.95)',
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
              transition: 'opacity 260ms var(--ease-mp), transform 300ms var(--ease-mp)',
            }}
          />
        </>
      )}
    </div>
  )
}
