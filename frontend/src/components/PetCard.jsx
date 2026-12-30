import { Link } from '../context/RouterContext'
import { useFavorites } from '../context/FavoritesContext'
import {
  formatAge,
  formatGender,
  formatListingPrice,
  getFirstSentence,
} from '../utils/format'
import { ArrowRightIcon, MapPinIcon } from './Icons'
import { OrigamiHeart } from './OrigamiHeart'
import { PetImage } from './PetImage'
import './PetCard.css'

export function PetCard({ pet, viewMode = 'grid' }) {
  const { isFavorite, toggleFavorite, isPending } = useFavorites()
  const saved = isFavorite(pet._id)
  const primaryImage = pet.images?.[0]?.url || ''
  const metaParts = [
    pet.breed,
    formatGender(pet.gender),
    formatAge(pet.ageMonths),
  ].filter(Boolean)

  const summary =
    pet.listingType === 'SALE' && pet.price !== undefined
      ? formatListingPrice(pet.price, pet.currency)
      : getFirstSentence(pet.description, viewMode === 'list' ? 150 : 72)

  return (
    <article className={`pet-card ${viewMode === 'list' ? 'pet-card--list' : ''}`}>
      <Link
        to={`/pets/${pet._id}`}
        className="pet-card__media-link"
        aria-label={`View profile for ${pet.name}`}
      >
        <PetImage
          src={primaryImage}
          alt={pet.name}
          species={pet.species}
          breed={pet.breed}
          fit="cover"
          aspectRatio="4 / 3"
          className="pet-card__image"
        />
      </Link>

      <div className="pet-card__body">
        <div className="pet-card__head">
          <div className="pet-card__title-group">
            <Link to={`/pets/${pet._id}`} className="pet-card__title-link">
              <h2 className="pet-card__name">{pet.name}</h2>
            </Link>
            {metaParts.length > 0 && (
              <p className="pet-card__meta">{metaParts.join(' · ')}</p>
            )}
            {pet.city && (
              <p className="pet-card__location">
                <MapPinIcon size={14} />
                <span>{pet.city}</span>
              </p>
            )}
          </div>

          <OrigamiHeart
            saved={saved}
            busy={isPending(pet._id)}
            onToggle={() => toggleFavorite(pet._id)}
            label={saved ? `Remove ${pet.name} from saved pets` : `Save ${pet.name}`}
            size={24}
            className="pet-card__heart"
          />
        </div>

        <div className="pet-card__bottom">
          <p className="pet-card__desc">{summary}</p>
          <Link
            to={`/pets/${pet._id}`}
            className="pet-card__arrow"
            aria-label={`Open ${pet.name}'s profile`}
          >
            <ArrowRightIcon size={15} />
          </Link>
        </div>
      </div>
    </article>
  )
}
