import { useEffect } from 'react'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { ArrowLeftIcon, ArrowRightIcon, CloseIcon } from './Icons'
import { resolveMediaUrl } from '../services/api'

export function Lightbox({ images, index, altPrefix, onClose, onChangeIndex }) {
  const dialogRef = useFocusTrap({ active: true, onEscape: onClose, lockScroll: true })

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'ArrowRight' && images.length > 1) {
        onChangeIndex((index + 1) % images.length)
      }
      if (e.key === 'ArrowLeft' && images.length > 1) {
        onChangeIndex((index - 1 + images.length) % images.length)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [images.length, index, onChangeIndex])

  const current = images[index]
  if (!current) return null

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${altPrefix} full image viewer`}
      tabIndex={-1}
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1300,
        background: 'rgba(24, 10, 16, 0.9)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        gap: '16px',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          top: '18px',
          left: '24px',
          right: '24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          color: '#fffaf4',
        }}
      >
        <span style={{ fontSize: '0.95rem', fontWeight: 500 }}>
          {index + 1} / {images.length}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close full image view"
          style={{
            width: '44px',
            height: '44px',
            borderRadius: '50%',
            border: '1px solid rgba(255,250,244,0.35)',
            background: 'rgba(255,250,244,0.1)',
            color: '#fffaf4',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <CloseIcon size={20} />
        </button>
      </div>

      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          maxWidth: 'min(92vw, 1180px)',
          maxHeight: '78svh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <img
          src={resolveMediaUrl(current.url)}
          alt={`${altPrefix} photo ${index + 1} of ${images.length}`}
          style={{
            maxWidth: '100%',
            maxHeight: '78svh',
            objectFit: 'contain',
            borderRadius: '14px',
            boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
          }}
        />
      </div>

      {images.length > 1 && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{ display: 'flex', alignItems: 'center', gap: '16px' }}
        >
          <button
            type="button"
            onClick={() => onChangeIndex((index - 1 + images.length) % images.length)}
            aria-label="Previous photo"
            className="btn-secondary"
            style={{ padding: '10px 18px', minHeight: '44px' }}
          >
            <ArrowLeftIcon size={16} />
            <span>Previous</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeIndex((index + 1) % images.length)}
            aria-label="Next photo"
            className="btn-secondary"
            style={{ padding: '10px 18px', minHeight: '44px' }}
          >
            <span>Next</span>
            <ArrowRightIcon size={16} />
          </button>
        </div>
      )}
    </div>
  )
}
