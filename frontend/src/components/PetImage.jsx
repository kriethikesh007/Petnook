import { useMemo, useState } from 'react'
import { resolveMediaUrl } from '../services/api'
import { resolvePetArtwork } from '../utils/resolvePetArtwork'
import { SpeciesFallbackArt } from './pets/SpeciesFallbackArt'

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
 * Preserves authentic uploads, multi-image fallback chaining, safe cropping,
 * and optional ambient blurred backdrop.
 *
 * When a listing has NO real photograph (or only legacy placeholder paths),
 * displays a cohesive, breed-aware V5.11 pastel vector illustration paired with
 * a discreet "Illustration · Photo unavailable" caption so it is never mistaken
 * for a real photo and never repeats hero artwork.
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
  const artwork = resolvePetArtwork({ species, breed })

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
      data-photo-state={isUnavailable ? `fallback-${artwork.key.toLowerCase()}` : 'real-photo'}
      style={{
        position: 'relative',
        width: '100%',
        aspectRatio,
        overflow: 'hidden',
        borderRadius: '16px',
        background: isUnavailable ? artwork.bg : 'var(--mp-grey, #F5F5F5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {isUnavailable ? (
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: fallbackSize === 'profile' ? '24px 24px 52px' : '12px 12px 34px',
          }}
        >
          <SpeciesFallbackArt
            kind={artwork.key}
            accent={artwork.accent}
            label={artwork.label}
          />
          <span
            style={{
              position: 'absolute',
              bottom: fallbackSize === 'profile' ? '16px' : '10px',
              left: '50%',
              transform: 'translateX(-50%)',
              padding: fallbackSize === 'profile' ? '5px 14px' : '3px 9px',
              borderRadius: '999px',
              background: 'rgba(16, 16, 16, 0.72)',
              color: '#FFFFFF',
              fontFamily: 'var(--font-heading)',
              fontSize: fallbackSize === 'profile' ? '0.78rem' : '0.66rem',
              fontWeight: 700,
              letterSpacing: '0.01em',
              whiteSpace: 'nowrap',
            }}
          >
            Illustration · Photo unavailable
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
