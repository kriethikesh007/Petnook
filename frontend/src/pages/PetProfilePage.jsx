import { useEffect, useRef, useState } from 'react'
import { Header } from '../components/Header'
import { Footer } from '../components/layout/Footer'
import { PetImage } from '../components/PetImage'
import { Lightbox } from '../components/Lightbox'
import { LegacyPrice } from '../components/LegacyPrice'
import { EmptyState } from '../components/EmptyState'
import { ErrorState } from '../components/feedback/ErrorState'
import { ApplicationModal } from '../components/ApplicationModal'
import { ReportModal } from '../components/ReportModal'
import { SaveHeart3D } from '../components/pets/SaveHeart3D'
import { CollarTag3D } from '../components/three/CollarTag3D'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  ExpandIcon,
  FlagIcon,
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
  getUserFriendlyError,
  LISTING_TYPES,
} from '../utils/format'
import { formatLocation } from '../utils/international'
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
  const [reloadTick, setReloadTick] = useState(0)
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
  }, [petId, reloadTick])

  const handleBack = () => {
    if (window.history.length > 1) {
      window.history.back()
    } else {
      navigate('/adopt')
    }
  }

  const handleShare = async () => {
    const url = `${window.location.origin}/pets/${encodeURIComponent(petId)}`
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
  const realImages = images.filter((img) => {
    const url = String(img?.url || '').toLowerCase()
    return url && !url.includes('/assets/species-') && !url.endsWith('/assets/origami-heart.jpg')
  })
  const hasRealPhotos = realImages.length > 0
  const currentImg = images[activeIndex] || null
  const typeMeta = LISTING_TYPES[pet?.listingType] || LISTING_TYPES.ADOPTION
  const isSale = pet?.listingType === 'SALE'
  const isRehoming = pet?.listingType === 'REHOMING'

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

  const handleGalleryKeyDown = (e) => {
    if (images.length <= 1) return
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      setActiveIndex((i) => (i + 1) % images.length)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      setActiveIndex((i) => (i - 1 + images.length) % images.length)
    }
  }

  const ctaLabel = isSale
    ? `Inquire about ${pet?.name || ''}`
    : isRehoming
      ? `Apply to rehome`
      : `Apply to adopt`

  return (
    <div className="mp-profile">
      <Header variant="solid" activeListingType={pet?.listingType || ''} />

      {/* Top contextual utility bar */}
      <div className="mp-profile__subnav">
        <div className="mp-container mp-profile__subnav-inner">
          <button type="button" className="mp-profile__back" onClick={handleBack}>
            <ArrowLeftIcon size={17} />
            <span>Back to results</span>
          </button>

          {pet && (
            <div className="mp-profile__top-actions">
              <button type="button" className="mp-profile__action-btn" onClick={handleShare}>
                <ShareIcon size={16} />
                <span>Share</span>
              </button>
              <SaveHeart3D
                saved={saved}
                busy={isPending(pet._id)}
                onToggle={() => toggleFavorite(pet._id)}
                label={saved ? `Remove ${pet.name} from saved pets` : `Save ${pet.name}`}
                size={21}
              />
            </div>
          )}
        </div>
      </div>

      <main id="main-content" className="mp-profile__main">
        <div className="mp-container">
          {loading ? (
            <div className="mp-profile__grid" aria-busy="true">
              <div className="mp-profile__skeleton-media" />
              <div className="mp-profile__skeleton-copy">
                <div className="mp-skeleton-line mp-skeleton-line--short" />
                <div className="mp-skeleton-line mp-skeleton-line--title" style={{ height: '54px', width: '72%' }} />
                <div className="mp-skeleton-line" />
                <div className="mp-skeleton-line" />
                <div className="mp-skeleton-line mp-skeleton-line--short" />
              </div>
            </div>
          ) : error || !pet ? (
            <ErrorState
              title="Listing unavailable"
              description={error || 'This pet listing may have been closed or removed.'}
              retryLabel="Try again"
              onRetry={() => {
                setLoading(true)
                setError('')
                setReloadTick((t) => t + 1)
              }}
            />
          ) : (
            <article className="mp-profile__grid">
              {/* LEFT: 58% Immersive Photo Gallery + Real-time 3D Collar Tag */}
              <section
                className="mp-gallery"
                aria-label={`${pet.name} photos`}
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
                onKeyDown={handleGalleryKeyDown}
              >
                <div className="mp-gallery__stage">
                  <PetImage
                    src={currentImg?.url || ''}
                    fallbackImages={images.slice(1)}
                    alt={`${pet.name} photo ${activeIndex + 1}`}
                    species={pet.species}
                    breed={pet.breed}
                    fit="contain"
                    ambientBackdrop
                    fallbackSize="profile"
                    aspectRatio="4 / 3"
                    loading="eager"
                    className="mp-gallery__main-img"
                  />

                  {/* Signature Real-time 3D Red Metallic Collar Tag */}
                  <div className="mp-gallery__tag-anchor">
                    <CollarTag3D />
                  </div>

                  {hasRealPhotos && (
                    <>
                      <button
                        type="button"
                        className="mp-gallery__expand"
                        onClick={() => setLightboxOpen(true)}
                        aria-label="Open full-size photo viewer"
                      >
                        <ExpandIcon size={17} />
                      </button>

                      {images.length > 1 && (
                        <>
                          <button
                            type="button"
                            className="mp-gallery__arrow mp-gallery__arrow--prev"
                            onClick={() => setActiveIndex((i) => (i - 1 + images.length) % images.length)}
                            aria-label="Previous photo"
                          >
                            <ArrowLeftIcon size={17} />
                          </button>
                          <button
                            type="button"
                            className="mp-gallery__arrow mp-gallery__arrow--next"
                            onClick={() => setActiveIndex((i) => (i + 1) % images.length)}
                            aria-label="Next photo"
                          >
                            <ArrowRightIcon size={17} />
                          </button>
                          <span className="mp-gallery__count" aria-live="polite">
                            {activeIndex + 1} / {images.length}
                          </span>
                        </>
                      )}
                    </>
                  )}
                </div>

                {images.length > 1 && (
                  <div className="mp-gallery__thumbs" role="tablist" aria-label="Select photo">
                    {images.slice(0, 5).map((img, i) => (
                      <button
                        key={img.fileId || img.url || i}
                        type="button"
                        role="tab"
                        aria-selected={i === activeIndex}
                        aria-label={`View photo ${i + 1}`}
                        className={`mp-gallery__thumb ${i === activeIndex ? 'is-active' : ''}`}
                        onClick={() => setActiveIndex(i)}
                      >
                        <img src={resolveMediaUrl(img.url)} alt="" />
                      </button>
                    ))}
                  </div>
                )}
              </section>

              {/* RIGHT: 42% Editorial Pet Details */}
              <section className="mp-details">
                <p className={`mp-details__badge mp-details__badge--${pet.listingType?.toLowerCase() || 'adoption'}`}>
                  {typeMeta.badge}
                </p>

                <h1 className="mp-details__name">{pet.name}</h1>

                {pet.city && (
                  <p className="mp-details__location">
                    <MapPinIcon size={17} className="mp-details__pin" />
                    <span>{formatLocation(pet) || pet.city}</span>
                  </p>
                )}

                {isSale && (
                  <div className="mp-details__price-card">
                    <span className="mp-details__price-label">Listed price</span>
                    <LegacyPrice price={pet.price} currency={pet.currency} />
                  </div>
                )}

                <dl className="mp-details__facts">
                  {pet.breed && (
                    <div className="mp-details__fact">
                      <dt>Breed</dt>
                      <dd>{pet.breed}</dd>
                    </div>
                  )}
                  {pet.gender && (
                    <div className="mp-details__fact">
                      <dt>Gender</dt>
                      <dd>{formatGender(pet.gender)}</dd>
                    </div>
                  )}
                  {pet.ageMonths !== undefined && (
                    <div className="mp-details__fact">
                      <dt>Age</dt>
                      <dd>{formatAge(pet.ageMonths)}</dd>
                    </div>
                  )}
                </dl>

                {isRehoming && pet.rehomingReason && (
                  <div className="mp-details__callout">
                    <span className="mp-details__callout-label">Rehoming reason</span>
                    <p>{pet.rehomingReason}</p>
                  </div>
                )}

                <div className="mp-details__about">
                  <h2>About {pet.name}</h2>
                  <p>{pet.description}</p>
                </div>

                {/* Desktop actions */}
                <div className="mp-details__actions">
                  {isOwner ? (
                    <>
                      <button
                        type="button"
                        className="mp-btn mp-btn--primary mp-btn--lg mp-details__full-btn"
                        onClick={() => navigate(`/listings/${pet._id}/edit`)}
                      >
                        <span>Edit your listing</span>
                        <ArrowUpRightIcon size={16} />
                      </button>
                      <button
                        type="button"
                        className="mp-btn mp-btn--outline mp-btn--lg mp-details__full-btn"
                        onClick={() => navigate('/account?tab=applications')}
                      >
                        View applications
                      </button>
                    </>
                  ) : isSale ? (
                    <>
                      <button
                        type="button"
                        className="mp-btn mp-btn--primary mp-btn--lg mp-details__full-btn"
                        disabled={startingChat}
                        onClick={handleChatClick}
                      >
                        <MessageIcon size={17} />
                        <span>{startingChat ? 'Opening chat…' : 'Chat with seller'}</span>
                      </button>
                      <button
                        type="button"
                        className="mp-btn mp-btn--black mp-btn--lg mp-details__full-btn"
                        onClick={handleActionClick}
                      >
                        <span>{ctaLabel}</span>
                        <ArrowUpRightIcon size={16} />
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="mp-btn mp-btn--primary mp-btn--lg mp-details__full-btn"
                        onClick={handleActionClick}
                      >
                        <span>{ctaLabel}</span>
                        <ArrowUpRightIcon size={16} />
                      </button>
                      <button
                        type="button"
                        className="mp-btn mp-btn--black mp-btn--lg mp-details__full-btn"
                        disabled={startingChat}
                        onClick={handleChatClick}
                      >
                        <MessageIcon size={17} />
                        <span>{startingChat ? 'Opening chat…' : 'Chat with owner'}</span>
                      </button>
                    </>
                  )}

                  {!isOwner && (
                    <button
                      type="button"
                      className="mp-details__report"
                      onClick={handleReportClick}
                    >
                      <FlagIcon size={14} />
                      <span>Report listing</span>
                    </button>
                  )}
                </div>

                {/* Public owner info only (no private email/phone) */}
                {pet.owner && typeof pet.owner === 'object' && pet.owner.name && (
                  <div className="mp-details__owner">
                    <span className="mp-details__owner-avatar" aria-hidden="true">
                      {pet.owner.name.trim().charAt(0).toUpperCase()}
                    </span>
                    <div>
                      <p className="mp-details__owner-label">Listed by</p>
                      <p className="mp-details__owner-name">{pet.owner.name}</p>
                    </div>
                  </div>
                )}
              </section>
            </article>
          )}
        </div>
      </main>

      {/* Mobile sticky bottom action bar */}
      {pet && !isOwner && (
        <div className="mp-profile-sticky-bar" role="region" aria-label="Quick actions">
          <button
            type="button"
            className="mp-btn mp-btn--black mp-btn--md"
            disabled={startingChat}
            onClick={handleChatClick}
          >
            <MessageIcon size={16} />
            <span>{startingChat ? 'Opening…' : 'Chat'}</span>
          </button>
          <button
            type="button"
            className="mp-btn mp-btn--primary mp-btn--md"
            onClick={handleActionClick}
          >
            <span>{isSale ? 'Inquire' : isRehoming ? 'Apply' : 'Apply to adopt'}</span>
          </button>
        </div>
      )}

      <Footer />

      {!loading && !error && !pet && (
        <EmptyState
          title="Listing unavailable"
          description="This pet listing may have been closed or removed."
          actionLabel="Browse available pets"
          onAction={() => navigate('/adopt')}
        />
      )}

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
