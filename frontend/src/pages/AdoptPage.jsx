import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Header } from '../components/Header'
import { PetCard } from '../components/PetCard'
import { EmptyState } from '../components/EmptyState'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CalendarIcon,
  CloseIcon,
  GridIcon,
  ListIcon,
  MapPinIcon,
  SlidersIcon,
} from '../components/Icons'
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
  const cityParam = searchParams.get('city') || ''
  const queryParam = searchParams.get('q') || ''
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
  const [locationDraft, setLocationDraft] = useState(cityParam)
  const [nameDraft, setNameDraft] = useState(queryParam)
  const [reloadTick, setReloadTick] = useState(0)
  const filterBtnRef = useRef(null)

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
        const res = await api.getPets(
          {
            listingType: activeTypeMeta.key,
            species: species !== 'ALL' ? species : '',
            city: cityParam,
            q: queryParam,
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
  }, [activeTypeMeta.key, species, cityParam, queryParam, page, reloadTick, useDevFixtures])

  const fetchPets = () => {
    setLoading(true)
    setError('')
    setReloadTick((t) => t + 1)
  }

  const hasClientFilter = ageFilter !== 'ALL' || genderFilter !== 'ALL'

  const displayedPets = useMemo(() => {
    let list = pets.filter((pet) => {
      if (genderFilter !== 'ALL' && pet.gender !== genderFilter) return false
      if (!matchesAgeFilter(pet.ageMonths, ageFilter)) return false
      return true
    })
    if (sortMode === 'oldest') {
      list = [...list].reverse()
    } else if (sortMode === 'name') {
      list = [...list].sort((a, b) => (a.name || '').localeCompare(b.name || ''))
    }
    return list
  }, [pets, ageFilter, genderFilter, sortMode])

  const activeFilterCount =
    (cityParam ? 1 : 0) +
    (queryParam ? 1 : 0) +
    (ageFilter !== 'ALL' ? 1 : 0) +
    (genderFilter !== 'ALL' ? 1 : 0)

  const clearAllFilters = () => {
    setLocationDraft('')
    setNameDraft('')
    navigate(`/adopt?listingType=${activeTypeMeta.key}`)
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
              Browse verified listings with transparent ISO 4217 currencies.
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

            <div className="market-select-pill">
              <OrigamiSelect
                variant="toolbar"
                ariaLabel="Filter by age"
                menuHeader="Age"
                icon={<CalendarIcon size={15} />}
                value={ageFilter}
                defaultFilterValue="ALL"
                onChange={(val) => updateParams({ age: val })}
                minMenuWidth={195}
                options={AGE_FILTERS.map((opt) => ({
                  value: opt.key,
                  label: opt.key === 'ALL' ? 'Age' : opt.label,
                  hint: opt.hint,
                }))}
              />
            </div>

            <div className="market-select-pill">
              <OrigamiSelect
                variant="toolbar"
                align="end"
                ariaLabel="Sort listings"
                menuHeader="Sort by"
                value={sortMode}
                onChange={(val) => updateParams({ sort: val }, { resetPage: false })}
                minMenuWidth={180}
                options={[
                  { value: 'newest', label: 'Newest first' },
                  { value: 'oldest', label: 'Oldest first' },
                  { value: 'name', label: 'Name A–Z' },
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
                updateParams({
                  q: String(fd.get('q') || '').trim(),
                  city: String(fd.get('city') || '').trim(),
                  age: String(fd.get('age') || 'ALL'),
                  gender: String(fd.get('gender') || 'ALL'),
                })
                closeFiltersModal()
              }}
            >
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
