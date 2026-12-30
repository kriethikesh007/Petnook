import { useEffect, useRef, useState } from 'react'
import { Header } from '../components/Header'
import { PetImage } from '../components/PetImage'
import { Lightbox } from '../components/Lightbox'
import { EmptyState } from '../components/EmptyState'
import { ApplicationModal } from '../components/ApplicationModal'
import { ReportModal } from '../components/ReportModal'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  ExpandIcon,
  FlagIcon,
  HeartOutlineIcon,
  MapPinIcon,
  MessageIcon,
  ShareIcon,
} from '../components/Icons'
import { useAuth } from '../context/AuthContext'
import { useFavorites } from '../context/FavoritesContext'
import { useRouter } from '../context/RouterContext'
import { useToast } from '../context/ToastContext'
import { api, resolveMediaUrl } from '../services/api'
import {
  formatAge,
  formatGender,
  formatListingPrice,
  getUserFriendlyError,
  LISTING_TYPES,
} from '../utils/format'
import { formatLocation } from '../utils/international'
import { resolveSpeciesArtwork } from '../utils/speciesArtwork'
import './PetProfilePage.css'

export function PetProfilePage({ petId }) {
  const { navigate, fullPath } = useRouter()
  const { isAuthenticated, user } = useAuth()
  const { isFavorite, toggleFavorite, isPending } = useFavorites()
  const { showToast } = useToast()

  const [pet, setPet] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [applyOpen, setApplyOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [startingChat, setStartingChat] = useState(false)
  const [heartImgFailed, setHeartImgFailed] = useState(false)
  const touchStartX = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    let active = true
    void (async () => {
      try {
        const res = await api.getPetById(petId, controller.signal)
        if (!active) return
        setError('')
        setPet(res?.pet || null)
        setActiveIndex(0)
      } catch (err) {
        if (err.name === 'AbortError' || !active) return
        setError(getUserFriendlyError(err, 'This pet listing could not be found.'))
        setPet(null)
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
      controller.abort()
    }
  }, [petId])

  const handleBack = () => {
    if (window.history.length > 1) {
      window.history.back()
    } else {
      navigate('/adopt')
    }
  }

  const handleShare = async () => {
    const url = window.location.href
    try {
      if (navigator.share) {
        await navigator.share({ title: pet ? `${pet.name} on Petnook` : 'Petnook', url })
        return
      }
    } catch {
      // User cancelled or share unsupported — fall through to clipboard
    }
    try {
      await navigator.clipboard.writeText(url)
      showToast('Profile link copied to clipboard.', 'success', 2800)
    } catch {
      showToast('Copy this link from your browser address bar to share.', 'info', 4000)
    }
  }

  const handleChatClick = async () => {
    if (!pet) return
    if (!isAuthenticated) {
      showToast('Please sign in to chat with the owner.')
      navigate(`/auth?mode=login&next=${encodeURIComponent(fullPath)}`)
      return
    }
    setStartingChat(true)
    try {
      const res = await api.startOrGetConversation(pet._id)
      const convId = res?.conversation?._id
      if (!convId) throw new Error('Could not open conversation.')
      const prefill = `Hi! I'm interested in ${pet.name}. Is ${
        pet.gender === 'FEMALE' ? 'she' : pet.gender === 'MALE' ? 'he' : 'this pet'
      } still available?`
      const qs = new URLSearchParams({ c: convId })
      if (res.created) qs.set('draft', prefill)
      navigate(`/messages?${qs.toString()}`)
    } catch (err) {
      showToast(getUserFriendlyError(err, 'Could not start conversation.'), 'error')
    } finally {
      setStartingChat(false)
    }
  }

  const handleActionClick = () => {
    if (!isAuthenticated) {
      showToast('Please sign in to submit an inquiry.')
      navigate(`/auth?mode=login&next=${encodeURIComponent(fullPath)}`)
      return
    }
    setApplyOpen(true)
  }

  const handleReportClick = () => {
    if (!isAuthenticated) {
      showToast('Please sign in to report a listing.')
      navigate(`/auth?mode=login&next=${encodeURIComponent(fullPath)}`)
      return
    }
    setReportOpen(true)
  }

  const normalizeId = (val) => {
    if (!val) return ''
    if (typeof val === 'object') return String(val._id || val.id || '')
    return String(val)
  }

  const saved = pet ? isFavorite(pet._id) : false
  const ownerId = normalizeId(pet?.owner)
  const currentUserId = normalizeId(user)
  const isOwner = Boolean(ownerId && currentUserId && ownerId === currentUserId)
  const images = Array.isArray(pet?.images) && pet.images.length > 0 ? pet.images : []
  const currentImg = images[activeIndex] || null
  const typeMeta = LISTING_TYPES[pet?.listingType] || LISTING_TYPES.ADOPTION
  const speciesArt = resolveSpeciesArtwork(pet?.species, pet?.breed)

  const handleTouchStart = (e) => {
    if (images.length <= 1) return
    touchStartX.current = e.touches[0].clientX
  }

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null || images.length <= 1) return
    const deltaX = e.changedTouches[0].clientX - touchStartX.current
    touchStartX.current = null
    if (Math.abs(deltaX) < 42) return
    if (deltaX < 0) {
      setActiveIndex((i) => (i + 1) % images.length)
    } else {
      setActiveIndex((i) => (i - 1 + images.length) % images.length)
    }
  }

  const noteHeading =
    pet?.gender === 'FEMALE'
      ? 'A note from her family'
      : pet?.gender === 'MALE'
        ? 'A note from his family'
        : 'A note from their family'

  const ctaLabel =
    pet?.listingType === 'SALE'
      ? `Inquire about ${pet.name}`
      : pet?.listingType === 'REHOMING'
        ? `Apply to rehome ${pet.name}`
        : `Apply to adopt ${pet?.name || ''}`

  return (
    <div className="profile-page">
      <Header variant="blue" activeListingType={pet?.listingType || ''} />

      {/* Sub-navigation bar matching 03-profile.png */}
      <div className="profile-subnav">
        <div className="profile-subnav__inner">
          <button type="button" className="profile-subnav__btn" onClick={handleBack}>
            <ArrowLeftIcon size={17} />
            <span>Back to results</span>
          </button>

          {pet && (
            <div className="profile-subnav__right">
              <button type="button" className="profile-subnav__btn" onClick={handleShare}>
                <ShareIcon size={16} />
                <span>Share</span>
              </button>
              <span className="profile-subnav__sep" aria-hidden="true" />
              <button
                type="button"
                className={`profile-subnav__btn ${saved ? 'is-saved' : ''}`}
                disabled={isPending(pet._id)}
                aria-pressed={saved}
                onClick={() => toggleFavorite(pet._id)}
              >
                <HeartOutlineIcon size={17} filled={saved} />
                <span>{saved ? 'Saved' : 'Save'}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main open ivory paper sheet with folded bottom-right corner */}
      <main id="main-content" className="profile-main">
        <div className="profile-main__inner">
          {loading ? (
            <div className="profile-sheet paper-surface" aria-busy="true">
              <div className="profile-sheet__grid">
                <div className="skeleton-media" style={{ aspectRatio: '4 / 3' }} />
                <div className="skeleton-lines" style={{ padding: '16px 0' }}>
                  <div className="skeleton-line skeleton-line--short" />
                  <div className="skeleton-line skeleton-line--title" style={{ height: '56px' }} />
                  <div className="skeleton-line" />
                  <div className="skeleton-line" />
                  <div className="skeleton-line skeleton-line--short" />
                </div>
              </div>
            </div>
          ) : error || !pet ? (
            <div className="profile-sheet paper-surface">
              <EmptyState
                species="OTHER"
                title="Listing unavailable"
                description={error || 'This pet listing may have been closed or removed.'}
                actionLabel="Browse available pets"
                onAction={() => navigate('/adopt')}
              />
            </div>
          ) : (
            <article className="profile-sheet paper-surface">
              <div className="profile-sheet__grid">
                {/* Left: Gallery with touch swipe and accessible lightbox */}
                <section
                  className="profile-gallery"
                  aria-label="Pet photos"
                  onTouchStart={handleTouchStart}
                  onTouchEnd={handleTouchEnd}
                >
                  <div className="profile-gallery__stage">
                    <PetImage
                      src={currentImg?.url || ''}
                      alt={`${pet.name} photo ${activeIndex + 1}`}
                      species={pet.species}
                      breed={pet.breed}
                      fit="contain"
                      aspectRatio="4 / 3"
                      loading="eager"
                      className="profile-gallery__main-img"
                    />

                    {images.length > 0 && (
                      <>
                        <button
                          type="button"
                          className="profile-gallery__expand"
                          onClick={() => setLightboxOpen(true)}
                          aria-label="Open full-size photo viewer"
                        >
                          <ExpandIcon size={17} />
                        </button>

                        {images.length > 1 && (
                          <span className="profile-gallery__mobile-count" aria-live="polite">
                            {activeIndex + 1} / {images.length}
                          </span>
                        )}
                      </>
                    )}
                  </div>

                  {images.length > 1 && (
                    <>
                      <div className="profile-gallery__thumbs" role="tablist" aria-label="Select photo">
                        {images.slice(0, 5).map((img, i) => (
                          <button
                            key={img.fileId || img.url || i}
                            type="button"
                            role="tab"
                            aria-selected={i === activeIndex}
                            aria-label={`View photo ${i + 1}`}
                            className={`profile-thumb ${i === activeIndex ? 'is-active' : ''}`}
                            onClick={() => setActiveIndex(i)}
                          >
                            <img src={resolveMediaUrl(img.url)} alt="" />
                          </button>
                        ))}
                      </div>

                      <div className="profile-gallery__pager">
                        <button
                          type="button"
                          className="profile-pager-btn"
                          onClick={() => setActiveIndex((i) => (i - 1 + images.length) % images.length)}
                          aria-label="Previous photo"
                        >
                          <ArrowLeftIcon size={16} />
                        </button>
                        <span className="profile-gallery__count">
                          {activeIndex + 1} / {images.length}
                        </span>
                        <button
                          type="button"
                          className="profile-pager-btn"
                          onClick={() => setActiveIndex((i) => (i + 1) % images.length)}
                          aria-label="Next photo"
                        >
                          <ArrowRightIcon size={16} />
                        </button>
                      </div>
                    </>
                  )}
                </section>

                {/* Right: Identity, breed-aware origami sculpture, specs, family note, CTA */}
                <section className="profile-details">
                  <div className="profile-details__head">
                    <div className="profile-details__identity">
                      <p className="profile-badge">
                        <span className="profile-badge__dot" aria-hidden="true" />
                        <span>{typeMeta.badge}</span>
                      </p>

                      <h1 className="profile-name">{pet.name}</h1>

                      {pet.city && (
                        <p className="profile-location">
                          <MapPinIcon size={17} />
                          <span>{formatLocation(pet) || pet.city}</span>
                        </p>
                      )}
                    </div>

                    <div className="profile-sculpture" aria-hidden="true">
                      {!heartImgFailed && speciesArt.asset !== '/assets/origami-heart.jpg' ? (
                        <img
                          src="/assets/origami-heart.jpg"
                          alt=""
                          className="profile-sculpture__heart origami-blend"
                          onError={() => setHeartImgFailed(true)}
                        />
                      ) : null}
                      <img
                        src={speciesArt.asset}
                        alt={speciesArt.alt}
                        className="profile-sculpture__animal origami-blend"
                      />
                    </div>
                  </div>

                  {/* Horizontal facts row with thin vertical dividers */}
                  <dl className="profile-facts">
                    {pet.breed && (
                      <div className="profile-fact">
                        <dt className="sr-only">Breed</dt>
                        <dd>{pet.breed}</dd>
                      </div>
                    )}
                    {pet.gender && (
                      <div className="profile-fact">
                        <dt className="sr-only">Gender</dt>
                        <dd>{formatGender(pet.gender)}</dd>
                      </div>
                    )}
                    {pet.ageMonths !== undefined && (
                      <div className="profile-fact">
                        <dt className="sr-only">Age</dt>
                        <dd>{formatAge(pet.ageMonths)}</dd>
                      </div>
                    )}
                  </dl>

                  {pet.listingType === 'SALE' && (
                    <div className="profile-callout">
                      <span className="profile-callout__label">Listed price</span>
                      <strong className="profile-callout__value">
                        {formatListingPrice(pet.price, pet.currency)}
                      </strong>
                    </div>
                  )}

                  {pet.listingType === 'REHOMING' && pet.rehomingReason && (
                    <div className="profile-callout">
                      <span className="profile-callout__label">Rehoming reason</span>
                      <p className="profile-callout__text">{pet.rehomingReason}</p>
                    </div>
                  )}

                  <div className="profile-note">
                    <h2 className="profile-note__heading">{noteHeading}</h2>
                    <p className="profile-note__body">{pet.description}</p>
                  </div>

                  <div className="profile-actions">
                    {isOwner ? (
                      <>
                        <span
                          className="status-chip status-chip--closed"
                          style={{ alignSelf: 'center' }}
                        >
                          Your listing
                        </span>
                        <button
                          type="button"
                          className="btn-primary profile-cta"
                          onClick={() => navigate(`/listings/${pet._id}/edit`)}
                        >
                          <span>Edit your listing</span>
                          <ArrowUpRightIcon size={16} />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="btn-primary profile-cta"
                          disabled={startingChat}
                          onClick={handleChatClick}
                        >
                          <MessageIcon size={17} />
                          <span>
                            {startingChat
                              ? 'Opening chat…'
                              : pet.listingType === 'SALE'
                                ? 'Chat with Seller'
                                : 'Chat with Owner'}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={handleActionClick}
                        >
                          <span>{ctaLabel}</span>
                          <ArrowUpRightIcon size={15} />
                        </button>
                      </>
                    )}

                    {!isOwner && (
                      <button
                        type="button"
                        className="profile-report-link"
                        onClick={handleReportClick}
                      >
                        <FlagIcon size={14} />
                        <span>Report listing</span>
                      </button>
                    )}
                  </div>
                </section>
              </div>

              {/* Signature folded bottom-right paper corner */}
              <div className="profile-sheet__fold" aria-hidden="true" />
            </article>
          )}
        </div>

        {/* Decorative burgundy ribbon curve along bottom-right edge per 03-profile.png */}
        <svg
          className="profile-ribbon"
          viewBox="0 0 640 120"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4 116 C 120 74, 240 66, 330 78 C 390 86, 404 42, 366 28 C 328 14, 304 54, 354 74 C 420 100, 520 62, 636 10"
            stroke="#5B1026"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <path
            d="M4 116 C 120 74, 240 66, 330 78 C 390 86, 404 42, 366 28 C 328 14, 304 54, 354 74 C 420 100, 520 62, 636 10"
            stroke="#8B2643"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.7"
          />
        </svg>
      </main>

      {lightboxOpen && images.length > 0 && (
        <Lightbox
          images={images}
          index={activeIndex}
          altPrefix={pet.name}
          onClose={() => setLightboxOpen(false)}
          onChangeIndex={setActiveIndex}
        />
      )}

      {applyOpen && pet && (
        <ApplicationModal
          pet={pet}
          onClose={() => setApplyOpen(false)}
          onSuccess={() => {
            setApplyOpen(false)
            showToast(
              `Your inquiry for ${pet.name} has been sent. You can track it in your account.`,
              'success',
            )
          }}
        />
      )}

      {reportOpen && pet && (
        <ReportModal
          pet={pet}
          onClose={() => setReportOpen(false)}
          onSuccess={() => {
            setReportOpen(false)
            showToast('Thank you. This listing has been reported for review.', 'success')
          }}
        />
      )}
    </div>
  )
}
