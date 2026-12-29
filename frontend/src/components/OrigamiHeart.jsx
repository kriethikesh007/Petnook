import { useState } from 'react'
import { HeartOutlineIcon } from './Icons'
import './OrigamiHeart.css'

/**
 * Interactive save button: outline heart when unsaved,
 * folds into the pink origami paper heart when saved.
 */
export function OrigamiHeart({ saved, onToggle, label, size = 28, busy = false, className = '' }) {
  const [imgFailed, setImgFailed] = useState(false)

  return (
    <button
      type="button"
      className={`origami-heart-btn ${saved ? 'is-saved' : ''} ${className}`}
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        onToggle?.()
      }}
      disabled={busy}
      aria-pressed={saved}
      aria-label={label || (saved ? 'Remove from saved pets' : 'Save pet')}
    >
      {saved ? (
        !imgFailed ? (
          <img
            src="/assets/origami-heart.jpg"
            alt=""
            className="origami-heart-img origami-blend"
            style={{ width: size + 8, height: size + 6 }}
            onError={() => setImgFailed(true)}
          />
        ) : (
          <svg
            width={size + 4}
            height={size + 2}
            viewBox="0 0 36 32"
            className="origami-heart-svg"
            aria-hidden="true"
          >
            <polygon points="18,30 3,13 10,3 18,9" fill="#E39AA4" />
            <polygon points="18,30 18,9 26,3 33,13" fill="#CE7684" />
            <polygon points="18,30 10,16 18,9" fill="#D58391" />
            <polygon points="18,30 26,16 18,9" fill="#B65B6B" />
            <polygon points="10,3 18,9 10,16 3,13" fill="#F0B5BD" />
            <polygon points="26,3 33,13 26,16 18,9" fill="#D98B97" />
          </svg>
        )
      ) : (
        <HeartOutlineIcon size={size} className="origami-heart-outline" />
      )}
    </button>
  )
}
