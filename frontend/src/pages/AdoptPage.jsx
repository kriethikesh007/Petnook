import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Header } from '../components/Header'
import { Footer } from '../components/layout/Footer'
import { PetCard } from '../components/PetCard'
import { EmptyState } from '../components/EmptyState'
import { ErrorState } from '../components/feedback/ErrorState'
import { LoadingState } from '../components/feedback/LoadingState'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ChevronDownIcon,
  CloseIcon,
  GridIcon,
  ListIcon,
  MapPinIcon,
  PlusIcon,
  SlidersIcon,
} from '../components/Icons'
import { LocationSelector } from '../components/LocationSelector'
import { CurrencySelect } from '../components/CurrencySelect'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { useMotionPreference } from '../hooks/useMotionPreference'
import { useAuth } from '../context/AuthContext'
import { useRouter } from '../context/RouterContext'
import { api } from '../services/api'
import { getUserFriendlyError, LISTING_TYPES, SPECIES_OPTIONS } from '../utils/format'
import { getCountryOptions } from '../utils/international'
import './AdoptPage.css'

const AGE_FILTERS = [
  { key: 'ALL', label: 'Any age' },
  { key: 'YOUNG', label: 'Under 1 year' },
  { key: 'ADULT', label: '1 – 5 years' },
  { key: 'SENIOR', label: '5+ years' },
]

const HERO_CONFIG = {
  ADOPTION: {
    eyebrow: 'Adopt',
    title: 'Adopt a pet.',
    subtitle: 'Find a companion looking for a home.',
    image: '/assets/v5/explore-rabbit.jpg',
    variant: 'adopt',
  },
  REHOMING: {
    eyebrow: 'Rehome',
    title: 'Find a new friend.',
    subtitle: 'Meet pets looking for their next loving home.',
    image: '/assets/v5/explore-dog-bag.jpg',
    variant: 'rehome',
  },
  SALE: {
    eyebrow: 'Marketplace',
    title: 'Marketplace',
    subtitle: 'Discover pets with clear international pricing worldwide.',
    image: '/assets/v5/explore-macaw.jpg',
    variant: 'market',
  },
}

export function AdoptPage() {
  const { searchParams, navigate, pathname } = useRouter()
  const { isAuthenticated } = useAuth()
  const { reducedMotion } = useMotionPreference()
  const countries = useMemo(() => getCountryOptions(), [])

  const pathType =
    pathname === '/marketplace'
      ? 'SALE'
      : pathname === '/rehome'
        ? 'REHOMING'
        : ''
  const listingType = (searchParams.get('listingType') || pathType || 'ADOPTION').toUpperCase()
  const activeTypeMeta = LISTING_TYPES[listingType] || LISTING_TYPES.ADOPTION
  const hero = HERO_CONFIG[activeTypeMeta.key] || HERO_CONFIG.ADOPTION
  const isMarketplace = activeTypeMeta.key === 'SALE'
  const isRehoming = activeTypeMeta.key === 'REHOMING'

  const species = (searchParams.get('species') || 'ALL').toUpperCase()
  const countryCodeParam = (searchParams.get('countryCode') || '').toUpperCase()
  const regionParam = searchParams.get('region') || ''
  const regionCodeParam = searchParams.get('regionCode') || ''
  const cityParam = searchParams.get('city') || ''
  const queryParam = searchParams.get('q') || ''
  const currencyParam = (searchParams.get('currency') || '').toUpperCase()
  const minPriceParam = searchParams.get('minPrice') || ''
  const maxPriceParam = searchParams.get('maxPrice') || ''
  const ageFilter = (searchParams.get('age') || 'ALL').toUpperCase()
  const genderFilter = (searchParams.get('gender') || 'ALL').toUpperCase()
  const sortMode = searchParams.get('sort') || 'newest'
  const viewMode = searchParams.get('view') === 'list' ? 'list' : 'grid'
  const page = Math.max(1, Number(searchParams.get('page')) || 1)

  const [pets, setPets] = useState([])
  const [totalPets, setTotalPets] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [priceOpen, setPriceOpen] = useState(false)
  const [searchFocused, setSearchFocused] = useState(false)

  const [priceCurrencyDraft, setPriceCurrencyDraft] = useState(currencyParam)
  const [minPriceDraft, setMinPriceDraft] = useState(minPriceParam)
  const [maxPriceDraft, setMaxPriceDraft] = useState(maxPriceParam)
  const [pricePromptError, setPricePromptError] = useState('')

  const [locationDraft, setLocationDraft] = useState(cityParam)
  const [countryDraft, setCountryDraft] = useState(countryCodeParam)
  const [regionDraft, setRegionDraft] = useState(regionParam)
  const [regionCodeDraft, setRegionCodeDraft] = useState(regionCodeParam)
  const [cityDraft, setCityDraft] = useState(cityParam)
  const [reloadTick, setReloadTick] = useState(0)

  const filterBtnRef = useRef(null)
  const priceBtnRef = useRef(null)
  const pricePopoverRef = useRef(null)
  const resultsRef = useRef(null)

  const filtersSheetRef = useFocusTrap({
    open: filtersOpen,
    onEscape: () => {
      setFiltersOpen(false)
      filterBtnRef.current?.focus({ preventScroll: true })
    },
    lockScroll: true,
  })

  const priceSheetRef = useFocusTrap({
    open: priceOpen,
    onEscape: () => {
      setPriceOpen(false)
      priceBtnRef.current?.focus({ preventScroll: true })
    },
    lockScroll: true,
  })

  const useDevFixtures =
    import.meta.env.DEV && searchParams.get('preview') === 'fixtures'

  const getCountryName = useCallback(
    (code) => {
      const upper = String(code || '').toUpperCase()
      return countries.find((c) => c.code === upper)?.name || upper
    },
    [countries],
  )

  const updateParams = useCallback(
    (updates, { resetPage = true, replace = false } = {}) => {
      const next = new URLSearchParams(searchParams)
      if (!next.get('listingType')) next.set('listingType', activeTypeMeta.key)
      Object.entries(updates).forEach(([k, v]) => {
        if (v === '' || v === null || v === undefined || v === 'ALL') {
          next.delete(k)
        } else {
          next.set(k, String(v))
        }
      })
      if (resetPage) next.delete('page')
      const basePath =
        activeTypeMeta.key === 'SALE'
          ? '/marketplace'
          : activeTypeMeta.key === 'REHOMING'
            ? '/rehome'
            : '/adopt'
      const qs = next.toString()
      navigate(`${basePath}${qs ? `?${qs}` : ''}`, { replace })
    },
    [searchParams, activeTypeMeta.key, navigate],
  )

  useEffect(() => {
    if (!priceOpen) return undefined
    const isMobile = window.matchMedia?.('(max-width: 760px)').matches
    const onPointerDown = (e) => {
      if (!isMobile && pricePopoverRef.current && !pricePopoverRef.current.contains(e.target)) {
        setPriceOpen(false)
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [priceOpen])

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    void (async () => {
      try {
        if (useDevFixtures) {
          const { DEV_MOCK_PETS } = await import('../dev/mockPets')
          if (!active) return
          const filtered = DEV_MOCK_PETS.filter((p) => {
            if (p.listingType !== activeTypeMeta.key) return false
            if (species !== 'ALL' && p.species !== species) return false
            if (countryCodeParam && p.countryCode !== countryCodeParam) return false
            if (regionParam && !(p.region || '').toLowerCase().includes(regionParam.toLowerCase())) return false
            if (cityParam && !p.city.toLowerCase().includes(cityParam.toLowerCase())) return false
            if (queryParam && !p.name.toLowerCase().includes(queryParam.toLowerCase())) return false
            return true
          })
          setError('')
          setPets(filtered)
          setTotalPets(filtered.length)
          setTotalPages(1)
          return
        }

        const safeServerSort =
          (sortMode === 'price_asc' || sortMode === 'price_desc') && !currencyParam
            ? 'newest'
            : sortMode

        const res = await api.getPets(
          {
            listingType: activeTypeMeta.key,
            species: species !== 'ALL' ? species : '',
            countryCode: countryCodeParam,
            region: regionParam,
            regionCode: regionCodeParam,
            city: cityParam,
            q: queryParam,
            age: ageFilter !== 'ALL' ? ageFilter : '',
            gender: genderFilter !== 'ALL' ? genderFilter : '',
            currency: isMarketplace ? currencyParam : '',
            minPrice: isMarketplace && currencyParam ? minPriceParam : '',
            maxPrice: isMarketplace && currencyParam ? maxPriceParam : '',
            sort: safeServerSort,
            page,
          },
          controller.signal,
        )
        if (!active) return
        setError('')
        setPets(Array.isArray(res?.pets) ? res.pets : [])
        setTotalPets(Number(res?.totalPets) || 0)
        setTotalPages(Math.max(1, Number(res?.totalPages) || 1))
      } catch (err) {
        if (err.name === 'AbortError' || !active) return
        setError(getUserFriendlyError(err, 'Could not load listings right now.'))
        setPets([])
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
      controller.abort()
    }
  }, [
    activeTypeMeta.key,
    isMarketplace,
    species,
    countryCodeParam,
    regionParam,
    regionCodeParam,
    cityParam,
    queryParam,
    ageFilter,
    genderFilter,
    currencyParam,
    minPriceParam,
    maxPriceParam,
    sortMode,
    page,
    reloadTick,
    useDevFixtures,
  ])

  const retryFetch = () => {
    setLoading(true)
    setError('')
    setReloadTick((t) => t + 1)
  }

  const activeFilterCount =
    (countryCodeParam ? 1 : 0) +
    (regionParam ? 1 : 0) +
    (cityParam ? 1 : 0) +
    (queryParam ? 1 : 0) +
    (currencyParam ? 1 : 0) +
    (minPriceParam ? 1 : 0) +
    (maxPriceParam ? 1 : 0) +
    (ageFilter !== 'ALL' ? 1 : 0) +
    (genderFilter !== 'ALL' ? 1 : 0)

  const clearAllFilters = () => {
    setLocationDraft('')
    setCountryDraft('')
    setRegionDraft('')
    setRegionCodeDraft('')
    setCityDraft('')
    setPriceCurrencyDraft('')
    setMinPriceDraft('')
    setMaxPriceDraft('')
    setPricePromptError('')
    const basePath =
      activeTypeMeta.key === 'SALE'
        ? '/marketplace'
        : activeTypeMeta.key === 'REHOMING'
          ? '/rehome'
          : '/adopt'
    navigate(`${basePath}?listingType=${activeTypeMeta.key}`)
  }

  const handleSortChange = (val) => {
    if ((val === 'price_asc' || val === 'price_desc') && !currencyParam) {
      setPriceCurrencyDraft('')
      setPricePromptError('Choose a currency to compare prices.')
      setPriceOpen(true)
      return
    }
    setPricePromptError('')
    updateParams({ sort: val }, { resetPage: true })
  }

  const handleRehomeCta = () => {
    const dest = '/listings/new?listingType=REHOMING'
    if (!isAuthenticated) {
      navigate(`/auth?mode=login&next=${encodeURIComponent(dest)}`)
    } else {
      navigate(dest)
    }
  }

  const handleLocationSubmit = (e) => {
    e.preventDefault()
    const trimmed = locationDraft.trim()
    const exactCountry = countries.find(
      (c) =>
        c.name.toLowerCase() === trimmed.toLowerCase() ||
        c.code.toLowerCase() === trimmed.toLowerCase(),
    )
    if (exactCountry) {
      updateParams({ countryCode: exactCountry.code, city: '' })
    } else {
      updateParams({ city: trimmed })
    }
  }

  const openPriceDialog = () => {
    setPriceCurrencyDraft(currencyParam)
    setMinPriceDraft(minPriceParam)
    setMaxPriceDraft(maxPriceParam)
    setPricePromptError('')
    setPriceOpen((o) => !o)
  }

  return (
    <div className={`mp-discovery mp-discovery--${hero.variant}`}>
      <Header
        variant={isMarketplace ? 'hero' : 'solid'}
        activeListingType={activeTypeMeta.key}
      />

      <main id="main-content">
        {/* Compact V5.3 Discovery Hero */}
        <section className={`mp-disc-hero mp-disc-hero--${hero.variant}`} aria-label={hero.title}>
          <div className="mp-container mp-disc-hero__inner">
            <div className="mp-disc-hero__copy">
              <p className="mp-disc-hero__eyebrow">{hero.eyebrow}</p>
              <h1 className="mp-disc-hero__title">{hero.title}</h1>
              <p className="mp-disc-hero__subtitle">{hero.subtitle}</p>

              {isRehoming && (
                <div className="mp-disc-hero__actions">
                  <button
                    type="button"
                    className="mp-btn mp-btn--black mp-btn--md"
                    onClick={() => resultsRef.current?.scrollIntoView({ behavior: 'smooth' })}
                  >
                    Browse pets
                  </button>
                  <button
                    type="button"
                    className="mp-btn mp-btn--primary mp-btn--md"
                    onClick={handleRehomeCta}
                  >
                    <PlusIcon size={16} />
                    <span>Rehome my pet</span>
                  </button>
                </div>
              )}
            </div>

            <div
              className={`mp-disc-hero__art-wrap mp-disc-hero__art-wrap--${hero.variant} ${searchFocused && !reducedMotion ? 'is-attentive' : ''}`.trim()}
              aria-hidden="true"
            >
              <img
                src={hero.image}
                alt=""
                className="mp-disc-hero__art"
                fetchPriority="high"
              />
            </div>
          </div>
        </section>

        {/* Shared Filter Toolbar */}
        <section className="mp-disc-toolbar" aria-label="Search and filter listings">
          <div className="mp-container mp-disc-toolbar__inner">
            <form className="mp-disc-search" onSubmit={handleLocationSubmit} role="search">
              <MapPinIcon size={18} className="mp-disc-search__pin" />
              <label htmlFor="disc-location" className="sr-only">
                City or country
              </label>
              <input
                id="disc-location"
                type="text"
                value={locationDraft}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                onChange={(e) => setLocationDraft(e.target.value)}
                placeholder="City or country"
              />
              {locationDraft && (
                <button
                  type="button"
                  className="mp-disc-search__clear"
                  aria-label="Clear location"
                  onClick={() => {
                    setLocationDraft('')
                    updateParams({ city: '' })
                  }}
                >
                  <CloseIcon size={14} />
                </button>
              )}
            </form>

            {/* Species selector (Marketplace only — Adopt/Rehome already show clear species tabs) */}
            {isMarketplace && (
              <div className="mp-disc-select-wrap">
                <label htmlFor="disc-species" className="sr-only">
                  Filter by species
                </label>
                <select
                  id="disc-species"
                  className="mp-disc-select no-native-arrow"
                  value={species}
                  onChange={(e) => updateParams({ species: e.target.value })}
                >
                  {SPECIES_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.key === 'ALL' ? 'All species' : opt.plural}
                    </option>
                  ))}
                </select>
                <ChevronDownIcon size={14} className="mp-disc-select-chevron" />
              </div>
            )}

            {/* Marketplace Price & Currency */}
            {isMarketplace && (
              <div ref={pricePopoverRef} className="mp-disc-price-anchor">
                <button
                  ref={priceBtnRef}
                  type="button"
                  className={`mp-disc-pill-btn ${currencyParam ? 'is-active' : ''}`}
                  aria-expanded={priceOpen}
                  onClick={openPriceDialog}
                >
                  {currencyParam
                    ? `${currencyParam}${minPriceParam || maxPriceParam ? ` ${minPriceParam || '0'}–${maxPriceParam || '∞'}` : ''}`
                    : 'Price & currency'}
                </button>

                {priceOpen && (
                  <form
                    className="mp-price-popover"
                    onSubmit={(e) => {
                      e.preventDefault()
                      if ((minPriceDraft || maxPriceDraft) && !priceCurrencyDraft) {
                        setPricePromptError('Choose a currency to compare prices.')
                        return
                      }
                      if (
                        minPriceDraft !== '' &&
                        maxPriceDraft !== '' &&
                        Number(minPriceDraft) > Number(maxPriceDraft)
                      ) {
                        setPricePromptError('Minimum price cannot exceed maximum price.')
                        return
                      }
                      setPricePromptError('')
                      updateParams({
                        currency: priceCurrencyDraft,
                        minPrice: priceCurrencyDraft ? minPriceDraft : '',
                        maxPrice: priceCurrencyDraft ? maxPriceDraft : '',
                      })
                      setPriceOpen(false)
                      priceBtnRef.current?.focus({ preventScroll: true })
                    }}
                  >
                    <CurrencySelect
                      id="market-currency-desktop"
                      value={priceCurrencyDraft}
                      onChange={(code) => {
                        setPriceCurrencyDraft(code)
                        setPricePromptError('')
                      }}
                    />
                    <div className="field-row" style={{ gap: '10px' }}>
                      <div className="field" style={{ marginBottom: '10px' }}>
                        <label htmlFor="market-min-desktop">Min price</label>
                        <input
                          id="market-min-desktop"
                          type="number"
                          min="0"
                          step="any"
                          value={minPriceDraft}
                          onChange={(e) => setMinPriceDraft(e.target.value)}
                          placeholder="0"
                        />
                      </div>
                      <div className="field" style={{ marginBottom: '10px' }}>
                        <label htmlFor="market-max-desktop">Max price</label>
                        <input
                          id="market-max-desktop"
                          type="number"
                          min="0"
                          step="any"
                          value={maxPriceDraft}
                          onChange={(e) => setMaxPriceDraft(e.target.value)}
                          placeholder="Any"
                        />
                      </div>
                    </div>
                    {pricePromptError && (
                      <p className="field-error" role="alert" style={{ marginBottom: '10px' }}>
                        {pricePromptError}
                      </p>
                    )}
                    <div className="mp-price-popover__actions">
                      <button
                        type="button"
                        className="mp-btn mp-btn--ghost mp-btn--sm"
                        onClick={() => {
                          setPriceCurrencyDraft('')
                          setMinPriceDraft('')
                          setMaxPriceDraft('')
                          setPricePromptError('')
                          updateParams({ currency: '', minPrice: '', maxPrice: '', sort: 'newest' })
                          setPriceOpen(false)
                        }}
                      >
                        Reset
                      </button>
                      <button type="submit" className="mp-btn mp-btn--primary mp-btn--sm">
                        Apply
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* More Filters button */}
            <button
              ref={filterBtnRef}
              type="button"
              className={`mp-disc-pill-btn ${activeFilterCount > 0 ? 'is-active' : ''}`}
              onClick={() => {
                setCountryDraft(countryCodeParam)
                setRegionDraft(regionParam)
                setRegionCodeDraft(regionCodeParam)
                setCityDraft(cityParam)
                setFiltersOpen(true)
              }}
            >
              <SlidersIcon size={15} />
              <span>More filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
            </button>

            {/* Sort selector */}
            <div className="mp-disc-select-wrap">
              <label htmlFor="disc-sort" className="sr-only">
                Sort listings
              </label>
              <select
                id="disc-sort"
                className="mp-disc-select no-native-arrow"
                value={sortMode}
                onChange={(e) => handleSortChange(e.target.value)}
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="name">Name A–Z</option>
                {isMarketplace && (
                  <>
                    <option value="price_asc">Price low to high</option>
                    <option value="price_desc">Price high to low</option>
                  </>
                )}
              </select>
              <ChevronDownIcon size={14} className="mp-disc-select-chevron" />
            </div>

            {/* Grid / List toggle */}
            <div className="mp-disc-view-toggle" role="group" aria-label="View layout">
              <button
                type="button"
                className={`mp-disc-view-btn ${viewMode === 'grid' ? 'is-active' : ''}`}
                aria-pressed={viewMode === 'grid'}
                aria-label="Grid view"
                onClick={() => updateParams({ view: 'grid' }, { resetPage: false, replace: true })}
              >
                <GridIcon size={17} />
              </button>
              <button
                type="button"
                className={`mp-disc-view-btn ${viewMode === 'list' ? 'is-active' : ''}`}
                aria-pressed={viewMode === 'list'}
                aria-label="List view"
                onClick={() => updateParams({ view: 'list' }, { resetPage: false, replace: true })}
              >
                <ListIcon size={17} />
              </button>
            </div>
          </div>
        </section>

        {/* Results Section */}
        <section ref={resultsRef} className="mp-disc-results" aria-label="Listing results">
          <div className="mp-container">
            <div className="mp-disc-meta-row">
              <p className="mp-disc-count" role="status" aria-live="polite">
                {loading
                  ? 'Finding pets…'
                  : error
                    ? 'Unable to load listings'
                    : `${totalPets} ${totalPets === 1 ? 'listing' : 'listings'} found`}
              </p>

              {/* Quick species tabs on Adopt / Rehome */}
              {!isMarketplace && (
                <div className="mp-disc-species-tabs" role="tablist" aria-label="Filter by species">
                  {SPECIES_OPTIONS.map((opt) => {
                    const active = species === opt.key
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        className={`mp-disc-tab ${active ? 'is-active' : ''}`}
                        onClick={() => updateParams({ species: opt.key })}
                      >
                        {opt.key === 'ALL' ? 'All' : opt.plural}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Active filter chips with human-readable country names */}
            {(activeFilterCount > 0 || species !== 'ALL') && (
              <div className="mp-disc-chips" role="region" aria-label="Active filters">
                {species !== 'ALL' && (
                  <span className="mp-chip">
                    {SPECIES_OPTIONS.find((s) => s.key === species)?.plural || species}
                    <button
                      type="button"
                      aria-label={`Remove species filter ${species}`}
                      onClick={() => updateParams({ species: 'ALL' })}
                    >
                      <CloseIcon size={13} />
                    </button>
                  </span>
                )}
                {countryCodeParam && (
                  <span className="mp-chip">
                    Country: {getCountryName(countryCodeParam)}
                    <button
                      type="button"
                      aria-label={`Remove country filter ${getCountryName(countryCodeParam)}`}
                      onClick={() =>
                        updateParams({ countryCode: '', region: '', regionCode: '', city: '' })
                      }
                    >
                      <CloseIcon size={13} />
                    </button>
                  </span>
                )}
                {regionParam && (
                  <span className="mp-chip">
                    Region: {regionParam}
                    <button
                      type="button"
                      aria-label={`Remove region filter ${regionParam}`}
                      onClick={() => updateParams({ region: '', regionCode: '', city: '' })}
                    >
                      <CloseIcon size={13} />
                    </button>
                  </span>
                )}
                {cityParam && (
                  <span className="mp-chip">
                    {cityParam}
                    <button
                      type="button"
                      aria-label={`Remove city filter ${cityParam}`}
                      onClick={() => {
                        setLocationDraft('')
                        updateParams({ city: '' })
                      }}
                    >
                      <CloseIcon size={13} />
                    </button>
                  </span>
                )}
                {queryParam && (
                  <span className="mp-chip">
                    Name: {queryParam}
                    <button
                      type="button"
                      aria-label={`Remove name filter ${queryParam}`}
                      onClick={() => updateParams({ q: '' })}
                    >
                      <CloseIcon size={13} />
                    </button>
                  </span>
                )}
                {ageFilter !== 'ALL' && (
                  <span className="mp-chip">
                    {AGE_FILTERS.find((a) => a.key === ageFilter)?.label || ageFilter}
                    <button
                      type="button"
                      aria-label="Remove age filter"
                      onClick={() => updateParams({ age: 'ALL' })}
                    >
                      <CloseIcon size={13} />
                    </button>
                  </span>
                )}
                {genderFilter !== 'ALL' && (
                  <span className="mp-chip">
                    {genderFilter === 'FEMALE' ? 'Female' : 'Male'}
                    <button
                      type="button"
                      aria-label="Remove gender filter"
                      onClick={() => updateParams({ gender: 'ALL' })}
                    >
                      <CloseIcon size={13} />
                    </button>
                  </span>
                )}
                {currencyParam && (
                  <span className="mp-chip mp-chip--accent">
                    {currencyParam}
                    {minPriceParam || maxPriceParam
                      ? ` ${minPriceParam || '0'}–${maxPriceParam || '∞'}`
                      : ''}
                    <button
                      type="button"
                      aria-label="Remove currency and price filters"
                      onClick={() =>
                        updateParams({ currency: '', minPrice: '', maxPrice: '', sort: 'newest' })
                      }
                    >
                      <CloseIcon size={13} />
                    </button>
                  </span>
                )}
                <button type="button" className="mp-disc-clear-all" onClick={clearAllFilters}>
                  Clear all
                </button>
              </div>
            )}

            {loading ? (
              <LoadingState count={8} label="Finding pets…" />
            ) : error ? (
              <ErrorState
                title="Something went wrong."
                description={error}
                onRetry={retryFetch}
              />
            ) : pets.length === 0 ? (
              <EmptyState
                title={
                  countryCodeParam
                    ? `No pets found in ${getCountryName(countryCodeParam)} yet.`
                    : activeFilterCount > 0 || species !== 'ALL'
                      ? 'No matches yet.'
                      : isRehoming
                        ? 'No pets are currently listed for rehoming.'
                        : isMarketplace
                          ? 'No marketplace listings yet.'
                          : 'No pets are available for adoption yet.'
                }
                description={
                  countryCodeParam
                    ? 'Try a nearby city or explore all locations.'
                    : activeFilterCount > 0 || species !== 'ALL'
                      ? 'Try another location or adjust your filters.'
                      : 'Check back soon — new approved companions appear regularly.'
                }
                actionLabel={
                  activeFilterCount > 0 || species !== 'ALL' ? 'Clear filters' : undefined
                }
                onAction={clearAllFilters}
              />
            ) : (
              <>
                <div className={`mp-disc-grid ${viewMode === 'list' ? 'mp-disc-grid--list' : ''}`}>
                  {pets.map((pet) => (
                    <PetCard key={pet._id} pet={pet} viewMode={viewMode} />
                  ))}
                </div>

                {totalPages > 1 && (
                  <nav className="mp-disc-pagination" aria-label="Pagination">
                    <button
                      type="button"
                      className="mp-btn mp-btn--outline mp-btn--sm"
                      disabled={page <= 1}
                      onClick={() => updateParams({ page: page - 1 }, { resetPage: false })}
                    >
                      <ArrowLeftIcon size={15} />
                      <span>Previous</span>
                    </button>
                    <span className="mp-disc-pagination__info">
                      Page {page} of {totalPages}
                    </span>
                    <button
                      type="button"
                      className="mp-btn mp-btn--outline mp-btn--sm"
                      disabled={page >= totalPages}
                      onClick={() => updateParams({ page: page + 1 }, { resetPage: false })}
                    >
                      <span>Next</span>
                      <ArrowRightIcon size={15} />
                    </button>
                  </nav>
                )}
              </>
            )}
          </div>
        </section>
      </main>

      <Footer />

      {/* Accessible Filters Modal / Mobile Bottom Sheet */}
      {filtersOpen && (
        <div
          className="mp-sheet-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setFiltersOpen(false)
              filterBtnRef.current?.focus({ preventScroll: true })
            }
          }}
        >
          <div
            ref={filtersSheetRef}
            className="mp-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mp-filters-title"
          >
            <span className="mp-sheet__handle" aria-hidden="true" />
            <div className="mp-sheet__header">
              <h2 id="mp-filters-title" className="mp-sheet__title">
                More filters
              </h2>
              <button
                type="button"
                className="mp-sheet__close"
                aria-label="Close filters"
                onClick={() => {
                  setFiltersOpen(false)
                  filterBtnRef.current?.focus({ preventScroll: true })
                }}
              >
                <CloseIcon size={18} />
              </button>
            </div>

            <form
              className="mp-sheet__form"
              onSubmit={(e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                const rawCountry = String(countryDraft || '').trim().toUpperCase()
                const nextCity = String(cityDraft || '').trim()
                setLocationDraft(nextCity)
                updateParams({
                  countryCode: /^[A-Z]{2}$/.test(rawCountry) ? rawCountry : '',
                  region: regionDraft.trim(),
                  regionCode: regionCodeDraft.trim(),
                  q: String(fd.get('q') || '').trim(),
                  city: nextCity,
                  age: String(fd.get('age') || 'ALL'),
                  gender: String(fd.get('gender') || 'ALL'),
                })
                setFiltersOpen(false)
                filterBtnRef.current?.focus({ preventScroll: true })
              }}
            >
              <div className="mp-sheet__scroll">
                <LocationSelector
                  idPrefix="disc-filter-loc"
                  countryCode={countryDraft}
                  region={regionDraft}
                  regionCode={regionCodeDraft}
                  city={cityDraft}
                  cityRequired={false}
                  allowAll
                  onChange={(patch) => {
                    if ('countryCode' in patch) setCountryDraft(patch.countryCode)
                    if ('region' in patch) setRegionDraft(patch.region)
                    if ('regionCode' in patch) setRegionCodeDraft(patch.regionCode)
                    if ('city' in patch) setCityDraft(patch.city)
                  }}
                />

                <div className="field">
                  <label htmlFor="disc-filter-q">Pet name</label>
                  <input
                    id="disc-filter-q"
                    name="q"
                    type="text"
                    defaultValue={queryParam}
                    placeholder="Search by name…"
                  />
                </div>

                <div className="field-row">
                  <div className="field">
                    <label htmlFor="disc-filter-age">Age</label>
                    <select id="disc-filter-age" name="age" defaultValue={ageFilter}>
                      {AGE_FILTERS.map((opt) => (
                        <option key={opt.key} value={opt.key}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="disc-filter-gender">Gender</label>
                    <select id="disc-filter-gender" name="gender" defaultValue={genderFilter}>
                      <option value="ALL">Any</option>
                      <option value="FEMALE">Female</option>
                      <option value="MALE">Male</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="mp-sheet__footer">
                <button
                  type="button"
                  className="mp-btn mp-btn--ghost mp-btn--md"
                  onClick={() => {
                    clearAllFilters()
                    setFiltersOpen(false)
                    filterBtnRef.current?.focus({ preventScroll: true })
                  }}
                >
                  Clear all
                </button>
                <button type="submit" className="mp-btn mp-btn--primary mp-btn--md">
                  Apply filters
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Mobile Price & Currency Bottom Sheet */}
      {priceOpen && (
        <div
          className="mp-sheet-backdrop mp-sheet-backdrop--mobile-only"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setPriceOpen(false)
              priceBtnRef.current?.focus({ preventScroll: true })
            }
          }}
        >
          <div
            ref={priceSheetRef}
            className="mp-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mp-price-sheet-title"
          >
            <span className="mp-sheet__handle" aria-hidden="true" />
            <div className="mp-sheet__header">
              <h2 id="mp-price-sheet-title" className="mp-sheet__title">
                Price &amp; currency
              </h2>
              <button
                type="button"
                className="mp-sheet__close"
                aria-label="Close price filter"
                onClick={() => {
                  setPriceOpen(false)
                  priceBtnRef.current?.focus({ preventScroll: true })
                }}
              >
                <CloseIcon size={18} />
              </button>
            </div>

            <form
              className="mp-sheet__form"
              onSubmit={(e) => {
                e.preventDefault()
                if ((minPriceDraft || maxPriceDraft) && !priceCurrencyDraft) {
                  setPricePromptError('Choose a currency to compare prices.')
                  return
                }
                if (
                  minPriceDraft !== '' &&
                  maxPriceDraft !== '' &&
                  Number(minPriceDraft) > Number(maxPriceDraft)
                ) {
                  setPricePromptError('Minimum price cannot exceed maximum price.')
                  return
                }
                setPricePromptError('')
                updateParams({
                  currency: priceCurrencyDraft,
                  minPrice: priceCurrencyDraft ? minPriceDraft : '',
                  maxPrice: priceCurrencyDraft ? maxPriceDraft : '',
                })
                setPriceOpen(false)
                priceBtnRef.current?.focus({ preventScroll: true })
              }}
            >
              <div className="mp-sheet__scroll">
                <CurrencySelect
                  id="market-currency-mobile"
                  value={priceCurrencyDraft}
                  onChange={(code) => {
                    setPriceCurrencyDraft(code)
                    setPricePromptError('')
                  }}
                />
                <div className="field-row" style={{ gap: '12px' }}>
                  <div className="field">
                    <label htmlFor="market-min-mobile">Min price</label>
                    <input
                      id="market-min-mobile"
                      type="number"
                      min="0"
                      step="any"
                      value={minPriceDraft}
                      onChange={(e) => setMinPriceDraft(e.target.value)}
                      placeholder="0"
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="market-max-mobile">Max price</label>
                    <input
                      id="market-max-mobile"
                      type="number"
                      min="0"
                      step="any"
                      value={maxPriceDraft}
                      onChange={(e) => setMaxPriceDraft(e.target.value)}
                      placeholder="Any"
                    />
                  </div>
                </div>
                {pricePromptError && (
                  <p className="field-error" role="alert">
                    {pricePromptError}
                  </p>
                )}
              </div>

              <div className="mp-sheet__footer">
                <button
                  type="button"
                  className="mp-btn mp-btn--ghost mp-btn--md"
                  onClick={() => {
                    setPriceCurrencyDraft('')
                    setMinPriceDraft('')
                    setMaxPriceDraft('')
                    setPricePromptError('')
                    updateParams({ currency: '', minPrice: '', maxPrice: '', sort: 'newest' })
                    setPriceOpen(false)
                    priceBtnRef.current?.focus({ preventScroll: true })
                  }}
                >
                  Reset
                </button>
                <button type="submit" className="mp-btn mp-btn--primary mp-btn--md">
                  Apply
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
