import { useCallback, useEffect, useState } from 'react'
import { Header } from '../components/Header'
import { PasswordInput } from '../components/PasswordInput'
import { PhoneInput } from '../components/PhoneInput'
import { LocationFields } from '../components/LocationFields'
import { PetCard } from '../components/PetCard'
import { PetImage } from '../components/PetImage'
import { EmptyState } from '../components/EmptyState'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { EditIcon, PlusIcon, TrashIcon } from '../components/Icons'
import { useAuth } from '../context/AuthContext'
import { useFavorites } from '../context/FavoritesContext'
import { useRouter } from '../context/RouterContext'
import { useToast } from '../context/ToastContext'
import { api } from '../services/api'
import { formatDate, getSpeciesLabel } from '../utils/format'
import { formatLocation } from '../utils/international'
import { validateInternationalPhone } from '../utils/validation'
import './SecondaryPages.css'

const TABS = [
  { key: 'profile', label: 'Profile' },
  { key: 'favorites', label: 'Saved pets' },
  { key: 'listings', label: 'My listings' },
  { key: 'applications', label: 'Applications' },
]

export function AccountPage() {
  const { isAuthenticated, loading: authLoading, user, setUser, logout } = useAuth()
  const { favoriteItems, refreshFavorites } = useFavorites()
  const { searchParams, navigate, fullPath } = useRouter()
  const { showToast } = useToast()

  const activeTab = TABS.some((t) => t.key === searchParams.get('tab'))
    ? searchParams.get('tab')
    : 'profile'

  // Profile state
  const [profileName, setProfileName] = useState(null)
  const [profilePhone, setProfilePhone] = useState(null)
  const [profileCity, setProfileCity] = useState(null)
  const [profileRegion, setProfileRegion] = useState(null)
  const [profileRegionCode, setProfileRegionCode] = useState(null)
  const [profileCityId, setProfileCityId] = useState(null)
  const [profileCountry, setProfileCountry] = useState(null)
  const [profileCountryCode, setProfileCountryCode] = useState(null)
  const nameValue = profileName ?? user?.name ?? ''
  const phoneValue = profilePhone ?? user?.phone ?? ''
  const cityValue = profileCity ?? user?.city ?? ''
  const regionValue = profileRegion ?? user?.region ?? ''
  const regionCodeValue = profileRegionCode ?? user?.regionCode ?? ''
  const cityIdValue = profileCityId ?? user?.cityId ?? ''
  const countryValue = profileCountry ?? user?.country ?? ''
  const countryCodeValue = profileCountryCode ?? user?.countryCode ?? ''
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileError, setProfileError] = useState('')

  // Password state
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingPwd, setSavingPwd] = useState(false)
  const [pwdError, setPwdError] = useState('')

  // Listings & applications
  const [myPets, setMyPets] = useState([])
  const [sentApps, setSentApps] = useState([])
  const [receivedApps, setReceivedApps] = useState([])
  const [loadingTab, setLoadingTab] = useState(false)
  const [confirmState, setConfirmState] = useState(null)
  const [busyAction, setBusyAction] = useState(false)

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate(`/auth?mode=login&next=${encodeURIComponent(fullPath)}`, { replace: true })
    }
  }, [authLoading, isAuthenticated, navigate, fullPath])

  const loadListings = useCallback(async () => {
    setLoadingTab(true)
    try {
      const res = await api.getMyPets()
      setMyPets(Array.isArray(res?.pets) ? res.pets : [])
    } catch (err) {
      showToast(err.message || 'Could not load your listings.', 'error')
    } finally {
      setLoadingTab(false)
    }
  }, [showToast])

  const loadApplications = useCallback(async () => {
    setLoadingTab(true)
    try {
      const [sentRes, recvRes] = await Promise.all([
        api.getSentApplications(),
        api.getReceivedApplications(),
      ])
      setSentApps(Array.isArray(sentRes?.applications) ? sentRes.applications : [])
      setReceivedApps(Array.isArray(recvRes?.applications) ? recvRes.applications : [])
    } catch (err) {
      showToast(err.message || 'Could not load applications.', 'error')
    } finally {
      setLoadingTab(false)
    }
  }, [showToast])

  useEffect(() => {
    if (!isAuthenticated) return
    let active = true
    if (activeTab === 'favorites') {
      refreshFavorites()
    } else if (activeTab === 'listings') {
      api
        .getMyPets()
        .then((res) => {
          if (active) setMyPets(Array.isArray(res?.pets) ? res.pets : [])
        })
        .catch((err) => {
          if (active) showToast(err.message || 'Could not load your listings.', 'error')
        })
    } else if (activeTab === 'applications') {
      Promise.all([api.getSentApplications(), api.getReceivedApplications()])
        .then(([sentRes, recvRes]) => {
          if (!active) return
          setSentApps(Array.isArray(sentRes?.applications) ? sentRes.applications : [])
          setReceivedApps(Array.isArray(recvRes?.applications) ? recvRes.applications : [])
        })
        .catch((err) => {
          if (active) showToast(err.message || 'Could not load applications.', 'error')
        })
    }
    return () => {
      active = false
    }
  }, [activeTab, isAuthenticated, refreshFavorites, showToast])

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    setProfileError('')
    if (nameValue.trim().length < 3) {
      setProfileError('Name must be at least 3 characters.')
      return
    }
    if (!validateInternationalPhone(phoneValue, { allowLegacy: true })) {
      setProfileError('Enter a valid international phone number (e.g. +44 7911 123456) or 10-digit legacy number.')
      return
    }
    if (cityValue.trim().length < 2) {
      setProfileError('City must be at least 2 characters.')
      return
    }
    setSavingProfile(true)
    try {
      const res = await api.updateProfile({
        name: nameValue.trim(),
        phone: phoneValue.trim(),
        city: cityValue.trim(),
        region: regionValue.trim(),
        regionCode: regionCodeValue,
        cityId: cityIdValue,
        locationId: cityIdValue,
        country: countryValue.trim(),
        countryCode: countryCodeValue,
      })
      if (res?.user) {
        setUser(res.user)
        setProfileName(null)
        setProfilePhone(null)
        setProfileCity(null)
        setProfileRegion(null)
        setProfileRegionCode(null)
        setProfileCityId(null)
        setProfileCountry(null)
        setProfileCountryCode(null)
      }
      showToast('Profile updated.', 'success')
    } catch (err) {
      setProfileError(err.message || 'Could not update profile.')
    } finally {
      setSavingProfile(false)
    }
  }

  const handleChangePassword = async (e) => {
    e.preventDefault()
    setPwdError('')
    if (newPassword.length < 8) {
      setPwdError('New password must be at least 8 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPwdError('New password and confirmation do not match.')
      return
    }
    setSavingPwd(true)
    try {
      await api.updatePassword({ currentPassword, newPassword, confirmPassword })
      showToast('Password changed. Please sign in again.', 'success')
      logout()
      navigate('/auth?mode=login')
    } catch (err) {
      setPwdError(err.message || 'Could not change password.')
    } finally {
      setSavingPwd(false)
    }
  }

  const executeConfirm = async () => {
    if (!confirmState) return
    setBusyAction(true)
    try {
      if (confirmState.type === 'close-pet') {
        await api.closePet(confirmState.id)
        showToast('Listing marked as closed.', 'success')
        loadListings()
      } else if (confirmState.type === 'delete-pet') {
        await api.deletePet(confirmState.id)
        showToast('Listing removed.', 'success')
        loadListings()
      } else if (confirmState.type === 'withdraw-app') {
        await api.withdrawApplication(confirmState.id)
        showToast('Application withdrawn.', 'success')
        loadApplications()
      }
      setConfirmState(null)
    } catch (err) {
      showToast(err.message || 'Action failed. Please try again.', 'error')
    } finally {
      setBusyAction(false)
    }
  }

  const handleReviewApp = async (appId, status) => {
    try {
      await api.updateApplicationStatus(appId, status)
      showToast(`Application ${status.toLowerCase()}.`, 'success')
      loadApplications()
    } catch (err) {
      showToast(err.message || 'Could not update application.', 'error')
    }
  }

  const greeting = (() => {
    const hour = new Date().getHours()
    if (hour < 12) return 'Good morning'
    if (hour < 18) return 'Good afternoon'
    return 'Good evening'
  })()
  const firstName = user?.name?.trim()?.split(' ')[0] || ''

  return (
    <div className="secondary-page">
      <Header variant="solid" />
      <div className="secondary-hero">
        <div className="secondary-hero__inner">
          <div>
            <h1 className="secondary-title">
              {firstName ? `${greeting}, ${firstName}.` : 'Your account.'}
            </h1>
            <p className="secondary-subtitle">
              {user ? `${user.name} · ${user.email}` : 'Manage your Petnook profile and listings.'}
            </p>
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-primary"
              onClick={() => navigate('/listings/new')}
            >
              <PlusIcon size={15} />
              <span>List a pet</span>
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                logout()
                navigate('/')
              }}
            >
              Sign out
            </button>
          </div>
        </div>
      </div>

      <main id="main-content" className="secondary-main paper-surface">
        <div className="secondary-inner">
          <div className="pill-tabs" role="tablist" aria-label="Account sections">
            {TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.key}
                className={`pill-tab ${activeTab === tab.key ? 'is-active' : ''}`}
                onClick={() => navigate(`/account?tab=${tab.key}`, { replace: true })}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'profile' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '22px' }}>
              <form className="paper-sheet-card" onSubmit={handleSaveProfile}>
                <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.8rem', fontWeight: 500, color: 'var(--pn-burgundy)', marginBottom: '16px' }}>
                  Contact details
                </h2>
                <div className="field">
                  <label htmlFor="prof-name">Full name</label>
                  <input id="prof-name" type="text" value={nameValue} onChange={(e) => setProfileName(e.target.value)} required />
                </div>
                <LocationFields
                  idPrefix="prof-loc"
                  city={cityValue}
                  region={regionValue}
                  regionCode={regionCodeValue}
                  country={countryValue}
                  countryCode={countryCodeValue}
                  onChange={(patch) => {
                    if ('city' in patch) setProfileCity(patch.city)
                    if ('region' in patch) setProfileRegion(patch.region)
                    if ('regionCode' in patch) setProfileRegionCode(patch.regionCode)
                    if ('cityId' in patch) setProfileCityId(patch.cityId)
                    if ('country' in patch) setProfileCountry(patch.country)
                    if ('countryCode' in patch) setProfileCountryCode(patch.countryCode)
                  }}
                />
                <PhoneInput
                  id="prof-phone"
                  label="Phone number"
                  value={phoneValue}
                  onChange={setProfilePhone}
                  countryCode={countryCodeValue}
                  allowLegacy
                  required
                />
                {profileError && <p className="field-error" role="alert" style={{ marginBottom: '10px' }}>{profileError}</p>}
                <button type="submit" className="btn-primary" disabled={savingProfile}>
                  {savingProfile ? 'Saving…' : 'Save changes'}
                </button>
              </form>

              <form className="paper-sheet-card" onSubmit={handleChangePassword}>
                <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.8rem', fontWeight: 500, color: 'var(--pn-burgundy)', marginBottom: '16px' }}>
                  Change password
                </h2>
                <div className="field">
                  <label htmlFor="pwd-current">Current password</label>
                  <PasswordInput
                    id="pwd-current"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="pwd-new">New password</label>
                  <PasswordInput
                    id="pwd-new"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoComplete="new-password"
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="pwd-confirm">Confirm new password</label>
                  <PasswordInput
                    id="pwd-confirm"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                    required
                  />
                </div>
                {pwdError && <p className="field-error" role="alert" style={{ marginBottom: '10px' }}>{pwdError}</p>}
                <button type="submit" className="btn-secondary" disabled={savingPwd}>
                  {savingPwd ? 'Updating…' : 'Update password'}
                </button>
              </form>
            </div>
          )}

          {activeTab === 'favorites' && (
            favoriteItems.length === 0 ? (
              <EmptyState
                species="DOG"
                title="Your saved companions will appear here."
                description="Tap the heart on any pet profile or listing to fold it into your saved list."
                actionLabel="Browse pets"
                onAction={() => navigate('/adopt')}
              />
            ) : (
              <div className="adopt-grid">
                {favoriteItems.map((item) => item.pet && (
                  <PetCard key={item.pet._id} pet={item.pet} />
                ))}
              </div>
            )
          )}

          {activeTab === 'listings' && (
            loadingTab ? (
              <p style={{ color: 'var(--pn-ink-soft)' }}>Loading your listings…</p>
            ) : myPets.length === 0 ? (
              <EmptyState
                species="BIRD"
                title="You haven’t listed a pet yet"
                description="Create a listing for adoption, rehoming, or marketplace when you’re ready."
                actionLabel="List a pet"
                onAction={() => navigate('/listings/new')}
              />
            ) : (
              <div className="manage-list">
                {myPets.map((pet) => (
                  <div key={pet._id} className="manage-item">
                    <PetImage
                      src={pet.images?.[0]?.url}
                      alt={pet.name}
                      species={pet.species}
                      fit="cover"
                      aspectRatio="1 / 1"
                    />
                    <div className="manage-item__body">
                      <div className="manage-item__title-row">
                        <span className="manage-item__title">{pet.name}</span>
                        <span className={`status-chip status-chip--${(pet.status || 'pending').toLowerCase()}`}>
                          {pet.status}
                        </span>
                      </div>
                      <p className="manage-item__meta">
                        {getSpeciesLabel(pet.species)} · {pet.breed} · {formatLocation(pet) || pet.city} · {pet.listingType}
                      </p>
                      {pet.status === 'REJECTED' && pet.rejectionReason && (
                        <p className="field-error">Reason: {pet.rejectionReason}</p>
                      )}
                    </div>
                    <div className="manage-item__actions">
                      {pet.status === 'APPROVED' && (
                        <button type="button" className="btn-ghost" onClick={() => navigate(`/pets/${pet._id}`)}>
                          View
                        </button>
                      )}
                      {pet.status !== 'CLOSED' && pet.status !== 'REMOVED' && (
                        <>
                          <button type="button" className="btn-secondary" onClick={() => navigate(`/listings/${pet._id}/edit`)}>
                            <EditIcon size={14} />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            className="btn-secondary"
                            onClick={() =>
                              setConfirmState({
                                type: 'close-pet',
                                id: pet._id,
                                title: `Close ${pet.name}’s listing?`,
                                description: 'Closed listings are no longer editable or shown publicly.',
                                confirmLabel: 'Close listing',
                                destructive: false,
                              })
                            }
                          >
                            Close
                          </button>
                        </>
                      )}
                      {pet.status !== 'REMOVED' && (
                        <button
                          type="button"
                          className="btn-ghost"
                          style={{ color: 'var(--pn-danger)' }}
                          onClick={() =>
                            setConfirmState({
                              type: 'delete-pet',
                              id: pet._id,
                              title: `Remove ${pet.name}’s listing?`,
                              description: 'This will remove the listing from Petnook.',
                              confirmLabel: 'Remove',
                              destructive: true,
                            })
                          }
                        >
                          <TrashIcon size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )
          )}

          {activeTab === 'applications' && (
            loadingTab ? (
              <p style={{ color: 'var(--pn-ink-soft)' }}>Loading applications…</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
                <section>
                  <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.9rem', fontWeight: 500, color: 'var(--pn-burgundy)', marginBottom: '14px' }}>
                    Received inquiries ({receivedApps.length})
                  </h2>
                  {receivedApps.length === 0 ? (
                    <p style={{ color: 'var(--pn-ink-soft)' }}>No applications received yet.</p>
                  ) : (
                    <div className="manage-list">
                      {receivedApps.map((app) => (
                        <div key={app._id} className="manage-item manage-item--no-thumb">
                          <div className="manage-item__body">
                            <div className="manage-item__title-row">
                              <span className="manage-item__title">
                                {app.pet?.name || 'Pet'} ← {app.applicant?.name || 'Applicant'}
                              </span>
                              <span className={`status-chip status-chip--${(app.status || 'pending').toLowerCase()}`}>
                                {app.status}
                              </span>
                            </div>
                            <p className="manage-item__meta">
                              {app.housingType} · Phone: {app.contactPhone} · Other pets: {app.hasOtherPets ? 'Yes' : 'No'} · {formatDate(app.createdAt)}
                            </p>
                            <p style={{ fontSize: '0.94rem', marginTop: '4px' }}>{app.message}</p>
                          </div>
                          {app.status === 'PENDING' && (
                            <div className="manage-item__actions">
                              <button type="button" className="btn-primary" onClick={() => handleReviewApp(app._id, 'APPROVED')}>
                                Approve
                              </button>
                              <button type="button" className="btn-secondary" onClick={() => handleReviewApp(app._id, 'REJECTED')}>
                                Reject
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section>
                  <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.9rem', fontWeight: 500, color: 'var(--pn-burgundy)', marginBottom: '14px' }}>
                    Sent applications ({sentApps.length})
                  </h2>
                  {sentApps.length === 0 ? (
                    <p style={{ color: 'var(--pn-ink-soft)' }}>You haven’t applied for any pets yet.</p>
                  ) : (
                    <div className="manage-list">
                      {sentApps.map((app) => (
                        <div key={app._id} className="manage-item manage-item--no-thumb">
                          <div className="manage-item__body">
                            <div className="manage-item__title-row">
                              <span className="manage-item__title">{app.pet?.name || 'Pet'}</span>
                              <span className={`status-chip status-chip--${(app.status || 'pending').toLowerCase()}`}>
                                {app.status}
                              </span>
                            </div>
                            <p className="manage-item__meta">
                              {app.applicationType} · {app.housingType} · {formatDate(app.createdAt)}
                            </p>
                            <p style={{ fontSize: '0.94rem', marginTop: '4px' }}>{app.message}</p>
                          </div>
                          {['PENDING', 'APPROVED'].includes(app.status) && (
                            <div className="manage-item__actions">
                              <button
                                type="button"
                                className="btn-secondary"
                                onClick={() =>
                                  setConfirmState({
                                    type: 'withdraw-app',
                                    id: app._id,
                                    title: 'Withdraw application?',
                                    description: `Are you sure you want to withdraw your inquiry for ${app.pet?.name || 'this pet'}?`,
                                    confirmLabel: 'Withdraw',
                                    destructive: true,
                                  })
                                }
                              >
                                Withdraw
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )
          )}
        </div>
      </main>

      {confirmState && (
        <ConfirmDialog
          title={confirmState.title}
          description={confirmState.description}
          confirmLabel={confirmState.confirmLabel}
          destructive={confirmState.destructive}
          busy={busyAction}
          onConfirm={executeConfirm}
          onCancel={() => setConfirmState(null)}
        />
      )}
    </div>
  )
}
