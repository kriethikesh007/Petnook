import { Link } from '../context/RouterContext'
import { useFavorites } from '../context/FavoritesContext'
import { formatAge } from '../utils/format'
import { formatLocation } from '../utils/international'
import { MapPinIcon } from './Icons'
import { LegacyPrice } from './LegacyPrice'
import { SaveHeart3D } from './pets/SaveHeart3D'
import { PetImage } from './PetImage'
import './PetCard.css'

export function PetCard({ pet, viewMode = 'grid' }) {
  const { isFavorite, toggleFavorite, isPending } = useFavorites()
  const saved = isFavorite(pet._id)
  const primaryImage = pet.images?.[0]?.url || ''
  const secondaryImages = Array.isArray(pet.images) ? pet.images.slice(1) : []
  const locationLabel = formatLocation(pet) || pet.city || ''
  const metaParts = [formatAge(pet.ageMonths), pet.breed].filter(Boolean)
  const isSale = pet.listingType === 'SALE' && pet.price !== undefined

  return (
    <article className={`pet-card ${viewMode === 'list' ? 'pet-card--list' : ''}`}>
      <div className="pet-card__media-wrap">
        <Link
          to={`/pets/${pet._id}`}
          className="pet-card__media-link"
          aria-label={`View profile for ${pet.name}`}
        >
          <PetImage
            src={primaryImage}
            fallbackImages={secondaryImages}
            alt={pet.name}
            species={pet.species}
            breed={pet.breed}
            fit="cover"
            aspectRatio="4 / 4.2"
            className="pet-card__image"
          />
        </Link>
        <div className="pet-card__save-pos">
          <SaveHeart3D
            saved={saved}
            busy={isPending(pet._id)}
            onToggle={() => toggleFavorite(pet._id)}
            label={saved ? `Remove ${pet.name} from saved pets` : `Save ${pet.name}`}
            size={21}
          />
        </div>
      </div>

      <div className="pet-card__body">
        <div className="pet-card__head">
          <Link to={`/pets/${pet._id}`} className="pet-card__title-link">
            <h3 className="pet-card__name">{pet.name}</h3>
          </Link>
        </div>

        {metaParts.length > 0 && (
          <p className="pet-card__meta">{metaParts.join(' · ')}</p>
        )}

        {locationLabel && (
          <p className="pet-card__location">
            <MapPinIcon size={14} className="pet-card__pin" />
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
