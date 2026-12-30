import { useCallback, useEffect, useMemo, useState } from 'react'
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
import OrigamiSelect from '../components/OrigamiSelect'
import {
  ClockIcon,
  EyeIcon,
  FlagIcon,
  LogOutIcon,
  PawIcon,
  SearchIcon,
  UsersIcon,
} from '../components/Icons'
import { useAuth } from '../context/AuthContext'
import { useRouter } from '../context/RouterContext'
import { useToast } from '../context/ToastContext'
import { api, resolveMediaUrl } from '../services/api'
import { formatDate, getSpeciesLabel, getUserFriendlyError } from '../utils/format'

const VALID_SECTIONS = new Set(['overview', 'listings', 'pending', 'reports', 'users', 'settings'])
const PET_STATUS_TABS = ['ALL', 'PENDING', 'APPROVED', 'REJECTED', 'CLOSED', 'REMOVED']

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

export function AdminPage() {
  const { isAuthenticated, isAdmin, user: currentUser, loading: authLoading, logout } = useAuth()
  const { searchParams, navigate } = useRouter()
  const { showToast } = useToast()

  const rawSection = searchParams.get('section') || 'overview'
  const section = VALID_SECTIONS.has(rawSection) ? rawSection : 'overview'

  const [prefs, setPrefs] = useState(() => loadPrefs(currentUser?._id))
  const [petStatusTab, setPetStatusTab] = useState('ALL')
  const [petSearch, setPetSearch] = useState('')
  const [petSpeciesFilter, setPetSpeciesFilter] = useState('ALL')
  const [petTypeFilter, setPetTypeFilter] = useState('ALL')
  const [petSort, setPetSort] = useState('newest')

  const [userSearch, setUserSearch] = useState('')
  const [userRoleFilter, setUserRoleFilter] = useState('ALL')
  const [userStatusFilter, setUserStatusFilter] = useState('ALL')
  const [userSort, setUserSort] = useState('newest')

  const [users, setUsers] = useState([])
  const [petsByStatus, setPetsByStatus] = useState({
    PENDING: [],
    APPROVED: [],
    REJECTED: [],
    CLOSED: [],
    REMOVED: [],
  })
  const [counts, setCounts] = useState({
    users: null,
    pending: null,
    approved: null,
    rejected: null,
    closed: null,
    removed: null,
    totalPets: null,
    reports: null,
  })
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')

  const [reviewPet, setReviewPet] = useState(null)
  const [reviewUser, setReviewUser] = useState(null)
  const [reviewReportPet, setReviewReportPet] = useState(null)
  const [confirmState, setConfirmState] = useState(null)
  const [busy, setBusy] = useState(false)

  const updatePref = (key, value) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: value }
      savePrefs(currentUser?._id, next)
      return next
    })
    showToast('Preference saved.', 'success', 2000)
  }

  const setSection = useCallback(
    (next) => {
      navigate(`/admin?section=${next}`, { replace: true })
    },
    [navigate],
  )

  const applyResponseData = (usersRes, pendingRes, approvedRes, rejectedRes, closedRes, removedRes, reportsRes) => {
    const userList = Array.isArray(usersRes?.users) ? usersRes.users : []
    const pendingList = Array.isArray(pendingRes?.pets) ? pendingRes.pets : []
    const approvedList = Array.isArray(approvedRes?.pets) ? approvedRes.pets : []
    const rejectedList = Array.isArray(rejectedRes?.pets) ? rejectedRes.pets : []
    const closedList = Array.isArray(closedRes?.pets) ? closedRes.pets : []
    const removedList = Array.isArray(removedRes?.pets) ? removedRes.pets : []
    const reportList = Array.isArray(reportsRes?.pets) ? reportsRes.pets : []

    const cPending = Number(pendingRes?.totalPets) || 0
    const cApproved = Number(approvedRes?.totalPets) || 0
    const cRejected = Number(rejectedRes?.totalPets) || 0
    const cClosed = Number(closedRes?.totalPets) || 0
    const cRemoved = Number(removedRes?.totalPets) || 0

    setError('')
    setUsers(userList)
    setPetsByStatus({
      PENDING: pendingList,
      APPROVED: approvedList,
      REJECTED: rejectedList,
      CLOSED: closedList,
      REMOVED: removedList,
    })
    setReports(reportList)
    setCounts({
      users: Number(usersRes?.totalUsers ?? userList.length),
      pending: cPending,
      approved: cApproved,
      rejected: cRejected,
      closed: cClosed,
      removed: cRemoved,
      totalPets: cPending + cApproved + cRejected + cClosed + cRemoved,
      reports: Number(reportsRes?.totalReportedPets ?? reportList.length),
    })
  }

  const loadAll = useCallback(async (isRefresh = false) => {
    if (!isAdmin) return
    if (isRefresh) setRefreshing(true)
    else setLoading(true)
    setError('')
    try {
      const results = await Promise.all([
        api.adminGetUsers(),
        api.adminGetPets('PENDING', 1),
        api.adminGetPets('APPROVED', 1),
        api.adminGetPets('REJECTED', 1),
        api.adminGetPets('CLOSED', 1),
        api.adminGetPets('REMOVED', 1),
        api.adminGetReports(1),
      ])
      applyResponseData(...results)
    } catch (err) {
      setError(getUserFriendlyError(err, 'Could not load dashboard data.'))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [isAdmin])

  useEffect(() => {
    if (authLoading || !isAuthenticated || !isAdmin) return
    let active = true
    Promise.all([
      api.adminGetUsers(),
      api.adminGetPets('PENDING', 1),
      api.adminGetPets('APPROVED', 1),
      api.adminGetPets('REJECTED', 1),
      api.adminGetPets('CLOSED', 1),
      api.adminGetPets('REMOVED', 1),
      api.adminGetReports(1),
    ])
      .then((results) => {
        if (active) applyResponseData(...results)
      })
      .catch((err) => {
        if (active) setError(getUserFriendlyError(err, 'Could not load dashboard data.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [authLoading, isAuthenticated, isAdmin])

  // Combined deduplicated listings for the All tab
  const allLoadedPets = useMemo(() => {
    const map = new Map()
    Object.values(petsByStatus).forEach((arr) => {
      arr.forEach((p) => {
        if (p?._id && !map.has(String(p._id))) {
          map.set(String(p._id), p)
        }
      })
    })
    return Array.from(map.values())
  }, [petsByStatus])

  const activePetsList = useMemo(() => {
    const status = section === 'pending' ? 'PENDING' : petStatusTab
    const base = status === 'ALL' ? allLoadedPets : petsByStatus[status] || []
    const q = petSearch.trim().toLowerCase()
    const filtered = base.filter((p) => {
      if (petSpeciesFilter !== 'ALL' && p.species !== petSpeciesFilter) return false
      if (petTypeFilter !== 'ALL' && p.listingType !== petTypeFilter) return false
      if (
        q &&
        !(
          (p.name || '').toLowerCase().includes(q) ||
          (p.breed || '').toLowerCase().includes(q) ||
          (p.city || '').toLowerCase().includes(q) ||
          (p.owner?.name || '').toLowerCase().includes(q)
        )
      ) {
        return false
      }
      return true
    })

    if (petSort === 'oldest') {
      return [...filtered].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    }
    if (petSort === 'name') {
      return [...filtered].sort((a, b) => (a.name || '').localeCompare(b.name || ''))
    }
    return [...filtered].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  }, [section, petStatusTab, allLoadedPets, petsByStatus, petSearch, petSpeciesFilter, petTypeFilter, petSort])

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase()
    const filtered = users.filter((u) => {
      if (userRoleFilter !== 'ALL' && u.role !== userRoleFilter) return false
      if (userStatusFilter === 'ACTIVE' && u.isBlocked) return false
      if (userStatusFilter === 'BLOCKED' && !u.isBlocked) return false
      if (
        q &&
        !((u.name || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q))
      ) {
        return false
      }
      return true
    })
    if (userSort === 'oldest') {
      return [...filtered].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    }
    if (userSort === 'name') {
      return [...filtered].sort((a, b) => (a.name || '').localeCompare(b.name || ''))
    }
    return [...filtered].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  }, [users, userSearch, userRoleFilter, userStatusFilter, userSort])

  const recentActivity = useMemo(() => {
    const seen = new Set()
    const events = []
    const pushUnique = (ev) => {
      if (!seen.has(ev.id)) {
        seen.add(ev.id)
        events.push(ev)
      }
    }
    users.slice(0, 4).forEach((u) => {
      if (u.createdAt) {
        pushUnique({
          id: `user-${u._id}`,
          text: `${u.name} joined Petnook`,
          date: u.createdAt,
          tone: 'success',
        })
      }
    })
    petsByStatus.PENDING.slice(0, 4).forEach((p) => {
      if (p.createdAt) {
        pushUnique({
          id: `pet-${p._id}`,
          text: `${p.name} submitted for review`,
          date: p.createdAt,
          tone: 'amber',
        })
      }
    })
    reports.slice(0, 3).forEach((p) => {
      const latest = p.reports?.[0]?.createdAt || p.updatedAt
      if (latest) {
        pushUnique({
          id: `rep-${p._id}`,
          text: `Report received for ${p.name}`,
          date: latest,
          tone: 'danger',
        })
      }
    })
    return events
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 7)
  }, [users, petsByStatus.PENDING, reports])

  const hasPetFilters =
    Boolean(petSearch.trim()) ||
    petSpeciesFilter !== 'ALL' ||
    petTypeFilter !== 'ALL'

  const clearPetFilters = () => {
    setPetSearch('')
    setPetSpeciesFilter('ALL')
    setPetTypeFilter('ALL')
    setPetSort('newest')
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
      await loadAll(true)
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
      await loadAll(true)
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
      onRefresh={() => loadAll(true)}
    >
      {error && (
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
          <span style={{ color: 'var(--adm-danger)', fontWeight: 500 }}>{error}</span>
          <button type="button" className="btn-secondary" onClick={() => loadAll(true)}>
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
                Here’s what needs your attention across Petnook today.
              </p>
            </div>
            <img
              src="/assets/species-cat.jpg"
              alt=""
              className="adm-welcome__art origami-blend"
            />
          </section>

          <div className="adm-kpi-grid adm-section-kpis">
            <MetricCard
              label="Total users"
              value={error ? null : counts.users}
              hint="Registered community accounts"
              icon={UsersIcon}
              loading={loading}
              onClick={() => setSection('users')}
            />
            <MetricCard
              label="Total listings"
              value={error ? null : counts.totalPets}
              hint="All statuses including closed"
              icon={PawIcon}
              loading={loading}
              onClick={() => setSection('listings')}
            />
            <MetricCard
              label="Pending approvals"
              value={error ? null : counts.pending}
              hint="Awaiting moderator review"
              icon={ClockIcon}
              tone="amber"
              loading={loading}
              onClick={() => setSection('pending')}
            />
            <MetricCard
              label="Active reports"
              value={error ? null : counts.reports}
              hint="Listings flagged by users"
              icon={FlagIcon}
              tone="danger"
              loading={loading}
              onClick={() => setSection('reports')}
            />
          </div>

          <div className="adm-grid-2 adm-section-charts">
            <ActivityChart
              users={users}
              loading={loading}
              defaultRange={prefs.chartRange}
            />
            <DistributionChart counts={counts} loading={loading} />
          </div>

          <div className="adm-grid-2 adm-section-attention">
            <section className="adm-panel">
              <div className="adm-panel__head">
                <div>
                  <h2 className="adm-panel__title">Requires attention</h2>
                  <p className="adm-panel__sub">Next items in your moderation queue</p>
                </div>
                <button type="button" className="btn-ghost" onClick={() => setSection('pending')}>
                  View all
                </button>
              </div>

              {loading ? (
                <p className="adm-cell-sub">Loading queue…</p>
              ) : petsByStatus.PENDING.length === 0 && reports.length === 0 ? (
                <p className="adm-cell-sub">All caught up — no pending submissions or open reports.</p>
              ) : (
                <div>
                  {petsByStatus.PENDING.slice(0, 4).map((pet) => (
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
                  {reports.slice(0, 2).map((pet) => (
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
                  <p className="adm-panel__sub">Latest real platform timestamps</p>
                </div>
              </div>

              {recentActivity.length === 0 ? (
                <p className="adm-cell-sub">No recent activity timestamps yet.</p>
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
            <>
              <div className="pill-tabs" style={{ marginBottom: '8px' }}>
                {PET_STATUS_TABS.map((status) => {
                  const label = status === 'ALL' ? 'All listings' : status.charAt(0) + status.slice(1).toLowerCase()
                  const countVal = status === 'ALL' ? counts.totalPets : counts[status.toLowerCase()]
                  return (
                    <button
                      key={status}
                      type="button"
                      className={`pill-tab ${petStatusTab === status ? 'is-active' : ''}`}
                      onClick={() => setPetStatusTab(status)}
                    >
                      {label} ({countVal ?? '—'})
                    </button>
                  )
                })}
              </div>
              <p className="adm-cell-sub" style={{ marginBottom: '16px' }}>
                Includes pending, approved, rejected, closed, and removed queues.
              </p>
            </>
          )}

          <div className="adm-toolbar">
            <label className="adm-search-box">
              <SearchIcon size={15} />
              <span className="sr-only">Search listings</span>
              <input
                type="text"
                value={petSearch}
                onChange={(e) => setPetSearch(e.target.value)}
                placeholder="Search name, breed, city or owner…"
              />
            </label>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
              <OrigamiSelect
                variant="pill"
                ariaLabel="Filter by species"
                menuHeader="Species"
                value={petSpeciesFilter}
                defaultFilterValue="ALL"
                onChange={setPetSpeciesFilter}
                minMenuWidth={168}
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
                onChange={setPetTypeFilter}
                minMenuWidth={168}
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
                onChange={setPetSort}
                minMenuWidth={172}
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

          <p className="adm-cell-sub" style={{ marginBottom: '12px' }}>
            Showing {activePetsList.length} of {(section === 'pending' ? petsByStatus.PENDING : petStatusTab === 'ALL' ? allLoadedPets : petsByStatus[petStatusTab] || []).length} loaded {activePetsList.length === 1 ? 'listing' : 'listings'}
          </p>

          {loading ? (
            <p className="adm-cell-sub">Loading listings…</p>
          ) : activePetsList.length === 0 ? (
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
                      <th>Type</th>
                      <th>Owner</th>
                      <th>Location</th>
                      <th>Submitted</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activePetsList.map((pet) => (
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
                        <td>{pet.listingType}</td>
                        <td>{pet.owner?.name || 'Unknown'}</td>
                        <td>{pet.city}</td>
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
                {activePetsList.map((pet) => (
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
                          {getSpeciesLabel(pet.species)} · {pet.breed} · {pet.city}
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
            </>
          )}
        </section>
      )}

      {section === 'reports' && (
        <section className="adm-panel">
          {loading ? (
            <p className="adm-cell-sub">Loading reports…</p>
          ) : reports.length === 0 ? (
            <EmptyState
              species="CAT"
              title="All caught up."
              description="There are no open reports right now."
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {reports.map((pet) => (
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
                      Owner: {pet.owner?.name || 'Unknown'} · {pet.city}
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
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search name or email…"
              />
            </label>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
              <OrigamiSelect
                variant="pill"
                ariaLabel="Filter by role"
                menuHeader="Role"
                value={userRoleFilter}
                defaultFilterValue="ALL"
                onChange={setUserRoleFilter}
                minMenuWidth={160}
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
                onChange={setUserStatusFilter}
                minMenuWidth={172}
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
                onChange={setUserSort}
                minMenuWidth={172}
                options={[
                  { value: 'newest', label: 'Newest first' },
                  { value: 'oldest', label: 'Oldest first' },
                  { value: 'name', label: 'Name A–Z' },
                ]}
              />
            </div>
          </div>

          <div className="adm-table-wrap adm-desktop-table">
            <table className={`adm-table ${prefs.tableDensity === 'compact' ? 'adm-table--compact' : ''}`}>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>City</th>
                  <th>Joined</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => (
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
                    <td>{u.city || '—'}</td>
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
            {filteredUsers.map((u) => (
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
                <dd>V3.1</dd>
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
