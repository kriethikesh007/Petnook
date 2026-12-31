import { useEffect, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useRouter } from '../../context/RouterContext'
import { Logo } from '../Logo'
import {
  ClockIcon,
  CloseIcon,
  DashboardIcon,
  ExternalIcon,
  FlagIcon,
  LogOutIcon,
  MenuIcon,
  MessageIcon,
  PanelCollapseIcon,
  PawIcon,
  RefreshIcon,
  SettingsIcon,
  UsersIcon,
} from '../Icons'
import './admin.css'

const SECTION_META = {
  overview: { title: 'Overview', breadcrumb: 'Workspace' },
  listings: { title: 'Pet listings', breadcrumb: 'Moderation' },
  pending: { title: 'Pending review', breadcrumb: 'Moderation' },
  applications: { title: 'Applications', breadcrumb: 'Moderation' },
  reports: { title: 'Reports', breadcrumb: 'Moderation' },
  users: { title: 'Users', breadcrumb: 'Community' },
  settings: { title: 'Settings', breadcrumb: 'System' },
}

export function AdminLayout({
  section,
  onSelectSection,
  counts = {},
  refreshing = false,
  onRefresh,
  children,
}) {
  const { user, logout } = useAuth()
  const { navigate } = useRouter()
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem('petnook-admin-sidebar-collapsed') === 'true'
    } catch {
      return false
    }
  })
  const [mobileOpen, setMobileOpen] = useState(false)

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev
      try {
        window.localStorage.setItem('petnook-admin-sidebar-collapsed', String(next))
      } catch {
        // Ignore storage failures
      }
      return next
    })
  }

  useEffect(() => {
    if (!mobileOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e) => {
      if (e.key === 'Escape') setMobileOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [mobileOpen])

  const meta = SECTION_META[section] || SECTION_META.overview

  const navGroups = [
    {
      label: 'Workspace',
      items: [
        { key: 'overview', label: 'Overview', icon: DashboardIcon },
      ],
    },
    {
      label: 'Moderation',
      items: [
        { key: 'pending', label: 'Pending review', icon: ClockIcon, badge: counts.pending, tone: 'warn' },
        { key: 'listings', label: 'Pet listings', icon: PawIcon, badge: counts.totalPets },
        { key: 'applications', label: 'Applications', icon: MessageIcon, badge: counts.applications },
        { key: 'reports', label: 'Reports', icon: FlagIcon, badge: counts.reports, tone: 'danger' },
      ],
    },
    {
      label: 'Community',
      items: [
        { key: 'users', label: 'Users', icon: UsersIcon, badge: counts.users },
        { key: 'settings', label: 'Settings', icon: SettingsIcon },
      ],
    },
  ]

  const handleSelect = (key) => {
    onSelectSection(key)
    setMobileOpen(false)
  }

  const renderNavContent = (isMobile = false) => (
    <>
      <div className="adm-sidebar__brand">
        {(!collapsed || isMobile) && (
          <div>
            <Logo size="sm" tone="light" />
            <span className="adm-workspace-tag">Admin workspace</span>
          </div>
        )}
        {isMobile ? (
          <button
            type="button"
            className="adm-collapse-btn"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <CloseIcon size={16} />
          </button>
        ) : (
          <button
            type="button"
            className="adm-collapse-btn"
            onClick={toggleCollapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <PanelCollapseIcon size={15} />
          </button>
        )}
      </div>

      <nav className="adm-nav" aria-label="Admin navigation">
        {navGroups.map((group) => (
          <div key={group.label} className="adm-nav__group">
            {(!collapsed || isMobile) && (
              <span className="adm-nav__group-label">{group.label}</span>
            )}
            {group.items.map((item) => {
              const Icon = item.icon
              const active = section === item.key
              const hasBadge = typeof item.badge === 'number' && item.badge > 0
              return (
                <button
                  key={item.key}
                  type="button"
                  className={`adm-nav__item ${active ? 'is-active' : ''}`}
                  aria-current={active ? 'page' : undefined}
                  title={collapsed && !isMobile ? item.label : undefined}
                  onClick={() => handleSelect(item.key)}
                >
                  <Icon size={18} />
                  {(!collapsed || isMobile) && (
                    <>
                      <span className="adm-nav__label">{item.label}</span>
                      {hasBadge && (
                        <span
                          className={`adm-nav__badge ${
                            item.tone ? `adm-nav__badge--${item.tone}` : ''
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </>
                  )}
                </button>
              )
            })}
          </div>
        ))}
      </nav>

      <div className="adm-sidebar__footer">
        <button
          type="button"
          className="adm-nav__item"
          title={collapsed && !isMobile ? 'View website' : undefined}
          onClick={() => navigate('/')}
        >
          <ExternalIcon size={16} />
          {(!collapsed || isMobile) && <span className="adm-nav__label">View website</span>}
        </button>
        <button
          type="button"
          className="adm-nav__item"
          title={collapsed && !isMobile ? 'Sign out' : undefined}
          onClick={() => {
            logout()
            navigate('/')
          }}
        >
          <LogOutIcon size={16} />
          {(!collapsed || isMobile) && <span className="adm-nav__label">Sign out</span>}
        </button>
      </div>
    </>
  )

  return (
    <div className="adm-shell">
      <aside className={`adm-sidebar ${collapsed ? 'is-collapsed' : ''}`}>
        {renderNavContent(false)}
      </aside>

      {mobileOpen && (
        <div
          className="adm-drawer-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false)
          }}
        >
          <aside
            className="adm-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Admin navigation"
            style={{ width: 'min(84vw, 300px)', marginRight: 'auto', marginLeft: 0 }}
          >
            {renderNavContent(true)}
          </aside>
        </div>
      )}

      <div className="adm-body">
        <header className="adm-topbar">
          <div className="adm-topbar__left">
            <button
              type="button"
              className="adm-mobile-menu-btn"
              onClick={() => setMobileOpen(true)}
              aria-label="Open admin menu"
            >
              <MenuIcon size={20} />
            </button>
            <div style={{ minWidth: 0 }}>
              <div className="adm-breadcrumb">
                <span>Admin</span>
                <span aria-hidden="true">/</span>
                <span>{meta.breadcrumb}</span>
              </div>
              <h1 className="adm-topbar__title">{meta.title}</h1>
            </div>
          </div>

          <div className="adm-topbar__right">
            {onRefresh && (
              <button
                type="button"
                className="adm-icon-btn"
                onClick={onRefresh}
                disabled={refreshing}
                aria-label="Refresh dashboard data"
                title="Refresh"
              >
                <RefreshIcon size={16} />
              </button>
            )}
            <button
              type="button"
              className="btn-secondary"
              style={{ padding: '7px 14px', fontSize: '0.86rem' }}
              onClick={() => navigate('/account')}
            >
              {(user?.name || 'Admin').split(' ')[0]}
            </button>
          </div>
        </header>

        <main id="main-content" className="adm-content">
          {children}
        </main>
      </div>
    </div>
  )
}
