import { useState } from 'react'
import { resolveMediaUrl } from '../services/api'
import { resolveSpeciesArtwork } from '../utils/speciesArtwork'

/**
 * Bounded neutral image well for user-uploaded photos.
 * Handles poor lighting, portrait/landscape/unusual aspect ratios gracefully
 * with a shimmer placeholder, smooth fade-in, and breed-aware origami fallback.
 */
export function PetImage({
  src,
  alt,
  species = 'OTHER',
  breed = '',
  fit = 'contain',
  aspectRatio = '4 / 3',
  className = '',
  loading = 'lazy',
}) {
  const resolved = resolveMediaUrl(src)
  const [failedSrc, setFailedSrc] = useState('')
  const [loadedSrc, setLoadedSrc] = useState('')
  const isUnavailable = !resolved || failedSrc === resolved
  const isLoaded = loadedSrc === resolved
  const artwork = resolveSpeciesArtwork(species, breed)

  return (
    <div
      className={`pet-image-well ${className}`}
      style={{
        position: 'relative',
        width: '100%',
        aspectRatio,
        overflow: 'hidden',
        borderRadius: '14px',
        background: 'var(--pn-well)',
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
            padding: '14px',
            textAlign: 'center',
            color: 'var(--pn-ink-muted)',
            width: '100%',
            height: '100%',
          }}
        >
          <img
            src={artwork.asset}
            alt={artwork.alt}
            className="origami-blend"
            style={{
              maxWidth: '58%',
              maxHeight: '58%',
              objectFit: 'contain',
              opacity: 0.92,
            }}
          />
          <span style={{ fontSize: '0.78rem', fontWeight: 500 }}>Image unavailable</span>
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
          <img
            src={resolved}
            alt={alt}
            loading={loading}
            decoding="async"
            onLoad={() => setLoadedSrc(resolved)}
            onError={() => setFailedSrc(resolved)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: fit,
              objectPosition: 'center',
              display: 'block',
              opacity: isLoaded ? 1 : 0,
              transition: 'opacity 320ms var(--ease-paper), transform 380ms var(--ease-paper)',
            }}
          />
        </>
      )}
    </div>
  )
}
