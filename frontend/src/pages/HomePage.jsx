import { useEffect, useRef, useState } from 'react'
import { Header } from '../components/Header'
import { OrigamiHeart } from '../components/OrigamiHeart'
import { PetImage } from '../components/PetImage'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BirdOutlineIcon,
  CatOutlineIcon,
  CloseIcon,
  DogOutlineIcon,
  MapPinIcon,
  PawIcon,
} from '../components/Icons'
import { useFavorites } from '../context/FavoritesContext'
import { Link, useRouter } from '../context/RouterContext'
import { api } from '../services/api'
import { formatAge } from '../utils/format'
import { formatLocation } from '../utils/international'
import './HomePage.css'

const SPECIES_SHORTCUTS = [
  { key: 'DOG', label: 'Dogs', icon: DogOutlineIcon },
  { key: 'CAT', label: 'Cats', icon: CatOutlineIcon },
  { key: 'BIRD', label: 'Birds', icon: BirdOutlineIcon },
  { key: 'OTHER', label: 'Other', icon: PawIcon },
]

const PASTEL_TONES = ['rose', 'sage', 'lavender', 'apricot']

export function HomePage() {
  const { navigate } = useRouter()
  const { isFavorite, toggleFavorite, isPending } = useFavorites()
  const [city, setCity] = useState('')
  const [parallax, setParallax] = useState({ x: 0, y: 0 })
  const [arrivals, setArrivals] = useState([])
  const [arrivalsLoading, setArrivalsLoading] = useState(true)
  const [searchPlaceholder, setSearchPlaceholder] = useState(() => {
    if (typeof window === 'undefined') return 'Where are you looking?'
    if (window.innerWidth <= 350) return 'Location'
    if (window.innerWidth <= 760) return 'Search location'
    return 'Where are you looking?'
  })
  const carouselRef = useRef(null)

  useEffect(() => {
    const updatePlaceholder = () => {
      if (window.innerWidth <= 350) setSearchPlaceholder('Location')
      else if (window.innerWidth <= 760) setSearchPlaceholder('Search location')
      else setSearchPlaceholder('Where are you looking?')
    }
    window.addEventListener('resize', updatePlaceholder)
    return () => window.removeEventListener('resize', updatePlaceholder)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    api
      .getPets({ listingType: 'ADOPTION', page: 1 }, controller.signal)
      .then((res) => {
        if (!active) return
        setArrivals(Array.isArray(res?.pets) ? res.pets.slice(0, 8) : [])
      })
      .catch(() => {
        if (!active) return
        setArrivals([])
      })
      .finally(() => {
        if (active) setArrivalsLoading(false)
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [])

  const handleSearch = (e) => {
    e.preventDefault()
    const params = new URLSearchParams()
    params.set('listingType', 'ADOPTION')
    if (city.trim()) params.set('city', city.trim())
    navigate(`/adopt?${params.toString()}`)
  }

  const handleSpeciesSelect = (key) => {
    const params = new URLSearchParams()
    params.set('listingType', 'ADOPTION')
    params.set('species', key)
    navigate(`/adopt?${params.toString()}`)
  }

  const handleHeroPointerMove = (e) => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const rect = e.currentTarget.getBoundingClientRect()
    const nx = (e.clientX - rect.left) / rect.width - 0.5
    const ny = (e.clientY - rect.top) / rect.height - 0.5
    setParallax({ x: nx * -8, y: ny * -5 })
  }

  const handleHeroPointerLeave = () => {
    setParallax({ x: 0, y: 0 })
  }

  const scrollArrivals = (dir) => {
    const el = carouselRef.current
    if (!el) return
    el.scrollBy({ left: dir * 390, behavior: 'smooth' })
  }

  return (
    <div className="home-page">
      {/* Midnight Origami full-bleed hero */}
      <section
        className="home-hero"
        onPointerMove={handleHeroPointerMove}
        onPointerLeave={handleHeroPointerLeave}
      >
        <Header variant="transparent" />

        <div className="home-hero__art-layer" aria-hidden="true">
          <picture className="home-hero__picture">
            <source media="(max-width: 760px)" srcSet="/assets/v4/hero-mobile-scene.jpg" />
            <img
              src="/assets/v4/hero-midnight-scene.jpg"
              alt=""
              className="home-hero__art"
              style={{
                transform: `translate3d(${parallax.x}px, ${parallax.y}px, 0) scale(1.03)`,
              }}
            />
          </picture>
          <div className="home-hero__vignette" />
        </div>

        <div className="home-hero__inner" id="main-content">
          <div className="home-hero__content">
            <h1 className="home-hero__headline">Find each other.</h1>

            <form
              className="home-search"
              onSubmit={handleSearch}
              role="search"
              aria-label="Search pets worldwide"
            >
              <MapPinIcon size={19} className="home-search__icon" />
              <label htmlFor="home-location-input" className="sr-only">
                Where are you looking?
              </label>
              <input
                id="home-location-input"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder={searchPlaceholder}
                className="home-search__input"
              />
              {city && (
                <button
                  type="button"
                  className="home-search__clear"
                  onClick={() => setCity('')}
                  aria-label="Clear location"
                >
                  <CloseIcon size={15} />
                </button>
              )}
              <button type="submit" className="home-search__submit">
                Search
              </button>
            </form>

            <div className="home-species-row" role="group" aria-label="Quick species shortcuts">
              {SPECIES_SHORTCUTS.map((item) => {
                const Icon = item.icon
                return (
                  <button
                    key={item.key}
                    type="button"
                    className="home-species-pill"
                    onClick={() => handleSpeciesSelect(item.key)}
                  >
                    <Icon size={17} />
                    <span>{item.label}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Warm ivory New arrivals band */}
      <section className="home-arrivals paper-surface" aria-label="New arrivals">
        <div className="home-arrivals__inner">
          <div className="home-arrivals__head">
            <h2 className="home-arrivals__title">New arrivals</h2>
            <div className="home-arrivals__nav">
              <Link to="/adopt?listingType=ADOPTION" className="home-arrivals__all">
                View all
              </Link>
              {arrivals.length > 1 && (
                <div className="home-arrivals__arrows">
                  <button
                    type="button"
                    className="home-circle-btn"
                    onClick={() => scrollArrivals(-1)}
                    aria-label="Scroll new arrivals left"
                  >
                    <ArrowLeftIcon size={16} />
                  </button>
                  <button
                    type="button"
                    className="home-circle-btn"
                    onClick={() => scrollArrivals(1)}
                    aria-label="Scroll new arrivals right"
                  >
                    <ArrowRightIcon size={16} />
                  </button>
                </div>
              )}
            </div>
          </div>

          {arrivalsLoading ? (
            <div className="home-arrivals__track" aria-busy="true">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="arrival-card arrival-card--skeleton" aria-hidden="true">
                  <div className="skeleton-media arrival-card__arch" />
                  <div className="skeleton-lines">
                    <div className="skeleton-line skeleton-line--title" />
                    <div className="skeleton-line skeleton-line--short" />
                  </div>
                </div>
              ))}
            </div>
          ) : arrivals.length === 0 ? (
            <div className="home-arrivals__empty">
              <p>Freshly approved companions will appear here as soon as they are listed.</p>
              <Link to="/adopt?listingType=ADOPTION" className="btn-secondary">
                Explore adoption gallery
              </Link>
            </div>
          ) : (
            <div ref={carouselRef} className="home-arrivals__track">
              {arrivals.map((pet, idx) => {
                const tone = PASTEL_TONES[idx % PASTEL_TONES.length]
                const saved = isFavorite(pet._id)
                const locationText = formatLocation(pet) || pet.city || ''
                return (
                  <article key={pet._id} className={`arrival-card arrival-card--${tone}`}>
                    <Link
                      to={`/pets/${pet._id}`}
                      className="arrival-card__media"
                      aria-label={`Meet ${pet.name}`}
                    >
                      <PetImage
                        src={pet.images?.[0]?.url || ''}
                        alt={pet.name}
                        species={pet.species}
                        breed={pet.breed}
                        fit="cover"
                        aspectRatio="4 / 4.3"
                        className="arrival-card__img"
                      />
                    </Link>

                    <div className="arrival-card__body">
                      <div className="arrival-card__head">
                        <Link to={`/pets/${pet._id}`} className="arrival-card__title-link">
                          <h3 className="arrival-card__name">{pet.name}</h3>
                        </Link>
                        <OrigamiHeart
                          saved={saved}
                          busy={isPending(pet._id)}
                          onToggle={() => toggleFavorite(pet._id)}
                          label={saved ? `Remove ${pet.name} from saved pets` : `Save ${pet.name}`}
                          size={21}
                        />
                      </div>
                      {pet.ageMonths !== undefined && (
                        <p className="arrival-card__meta">{formatAge(pet.ageMonths)} old</p>
                      )}
                      {locationText && (
                        <p className="arrival-card__loc">
                          <MapPinIcon size={14} />
                          <span>{locationText}</span>
                        </p>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </div>
      </section>

      {/* Subtle Paper Gallery exploration strip */}
      <section className="home-pathways" aria-label="Explore Petnook">
        <div className="home-pathways__inner">
          <Link to="/adopt?listingType=ADOPTION" className="home-pathway-card home-pathway-card--sage">
            <div>
              <h3>Adopt</h3>
              <p>Meet companions waiting for a permanent home worldwide.</p>
            </div>
            <ArrowRightIcon size={18} />
          </Link>
          <Link to="/adopt?listingType=REHOMING" className="home-pathway-card home-pathway-card--rose">
            <div>
              <h3>Rehome</h3>
              <p>Find a thoughtful new family when life circumstances change.</p>
            </div>
            <ArrowRightIcon size={18} />
          </Link>
          <Link to="/adopt?listingType=SALE" className="home-pathway-card home-pathway-card--apricot">
            <div>
              <h3>Marketplace</h3>
              <p>Browse verified listings with transparent ISO currencies.</p>
            </div>
            <ArrowRightIcon size={18} />
          </Link>
        </div>
      </section>
    </div>
  )
}
