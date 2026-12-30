import { useState } from 'react'
import { Header } from '../components/Header'
import { ArrowUpRightIcon, CatOutlineIcon, MapPinIcon } from '../components/Icons'
import OrigamiSelect from '../components/OrigamiSelect'
import { useRouter } from '../context/RouterContext'
import { SPECIES_OPTIONS } from '../utils/format'
import './HomePage.css'

export function HomePage() {
  const { navigate } = useRouter()
  const [species, setSpecies] = useState('ALL')
  const [city, setCity] = useState('')
  const [parallax, setParallax] = useState({ x: 0, y: 0 })

  const handleSearch = (e) => {
    e.preventDefault()
    const params = new URLSearchParams()
    params.set('listingType', 'ADOPTION')
    if (species && species !== 'ALL') params.set('species', species)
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
    const rect = e.currentTarget.getBoundingClientRect()
    const nx = (e.clientX - rect.left) / rect.width - 0.5
    const ny = (e.clientY - rect.top) / rect.height - 0.5
    setParallax({ x: nx * -8, y: ny * -5 })
  }

  const handleHeroPointerLeave = () => {
    setParallax({ x: 0, y: 0 })
  }

  return (
    <div className="home-page">
      {/* Continuous powder-blue studio canvas */}
      <section
        className="home-hero"
        onPointerMove={handleHeroPointerMove}
        onPointerLeave={handleHeroPointerLeave}
      >
        <Header variant="transparent" />

        {/* Full-bleed origami dog & cat hero scene — noses touching preserved at every breakpoint */}
        <div className="home-hero__art-layer" aria-hidden="true">
          <img
            src="/assets/hero-dog-cat.jpg"
            alt=""
            className="home-hero__art"
            style={{
              transform: `translate3d(${parallax.x}px, ${parallax.y}px, 0)`,
            }}
          />
        </div>

        <div className="home-hero__inner">
          <div className="home-hero__content">
            <h1 className="home-hero__headline">
              <span className="home-hero__headline-lead">Find each </span>
              <em className="home-hero__headline-accent">other.</em>
            </h1>

            <p className="home-hero__subtitle">
              Meet pets looking for a home, wherever you are.
            </p>

            {/* Mobile-only framed hero art placed between headline and search per 04-mobile.png */}
            <div className="home-hero__mobile-art">
              <img
                src="/assets/hero-dog-cat.jpg"
                alt="Folded burgundy origami dog and blush origami kitten touching noses"
              />
            </div>

            <form className="home-search" onSubmit={handleSearch} role="search" aria-label="Search pets">
              <div className="home-search__segment home-search__segment--species">
                <OrigamiSelect
                  variant="ghost"
                  ariaLabel="Species"
                  menuHeader="Browse by species"
                  icon={<CatOutlineIcon size={18} className="home-search__icon" />}
                  value={species}
                  onChange={setSpecies}
                  minMenuWidth={210}
                  options={[
                    { value: 'ALL', label: 'All pets', hint: 'Every companion' },
                    { value: 'DOG', label: 'Dogs', hint: 'Puppies & adults' },
                    { value: 'CAT', label: 'Cats', hint: 'Kittens & adults' },
                    { value: 'BIRD', label: 'Birds', hint: 'Feathered friends' },
                    { value: 'OTHER', label: 'Other', hint: 'Turtles, rabbits & more' },
                  ]}
                />
              </div>

              <span className="home-search__divider" aria-hidden="true" />

              <label className="home-search__segment home-search__segment--location">
                <MapPinIcon size={18} className="home-search__icon" />
                <span className="sr-only">Location</span>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Location"
                  className="home-search__input"
                />
              </label>

              <button type="submit" className="home-search__submit">
                <span>Search</span>
                <ArrowUpRightIcon size={16} />
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Warm ivory species shelf */}
      <section className="home-shelf paper-surface" aria-label="Browse by species">
        <div className="home-shelf__inner">
          <h2 className="home-shelf__title">
            Browse by
            <br />
            species
          </h2>

          <div className="home-shelf__items">
            {SPECIES_OPTIONS.filter((s) => s.key !== 'ALL').map((item) => (
              <button
                key={item.key}
                type="button"
                className="home-species-item"
                onClick={() => handleSpeciesSelect(item.key)}
              >
                <span className="home-species-item__art-wrap">
                  <img
                    src={item.asset}
                    alt=""
                    className="home-species-item__art origami-blend"
                    loading="lazy"
                  />
                </span>
                <span className="home-species-item__label">
                  <span>{item.plural}</span>
                  <ArrowUpRightIcon size={16} className="home-species-item__arrow" />
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
