import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Header } from '../components/Header'
import { EmptyState } from '../components/EmptyState'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { AdminLayout } from '../components/admin/AdminLayout'
import { MetricCard } from '../components/admin/MetricCard'
import { ActivityChart } from '../components/admin/ActivityChart'
import { DistributionChart } from '../components/admin/DistributionChart'
import { ListingReviewDrawer } from '../components/admin/ListingReviewDrawer'
import { UserDetailsDrawer } from '../components/admin/UserDetailsDrawer'
import { ReportReviewPanel } from '../components/admin/ReportReviewPanel'
import { ApplicationDetailsDrawer } from '../components/admin/ApplicationDetailsDrawer'
import OrigamiSelect from '../components/OrigamiSelect'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ClockIcon,
  EyeIcon,
  FlagIcon,
  LogOutIcon,
  MessageIcon,
  PawIcon,
  SearchIcon,
  UsersIcon,
} from '../components/Icons'
import { useAuth } from '../context/AuthContext'
import { useRouter } from '../context/RouterContext'
import { useToast } from '../context/ToastContext'
import { api, resolveMediaUrl } from '../services/api'
import { formatDate, formatListingPrice, getSpeciesLabel, getUserFriendlyError } from '../utils/format'
import { formatLocation } from '../utils/international'

const VALID_SECTIONS = new Set([
  'overview',
  'listings',
  'pending',
  'applications',
  'reports',
  'users',
  'settings',
])
const PET_STATUS_TABS = ['ALL', 'PENDING', 'APPROVED', 'REJECTED', 'CLOSED', 'REMOVED']
const APP_STATUS_TABS = ['ALL', 'PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN']

const DEFAULT_PREFS = {
  chartRange: '30d',
  tableDensity: 'comfortable',
  reducedAnimations: false,
}

function loadPrefs(userId) {
  if (!userId) return DEFAULT_PREFS
  try {
    const raw = localStorage.getItem(`petnook_admin_prefs_${userId}`)
    if (!raw) return DEFAULT_PREFS
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) }
  } catch {
    return DEFAULT_PREFS
  }
}

function savePrefs(userId, next) {
  if (!userId) return
  try {
    localStorage.setItem(`petnook_admin_prefs_${userId}`, JSON.stringify(next))
  } catch {
    // Ignore quota/private mode errors
  }
}

function getGreeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

function useDebouncedValue(value, delay = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay)
    return () => window.clearTimeout(timer)
  }, [value, delay])
  return debounced
}

export function AdminPage() {
  const { isAuthenticated, isAdmin, user: currentUser, loading: authLoading, logout } = useAuth()
  const { searchParams, navigate } = useRouter()
  const { showToast } = useToast()

  const rawSection = searchParams.get('section') || 'overview'
  const section = VALID_SECTIONS.has(rawSection) ? rawSection : 'overview'

  const [prefs, setPrefs] = useState(() => loadPrefs(currentUser?._id))
  const [activityRange, setActivityRange] = useState(() => loadPrefs(currentUser?._id).chartRange)

  // Overview analytics state
  const [overview, setOverview] = useState(null)
  const [activityData, setActivityData] = useState(null)
  const [loadingOverview, setLoadingOverview] = useState(true)
  const [overviewError, setOverviewError] = useState('')
  const [pendingPreview, setPendingPreview] = useState([])
  const [reportsPreview, setReportsPreview] = useState([])

  // Server-side listings state
  const [petStatusTab, setPetStatusTab] = useState('ALL')
  const [petSearch, setPetSearch] = useState('')
  const debouncedPetSearch = useDebouncedValue(petSearch, 300)
  const [petSpeciesFilter, setPetSpeciesFilter] = useState('ALL')
  const [petTypeFilter, setPetTypeFilter] = useState('ALL')
  const [petCityFilter, setPetCityFilter] = useState('')
  const debouncedPetCity = useDebouncedValue(petCityFilter, 300)
  const [petCountryFilter, setPetCountryFilter] = useState('')
  const [petSort, setPetSort] = useState('newest')
  const [petPage, setPetPage] = useState(1)
  const [petsData, setPetsData] = useState({ pets: [], totalPets: 0, totalPages: 1 })
  const [loadingPets, setLoadingPets] = useState(false)
  const [petsError, setPetsError] = useState('')

  // Server-side users state
  const [userSearch, setUserSearch] = useState('')
  const debouncedUserSearch = useDebouncedValue(userSearch, 300)
  const [userRoleFilter, setUserRoleFilter] = useState('ALL')
  const [userStatusFilter, setUserStatusFilter] = useState('ALL')
  const [userSort, setUserSort] = useState('newest')
  const [userPage, setUserPage] = useState(1)
  const [usersData, setUsersData] = useState({ users: [], totalUsers: 0, totalPages: 1 })
  const [loadingUsers, setLoadingUsers] = useState(false)
  const [usersError, setUsersError] = useState('')

  // Server-side applications state
  const [appStatusTab, setAppStatusTab] = useState('ALL')
  const [appTypeFilter, setAppTypeFilter] = useState('ALL')
  const [appSearch, setAppSearch] = useState('')
  const debouncedAppSearch = useDebouncedValue(appSearch, 300)
  const [appSort, setAppSort] = useState('newest')
  const [appPage, setAppPage] = useState(1)
  const [appsData, setAppsData] = useState({
    applications: [],
    totalApplications: 0,
    totalPages: 1,
    byStatus: { PENDING: 0, APPROVED: 0, REJECTED: 0, WITHDRAWN: 0 },
  })
  const [loadingApps, setLoadingApps] = useState(false)
  const [appsError, setAppsError] = useState('')

  // Reports state
  const [reportsPage, setReportsPage] = useState(1)
  const [reportsData, setReportsData] = useState({ pets: [], totalReportedPets: 0, totalPages: 1 })
  const [loadingReports, setLoadingReports] = useState(false)
  const [reportsError, setReportsError] = useState('')

  const [refreshTick, setRefreshTick] = useState(0)
  const [refreshing, setRefreshing] = useState(false)

  // Drawers & dialogs
  const [reviewPet, setReviewPet] = useState(null)
  const [reviewUser, setReviewUser] = useState(null)
  const [reviewReportPet, setReviewReportPet] = useState(null)
  const [reviewApp, setReviewApp] = useState(null)
  const [confirmState, setConfirmState] = useState(null)
  const [busy, setBusy] = useState(false)

  const abortOverviewRef = useRef(null)

  const updatePref = (key, value) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: value }
      savePrefs(currentUser?._id, next)
      return next
    })
    if (key === 'chartRange') setActivityRange(value)
    showToast('Preference saved.', 'success', 2000)
  }

  const setSection = useCallback(
    (next) => {
      navigate(`/admin?section=${next}`, { replace: true })
    },
    [navigate],
  )

  const triggerRefresh = useCallback(() => {
    setRefreshing(true)
    setRefreshTick((t) => t + 1)
  }, [])

  // Fetch analytics overview + queue previews
  useEffect(() => {
    if (authLoading || !isAuthenticated || !isAdmin) return
    abortOverviewRef.current?.abort()
    const controller = new AbortController()
    abortOverviewRef.current = controller
    let active = true

    Promise.all([
      api.adminGetAnalyticsOverview(controller.signal),
      api.adminGetAnalyticsActivity(activityRange, controller.signal),
      api.adminGetPets('PENDING', 1, { limit: 4, sort: 'oldest' }, controller.signal),
      api.adminGetReports(1, controller.signal),
    ])
      .then(([ovRes, actRes, pendRes, repRes]) => {
        if (!active) return
        setOverviewError('')
        setOverview(ovRes)
        setActivityData(actRes)
        setPendingPreview(Array.isArray(pendRes?.pets) ? pendRes.pets : [])
        setReportsPreview(Array.isArray(repRes?.pets) ? repRes.pets.slice(0, 3) : [])
      })
      .catch((err) => {
        if (err.name === 'AbortError' || !active) return
        setOverviewError(getUserFriendlyError(err, 'Could not load dashboard analytics.'))
      })
      .finally(() => {
        if (active) {
          setLoadingOverview(false)
          setRefreshing(false)
        }
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [authLoading, isAuthenticated, isAdmin, activityRange, refreshTick])

  // Fetch server-side pets list
  useEffect(() => {
    if (authLoading || !isAuthenticated || !isAdmin) return
    if (section !== 'listings' && section !== 'pending') return
    const controller = new AbortController()
    let active = true
    const effectiveStatus = section === 'pending' ? 'PENDING' : petStatusTab

    api
      .adminGetPets(
        effectiveStatus,
        petPage,
        {
          limit: 10,
          q: debouncedPetSearch.trim(),
          species: petSpeciesFilter,
          listingType: petTypeFilter,
          city: debouncedPetCity.trim(),
          countryCode: petCountryFilter.trim().toUpperCase(),
          sort: petSort,
        },
        controller.signal,
      )
      .then((res) => {
        if (!active) return
        setPetsError('')
        setPetsData({
          pets: Array.isArray(res?.pets) ? res.pets : [],
          totalPets: Number(res?.totalPets) || 0,
          totalPages: Math.max(1, Number(res?.totalPages) || 1),
        })
      })
      .catch((err) => {
        if (err.name === 'AbortError' || !active) return
        setPetsError(getUserFriendlyError(err, 'Could not load listings.'))
      })
      .finally(() => {
        if (active) setLoadingPets(false)
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [
    authLoading,
    isAuthenticated,
    isAdmin,
    section,
    petStatusTab,
    petPage,
    debouncedPetSearch,
    petSpeciesFilter,
    petTypeFilter,
    debouncedPetCity,
    petCountryFilter,
    petSort,
    refreshTick,
  ])

  // Fetch server-side users list
  useEffect(() => {
    if (authLoading || !isAuthenticated || !isAdmin || section !== 'users') return
    const controller = new AbortController()
    let active = true

    api
      .adminGetUsers(
        {
          page: userPage,
          limit: 10,
          q: debouncedUserSearch.trim(),
          role: userRoleFilter,
          status: userStatusFilter,
          sort: userSort,
        },
        controller.signal,
      )
      .then((res) => {
        if (!active) return
        setUsersError('')
        setUsersData({
          users: Array.isArray(res?.users) ? res.users : [],
          totalUsers: Number(res?.totalUsers) || 0,
          totalPages: Math.max(1, Number(res?.totalPages) || 1),
        })
      })
      .catch((err) => {
        if (err.name === 'AbortError' || !active) return
        setUsersError(getUserFriendlyError(err, 'Could not load users.'))
      })
      .finally(() => {
        if (active) setLoadingUsers(false)
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [
    authLoading,
    isAuthenticated,
    isAdmin,
    section,
    userPage,
    debouncedUserSearch,
    userRoleFilter,
    userStatusFilter,
    userSort,
    refreshTick,
  ])

  // Fetch server-side applications list
  useEffect(() => {
    if (authLoading || !isAuthenticated || !isAdmin || section !== 'applications') return
    const controller = new AbortController()
    let active = true

    api
      .adminGetApplications(
        appStatusTab,
        appPage,
        {
          applicationType: appTypeFilter,
          q: debouncedAppSearch.trim(),
          sort: appSort,
          limit: 10,
        },
        controller.signal,
      )
      .then((res) => {
        if (!active) return
        setAppsError('')
        setAppsData({
          applications: Array.isArray(res?.applications) ? res.applications : [],
          totalApplications: Number(res?.totalApplications) || 0,
          totalPages: Math.max(1, Number(res?.totalPages) || 1),
          byStatus: res?.byStatus || { PENDING: 0, APPROVED: 0, REJECTED: 0, WITHDRAWN: 0 },
        })
      })
      .catch((err) => {
        if (err.name === 'AbortError' || !active) return
        setAppsError(getUserFriendlyError(err, 'Could not load applications.'))
      })
      .finally(() => {
        if (active) setLoadingApps(false)
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [
    authLoading,
    isAuthenticated,
    isAdmin,
    section,
    appStatusTab,
    appPage,
    appTypeFilter,
    debouncedAppSearch,
    appSort,
    refreshTick,
  ])

  // Fetch server-side reports
  useEffect(() => {
    if (authLoading || !isAuthenticated || !isAdmin || section !== 'reports') return
    const controller = new AbortController()
    let active = true

    api
      .adminGetReports(reportsPage, controller.signal)
      .then((res) => {
        if (!active) return
        setReportsError('')
        setReportsData({
          pets: Array.isArray(res?.pets) ? res.pets : [],
          totalReportedPets: Number(res?.totalReportedPets) || 0,
          totalPages: Math.max(1, Number(res?.totalPages) || 1),
        })
      })
      .catch((err) => {
        if (err.name === 'AbortError' || !active) return
        setReportsError(getUserFriendlyError(err, 'Could not load reports.'))
      })
      .finally(() => {
        if (active) setLoadingReports(false)
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [authLoading, isAuthenticated, isAdmin, section, reportsPage, refreshTick])

  const counts = useMemo(
    () => ({
      users: overview?.totalUsers ?? null,
      totalPets: overview?.totalPets ?? null,
      pending: overview?.byStatus?.PENDING ?? null,
      approved: overview?.byStatus?.APPROVED ?? null,
      rejected: overview?.byStatus?.REJECTED ?? null,
      closed: overview?.byStatus?.CLOSED ?? null,
      removed: overview?.byStatus?.REMOVED ?? null,
      reports: overview?.totalReportedPets ?? null,
      applications: overview?.totalApplications ?? null,
    }),
    [overview],
  )

  const recentActivity = useMemo(() => {
    const seen = new Set()
    const events = []
    const pushUnique = (ev) => {
      if (!seen.has(ev.id)) {
        seen.add(ev.id)
        events.push(ev)
      }
    }
    pendingPreview.forEach((p) => {
      if (p.createdAt) {
        pushUnique({
          id: `pet-${p._id}`,
          text: `${p.name} submitted for review`,
          date: p.createdAt,
          tone: 'amber',
        })
      }
    })
    reportsPreview.forEach((p) => {
      const latest = p.reports?.[0]?.createdAt
      if (latest) {
        pushUnique({
          id: `rep-${p._id}`,
          text: `Report received for ${p.name}`,
          date: latest,
          tone: 'danger',
        })
      }
    })
    return events.sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 7)
  }, [pendingPreview, reportsPreview])

  const hasPetFilters =
    Boolean(petSearch.trim()) ||
    petSpeciesFilter !== 'ALL' ||
    petTypeFilter !== 'ALL' ||
    Boolean(petCityFilter.trim()) ||
    Boolean(petCountryFilter.trim())

  const clearPetFilters = () => {
    setPetSearch('')
    setPetSpeciesFilter('ALL')
    setPetTypeFilter('ALL')
    setPetCityFilter('')
    setPetCountryFilter('')
    setPetSort('newest')
    setPetPage(1)
  }

  const handleApprovePet = (pet) => {
    setConfirmState({
      type: 'approve-pet',
      pet,
      title: `Approve ${pet.name}?`,
      description: 'This listing will become publicly visible on Petnook immediately.',
      confirmLabel: 'Approve listing',
      destructive: false,
    })
  }

  const handleRejectPet = async (pet, rejectionReason) => {
    setBusy(true)
    try {
      await api.adminReviewPet(pet._id, { status: 'REJECTED', rejectionReason })
      showToast(`${pet.name} has been rejected.`, 'success')
      setReviewPet(null)
      triggerRefresh()
    } catch (err) {
      showToast(getUserFriendlyError(err, 'Could not reject listing.'), 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleRemovePet = (pet) => {
    setConfirmState({
      type: 'remove-pet',
      pet,
      title: `Remove ${pet.name}?`,
      description: 'This marks the listing as removed and hides it from public browsing.',
      confirmLabel: 'Remove listing',
      destructive: true,
    })
  }

  const handleDismissReports = (pet) => {
    setConfirmState({
      type: 'dismiss-reports',
      pet,
      title: `Dismiss reports for ${pet.name}?`,
      description: 'All open reports on this listing will be cleared.',
      confirmLabel: 'Dismiss reports',
      destructive: false,
    })
  }

  const handleToggleBlock = (targetUser) => {
    const nextBlocked = !targetUser.isBlocked
    setConfirmState({
      type: 'block-user',
      user: targetUser,
      isBlocked: nextBlocked,
      title: nextBlocked ? `Block ${targetUser.name}?` : `Unblock ${targetUser.name}?`,
      description: nextBlocked
        ? 'Their active sessions will be invalidated and they will be unable to sign in.'
        : 'They will be able to sign in and use Petnook again.',
      confirmLabel: nextBlocked ? 'Block account' : 'Unblock account',
      destructive: nextBlocked,
    })
  }

  const executeConfirm = async () => {
    if (!confirmState) return
    setBusy(true)
    try {
      if (confirmState.type === 'approve-pet') {
        await api.adminReviewPet(confirmState.pet._id, { status: 'APPROVED' })
        showToast(`${confirmState.pet.name} approved.`, 'success')
        setReviewPet(null)
      } else if (confirmState.type === 'remove-pet') {
        await api.adminRemovePet(confirmState.pet._id)
        showToast(`${confirmState.pet.name} removed.`, 'success')
        setReviewPet(null)
        setReviewReportPet(null)
      } else if (confirmState.type === 'dismiss-reports') {
        await api.adminDismissReports(confirmState.pet._id)
        showToast('Reports dismissed.', 'success')
        setReviewReportPet(null)
      } else if (confirmState.type === 'block-user') {
        await api.adminBlockUser(confirmState.user._id, confirmState.isBlocked)
        showToast(confirmState.isBlocked ? 'User blocked.' : 'User unblocked.', 'success')
        setReviewUser(null)
      }
      setConfirmState(null)
      triggerRefresh()
    } catch (err) {
      showToast(getUserFriendlyError(err, 'Action could not be completed.'), 'error')
    } finally {
      setBusy(false)
    }
  }

  // Authorization guard
  if (!authLoading && (!isAuthenticated || !isAdmin)) {
    return (
      <div className="secondary-page">
        <Header variant="blue" />
        <main className="secondary-main paper-surface">
          <div className="secondary-inner" style={{ maxWidth: '640px' }}>
            <EmptyState
              species="OTHER"
              title="Admin access required"
              description={
                isAuthenticated
                  ? 'This workspace is restricted to authorized Petnook administrators.'
                  : 'Please sign in with an administrator account to continue.'
              }
              actionLabel={isAuthenticated ? 'Back to Home' : 'Sign in'}
              onAction={() =>
                navigate(isAuthenticated ? '/' : '/auth?mode=login&next=%2Fadmin')
              }
            />
          </div>
        </main>
      </div>
    )
  }

  return (
    <AdminLayout
      section={section}
      onSelectSection={setSection}
      counts={counts}
      refreshing={refreshing}
      onRefresh={triggerRefresh}
    >
      {overviewError && section === 'overview' && (
        <div
          className="adm-panel"
          role="alert"
          style={{
            background: 'var(--adm-danger-bg)',
            borderColor: '#f3c6cc',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          <span style={{ color: 'var(--adm-danger)', fontWeight: 500 }}>{overviewError}</span>
          <button type="button" className="btn-secondary" onClick={triggerRefresh}>
            Try again
          </button>
        </div>
      )}

      {section === 'overview' && (
        <div className="adm-overview-sections">
          <section className="adm-welcome adm-section-welcome">
            <div>
              <h2 className="adm-welcome__title">
                {getGreeting()}, {(currentUser?.name || 'Admin').split(' ')[0]}.
              </h2>
              <p className="adm-welcome__sub">
                Live platform totals aggregated directly from MongoDB.
              </p>
            </div>
            <img
              src="/assets/v4/admin-origami-fox.jpg"
              alt=""
              className="adm-welcome__art origami-blend"
            />
          </section>

          <div className="adm-kpi-grid adm-section-kpis">
            <MetricCard
              label="Total users"
              value={overviewError ? null : counts.users}
              hint="Registered community accounts"
              icon={UsersIcon}
              loading={loadingOverview}
              onClick={() => setSection('users')}
            />
            <MetricCard
              label="Total listings"
              value={overviewError ? null : counts.totalPets}
              hint="All statuses including closed"
              icon={PawIcon}
              loading={loadingOverview}
              onClick={() => setSection('listings')}
            />
            <MetricCard
              label="Pending approvals"
              value={overviewError ? null : counts.pending}
              hint="Awaiting moderator review"
              icon={ClockIcon}
              tone="amber"
              loading={loadingOverview}
              onClick={() => setSection('pending')}
            />
            <MetricCard
              label="Applications"
              value={overviewError ? null : counts.applications}
              hint="Adoption & sale inquiries"
              icon={MessageIcon}
              loading={loadingOverview}
              onClick={() => setSection('applications')}
            />
            <MetricCard
              label="Active reports"
              value={overviewError ? null : counts.reports}
              hint="Listings flagged by users"
              icon={FlagIcon}
              tone="danger"
              loading={loadingOverview}
              onClick={() => setSection('reports')}
            />
          </div>

          <div className="adm-grid-2 adm-section-charts">
            <ActivityChart
              activityData={activityData}
              range={activityRange}
              onRangeChange={setActivityRange}
              loading={loadingOverview}
            />
            <DistributionChart counts={counts} loading={loadingOverview} />
          </div>

          <div className="adm-grid-2 adm-section-attention">
            <section className="adm-panel">
              <div className="adm-panel__head">
                <div>
                  <h2 className="adm-panel__title">Requires attention</h2>
                  <p className="adm-panel__sub">Oldest pending items & open reports</p>
                </div>
                <button type="button" className="btn-ghost" onClick={() => setSection('pending')}>
                  View all
                </button>
              </div>

              {loadingOverview ? (
                <p className="adm-cell-sub">Loading queue…</p>
              ) : pendingPreview.length === 0 && reportsPreview.length === 0 ? (
                <p className="adm-cell-sub">All caught up — no pending submissions or open reports.</p>
              ) : (
                <div>
                  {pendingPreview.map((pet) => (
                    <div key={pet._id} className="adm-list-row">
                      <div className="adm-thumb">
                        {pet.images?.[0]?.url && (
                          <img src={resolveMediaUrl(pet.images[0].url)} alt="" />
                        )}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="adm-cell-title">{pet.name}</div>
                        <div className="adm-cell-sub">
                          {pet.listingType} · {formatDate(pet.createdAt)}
                        </div>
                      </div>
                      <span className="status-chip status-chip--pending">Pending</span>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ padding: '6px 14px', fontSize: '0.84rem' }}
                        onClick={() => setReviewPet(pet)}
                      >
                        Review
                      </button>
                    </div>
                  ))}
                  {reportsPreview.map((pet) => (
                    <div key={`rep-row-${pet._id}`} className="adm-list-row">
                      <div className="adm-thumb">
                        {pet.images?.[0]?.url && (
                          <img src={resolveMediaUrl(pet.images[0].url)} alt="" />
                        )}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="adm-cell-title">{pet.name}</div>
                        <div className="adm-cell-sub">
                          {pet.reportCount || pet.reports?.length || 1} open report(s)
                        </div>
                      </div>
                      <span className="status-chip status-chip--rejected">Reported</span>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ padding: '6px 14px', fontSize: '0.84rem' }}
                        onClick={() => setReviewReportPet(pet)}
                      >
                        Inspect
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="adm-panel">
              <div className="adm-panel__head">
                <div>
                  <h2 className="adm-panel__title">Recent activity</h2>
                  <p className="adm-panel__sub">Verified submission & report timestamps</p>
                </div>
              </div>

              {recentActivity.length === 0 ? (
                <p className="adm-cell-sub">No recent pending submissions or reports.</p>
              ) : (
                <ul className="adm-timeline">
                  {recentActivity.map((ev) => (
                    <li key={ev.id} className="adm-timeline__item">
                      <span className={`adm-timeline__dot adm-timeline__dot--${ev.tone}`} />
                      <div>
                        <p style={{ fontSize: '0.9rem', fontWeight: 500 }}>{ev.text}</p>
                        <span className="adm-cell-sub">{formatDate(ev.date)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {(section === 'listings' || section === 'pending') && (
        <section className="adm-panel">
          {section === 'listings' && (
            <div className="pill-tabs" style={{ marginBottom: '12px' }}>
              {PET_STATUS_TABS.map((status) => {
                const label =
                  status === 'ALL' ? 'All listings' : status.charAt(0) + status.slice(1).toLowerCase()
                const countVal = status === 'ALL' ? counts.totalPets : counts[status.toLowerCase()]
                return (
                  <button
                    key={status}
                    type="button"
                    className={`pill-tab ${petStatusTab === status ? 'is-active' : ''}`}
                    onClick={() => {
                      setPetStatusTab(status)
                      setPetPage(1)
                    }}
                  >
                    {label} ({countVal ?? '—'})
                  </button>
                )
              })}
            </div>
          )}

          <div className="adm-toolbar">
            <label className="adm-search-box">
              <SearchIcon size={15} />
              <span className="sr-only">Search listings</span>
              <input
                type="text"
                value={petSearch}
                onChange={(e) => {
                  setPetSearch(e.target.value)
                  setPetPage(1)
                }}
                placeholder="Search pet, breed, owner or location…"
              />
            </label>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                type="text"
                value={petCityFilter}
                onChange={(e) => {
                  setPetCityFilter(e.target.value)
                  setPetPage(1)
                }}
                placeholder="City"
                aria-label="Filter by city"
                style={{
                  width: '120px',
                  padding: '8px 12px',
                  borderRadius: '999px',
                  border: '1px solid var(--adm-border)',
                  fontSize: '0.85rem',
                }}
              />
              <input
                type="text"
                value={petCountryFilter}
                onChange={(e) => {
                  setPetCountryFilter(e.target.value.slice(0, 2).toUpperCase())
                  setPetPage(1)
                }}
                placeholder="CC (US)"
                aria-label="Filter by 2-letter ISO country code"
                maxLength={2}
                style={{
                  width: '78px',
                  padding: '8px 10px',
                  borderRadius: '999px',
                  border: '1px solid var(--adm-border)',
                  fontSize: '0.85rem',
                  textTransform: 'uppercase',
                }}
              />
              <OrigamiSelect
                variant="pill"
                ariaLabel="Filter by species"
                menuHeader="Species"
                value={petSpeciesFilter}
                defaultFilterValue="ALL"
                onChange={(val) => {
                  setPetSpeciesFilter(val)
                  setPetPage(1)
                }}
                minMenuWidth={155}
                options={[
                  { value: 'ALL', label: 'All species' },
                  { value: 'DOG', label: 'Dogs' },
                  { value: 'CAT', label: 'Cats' },
                  { value: 'BIRD', label: 'Birds' },
                  { value: 'OTHER', label: 'Other' },
                ]}
              />
              <OrigamiSelect
                variant="pill"
                ariaLabel="Filter by listing type"
                menuHeader="Listing type"
                value={petTypeFilter}
                defaultFilterValue="ALL"
                onChange={(val) => {
                  setPetTypeFilter(val)
                  setPetPage(1)
                }}
                minMenuWidth={155}
                options={[
                  { value: 'ALL', label: 'All types' },
                  { value: 'ADOPTION', label: 'Adoption' },
                  { value: 'REHOMING', label: 'Rehoming' },
                  { value: 'SALE', label: 'Sale' },
                ]}
              />
              <OrigamiSelect
                variant="pill"
                align="end"
                ariaLabel="Sort listings"
                menuHeader="Sort by"
                value={petSort}
                onChange={(val) => {
                  setPetSort(val)
                  setPetPage(1)
                }}
                minMenuWidth={165}
                options={[
                  { value: 'newest', label: 'Newest first' },
                  { value: 'oldest', label: 'Oldest first' },
                  { value: 'name', label: 'Name A–Z' },
                ]}
              />
              {hasPetFilters && (
                <button type="button" className="btn-ghost" onClick={clearPetFilters}>
                  Clear
                </button>
              )}
            </div>
          </div>

          {petsError && (
            <div role="alert" style={{ marginBottom: '12px', display: 'flex', gap: '10px', alignItems: 'center' }}>
              <span className="field-error">{petsError}</span>
              <button type="button" className="btn-secondary" onClick={triggerRefresh}>
                Retry
              </button>
            </div>
          )}

          <p className="adm-cell-sub" style={{ marginBottom: '12px' }}>
            {petsData.totalPets} matching {petsData.totalPets === 1 ? 'listing' : 'listings'} (page {petPage} of {petsData.totalPages})
          </p>

          {loadingPets ? (
            <p className="adm-cell-sub">Loading listings…</p>
          ) : petsData.pets.length === 0 ? (
            <EmptyState
              species="DOG"
              title="No listings in this view"
              description="Try changing your search or clearing the active filters."
              actionLabel={hasPetFilters ? 'Clear filters' : undefined}
              onAction={hasPetFilters ? clearPetFilters : undefined}
            />
          ) : (
            <>
              <div className="adm-table-wrap adm-desktop-table">
                <table className={`adm-table ${prefs.tableDensity === 'compact' ? 'adm-table--compact' : ''}`}>
                  <thead>
                    <tr>
                      <th>Pet</th>
                      <th>Species / Breed</th>
                      <th>Type / Price</th>
                      <th>Owner</th>
                      <th>Location</th>
                      <th>Submitted</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {petsData.pets.map((pet) => (
                      <tr key={pet._id}>
                        <td>
                          <div className="adm-cell-pet">
                            <div className="adm-thumb">
                              {pet.images?.[0]?.url && (
                                <img src={resolveMediaUrl(pet.images[0].url)} alt="" />
                              )}
                            </div>
                            <span className="adm-cell-title">{pet.name}</span>
                          </div>
                        </td>
                        <td>
                          {getSpeciesLabel(pet.species)} · {pet.breed}
                        </td>
                        <td>
                          <div>{pet.listingType}</div>
                          {pet.listingType === 'SALE' && (
                            <div className="adm-cell-sub">
                              {formatListingPrice(pet.price, pet.currency)}
                            </div>
                          )}
                        </td>
                        <td>{pet.owner?.name || 'Unknown'}</td>
                        <td>{formatLocation(pet) || pet.city}</td>
                        <td>{formatDate(pet.createdAt)}</td>
                        <td>
                          <span className={`status-chip status-chip--${(pet.status || '').toLowerCase()}`}>
                            {pet.status}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            type="button"
                            className="btn-secondary"
                            style={{ padding: '6px 14px', fontSize: '0.84rem' }}
                            onClick={() => setReviewPet(pet)}
                          >
                            <EyeIcon size={14} />
                            <span>Review</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="adm-mobile-cards">
                {petsData.pets.map((pet) => (
                  <div key={pet._id} className="adm-mobile-card">
                    <div className="adm-cell-pet">
                      <div className="adm-thumb">
                        {pet.images?.[0]?.url && (
                          <img src={resolveMediaUrl(pet.images[0].url)} alt="" />
                        )}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="adm-cell-title">{pet.name}</div>
                        <div className="adm-cell-sub">
                          {getSpeciesLabel(pet.species)} · {pet.breed} · {formatLocation(pet) || pet.city}
                        </div>
                      </div>
                      <span className={`status-chip status-chip--${(pet.status || '').toLowerCase()}`}>
                        {pet.status}
                      </span>
                    </div>
                    <button type="button" className="btn-secondary adm-touch-btn" onClick={() => setReviewPet(pet)}>
                      Review listing
                    </button>
                  </div>
                ))}
              </div>

              {petsData.totalPages > 1 && (
                <nav className="adopt-pagination" aria-label="Listings pagination" style={{ marginTop: '18px' }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={petPage <= 1}
                    onClick={() => setPetPage((p) => Math.max(1, p - 1))}
                  >
                    <ArrowLeftIcon size={15} />
                    <span>Previous</span>
                  </button>
                  <span className="adopt-pagination__info">
                    Page {petPage} of {petsData.totalPages}
                  </span>
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={petPage >= petsData.totalPages}
                    onClick={() => setPetPage((p) => Math.min(petsData.totalPages, p + 1))}
                  >
                    <span>Next</span>
                    <ArrowRightIcon size={15} />
                  </button>
                </nav>
              )}
            </>
          )}
        </section>
      )}

      {section === 'applications' && (
        <section className="adm-panel">
          <div className="adm-kpi-grid" style={{ marginBottom: '18px' }}>
            <MetricCard
              label="Total"
              value={
                Object.values(appsData.byStatus || {}).reduce((a, b) => a + (Number(b) || 0), 0)
              }
              hint="All applications"
              icon={MessageIcon}
              loading={loadingApps && !appsData.applications.length}
            />
            <MetricCard
              label="Pending"
              value={appsData.byStatus?.PENDING ?? 0}
              hint="Awaiting owner review"
              icon={ClockIcon}
              tone="amber"
              loading={loadingApps && !appsData.applications.length}
            />
            <MetricCard
              label="Approved"
              value={appsData.byStatus?.APPROVED ?? 0}
              hint="Accepted by owners"
              icon={PawIcon}
              loading={loadingApps && !appsData.applications.length}
            />
            <MetricCard
              label="Rejected / Withdrawn"
              value={(appsData.byStatus?.REJECTED ?? 0) + (appsData.byStatus?.WITHDRAWN ?? 0)}
              hint={`${appsData.byStatus?.REJECTED ?? 0} rejected · ${appsData.byStatus?.WITHDRAWN ?? 0} withdrawn`}
              icon={FlagIcon}
              tone="danger"
              loading={loadingApps && !appsData.applications.length}
            />
          </div>

          <div className="pill-tabs" style={{ marginBottom: '12px' }}>
            {APP_STATUS_TABS.map((status) => {
              const label = status === 'ALL' ? 'All' : status.charAt(0) + status.slice(1).toLowerCase()
              const countVal =
                status === 'ALL'
                  ? Object.values(appsData.byStatus || {}).reduce((a, b) => a + (Number(b) || 0), 0)
                  : appsData.byStatus?.[status] ?? 0
              return (
                <button
                  key={status}
                  type="button"
                  className={`pill-tab ${appStatusTab === status ? 'is-active' : ''}`}
                  onClick={() => {
                    setAppStatusTab(status)
                    setAppPage(1)
                  }}
                >
                  {label} ({countVal})
                </button>
              )
            })}
          </div>

          <div className="adm-toolbar">
            <label className="adm-search-box">
              <SearchIcon size={15} />
              <span className="sr-only">Search applications</span>
              <input
                type="text"
                value={appSearch}
                onChange={(e) => {
                  setAppSearch(e.target.value)
                  setAppPage(1)
                }}
                placeholder="Search applicant, pet or housing…"
              />
            </label>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
              <OrigamiSelect
                variant="pill"
                ariaLabel="Filter by application type"
                menuHeader="Application type"
                value={appTypeFilter}
                defaultFilterValue="ALL"
                onChange={(val) => {
                  setAppTypeFilter(val)
                  setAppPage(1)
                }}
                minMenuWidth={172}
                options={[
                  { value: 'ALL', label: 'All types' },
                  { value: 'ADOPTION', label: 'Adoption' },
                  { value: 'SALE_INTEREST', label: 'Sale interest' },
                ]}
              />
              <OrigamiSelect
                variant="pill"
                align="end"
                ariaLabel="Sort applications"
                menuHeader="Sort by"
                value={appSort}
                onChange={(val) => {
                  setAppSort(val)
                  setAppPage(1)
                }}
                minMenuWidth={165}
                options={[
                  { value: 'newest', label: 'Newest first' },
                  { value: 'oldest', label: 'Oldest first' },
                ]}
              />
            </div>
          </div>

          {appsError && (
            <div role="alert" style={{ marginBottom: '12px', display: 'flex', gap: '10px', alignItems: 'center' }}>
              <span className="field-error">{appsError}</span>
              <button type="button" className="btn-secondary" onClick={triggerRefresh}>
                Retry
              </button>
            </div>
          )}

          <p className="adm-cell-sub" style={{ marginBottom: '12px' }}>
            {appsData.totalApplications} matching {appsData.totalApplications === 1 ? 'application' : 'applications'} (page {appPage} of {appsData.totalPages})
          </p>

          {loadingApps ? (
            <p className="adm-cell-sub">Loading applications…</p>
          ) : appsData.applications.length === 0 ? (
            <EmptyState
              species="CAT"
              title="No applications match this view"
              description="Try adjusting your status, type, or search filters."
            />
          ) : (
            <>
              <div className="adm-table-wrap adm-desktop-table">
                <table className={`adm-table ${prefs.tableDensity === 'compact' ? 'adm-table--compact' : ''}`}>
                  <thead>
                    <tr>
                      <th>Applicant</th>
                      <th>Pet</th>
                      <th>Listing owner</th>
                      <th>Type</th>
                      <th>Submitted</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {appsData.applications.map((app) => (
                      <tr key={app._id}>
                        <td>
                          <div className="adm-cell-title">{app.applicant?.name || 'Unknown'}</div>
                          <div className="adm-cell-sub">{formatLocation(app.applicant) || app.applicant?.city || '—'}</div>
                        </td>
                        <td>{app.pet?.name || 'Removed pet'}</td>
                        <td>{app.pet?.owner?.name || 'Unknown'}</td>
                        <td>{app.applicationType === 'SALE_INTEREST' ? 'Sale interest' : 'Adoption'}</td>
                        <td>{formatDate(app.createdAt)}</td>
                        <td>
                          <span className={`status-chip status-chip--${(app.status || '').toLowerCase()}`}>
                            {app.status}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            type="button"
                            className="btn-secondary"
                            style={{ padding: '6px 14px', fontSize: '0.84rem' }}
                            onClick={() => setReviewApp(app)}
                          >
                            View details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="adm-mobile-cards">
                {appsData.applications.map((app) => (
                  <div key={app._id} className="adm-mobile-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'center' }}>
                      <div>
                        <div className="adm-cell-title">
                          {app.applicant?.name || 'Unknown'} → {app.pet?.name || 'Pet'}
                        </div>
                        <div className="adm-cell-sub">
                          {app.applicationType === 'SALE_INTEREST' ? 'Sale interest' : 'Adoption'} · {formatDate(app.createdAt)}
                        </div>
                      </div>
                      <span className={`status-chip status-chip--${(app.status || '').toLowerCase()}`}>
                        {app.status}
                      </span>
                    </div>
                    <button type="button" className="btn-secondary adm-touch-btn" onClick={() => setReviewApp(app)}>
                      View details
                    </button>
                  </div>
                ))}
              </div>

              {appsData.totalPages > 1 && (
                <nav className="adopt-pagination" aria-label="Applications pagination" style={{ marginTop: '18px' }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={appPage <= 1}
                    onClick={() => setAppPage((p) => Math.max(1, p - 1))}
                  >
                    <ArrowLeftIcon size={15} />
                    <span>Previous</span>
                  </button>
                  <span className="adopt-pagination__info">
                    Page {appPage} of {appsData.totalPages}
                  </span>
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={appPage >= appsData.totalPages}
                    onClick={() => setAppPage((p) => Math.min(appsData.totalPages, p + 1))}
                  >
                    <span>Next</span>
                    <ArrowRightIcon size={15} />
                  </button>
                </nav>
              )}
            </>
          )}
        </section>
      )}

      {section === 'reports' && (
        <section className="adm-panel">
          {reportsError && (
            <div role="alert" style={{ marginBottom: '12px', display: 'flex', gap: '10px', alignItems: 'center' }}>
              <span className="field-error">{reportsError}</span>
              <button type="button" className="btn-secondary" onClick={triggerRefresh}>
                Retry
              </button>
            </div>
          )}

          {loadingReports ? (
            <p className="adm-cell-sub">Loading reports…</p>
          ) : reportsData.pets.length === 0 ? (
            <EmptyState
              species="CAT"
              title="All caught up."
              description="There are no open reports right now."
            />
          ) : (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {reportsData.pets.map((pet) => (
                  <div key={pet._id} className="adm-list-row">
                    <div className="adm-thumb" style={{ width: 60, height: 60 }}>
                      {pet.images?.[0]?.url && (
                        <img src={resolveMediaUrl(pet.images[0].url)} alt="" />
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span className="adm-cell-title">{pet.name}</span>
                        <span className="status-chip status-chip--rejected">
                          {pet.reportCount || pet.reports?.length || 0} reports
                        </span>
                      </div>
                      <p className="adm-cell-sub">
                        Owner: {pet.owner?.name || 'Unknown'} · {formatLocation(pet) || pet.city}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn-secondary adm-touch-btn"
                      onClick={() => setReviewReportPet(pet)}
                    >
                      Inspect
                    </button>
                  </div>
                ))}
              </div>
              {reportsData.totalPages > 1 && (
                <nav className="adopt-pagination" aria-label="Reports pagination" style={{ marginTop: '18px' }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={reportsPage <= 1}
                    onClick={() => setReportsPage((p) => Math.max(1, p - 1))}
                  >
                    <ArrowLeftIcon size={15} />
                    <span>Previous</span>
                  </button>
                  <span className="adopt-pagination__info">
                    Page {reportsPage} of {reportsData.totalPages}
                  </span>
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={reportsPage >= reportsData.totalPages}
                    onClick={() => setReportsPage((p) => Math.min(reportsData.totalPages, p + 1))}
                  >
                    <span>Next</span>
                    <ArrowRightIcon size={15} />
                  </button>
                </nav>
              )}
            </>
          )}
        </section>
      )}

      {section === 'users' && (
        <section className="adm-panel">
          <div className="adm-toolbar">
            <label className="adm-search-box">
              <SearchIcon size={15} />
              <span className="sr-only">Search users</span>
              <input
                type="text"
                value={userSearch}
                onChange={(e) => {
                  setUserSearch(e.target.value)
                  setUserPage(1)
                }}
                placeholder="Search name, email or location…"
              />
            </label>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
              <OrigamiSelect
                variant="pill"
                ariaLabel="Filter by role"
                menuHeader="Role"
                value={userRoleFilter}
                defaultFilterValue="ALL"
                onChange={(val) => {
                  setUserRoleFilter(val)
                  setUserPage(1)
                }}
                minMenuWidth={155}
                options={[
                  { value: 'ALL', label: 'All roles' },
                  { value: 'USER', label: 'Users' },
                  { value: 'ADMIN', label: 'Admins' },
                ]}
              />
              <OrigamiSelect
                variant="pill"
                ariaLabel="Filter by account status"
                menuHeader="Account status"
                value={userStatusFilter}
                defaultFilterValue="ALL"
                onChange={(val) => {
                  setUserStatusFilter(val)
                  setUserPage(1)
                }}
                minMenuWidth={165}
                options={[
                  { value: 'ALL', label: 'All statuses' },
                  { value: 'ACTIVE', label: 'Active', dotColor: '#245c43' },
                  { value: 'BLOCKED', label: 'Blocked', dotColor: '#9e1b32' },
                ]}
              />
              <OrigamiSelect
                variant="pill"
                align="end"
                ariaLabel="Sort users"
                menuHeader="Sort by"
                value={userSort}
                onChange={(val) => {
                  setUserSort(val)
                  setUserPage(1)
                }}
                minMenuWidth={165}
                options={[
                  { value: 'newest', label: 'Newest first' },
                  { value: 'oldest', label: 'Oldest first' },
                  { value: 'name', label: 'Name A–Z' },
                ]}
              />
            </div>
          </div>

          {usersError && (
            <div role="alert" style={{ marginBottom: '12px', display: 'flex', gap: '10px', alignItems: 'center' }}>
              <span className="field-error">{usersError}</span>
              <button type="button" className="btn-secondary" onClick={triggerRefresh}>
                Retry
              </button>
            </div>
          )}

          <p className="adm-cell-sub" style={{ marginBottom: '12px' }}>
            {usersData.totalUsers} matching {usersData.totalUsers === 1 ? 'user' : 'users'} (page {userPage} of {usersData.totalPages})
          </p>

          {loadingUsers ? (
            <p className="adm-cell-sub">Loading users…</p>
          ) : (
            <>
              <div className="adm-table-wrap adm-desktop-table">
                <table className={`adm-table ${prefs.tableDensity === 'compact' ? 'adm-table--compact' : ''}`}>
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Role</th>
                      <th>Location</th>
                      <th>Joined</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {usersData.users.map((u) => (
                      <tr key={u._id}>
                        <td>
                          <div className="adm-cell-pet">
                            <span className="pn-avatar" aria-hidden="true">
                              {(u.name || 'U').trim().charAt(0).toUpperCase()}
                            </span>
                            <div>
                              <div className="adm-cell-title">{u.name}</div>
                              <div className="adm-cell-sub">{u.email}</div>
                            </div>
                          </div>
                        </td>
                        <td>{u.role}</td>
                        <td>{formatLocation(u) || u.city || '—'}</td>
                        <td>{formatDate(u.createdAt)}</td>
                        <td>
                          <span className={`status-chip ${u.isBlocked ? 'status-chip--rejected' : 'status-chip--approved'}`}>
                            {u.isBlocked ? 'Blocked' : 'Active'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            type="button"
                            className="btn-secondary"
                            style={{ padding: '6px 14px', fontSize: '0.84rem' }}
                            onClick={() => setReviewUser(u)}
                          >
                            Details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="adm-mobile-cards">
                {usersData.users.map((u) => (
                  <div key={u._id} className="adm-mobile-card">
                    <div className="adm-cell-pet">
                      <span className="pn-avatar" aria-hidden="true">
                        {(u.name || 'U').trim().charAt(0).toUpperCase()}
                      </span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="adm-cell-title">{u.name}</div>
                        <div className="adm-cell-sub">{u.email}</div>
                      </div>
                      <span className={`status-chip ${u.isBlocked ? 'status-chip--rejected' : 'status-chip--approved'}`}>
                        {u.isBlocked ? 'Blocked' : 'Active'}
                      </span>
                    </div>
                    <button type="button" className="btn-secondary adm-touch-btn" onClick={() => setReviewUser(u)}>
                      View details
                    </button>
                  </div>
                ))}
              </div>

              {usersData.totalPages > 1 && (
                <nav className="adopt-pagination" aria-label="Users pagination" style={{ marginTop: '18px' }}>
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={userPage <= 1}
                    onClick={() => setUserPage((p) => Math.max(1, p - 1))}
                  >
                    <ArrowLeftIcon size={15} />
                    <span>Previous</span>
                  </button>
                  <span className="adopt-pagination__info">
                    Page {userPage} of {usersData.totalPages}
                  </span>
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={userPage >= usersData.totalPages}
                    onClick={() => setUserPage((p) => Math.min(usersData.totalPages, p + 1))}
                  >
                    <span>Next</span>
                    <ArrowRightIcon size={15} />
                  </button>
                </nav>
              )}
            </>
          )}
        </section>
      )}

      {section === 'settings' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '18px' }}>
          <section className="adm-panel">
            <h2 className="adm-panel__title" style={{ marginBottom: '6px' }}>
              Account
            </h2>
            <p className="adm-panel__sub" style={{ marginBottom: '16px' }}>
              Manage your administrator profile and security.
            </p>
            <dl className="adm-kv-grid" style={{ marginBottom: '18px' }}>
              <div className="adm-kv">
                <dt>Name</dt>
                <dd>{currentUser?.name || '—'}</dd>
              </div>
              <div className="adm-kv">
                <dt>Role</dt>
                <dd>{currentUser?.role || 'ADMIN'}</dd>
              </div>
              <div className="adm-kv" style={{ gridColumn: '1 / -1' }}>
                <dt>Email</dt>
                <dd>{currentUser?.email || '—'}</dd>
              </div>
            </dl>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button type="button" className="btn-primary" onClick={() => navigate('/account')}>
                Manage profile
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  logout()
                  navigate('/')
                }}
              >
                <LogOutIcon size={15} />
                <span>Sign out</span>
              </button>
            </div>
          </section>

          <section className="adm-panel">
            <h2 className="adm-panel__title" style={{ marginBottom: '6px' }}>
              Dashboard preferences
            </h2>
            <p className="adm-panel__sub" style={{ marginBottom: '16px' }}>
              Saved locally for your account in this browser.
            </p>

            <div className="field">
              <label htmlFor="pref-chart-range">Default analytics date range</label>
              <OrigamiSelect
                id="pref-chart-range"
                variant="field"
                value={prefs.chartRange}
                onChange={(val) => updatePref('chartRange', val)}
                options={[
                  { value: '7d', label: 'Last 7 days' },
                  { value: '30d', label: 'Last 30 days' },
                  { value: '90d', label: 'Last 90 days' },
                  { value: 'all', label: 'All time' },
                ]}
              />
            </div>

            <div className="field">
              <label htmlFor="pref-density">Table density</label>
              <OrigamiSelect
                id="pref-density"
                variant="field"
                value={prefs.tableDensity}
                onChange={(val) => updatePref('tableDensity', val)}
                options={[
                  { value: 'comfortable', label: 'Comfortable', hint: 'Generous row spacing' },
                  { value: 'compact', label: 'Compact', hint: 'More rows on screen' },
                ]}
              />
            </div>

            <div className="field" style={{ marginBottom: 0 }}>
              <span className="field-label">Accessibility</span>
              <p className="field-hint">
                System reduced-motion preferences are automatically respected across Petnook.
              </p>
            </div>
          </section>

          <section className="adm-panel">
            <h2 className="adm-panel__title" style={{ marginBottom: '6px' }}>
              Platform information
            </h2>
            <p className="adm-panel__sub" style={{ marginBottom: '16px' }}>
              General information about this workspace.
            </p>
            <dl className="adm-kv-grid">
              <div className="adm-kv">
                <dt>Application</dt>
                <dd>Petnook</dd>
              </div>
              <div className="adm-kv">
                <dt>Release</dt>
                <dd>V3.3</dd>
              </div>
              <div className="adm-kv" style={{ gridColumn: '1 / -1' }}>
                <dt>Public website</dt>
                <dd>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ padding: 0, height: 'auto', textDecoration: 'underline' }}
                    onClick={() => navigate('/')}
                  >
                    Open Petnook storefront
                  </button>
                </dd>
              </div>
            </dl>
          </section>
        </div>
      )}

      {reviewPet && (
        <ListingReviewDrawer
          pet={reviewPet}
          busy={busy}
          onClose={() => setReviewPet(null)}
          onApprove={handleApprovePet}
          onReject={handleRejectPet}
          onRemove={handleRemovePet}
        />
      )}

      {reviewUser && (
        <UserDetailsDrawer
          user={reviewUser}
          currentAdminId={currentUser?._id}
          busy={busy}
          onClose={() => setReviewUser(null)}
          onToggleBlock={handleToggleBlock}
        />
      )}

      {reviewReportPet && (
        <ReportReviewPanel
          pet={reviewReportPet}
          busy={busy}
          onClose={() => setReviewReportPet(null)}
          onDismiss={handleDismissReports}
          onRemove={handleRemovePet}
        />
      )}

      {reviewApp && (
        <ApplicationDetailsDrawer
          application={reviewApp}
          onClose={() => setReviewApp(null)}
        />
      )}

      {confirmState && (
        <ConfirmDialog
          title={confirmState.title}
          description={confirmState.description}
          confirmLabel={confirmState.confirmLabel}
          destructive={confirmState.destructive}
          busy={busy}
          onConfirm={executeConfirm}
          onCancel={() => setConfirmState(null)}
        />
      )}
    </AdminLayout>
  )
}
