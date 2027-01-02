import { useEffect, useMemo, useRef, useState } from 'react'
import { Header } from '../components/Header'
import { Footer } from '../components/layout/Footer'
import { FlyingMacaw } from '../components/three/FlyingMacaw'
import { PuppyCharacter } from '../components/three/PuppyCharacter'
import { KittenCharacter } from '../components/three/KittenCharacter'
import { PetCard } from '../components/PetCard'
import { SectionHeading } from '../components/ui/SectionHeading'
import { LoadingState } from '../components/feedback/LoadingState'
import { ErrorState } from '../components/feedback/ErrorState'
import { useMotionPreference } from '../hooks/useMotionPreference'
import { usePerformanceTier } from '../hooks/usePerformanceTier'
import { usePointerTracking } from '../hooks/usePointerTracking'
import { CHARACTER_STATES, useCharacterAnimation } from '../hooks/useCharacterAnimation'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  BirdOutlineIcon,
  CatOutlineIcon,
  ChevronDownIcon,
  CloseIcon,
  DogOutlineIcon,
  MapPinIcon,
  PawIcon,
} from '../components/Icons'
import { Link, useRouter } from '../context/RouterContext'
import { api } from '../services/api'
import { getCountryOptions } from '../utils/international'
import './HomePage.css'

const SPECIES_SHORTCUTS = [
  { key: 'DOG', label: 'Dogs', icon: DogOutlineIcon },
  { key: 'CAT', label: 'Cats', icon: CatOutlineIcon },
  { key: 'BIRD', label: 'Birds', icon: BirdOutlineIcon },
  { key: 'OTHER', label: 'Other', icon: PawIcon },
]

const EXPLORE_PANELS = [
  {
    key: 'adopt',
    tone: 'cream',
    title: 'Meet your new best friend.',
    description: 'Companions waiting for a permanent home worldwide.',
    cta: 'Explore adoption',
    to: '/adopt?listingType=ADOPTION',
    image: '/assets/v5/explore-rabbit.jpg',
  },
  {
    key: 'rehome',
    tone: 'sage',
    title: 'Find them a loving home.',
    description: 'Thoughtful rehoming when life circumstances change.',
    cta: 'Explore rehoming',
    to: '/adopt?listingType=REHOMING',
    image: '/assets/v5/explore-dog-bag.jpg',
  },
  {
    key: 'marketplace',
    tone: 'black',
    title: 'Discover pets worldwide.',
    description: 'Transparent listings with clear international pricing.',
    cta: 'Explore marketplace',
    to: '/adopt?listingType=SALE',
    image: '/assets/v5/explore-macaw.jpg',
  },
]

const HOW_STEPS = [
  {
    number: '01',
    title: 'Discover.',
    description: 'Search by city, country, or species across approved listings worldwide.',
    image: '/assets/v5/how-magnifier.jpg',
  },
  {
    number: '02',
    title: 'Connect.',
    description: 'Save favorites, message caretakers directly, and submit applications safely.',
    image: '/assets/v5/how-envelope.jpg',
  },
  {
    number: '03',
    title: 'Welcome home.',
    description: 'Coordinate a thoughtful handover and start your life together.',
    image: '/assets/v5/how-house.jpg',
  },
]

export function HomePage() {
  const { navigate } = useRouter()
  const countries = useMemo(() => getCountryOptions(), [])
  const { reducedMotion } = useMotionPreference()
  const perf = usePerformanceTier(reducedMotion)
  const { targetRef: pointerTargetRef, onPointerMove: trackPointerMove, onPointerLeave: trackPointerLeave } =
    usePointerTracking({ enabled: perf.enablePointerTracking && !reducedMotion })
  const { animationState, setBaseState, triggerReaction } = useCharacterAnimation(CHARACTER_STATES.IDLE)

  const [locationQuery, setLocationQuery] = useState('')
  const [selectedCountry, setSelectedCountry] = useState(null)
  const [species, setSpecies] = useState('ALL')
  const [searchFocused, setSearchFocused] = useState(false)
  const [suggestionsOpen, setSuggestionsOpen] = useState(false)
  const [pointerOffset, setPointerOffset] = useState({ x: 0, y: 0 })

  const [arrivals, setArrivals] = useState([])
  const [arrivalsLoading, setArrivalsLoading] = useState(true)
  const [arrivalsError, setArrivalsError] = useState('')
  const [reloadTick, setReloadTick] = useState(0)

  const searchBoxRef = useRef(null)
  const arrivalsTrackRef = useRef(null)

  const scrollArrivals = (dir) => {
    const el = arrivalsTrackRef.current
    if (!el) return
    el.scrollBy({ left: dir * 320, behavior: 'smooth' })
  }

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    api
      .getPets({ listingType: 'ADOPTION', page: 1 }, controller.signal)
      .then((res) => {
        if (!active) return
        setArrivalsError('')
        setArrivals(Array.isArray(res?.pets) ? res.pets.slice(0, 8) : [])
      })
      .catch((err) => {
        if (!active || err?.name === 'AbortError') return
        setArrivalsError('Could not load new arrivals right now.')
        setArrivals([])
      })
      .finally(() => {
        if (active) setArrivalsLoading(false)
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [reloadTick])

  useEffect(() => {
    if (!suggestionsOpen) return undefined
    const onPointerDown = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setSuggestionsOpen(false)
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [suggestionsOpen])

  const countryMatches = useMemo(() => {
    const q = locationQuery.trim().toLowerCase()
    if (!q || q.length < 2) return []
    return countries
      .filter((c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase() === q)
      .slice(0, 5)
  }, [countries, locationQuery])

  const handleSearch = (e) => {
    e.preventDefault()
    triggerReaction(CHARACTER_STATES.SEARCH_SUBMITTED, 550)
    const params = new URLSearchParams()
    params.set('listingType', 'ADOPTION')
    if (species && species !== 'ALL') {
      params.set('species', species)
    }

    const trimmed = locationQuery.trim()
    if (selectedCountry && selectedCountry.name.toLowerCase() === trimmed.toLowerCase()) {
      params.set('countryCode', selectedCountry.code)
    } else if (trimmed) {
      // Exact or strong country match selects countryCode cleanly instead of city text
      const exactCountry = countries.find(
        (c) => c.name.toLowerCase() === trimmed.toLowerCase() || c.code.toLowerCase() === trimmed.toLowerCase(),
      )
      if (exactCountry) {
        params.set('countryCode', exactCountry.code)
      } else {
        params.set('city', trimmed)
      }
    }

    setSuggestionsOpen(false)
    navigate(`/adopt?${params.toString()}`)
  }

  const handleSpeciesShortcut = (key) => {
    const params = new URLSearchParams()
    params.set('listingType', 'ADOPTION')
    params.set('species', key)
    navigate(`/adopt?${params.toString()}`)
  }

  const handleHeroPointerMove = (e) => {
    if (reducedMotion || !perf.enablePointerTracking) return
    trackPointerMove(e)
    const rect = e.currentTarget.getBoundingClientRect()
    const nx = (e.clientX - rect.left) / rect.width - 0.5
    const ny = (e.clientY - rect.top) / rect.height - 0.5
    setPointerOffset({ x: nx * 16, y: ny * 10 })
  }

  const handleHeroPointerLeave = () => {
    trackPointerLeave()
    setPointerOffset({ x: 0, y: 0 })
  }

  const handleSpeciesHover = (key) => {
    if (reducedMotion) return
    if (key === 'DOG') triggerReaction(CHARACTER_STATES.LOOK_LEFT, 700)
    else if (key === 'CAT') triggerReaction(CHARACTER_STATES.LOOK_RIGHT, 700)
    else if (key === 'BIRD') triggerReaction(CHARACTER_STATES.LOOK_UP, 700)
    else triggerReaction(CHARACTER_STATES.PLAYFUL, 700)
  }

  const handleMacawInteract = () => {
    if (!reducedMotion) triggerReaction(CHARACTER_STATES.LOOK_UP, 950)
  }

  const animState = animationState

  return (
    <div className="mp-home">
      <Header variant="hero" />

      <main id="main-content">
        {/* SIGNATURE MOTION PLAYGROUND RED HERO */}
        <section
          className="mp-hero"
          onPointerMove={handleHeroPointerMove}
          onPointerLeave={handleHeroPointerLeave}
          aria-label="Find your pet companion"
        >
          <div className="mp-hero__inner">
            {/* Desktop flanking characters */}
            <div className="mp-hero__char mp-hero__char--puppy">
              <PuppyCharacter
                animationState={animState}
                pointerOffset={pointerOffset}
                reducedMotion={reducedMotion}
                onTap={() => triggerReaction(CHARACTER_STATES.PLAYFUL, 700)}
              />
            </div>

            <div className="mp-hero__char mp-hero__char--kitten">
              <KittenCharacter
                animationState={animState}
                pointerOffset={pointerOffset}
                reducedMotion={reducedMotion}
                onTap={() => triggerReaction(CHARACTER_STATES.PLAYFUL, 700)}
              />
            </div>

            {/* Center campaign copy & search */}
            <div className="mp-hero__center">
              {/* Dedicated upper flight airspace for the real-time 3D Blue-and-Gold Macaw */}
              <div className="mp-hero__macaw">
                <FlyingMacaw
                  enabled={perf.webglSupported && !reducedMotion}
                  maxDpr={perf.maxDpr}
                  pointerTargetRef={pointerTargetRef}
                  onInteract={handleMacawInteract}
                />
              </div>

              <h1 className="mp-hero__headline">
                Find each
                <br />
                other.
              </h1>

              {/* Dedicated mobile character stage (puppy · flying 3D macaw · kitten) */}
              <div className="mp-hero__mobile-stage">
                <img
                  src="/assets/v5/hero-puppy.jpg"
                  alt=""
                  aria-hidden="true"
                  className="mp-hero__mobile-pet mp-hero__mobile-pet--puppy"
                  fetchPriority="high"
                />
                <div className="mp-hero__mobile-macaw">
                  <FlyingMacaw
                    compact
                    enabled={perf.webglSupported && !reducedMotion}
                    maxDpr={Math.min(perf.maxDpr, 1.5)}
                    onInteract={handleMacawInteract}
                  />
                </div>
                <img
                  src="/assets/v5/hero-kitten.jpg"
                  alt=""
                  aria-hidden="true"
                  className="mp-hero__mobile-pet mp-hero__mobile-pet--kitten"
                  fetchPriority="high"
                />
              </div>

              <div className="mp-hero__search-wrap" ref={searchBoxRef}>
                <form
                  className={`mp-search ${searchFocused ? 'is-focused' : ''}`}
                  onSubmit={handleSearch}
                  role="search"
                  aria-label="Search pets worldwide"
                >
                  <div className="mp-search__field mp-search__field--loc">
                    <MapPinIcon size={20} className="mp-search__pin" />
                    <label htmlFor="mp-home-location" className="sr-only">
                      City or country
                    </label>
                    <input
                      id="mp-home-location"
                      type="text"
                      value={locationQuery}
                      autoComplete="off"
                      placeholder="City or country"
                      className="mp-search__input"
                      onFocus={() => {
                        setSearchFocused(true)
                        setBaseState(CHARACTER_STATES.SEARCH_FOCUS)
                        if (locationQuery.trim().length >= 2) setSuggestionsOpen(true)
                      }}
                      onBlur={() => {
                        setSearchFocused(false)
                        setBaseState(CHARACTER_STATES.IDLE)
                      }}
                      onChange={(e) => {
                        setLocationQuery(e.target.value)
                        setSelectedCountry(null)
                        setSuggestionsOpen(e.target.value.trim().length >= 2)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          setSuggestionsOpen(false)
                        }
                      }}
                    />
                    {locationQuery && (
                      <button
                        type="button"
                        className="mp-search__clear"
                        aria-label="Clear location"
                        onClick={() => {
                          setLocationQuery('')
                          setSelectedCountry(null)
                          setSuggestionsOpen(false)
                        }}
                      >
                        <CloseIcon size={15} />
                      </button>
                    )}
                  </div>

                  <span className="mp-search__sep" aria-hidden="true" />

                  <div className="mp-search__field mp-search__field--species">
                    <label htmlFor="mp-home-species" className="sr-only">
                      Pet species
                    </label>
                    <select
                      id="mp-home-species"
                      value={species}
                      onChange={(e) => {
                        setSpecies(e.target.value)
                        handleSpeciesHover(e.target.value)
                      }}
                      onFocus={() => {
                        setSearchFocused(true)
                        setBaseState(CHARACTER_STATES.SEARCH_FOCUS)
                      }}
                      onBlur={() => {
                        setSearchFocused(false)
                        setBaseState(CHARACTER_STATES.IDLE)
                      }}
                      className="mp-search__select"
                    >
                      <option value="ALL">All pets</option>
                      <option value="DOG">Dogs</option>
                      <option value="CAT">Cats</option>
                      <option value="BIRD">Birds</option>
                      <option value="OTHER">Other</option>
                    </select>
                    <ChevronDownIcon size={15} className="mp-search__chevron" />
                  </div>

                  <button type="submit" className="mp-search__submit">
                    Search
                  </button>
                </form>

                {suggestionsOpen && countryMatches.length > 0 && (
                  <div className="mp-search__suggestions" role="listbox" aria-label="Matching countries">
                    {countryMatches.map((c) => (
                      <button
                        key={c.code}
                        type="button"
                        role="option"
                        aria-selected={selectedCountry?.code === c.code}
                        className="mp-search__suggestion"
                        onClick={() => {
                          setSelectedCountry(c)
                          setLocationQuery(c.name)
                          setSuggestionsOpen(false)
                        }}
                      >
                        <span className="mp-search__suggestion-name">
                          <span aria-hidden="true" style={{ marginRight: '8px' }}>
                            {c.flag}
                          </span>
                          {c.name}
                        </span>
                        <span className="mp-search__suggestion-code">{c.code}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="mp-species-row" role="group" aria-label="Species shortcuts">
                {SPECIES_SHORTCUTS.map((item) => {
                  const Icon = item.icon
                  return (
                    <button
                      key={item.key}
                      type="button"
                      className="mp-species-chip"
                      onPointerEnter={() => handleSpeciesHover(item.key)}
                      onFocus={() => handleSpeciesHover(item.key)}
                      onClick={() => handleSpeciesShortcut(item.key)}
                    >
                      <Icon size={18} />
                      <span>{item.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </section>

        {/* NEW ARRIVALS */}
        <section className="mp-section mp-arrivals" aria-label="New arrivals">
          <div className="mp-container">
            <SectionHeading
              title="New arrivals"
              action={
                <div className="mp-arrivals__head-actions">
                  {arrivals.length > 4 && (
                    <div className="mp-arrivals__arrows" role="group" aria-label="Scroll new arrivals">
                      <button
                        type="button"
                        className="mp-arrivals__arrow-btn"
                        aria-label="Scroll left"
                        onClick={() => scrollArrivals(-1)}
                      >
                        <ArrowLeftIcon size={17} />
                      </button>
                      <button
                        type="button"
                        className="mp-arrivals__arrow-btn"
                        aria-label="Scroll right"
                        onClick={() => scrollArrivals(1)}
                      >
                        <ArrowRightIcon size={17} />
                      </button>
                    </div>
                  )}
                  <Link to="/adopt?listingType=ADOPTION" className="mp-view-all">
                    <span>View all</span>
                    <ArrowUpRightIcon size={20} />
                  </Link>
                </div>
              }
            />

            <div className="mp-arrivals__grid-wrap">
              {arrivalsLoading ? (
                <LoadingState count={4} label="Loading new arrivals…" />
              ) : arrivalsError ? (
                <ErrorState
                  title="Unable to load listings"
                  description={arrivalsError}
                  onRetry={() => {
                    setArrivalsLoading(true)
                    setArrivalsError('')
                    setReloadTick((t) => t + 1)
                  }}
                />
              ) : arrivals.length === 0 ? (
                <div className="mp-state-box">
                  <h3 className="mp-state-box__title">No new arrivals yet</h3>
                  <p className="mp-state-box__desc">
                    Newly approved listings will appear here automatically. Explore our full gallery anytime.
                  </p>
                  <Link to="/adopt?listingType=ADOPTION" className="mp-btn mp-btn--primary mp-btn--md">
                    Explore adoption gallery
                  </Link>
                </div>
              ) : (
                <div
                  ref={arrivalsTrackRef}
                  className={arrivals.length > 4 ? 'mp-arrivals__carousel' : 'mp-arrivals__grid'}
                >
                  {arrivals.map((pet) => (
                    <div key={pet._id} className="mp-arrivals__slide">
                      <PetCard pet={pet} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* EXPLORE PETNOOK */}
        <section className="mp-section mp-explore" aria-label="Explore Petnook">
          <div className="mp-container">
            <SectionHeading title="Explore Petnook" eyebrow="Ways to meet" />

            <div className="mp-explore__grid">
              {EXPLORE_PANELS.map((panel) => (
                <Link
                  key={panel.key}
                  to={panel.to}
                  className={`mp-explore-card mp-explore-card--${panel.tone}`}
                >
                  <div className="mp-explore-card__copy">
                    <h3 className="mp-explore-card__title">{panel.title}</h3>
                    <p className="mp-explore-card__desc">{panel.description}</p>
                    <span className="mp-explore-card__cta">
                      <span>{panel.cta}</span>
                      <ArrowRightIcon size={17} />
                    </span>
                  </div>
                  <div className="mp-explore-card__media" aria-hidden="true">
                    <img
                      src={panel.image}
                      alt=""
                      loading="lazy"
                      className="mp-explore-card__img"
                    />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section className="mp-section mp-how" aria-label="How Petnook works">
          <div className="mp-container">
            <SectionHeading title="How it works" eyebrow="Simple & transparent" align="center" />

            <div className="mp-how__grid">
              {HOW_STEPS.map((step) => (
                <article key={step.number} className="mp-how-card">
                  <div className="mp-how-card__media" aria-hidden="true">
                    <img
                      src={step.image}
                      alt=""
                      loading="lazy"
                      className="mp-how-card__img"
                    />
                  </div>
                  <span className="mp-how-card__num">{step.number}</span>
                  <h3 className="mp-how-card__title">{step.title}</h3>
                  <p className="mp-how-card__desc">{step.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
