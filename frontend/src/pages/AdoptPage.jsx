import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Header } from '../components/Header'
import { PetCard } from '../components/PetCard'
import { EmptyState } from '../components/EmptyState'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CalendarIcon,
  ChevronDownIcon,
  CloseIcon,
  GenderIcon,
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
  { key: 'ALL', label: 'Age', hint: 'All life stages' },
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
  const { searchParams, navigate } = useRouter()

  const listingType = (searchParams.get('listingType') || 'ADOPTION').toUpperCase()
  const activeTypeMeta = LISTING_TYPES[listingType] || LISTING_TYPES.ADOPTION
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
  const [showLocationInput, setShowLocationInput] = useState(false)
  const [locationDraft, setLocationDraft] = useState(cityParam)
  const locationInputRef = useRef(null)
  const locationPopoverRef = useRef(null)

  const useDevFixtures =
    import.meta.env.DEV && searchParams.get('preview') === 'fixtures'

  useEffect(() => {
    if (!showLocationInput) return
    locationInputRef.current?.focus()
    const onPointerDown = (e) => {
      if (locationPopoverRef.current && !locationPopoverRef.current.contains(e.target)) {
        setShowLocationInput(false)
      }
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setShowLocationInput(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [showLocationInput])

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

  const [reloadTick, setReloadTick] = useState(0)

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

  // Apply age/gender/sort cleanly to the fetched page, and disclose scope when active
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
    navigate(`/adopt?listingType=${activeTypeMeta.key}`)
  }

  return (
    <div className="adopt-page">
      {/* Shallow powder-blue header + origami species strip matching 02-adopt.png */}
      <div className="adopt-hero-band">
        <Header variant="blue" activeListingType={activeTypeMeta.key} />

        <div className="adopt-hero-band__inner">
          <h1 className="adopt-heading">
            <span>{activeTypeMeta.headingLead} </span>
            <em>{activeTypeMeta.headingAccent}</em>
          </h1>

          <div className="adopt-species-strip" role="tablist" aria-label="Filter by species">
            <button
              type="button"
              role="tab"
              aria-selected={species === 'ALL'}
              className={`adopt-species-tab adopt-species-tab--all ${species === 'ALL' ? 'is-active' : ''}`}
              onClick={() => updateParams({ species: 'ALL' })}
            >
              <span>All</span>
            </button>

            {SPECIES_OPTIONS.filter((s) => s.key !== 'ALL').map((item) => {
              const active = species === item.key
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`adopt-species-tab ${active ? 'is-active' : ''}`}
                  onClick={() => updateParams({ species: item.key })}
                >
                  <img
                    src={item.asset}
                    alt=""
                    className="adopt-species-tab__art origami-blend"
                  />
                  <span className="adopt-species-tab__label">{item.plural}</span>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Filter & view bar */}
      <div className="adopt-toolbar paper-surface">
        <div className="adopt-toolbar__inner">
          <div className="adopt-filters">
            <div className="adopt-filter-cell adopt-filter-cell--location" ref={locationPopoverRef}>
              <button
                type="button"
                className="adopt-filter-btn"
                onClick={() => setShowLocationInput((s) => !s)}
                aria-expanded={showLocationInput}
              >
                <MapPinIcon size={17} />
                <span>{cityParam || 'Anywhere'}</span>
                <ChevronDownIcon size={13} />
              </button>
              {showLocationInput && (
                <form
                  className="adopt-location-popover"
                  onSubmit={(e) => {
                    e.preventDefault()
                    updateParams({ city: locationDraft.trim() })
                    setShowLocationInput(false)
                  }}
                >
                  <label htmlFor="adopt-city-input" className="sr-only">
                    Filter by city
                  </label>
                  <input
                    id="adopt-city-input"
                    ref={locationInputRef}
                    type="text"
                    value={locationDraft}
                    onChange={(e) => setLocationDraft(e.target.value)}
                    placeholder="Enter exact city…"
                  />
                  <div className="adopt-location-popover__actions">
                    {cityParam && (
                      <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => {
                          setLocationDraft('')
                          updateParams({ city: '' })
                          setShowLocationInput(false)
                        }}
                      >
                        Clear
                      </button>
                    )}
                    <button type="submit" className="btn-primary" style={{ padding: '8px 16px' }}>
                      Apply
                    </button>
                  </div>
                </form>
              )}
            </div>

            <span className="adopt-toolbar__sep" aria-hidden="true" />

            <div className="adopt-filter-cell adopt-filter-cell--desktop">
              <OrigamiSelect
                variant="toolbar"
                ariaLabel="Filter by age"
                menuHeader="Age range"
                icon={<CalendarIcon size={16} />}
                value={ageFilter}
                defaultFilterValue="ALL"
                onChange={(val) => updateParams({ age: val })}
                minMenuWidth={205}
                options={AGE_FILTERS.map((opt) => ({
                  value: opt.key,
                  label: opt.key === 'ALL' ? 'Age' : opt.label,
                  hint: opt.hint,
                }))}
              />
            </div>

            <span className="adopt-toolbar__sep adopt-filter-cell--desktop" aria-hidden="true" />

            <div className="adopt-filter-cell adopt-filter-cell--desktop">
              <OrigamiSelect
                variant="toolbar"
                ariaLabel="Filter by gender"
                menuHeader="Gender"
                icon={<GenderIcon size={16} />}
                value={genderFilter}
                defaultFilterValue="ALL"
                onChange={(val) => updateParams({ gender: val })}
                minMenuWidth={172}
                options={[
                  { value: 'ALL', label: 'Gender', hint: 'Any gender' },
                  { value: 'FEMALE', label: 'Female' },
                  { value: 'MALE', label: 'Male' },
                ]}
              />
            </div>

            <span className="adopt-toolbar__sep" aria-hidden="true" />

            <button
              type="button"
              className="adopt-filter-btn"
              onClick={() => setFiltersOpen(true)}
            >
              <SlidersIcon size={16} />
              <span>
                Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
              </span>
            </button>
          </div>

          <div className="adopt-view-controls">
            <div className="adopt-sort">
              <OrigamiSelect
                variant="toolbar"
                align="end"
                ariaLabel="Sort listings"
                menuHeader="Sort by"
                value={sortMode}
                onChange={(val) => updateParams({ sort: val }, { resetPage: false })}
                minMenuWidth={184}
                options={[
                  { value: 'newest', label: 'Newest first' },
                  { value: 'oldest', label: 'Oldest first' },
                  { value: 'name', label: 'Name A–Z' },
                ]}
              />
            </div>

            <span className="adopt-toolbar__sep" aria-hidden="true" />

            <div className="adopt-view-toggle" role="group" aria-label="View layout">
              <button
                type="button"
                className={`adopt-view-btn ${viewMode === 'grid' ? 'is-active' : ''}`}
                aria-pressed={viewMode === 'grid'}
                aria-label="Grid view"
                onClick={() => updateParams({ view: 'grid' }, { resetPage: false, replace: true })}
              >
                <GridIcon size={19} />
              </button>
              <button
                type="button"
                className={`adopt-view-btn ${viewMode === 'list' ? 'is-active' : ''}`}
                aria-pressed={viewMode === 'list'}
                aria-label="List view"
                onClick={() => updateParams({ view: 'list' }, { resetPage: false, replace: true })}
              >
                <ListIcon size={19} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main listing grid */}
      <main id="main-content" className="adopt-main paper-surface">
        <div className="adopt-main__inner">
          {useDevFixtures && (
            <p className="adopt-scope-note" role="status" style={{ fontWeight: 500, color: 'var(--pn-burgundy)' }}>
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
              actionLabel={
                activeFilterCount > 0 || species !== 'ALL' ? 'Clear filters' : undefined
              }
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
        </div>
      </main>

      {/* Filters modal */}
      {filtersOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setFiltersOpen(false)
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
                Refine listings
              </h2>
              <button
                type="button"
                className="modal-close"
                onClick={() => setFiltersOpen(false)}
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
                setFiltersOpen(false)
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
                  placeholder="Exact city name (e.g. Bristol)"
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
                      label: opt.key === 'ALL' ? 'Any age' : opt.label,
                      hint: opt.hint,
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
                    setFiltersOpen(false)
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
