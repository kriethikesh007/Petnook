import { Link } from '../context/RouterContext'
import { useFavorites } from '../context/FavoritesContext'
import { formatAge } from '../utils/format'
import { formatLocation } from '../utils/international'
import { MapPinIcon } from './Icons'
import { LegacyPrice } from './LegacyPrice'
import { OrigamiHeart } from './OrigamiHeart'
import { PetImage } from './PetImage'
import './PetCard.css'

const CORNER_TONES = ['apricot', 'sage', 'rose', 'lavender']

function pickCornerTone(pet) {
  const key = String(pet?._id || pet?.name || '')
  let hash = 0
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) % 997
  }
  return CORNER_TONES[hash % CORNER_TONES.length]
}

export function PetCard({ pet, viewMode = 'grid' }) {
  const { isFavorite, toggleFavorite, isPending } = useFavorites()
  const saved = isFavorite(pet._id)
  const primaryImage = pet.images?.[0]?.url || ''
  const secondaryImages = Array.isArray(pet.images) ? pet.images.slice(1) : []
  const cornerTone = pickCornerTone(pet)
  const locationLabel = formatLocation(pet) || pet.city || ''
  const metaParts = [formatAge(pet.ageMonths), pet.breed].filter(Boolean)
  const isSale = pet.listingType === 'SALE' && pet.price !== undefined

  return (
    <article
      className={`pet-card pet-card--${cornerTone} ${viewMode === 'list' ? 'pet-card--list' : ''}`}
    >
      <Link
        to={`/pets/${pet._id}`}
        className="pet-card__media-link"
        aria-label={`View profile for ${pet.name}`}
      >
        <div className="pet-card__media-frame">
          <PetImage
            src={primaryImage}
            fallbackImages={secondaryImages}
            alt={pet.name}
            species={pet.species}
            breed={pet.breed}
            fit="cover"
            aspectRatio="4 / 3"
            className="pet-card__image"
          />
          <span className={`pet-card__fold pet-card__fold--${cornerTone}`} aria-hidden="true" />
        </div>
      </Link>

      <div className="pet-card__body">
        <div className="pet-card__head">
          <Link to={`/pets/${pet._id}`} className="pet-card__title-link">
            <h2 className="pet-card__name">{pet.name}</h2>
          </Link>

          <OrigamiHeart
            saved={saved}
            busy={isPending(pet._id)}
            onToggle={() => toggleFavorite(pet._id)}
            label={saved ? `Remove ${pet.name} from saved pets` : `Save ${pet.name}`}
            size={22}
            className="pet-card__heart"
          />
        </div>

        {metaParts.length > 0 && (
          <p className="pet-card__meta">{metaParts.join(' • ')}</p>
        )}

        {locationLabel && (
          <p className="pet-card__location">
            <MapPinIcon size={14} />
            <span>{locationLabel}</span>
          </p>
        )}

        {isSale && (
          <div className="pet-card__price-wrap">
            <LegacyPrice price={pet.price} currency={pet.currency} compact />
          </div>
        )}
      </div>
    </article>
  )
}
