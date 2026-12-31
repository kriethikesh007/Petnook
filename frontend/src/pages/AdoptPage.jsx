import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Header } from '../components/Header'
import { PetCard } from '../components/PetCard'
import { EmptyState } from '../components/EmptyState'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CloseIcon,
  GridIcon,
  ListIcon,
  MapPinIcon,
  SlidersIcon,
} from '../components/Icons'
import { CurrencySelect } from '../components/CurrencySelect'
import OrigamiSelect from '../components/OrigamiSelect'
import { useRouter } from '../context/RouterContext'
import { api } from '../services/api'
import { getUserFriendlyError, LISTING_TYPES, SPECIES_OPTIONS } from '../utils/format'
import './AdoptPage.css'

const AGE_FILTERS = [
  { key: 'ALL', label: 'Any age', hint: 'All life stages' },
  { key: 'YOUNG', label: 'Under 1 year', hint: 'Puppies & kittens' },
  { key: 'ADULT', label: '1 – 5 years', hint: 'Playful adults' },
  { key: 'SENIOR', label: '5+ years', hint: 'Calm companions' },
]

function matchesAgeFilter(ageMonths, filterKey) {
  if (filterKey === 'ALL') return true
  const m = Number(ageMonths)
  if (Number.isNaN(m)) return false
  if (filterKey === 'YOUNG') return m < 12
  if (filterKey === 'ADULT') return m >= 12 && m < 60
  if (filterKey === 'SENIOR') return m >= 60
  return true
}

export function AdoptPage() {
  const { searchParams, navigate, pathname } = useRouter()

  const pathType =
    pathname === '/marketplace'
      ? 'SALE'
      : pathname === '/rehome'
        ? 'REHOMING'
        : ''
  const listingType = (searchParams.get('listingType') || pathType || 'ADOPTION').toUpperCase()
  const activeTypeMeta = LISTING_TYPES[listingType] || LISTING_TYPES.ADOPTION
  const isMarketplace = activeTypeMeta.key === 'SALE'

  const species = (searchParams.get('species') || 'ALL').toUpperCase()
  const countryCodeParam = (searchParams.get('countryCode') || '').toUpperCase()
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
  const [priceCurrencyDraft, setPriceCurrencyDraft] = useState(currencyParam)
  const [minPriceDraft, setMinPriceDraft] = useState(minPriceParam)
  const [maxPriceDraft, setMaxPriceDraft] = useState(maxPriceParam)
  const [pricePromptError, setPricePromptError] = useState('')
  const [locationDraft, setLocationDraft] = useState(cityParam)
  const [nameDraft, setNameDraft] = useState(queryParam)
  const [reloadTick, setReloadTick] = useState(0)
  const filterBtnRef = useRef(null)
  const pricePopoverRef = useRef(null)

  const useDevFixtures =
    import.meta.env.DEV && searchParams.get('preview') === 'fixtures'

  const updateParams = useCallback(
    (updates, { resetPage = true, replace = false } = {}) => {
      const next = new URLSearchParams(searchParams)
      if (!next.get('listingType')) next.set('listingType', listingType)
      Object.entries(updates).forEach(([k, v]) => {
        if (v === '' || v === null || v === undefined || v === 'ALL') {
          next.delete(k)
        } else {
          next.set(k, String(v))
        }
      })
      if (resetPage) next.delete('page')
      const qs = next.toString()
      navigate(`/adopt${qs ? `?${qs}` : ''}`, { replace })
    },
    [searchParams, listingType, navigate],
  )

  useEffect(() => {
    if (!priceOpen) return
    const onPointerDown = (e) => {
      if (pricePopoverRef.current && !pricePopoverRef.current.contains(e.target)) {
        setPriceOpen(false)
      }
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setPriceOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKey)
    }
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
            city: cityParam,
            q: queryParam,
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
    cityParam,
    queryParam,
    currencyParam,
    minPriceParam,
    maxPriceParam,
    sortMode,
    page,
    reloadTick,
    useDevFixtures,
  ])

  const fetchPets = () => {
    setLoading(true)
    setError('')
    setReloadTick((t) => t + 1)
  }

  const hasClientFilter = ageFilter !== 'ALL' || genderFilter !== 'ALL'

  const displayedPets = useMemo(() => {
    return pets.filter((pet) => {
      if (genderFilter !== 'ALL' && pet.gender !== genderFilter) return false
      if (!matchesAgeFilter(pet.ageMonths, ageFilter)) return false
      return true
    })
  }, [pets, ageFilter, genderFilter])

  const activeFilterCount =
    (countryCodeParam ? 1 : 0) +
    (cityParam ? 1 : 0) +
    (queryParam ? 1 : 0) +
    (currencyParam ? 1 : 0) +
    (minPriceParam ? 1 : 0) +
    (maxPriceParam ? 1 : 0) +
    (ageFilter !== 'ALL' ? 1 : 0) +
    (genderFilter !== 'ALL' ? 1 : 0)

  const clearAllFilters = () => {
    setLocationDraft('')
    setNameDraft('')
    setPriceCurrencyDraft('')
    setMinPriceDraft('')
    setMaxPriceDraft('')
    setPricePromptError('')
    navigate(`/adopt?listingType=${activeTypeMeta.key}`)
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

  const closeFiltersModal = () => {
    setFiltersOpen(false)
    filterBtnRef.current?.focus({ preventScroll: true })
  }

  return (
    <div className={`adopt-page ${isMarketplace ? 'adopt-page--market' : 'adopt-page--gallery'}`}>
      <Header variant="ivory" activeListingType={activeTypeMeta.key} />

      {/* Marketplace Hero Banner (Reference 07) */}
      {isMarketplace && (
        <section className="market-banner" aria-label="Marketplace">
          <img
            src="/assets/v4/marketplace-cockatiel.jpg"
            alt=""
            className="market-banner__art"
            aria-hidden="true"
          />
          <div className="market-banner__inner">
            <h1 className="market-banner__title">Marketplace</h1>
            <p className="market-banner__sub">
              Discover pets from sellers around the world.
            </p>
          </div>
        </section>
      )}

      {/* Marketplace horizontal filter bar */}
      {isMarketplace && (
        <div className="market-toolbar paper-surface">
          <div className="market-toolbar__inner">
            <form
              className="market-filter-pill"
              onSubmit={(e) => {
                e.preventDefault()
                updateParams({ city: locationDraft.trim() })
              }}
            >
              <MapPinIcon size={16} />
              <label htmlFor="market-city" className="sr-only">
                Location
              </label>
              <input
                id="market-city"
                type="text"
                value={locationDraft}
                onChange={(e) => setLocationDraft(e.target.value)}
                placeholder="Anywhere"
              />
            </form>

            <div className="market-select-pill">
              <OrigamiSelect
                variant="toolbar"
                ariaLabel="Filter by species"
                menuHeader="Species"
                value={species}
                defaultFilterValue="ALL"
                onChange={(val) => updateParams({ species: val })}
                minMenuWidth={180}
                options={[
                  { value: 'ALL', label: 'All species' },
                  { value: 'DOG', label: 'Dogs' },
                  { value: 'CAT', label: 'Cats' },
                  { value: 'BIRD', label: 'Birds' },
                  { value: 'OTHER', label: 'Other' },
                ]}
              />
            </div>

            {/* Currency & Price Range popover */}
            <div ref={pricePopoverRef} style={{ position: 'relative' }}>
              <button
                type="button"
                className="btn-secondary"
                aria-expanded={priceOpen}
                style={{
                  height: '42px',
                  padding: '0 14px',
                  fontSize: '0.9rem',
                  borderRadius: '12px',
                  background: currencyParam ? 'var(--pn-apricot-soft)' : 'var(--pn-cream)',
                }}
                onClick={() => {
                  setPriceCurrencyDraft(currencyParam)
                  setMinPriceDraft(minPriceParam)
                  setMaxPriceDraft(maxPriceParam)
                  setPricePromptError('')
                  setPriceOpen((o) => !o)
                }}
              >
                {currencyParam
                  ? `${currencyParam}${minPriceParam || maxPriceParam ? ` ${minPriceParam || '0'}–${maxPriceParam || '∞'}` : ''}`
                  : 'Price & currency'}
              </button>

              {priceOpen && (
                <form
                  className="paper-sheet-card"
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 8px)',
                    left: 0,
                    zIndex: 50,
                    width: 'min(92vw, 310px)',
                    padding: '16px',
                    boxShadow: 'var(--shadow-sheet)',
                  }}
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
                  }}
                >
                  <CurrencySelect
                    id="market-currency"
                    value={priceCurrencyDraft}
                    onChange={(code) => {
                      setPriceCurrencyDraft(code)
                      setPricePromptError('')
                    }}
                  />
                  <div className="field-row" style={{ gap: '10px' }}>
                    <div className="field" style={{ marginBottom: '10px' }}>
                      <label htmlFor="market-min-price">Min price</label>
                      <input
                        id="market-min-price"
                        type="number"
                        min="0"
                        step="any"
                        value={minPriceDraft}
                        onChange={(e) => setMinPriceDraft(e.target.value)}
                        placeholder="0"
                      />
                    </div>
                    <div className="field" style={{ marginBottom: '10px' }}>
                      <label htmlFor="market-max-price">Max price</label>
                      <input
                        id="market-max-price"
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
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <button
                      type="button"
                      className="btn-ghost"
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
                    <button type="submit" className="btn-primary" style={{ padding: '8px 16px' }}>
                      Apply
                    </button>
                  </div>
                </form>
              )}
            </div>

            <button
              type="button"
              className="btn-secondary"
              style={{ height: '42px', padding: '0 14px', fontSize: '0.9rem', borderRadius: '12px' }}
              onClick={() => setFiltersOpen(true)}
            >
              <SlidersIcon size={15} />
              <span>More filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
            </button>

            <div className="market-select-pill">
              <OrigamiSelect
                variant="toolbar"
                align="end"
                ariaLabel="Sort listings"
                menuHeader="Sort by"
                value={sortMode}
                onChange={handleSortChange}
                minMenuWidth={190}
                options={[
                  { value: 'newest', label: 'Newest first' },
                  { value: 'oldest', label: 'Oldest first' },
                  { value: 'name', label: 'Name A–Z' },
                  { value: 'price_asc', label: 'Price low to high' },
                  { value: 'price_desc', label: 'Price high to low' },
                ]}
              />
            </div>

            {activeFilterCount > 0 && (
              <button type="button" className="btn-ghost" onClick={clearAllFilters}>
                Clear ({activeFilterCount})
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main content */}
      <main id="main-content" className={`adopt-layout ${isMarketplace ? 'adopt-layout--market' : ''}`}>
        {/* Paper Gallery Sage Filter Sidebar (Reference 02) */}
        {!isMarketplace && (
          <aside className="adopt-sidebar" aria-label="Filter pets">
            <div className="adopt-sidebar__art-wrap" aria-hidden="true">
              <img
                src="/assets/v4/discover-dog-butterfly.jpg"
                alt=""
                className="adopt-sidebar__art"
              />
            </div>

            <h2 className="adopt-sidebar__title">Find your pet</h2>

            <form
              className="adopt-sidebar__form"
              onSubmit={(e) => {
                e.preventDefault()
                updateParams({
                  city: locationDraft.trim(),
                  q: nameDraft.trim(),
                })
              }}
            >
              <div className="field">
                <label htmlFor="side-city">Location (city)</label>
                <input
                  id="side-city"
                  type="text"
                  value={locationDraft}
                  onChange={(e) => setLocationDraft(e.target.value)}
                  placeholder="Anywhere"
                />
              </div>

              <div className="field">
                <label htmlFor="side-species">Species</label>
                <OrigamiSelect
                  id="side-species"
                  variant="field"
                  value={species}
                  onChange={(val) => updateParams({ species: val })}
                  options={[
                    { value: 'ALL', label: 'All pets' },
                    { value: 'DOG', label: 'Dogs' },
                    { value: 'CAT', label: 'Cats' },
                    { value: 'BIRD', label: 'Birds' },
                    { value: 'OTHER', label: 'Other' },
                  ]}
                />
              </div>

              <div className="field">
                <label htmlFor="side-name">Pet name</label>
                <input
                  id="side-name"
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder="Search by name…"
                />
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="side-age">Age</label>
                  <OrigamiSelect
                    id="side-age"
                    variant="field"
                    value={ageFilter}
                    onChange={(val) => updateParams({ age: val })}
                    options={AGE_FILTERS.map((opt) => ({
                      value: opt.key,
                      label: opt.label,
                    }))}
                  />
                </div>
                <div className="field">
                  <label htmlFor="side-gender">Gender</label>
                  <OrigamiSelect
                    id="side-gender"
                    variant="field"
                    value={genderFilter}
                    onChange={(val) => updateParams({ gender: val })}
                    options={[
                      { value: 'ALL', label: 'Any' },
                      { value: 'FEMALE', label: 'Female' },
                      { value: 'MALE', label: 'Male' },
                    ]}
                  />
                </div>
              </div>

              <div className="adopt-sidebar__actions">
                <button type="submit" className="btn-primary" style={{ flex: 1 }}>
                  Apply filters
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={clearAllFilters}
                >
                  Reset
                </button>
              </div>
            </form>
          </aside>
        )}

        {/* Right listing gallery area */}
        <section className="adopt-gallery paper-surface">
          {!isMarketplace && (
            <div className="adopt-gallery__head">
              <div>
                <h1 className="adopt-heading">
                  {activeTypeMeta.key === 'REHOMING' ? 'Pets for rehoming' : 'Meet the pets'}
                </h1>
                {!loading && !error && (
                  <p className="adopt-count">
                    {totalPets} {totalPets === 1 ? 'listing' : 'listings'} available
                  </p>
                )}
              </div>

              <div className="adopt-gallery__controls">
                <button
                  ref={filterBtnRef}
                  type="button"
                  className="btn-secondary adopt-mobile-filter-btn"
                  onClick={() => setFiltersOpen(true)}
                >
                  <SlidersIcon size={16} />
                  <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
                </button>

                <div className="adopt-sort">
                  <OrigamiSelect
                    variant="toolbar"
                    align="end"
                    ariaLabel="Sort listings"
                    menuHeader="Sort by"
                    value={sortMode}
                    onChange={(val) => updateParams({ sort: val }, { resetPage: false })}
                    minMenuWidth={176}
                    options={[
                      { value: 'newest', label: 'Newest first' },
                      { value: 'oldest', label: 'Oldest first' },
                      { value: 'name', label: 'Name A–Z' },
                    ]}
                  />
                </div>

                <div className="adopt-view-toggle" role="group" aria-label="View layout">
                  <button
                    type="button"
                    className={`adopt-view-btn ${viewMode === 'grid' ? 'is-active' : ''}`}
                    aria-pressed={viewMode === 'grid'}
                    aria-label="Grid view"
                    onClick={() => updateParams({ view: 'grid' }, { resetPage: false, replace: true })}
                  >
                    <GridIcon size={18} />
                  </button>
                  <button
                    type="button"
                    className={`adopt-view-btn ${viewMode === 'list' ? 'is-active' : ''}`}
                    aria-pressed={viewMode === 'list'}
                    aria-label="List view"
                    onClick={() => updateParams({ view: 'list' }, { resetPage: false, replace: true })}
                  >
                    <ListIcon size={18} />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Species underline tabs */}
          {!isMarketplace && (
            <div className="adopt-tabs" role="tablist" aria-label="Filter by species">
              {SPECIES_OPTIONS.map((item) => {
                const active = species === item.key
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={`adopt-tab ${active ? 'is-active' : ''}`}
                    onClick={() => updateParams({ species: item.key })}
                  >
                    {item.key === 'ALL' ? 'All pets' : item.plural}
                  </button>
                )
              })}
            </div>
          )}

          {/* Active filter chips */}
          {activeFilterCount > 0 && (
            <div className="adopt-active-chips" role="region" aria-label="Active filters">
              {countryCodeParam && (
                <span className="adopt-active-chip">
                  Country: {countryCodeParam}
                  <button
                    type="button"
                    aria-label={`Remove country filter ${countryCodeParam}`}
                    onClick={() => updateParams({ countryCode: '' })}
                  >
                    <CloseIcon size={13} />
                  </button>
                </span>
              )}
              {cityParam && (
                <span className="adopt-active-chip">
                  City: {cityParam}
                  <button
                    type="button"
                    aria-label={`Remove city filter ${cityParam}`}
                    onClick={() => updateParams({ city: '' })}
                  >
                    <CloseIcon size={13} />
                  </button>
                </span>
              )}
              {currencyParam && (
                <span className="adopt-active-chip">
                  Currency: {currencyParam}
                  <button
                    type="button"
                    aria-label={`Remove currency filter ${currencyParam}`}
                    onClick={() =>
                      updateParams({ currency: '', minPrice: '', maxPrice: '', sort: 'newest' })
                    }
                  >
                    <CloseIcon size={13} />
                  </button>
                </span>
              )}
              {(minPriceParam || maxPriceParam) && (
                <span className="adopt-active-chip">
                  Price: {minPriceParam || '0'} – {maxPriceParam || '∞'} {currencyParam}
                  <button
                    type="button"
                    aria-label="Remove price range filter"
                    onClick={() => updateParams({ minPrice: '', maxPrice: '' })}
                  >
                    <CloseIcon size={13} />
                  </button>
                </span>
              )}
              {queryParam && (
                <span className="adopt-active-chip">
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
                <span className="adopt-active-chip">
                  Age: {AGE_FILTERS.find((a) => a.key === ageFilter)?.label || ageFilter}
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
                <span className="adopt-active-chip">
                  Gender: {genderFilter === 'FEMALE' ? 'Female' : 'Male'}
                  <button
                    type="button"
                    aria-label="Remove gender filter"
                    onClick={() => updateParams({ gender: 'ALL' })}
                  >
                    <CloseIcon size={13} />
                  </button>
                </span>
              )}
              <button
                type="button"
                className="btn-ghost"
                style={{ fontSize: '0.82rem', padding: '4px 10px' }}
                onClick={clearAllFilters}
              >
                Clear all
              </button>
            </div>
          )}

          {useDevFixtures && (
            <p className="adopt-scope-note" role="status" style={{ fontWeight: 500, color: 'var(--pn-plum)' }}>
              Development preview mode: showing isolated sample fixtures (database unchanged).
            </p>
          )}

          {hasClientFilter && !loading && !error && (
            <p className="adopt-scope-note" role="status">
              Age and gender filters apply to the current page of results ({pets.length} of{' '}
              {totalPets} matching server listings).
            </p>
          )}

          {loading ? (
            <div className={`adopt-grid ${viewMode === 'list' ? 'adopt-grid--list' : ''}`} aria-busy="true">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="pet-card-skeleton" aria-hidden="true">
                  <div className="skeleton-media" />
                  <div className="skeleton-lines">
                    <div className="skeleton-line skeleton-line--title" />
                    <div className="skeleton-line" />
                    <div className="skeleton-line skeleton-line--short" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <EmptyState
              species="OTHER"
              title="Could not load listings"
              description={error}
              actionLabel="Try again"
              onAction={() => fetchPets()}
            />
          ) : displayedPets.length === 0 ? (
            <EmptyState
              species={species !== 'ALL' ? species : 'DOG'}
              title={
                activeFilterCount > 0 || species !== 'ALL'
                  ? 'We couldn’t find a match.'
                  : activeTypeMeta.key === 'REHOMING'
                    ? 'No pets are currently looking for a new home.'
                    : activeTypeMeta.key === 'SALE'
                      ? 'There are no pets listed for sale yet.'
                      : 'No pets are available for adoption yet.'
              }
              description={
                activeFilterCount > 0 || species !== 'ALL'
                  ? 'Try changing your filters or searching another location.'
                  : 'Check back soon — new companions are approved every day.'
              }
              actionLabel={activeFilterCount > 0 || species !== 'ALL' ? 'Clear filters' : undefined}
              onAction={clearAllFilters}
            />
          ) : (
            <>
              <div
                className={`adopt-grid ${viewMode === 'list' ? 'adopt-grid--list' : ''} ${displayedPets.length === 1 && viewMode !== 'list' ? 'adopt-grid--single' : ''}`}
              >
                {displayedPets.map((pet) => (
                  <PetCard key={pet._id} pet={pet} viewMode={viewMode} />
                ))}
              </div>

              {totalPages > 1 && (
                <nav className="adopt-pagination" aria-label="Pagination">
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={page <= 1}
                    onClick={() => updateParams({ page: page - 1 }, { resetPage: false })}
                  >
                    <ArrowLeftIcon size={15} />
                    <span>Previous</span>
                  </button>
                  <span className="adopt-pagination__info">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    className="btn-secondary"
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
        </section>
      </main>

      {/* Mobile Filters modal */}
      {filtersOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeFiltersModal()
          }}
        >
          <div
            className="modal-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="filters-modal-title"
          >
            <div className="modal-header">
              <h2 id="filters-modal-title" className="modal-title">
                Find your pet
              </h2>
              <button
                type="button"
                className="modal-close"
                onClick={closeFiltersModal}
                aria-label="Close filters"
              >
                <CloseIcon size={18} />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                const fd = new FormData(e.currentTarget)
                const rawCountry = String(fd.get('countryCode') || '').trim().toUpperCase()
                updateParams({
                  countryCode: /^[A-Z]{2}$/.test(rawCountry) ? rawCountry : '',
                  q: String(fd.get('q') || '').trim(),
                  city: String(fd.get('city') || '').trim(),
                  age: String(fd.get('age') || 'ALL'),
                  gender: String(fd.get('gender') || 'ALL'),
                })
                closeFiltersModal()
              }}
            >
              <div className="field">
                <label htmlFor="filter-country">Country code (ISO 2-letter)</label>
                <input
                  id="filter-country"
                  name="countryCode"
                  type="text"
                  maxLength={2}
                  defaultValue={countryCodeParam}
                  placeholder="e.g. PT, GB, JP, US"
                />
              </div>

              <div className="field">
                <label htmlFor="filter-q">Pet name</label>
                <input
                  id="filter-q"
                  name="q"
                  type="text"
                  defaultValue={queryParam}
                  placeholder="Search by name…"
                />
              </div>

              <div className="field">
                <label htmlFor="filter-city">City</label>
                <input
                  id="filter-city"
                  name="city"
                  type="text"
                  defaultValue={cityParam}
                  placeholder="Enter exact city…"
                />
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="filter-age">Age (current page)</label>
                  <OrigamiSelect
                    id="filter-age"
                    name="age"
                    variant="field"
                    defaultValue={ageFilter}
                    options={AGE_FILTERS.map((opt) => ({
                      value: opt.key,
                      label: opt.label,
                    }))}
                  />
                </div>

                <div className="field">
                  <label htmlFor="filter-gender">Gender (current page)</label>
                  <OrigamiSelect
                    id="filter-gender"
                    name="gender"
                    variant="field"
                    defaultValue={genderFilter}
                    options={[
                      { value: 'ALL', label: 'Any' },
                      { value: 'FEMALE', label: 'Female' },
                      { value: 'MALE', label: 'Male' },
                    ]}
                  />
                </div>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    clearAllFilters()
                    closeFiltersModal()
                  }}
                >
                  Clear all
                </button>
                <button type="submit" className="btn-primary">
                  Apply filters
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
