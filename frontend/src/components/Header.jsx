import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useMessages } from '../context/MessagesContext'
import { Link, useRouter } from '../context/RouterContext'
import { Logo } from './Logo'
import {
  ChevronDownIcon,
  CloseIcon,
  GlobeIcon,
  HeartOutlineIcon,
  LogOutIcon,
  MenuIcon,
  PlusIcon,
  ShieldIcon,
} from './Icons'
import './Header.css'

const NAV_ITEMS = [
  { label: 'Adopt', to: '/adopt?listingType=ADOPTION', type: 'ADOPTION' },
  { label: 'Rehome', to: '/adopt?listingType=REHOMING', type: 'REHOMING' },
  { label: 'Marketplace', to: '/adopt?listingType=SALE', type: 'SALE' },
]

export function Header({ variant = 'ivory', activeListingType = '' }) {
  const isDark = variant === 'midnight' || variant === 'transparent'
  const { isAuthenticated, isAdmin, user, logout } = useAuth()
  const { totalUnread } = useMessages()
  const { pathname, fullPath, navigate } = useRouter()
  const [menuOpenPath, setMenuOpenPath] = useState(null)
  const [localeOpenPath, setLocaleOpenPath] = useState(null)
  const [accountOpenPath, setAccountOpenPath] = useState(null)
  const localeRef = useRef(null)
  const localeBtnRef = useRef(null)
  const accountRef = useRef(null)
  const accountBtnRef = useRef(null)
  const menuBtnRef = useRef(null)

  const menuOpen = menuOpenPath === fullPath
  const localeOpen = localeOpenPath === fullPath
  const accountOpen = accountOpenPath === fullPath
  const setMenuOpen = (val) => {
    const next = typeof val === 'function' ? val(menuOpen) : val
    setMenuOpenPath(next ? fullPath : null)
  }
  const setLocaleOpen = (val) => {
    const next = typeof val === 'function' ? val(localeOpen) : val
    setLocaleOpenPath(next ? fullPath : null)
  }
  const setAccountOpen = (val) => {
    const next = typeof val === 'function' ? val(accountOpen) : val
    setAccountOpenPath(next ? fullPath : null)
  }

  useEffect(() => {
    if (!localeOpen && !accountOpen) return
    const onPointerDown = (e) => {
      if (localeOpen && localeRef.current && !localeRef.current.contains(e.target)) {
        setLocaleOpenPath(null)
      }
      if (accountOpen && accountRef.current && !accountRef.current.contains(e.target)) {
        setAccountOpenPath(null)
      }
    }
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (localeOpen) {
          setLocaleOpenPath(null)
          localeBtnRef.current?.focus({ preventScroll: true })
        }
        if (accountOpen) {
          setAccountOpenPath(null)
          accountBtnRef.current?.focus({ preventScroll: true })
        }
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [localeOpen, accountOpen])

  useEffect(() => {
    if (!menuOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setMenuOpenPath(null)
        menuBtnRef.current?.focus({ preventScroll: true })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  const handleListPet = (e) => {
    e.preventDefault()
    if (!isAuthenticated) {
      navigate(`/auth?mode=login&next=${encodeURIComponent('/listings/new')}`)
    } else {
      navigate('/listings/new')
    }
  }

  return (
    <>
      <header className={`pn-header pn-header--${variant}`}>
        <div className="pn-header__inner">
          <Link to="/" className="pn-header__brand" aria-label="Petnook home">
            <Logo tone={isDark ? 'light' : 'dark'} />
          </Link>

          <nav className="pn-header__nav" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const isActive =
                pathname === '/adopt' &&
                (activeListingType
                  ? activeListingType === item.type
                  : item.type === 'ADOPTION')
              return (
                <Link
                  key={item.type}
                  to={item.to}
                  className={`pn-header__link ${isActive ? 'is-active' : ''}`}
                  aria-current={isActive ? 'page' : undefined}
                >
                  {item.label}
                </Link>
              )
            })}
          </nav>

          <div className="pn-header__actions">
            {/* Locale selector: only working language (EN) offered per spec */}
            <div className="pn-locale" ref={localeRef}>
              <button
                ref={localeBtnRef}
                type="button"
                className="pn-locale__btn"
                onClick={() => setLocaleOpen((o) => !o)}
                aria-expanded={localeOpen}
                aria-haspopup="listbox"
                aria-label="Language: English"
              >
                <GlobeIcon size={17} />
                <span>EN</span>
                <ChevronDownIcon
                  size={13}
                  className={`pn-locale__chevron ${localeOpen ? 'is-open' : ''}`}
                />
              </button>
              {localeOpen && (
                <div className="pn-locale__menu" role="listbox" aria-label="Available languages">
                  <button
                    type="button"
                    role="option"
                    aria-selected="true"
                    className="pn-locale__option is-selected"
                    onClick={() => setLocaleOpen(false)}
                  >
                    <span>English</span>
                    <span className="pn-locale__code">EN</span>
                  </button>
                  <p className="pn-locale__note">Additional languages coming soon.</p>
                </div>
              )}
            </div>

            <span className="pn-header__divider" aria-hidden="true" />

            {isAuthenticated ? (
              <div className="pn-header__user-links">
                <Link
                  to="/messages"
                  className="pn-header__auth-link"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <span>Messages</span>
                  {totalUnread > 0 && (
                    <span
                      style={{
                        minWidth: '20px',
                        height: '20px',
                        padding: '0 6px',
                        borderRadius: '999px',
                        background: 'var(--pn-burgundy)',
                        color: '#fffaf4',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {totalUnread > 99 ? '99+' : totalUnread}
                    </span>
                  )}
                </Link>
                {isAdmin && (
                  <Link to="/admin" className="pn-header__admin-pill">
                    <ShieldIcon size={15} />
                    <span>Admin Panel</span>
                  </Link>
                )}
                <div className="pn-account-menu" ref={accountRef}>
                  <button
                    ref={accountBtnRef}
                    type="button"
                    className="pn-account-menu__btn"
                    onClick={() => setAccountOpen((o) => !o)}
                    aria-expanded={accountOpen}
                    aria-haspopup="menu"
                    aria-label="Account menu"
                  >
                    <span className="pn-avatar" aria-hidden="true">
                      {(user?.name || 'U').trim().charAt(0).toUpperCase()}
                    </span>
                    <ChevronDownIcon
                      size={13}
                      className={`pn-locale__chevron ${accountOpen ? 'is-open' : ''}`}
                    />
                  </button>
                  {accountOpen && (
                    <div className="pn-account-dropdown" role="menu">
                      <div className="pn-account-dropdown__head">
                        <strong>{user?.name || 'Account'}</strong>
                        <span>{user?.email}</span>
                      </div>
                      <Link to="/messages" role="menuitem" className="pn-account-dropdown__item">
                        Messages{totalUnread > 0 ? ` (${totalUnread})` : ''}
                      </Link>
                      <Link to="/account" role="menuitem" className="pn-account-dropdown__item">
                        My account
                      </Link>
                      <Link to="/account?tab=favorites" role="menuitem" className="pn-account-dropdown__item">
                        Saved pets
                      </Link>
                      <Link to="/account?tab=listings" role="menuitem" className="pn-account-dropdown__item">
                        My listings
                      </Link>
                      <Link to="/account?tab=applications" role="menuitem" className="pn-account-dropdown__item">
                        Applications
                      </Link>
                      <div className="pn-account-dropdown__sep" />
                      <button
                        type="button"
                        role="menuitem"
                        className="pn-account-dropdown__item pn-account-dropdown__logout"
                        onClick={() => {
                          setAccountOpen(false)
                          logout()
                          navigate('/')
                        }}
                      >
                        <LogOutIcon size={15} />
                        <span>Sign out</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <Link
                to={`/auth?mode=login&next=${encodeURIComponent(fullPath === '/auth' ? '/' : fullPath)}`}
                className="pn-header__auth-link"
              >
                Sign in
              </Link>
            )}

            <a href="/listings/new" onClick={handleListPet} className="pn-header__cta">
              <PlusIcon size={15} />
              <span>List a pet</span>
            </a>
          </div>

          {/* Mobile compact controls matching 04-mobile.png */}
          <div className="pn-header__mobile-actions">
            <Link
              to={
                isAuthenticated
                  ? '/account?tab=favorites'
                  : '/auth?mode=login&next=%2Faccount%3Ftab%3Dfavorites'
              }
              className="pn-icon-btn"
              aria-label="Saved pets"
            >
              <HeartOutlineIcon size={23} />
            </Link>
            <button
              ref={menuBtnRef}
              type="button"
              className="pn-icon-btn"
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              aria-expanded={menuOpen}
            >
              <MenuIcon size={24} />
            </button>
          </div>
        </div>
      </header>

      {/* Accessible mobile navigation drawer */}
      {menuOpen && (
        <div
          className="pn-drawer-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMenuOpen(false)
          }}
        >
          <aside
            className="pn-drawer paper-surface"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
          >
            <div className="pn-drawer__head">
              <Logo size="sm" />
              <button
                type="button"
                className="modal-close"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
              >
                <CloseIcon size={20} />
              </button>
            </div>

            <nav className="pn-drawer__nav" aria-label="Mobile navigation">
              <Link to="/" className="pn-drawer__link">
                Home
              </Link>
              {NAV_ITEMS.map((item) => (
                <Link key={item.type} to={item.to} className="pn-drawer__link">
                  {item.label}
                </Link>
              ))}
              <div className="pn-drawer__sep" />
              {isAuthenticated ? (
                <>
                  <Link to="/messages" className="pn-drawer__link">
                    Messages{totalUnread > 0 ? ` (${totalUnread})` : ''}
                  </Link>
                  <Link to="/account" className="pn-drawer__link">
                    Account ({user?.name?.split(' ')[0] || 'Profile'})
                  </Link>
                  <Link to="/account?tab=favorites" className="pn-drawer__link">
                    Saved pets
                  </Link>
                  <Link to="/account?tab=listings" className="pn-drawer__link">
                    My listings
                  </Link>
                  <Link to="/account?tab=applications" className="pn-drawer__link">
                    Applications
                  </Link>
                  {isAdmin && (
                    <Link to="/admin" className="pn-drawer__link">
                      Admin moderation
                    </Link>
                  )}
                  <button
                    type="button"
                    className="pn-drawer__link pn-drawer__logout"
                    onClick={() => {
                      logout()
                      setMenuOpen(false)
                      navigate('/')
                    }}
                  >
                    Sign out
                  </button>
                </>
              ) : (
                <>
                  <Link to="/auth?mode=login" className="pn-drawer__link">
                    Sign in
                  </Link>
                  <Link to="/auth?mode=register" className="pn-drawer__link">
                    Create account
                  </Link>
                </>
              )}
            </nav>

            <div className="pn-drawer__footer">
              <a
                href="/listings/new"
                onClick={(e) => {
                  setMenuOpen(false)
                  handleListPet(e)
                }}
                className="btn-primary"
                style={{ width: '100%' }}
              >
                <PlusIcon size={15} />
                <span>List a pet</span>
              </a>
            </div>
          </aside>
        </div>
      )}
    </>
  )
}
