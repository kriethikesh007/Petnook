import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useMessages } from '../context/MessagesContext'
import { Link, useRouter } from '../context/RouterContext'
import { useFocusTrap } from '../hooks/useFocusTrap'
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

export function Header({ variant = 'white', activeListingType = '' }) {
  const isHero = variant === 'hero' || variant === 'transparent' || variant === 'midnight'
  const { isAuthenticated, isAdmin, user, logout } = useAuth()
  const { totalUnread } = useMessages()
  const { pathname, fullPath, navigate } = useRouter()
  const [menuOpenPath, setMenuOpenPath] = useState(null)
  const [localeOpenPath, setLocaleOpenPath] = useState(null)
  const [accountOpenPath, setAccountOpenPath] = useState(null)
  const [scrolled, setScrolled] = useState(false)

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

  const drawerRef = useFocusTrap({
    open: menuOpen,
    onEscape: () => {
      setMenuOpenPath(null)
      menuBtnRef.current?.focus({ preventScroll: true })
    },
    lockScroll: true,
  })

  useEffect(() => {
    if (!isHero) return undefined
    const onScroll = () => {
      setScrolled(window.scrollY > 56)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [isHero])

  useEffect(() => {
    if (!localeOpen && !accountOpen) return undefined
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

  const isScrolled = isHero && scrolled
  const useLightLogo = isHero && !isScrolled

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
      <header
        className={[
          'mp-header',
          isHero ? 'mp-header--hero' : 'mp-header--solid',
          isScrolled ? 'is-scrolled' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <div className="mp-header__inner">
          <Link to="/" className="mp-header__brand" aria-label="Petnook home">
            <Logo tone={useLightLogo ? 'on-red' : 'on-white'} />
          </Link>

          <nav className="mp-header__nav" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const isActive =
                (pathname === '/adopt' &&
                  (activeListingType
                    ? activeListingType === item.type
                    : item.type === 'ADOPTION')) ||
                (pathname === '/rehome' && item.type === 'REHOMING') ||
                (pathname === '/marketplace' && item.type === 'SALE')
              return (
                <Link
                  key={item.type}
                  to={item.to}
                  className={`mp-header__link ${isActive ? 'is-active' : ''}`}
                  aria-current={isActive ? 'page' : undefined}
                >
                  {item.label}
                </Link>
              )
            })}
          </nav>

          <div className="mp-header__actions">
            <div className="mp-locale" ref={localeRef}>
              <button
                ref={localeBtnRef}
                type="button"
                className="mp-locale__btn"
                onClick={() => setLocaleOpen((o) => !o)}
                aria-expanded={localeOpen}
                aria-haspopup="listbox"
                aria-label="Language: English"
              >
                <GlobeIcon size={17} />
                <span>EN</span>
                <ChevronDownIcon
                  size={13}
                  className={`mp-locale__chevron ${localeOpen ? 'is-open' : ''}`}
                />
              </button>
              {localeOpen && (
                <div className="mp-locale__menu" role="listbox" aria-label="Available languages">
                  <button
                    type="button"
                    role="option"
                    aria-selected="true"
                    className="mp-locale__option is-selected"
                    onClick={() => setLocaleOpen(false)}
                  >
                    <span>English</span>
                    <span className="mp-locale__code">EN</span>
                  </button>
                  <p className="mp-locale__note">Additional languages coming soon.</p>
                </div>
              )}
            </div>

            <Link
              to={
                isAuthenticated
                  ? '/account?tab=favorites'
                  : '/auth?mode=login&next=%2Faccount%3Ftab%3Dfavorites'
              }
              className="mp-header__icon-link"
              aria-label="Saved pets"
            >
              <HeartOutlineIcon size={20} />
            </Link>

            {isAuthenticated ? (
              <div className="mp-header__user-links">
                <Link to="/messages" className="mp-header__auth-link mp-header__msg-link">
                  <span>Messages</span>
                  {totalUnread > 0 && (
                    <span className="mp-header__badge">
                      {totalUnread > 99 ? '99+' : totalUnread}
                    </span>
                  )}
                </Link>
                {isAdmin && (
                  <Link to="/admin" className="mp-header__admin-pill">
                    <ShieldIcon size={14} />
                    <span>Admin</span>
                  </Link>
                )}
                <div className="mp-account-menu" ref={accountRef}>
                  <button
                    ref={accountBtnRef}
                    type="button"
                    className="mp-account-menu__btn"
                    onClick={() => setAccountOpen((o) => !o)}
                    aria-expanded={accountOpen}
                    aria-haspopup="menu"
                    aria-label="Account menu"
                  >
                    <span className="mp-avatar" aria-hidden="true">
                      {(user?.name || 'U').trim().charAt(0).toUpperCase()}
                    </span>
                    <ChevronDownIcon
                      size={13}
                      className={`mp-locale__chevron ${accountOpen ? 'is-open' : ''}`}
                    />
                  </button>
                  {accountOpen && (
                    <div className="mp-account-dropdown" role="menu">
                      <div className="mp-account-dropdown__head">
                        <strong>{user?.name || 'Account'}</strong>
                        <span>{user?.email}</span>
                      </div>
                      <Link to="/messages" role="menuitem" className="mp-account-dropdown__item">
                        Messages{totalUnread > 0 ? ` (${totalUnread})` : ''}
                      </Link>
                      <Link to="/account" role="menuitem" className="mp-account-dropdown__item">
                        My account
                      </Link>
                      <Link to="/account?tab=favorites" role="menuitem" className="mp-account-dropdown__item">
                        Saved pets
                      </Link>
                      <Link to="/account?tab=listings" role="menuitem" className="mp-account-dropdown__item">
                        My listings
                      </Link>
                      <Link to="/account?tab=applications" role="menuitem" className="mp-account-dropdown__item">
                        Applications
                      </Link>
                      <div className="mp-account-dropdown__sep" />
                      <button
                        type="button"
                        role="menuitem"
                        className="mp-account-dropdown__item mp-account-dropdown__logout"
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
                className="mp-header__auth-link"
              >
                Log in
              </Link>
            )}

            <a href="/listings/new" onClick={handleListPet} className="mp-header__cta">
              <PlusIcon size={15} />
              <span>List a pet</span>
            </a>
          </div>

          {/* Mobile compact controls */}
          <div className="mp-header__mobile-actions">
            <Link
              to={
                isAuthenticated
                  ? '/account?tab=favorites'
                  : '/auth?mode=login&next=%2Faccount%3Ftab%3Dfavorites'
              }
              className="mp-header__icon-link"
              aria-label="Saved pets"
            >
              <HeartOutlineIcon size={22} />
            </Link>
            <button
              ref={menuBtnRef}
              type="button"
              className="mp-header__icon-link"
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
          className="mp-drawer-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMenuOpen(false)
          }}
        >
          <aside
            ref={drawerRef}
            className="mp-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
          >
            <div className="mp-drawer__head">
              <Logo size="sm" tone="on-white" />
              <button
                type="button"
                className="mp-drawer__close"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
              >
                <CloseIcon size={20} />
              </button>
            </div>

            <nav className="mp-drawer__nav" aria-label="Mobile navigation">
              <Link to="/" className="mp-drawer__link">
                Home
              </Link>
              {NAV_ITEMS.map((item) => (
                <Link key={item.type} to={item.to} className="mp-drawer__link">
                  {item.label}
                </Link>
              ))}
              <div className="mp-drawer__sep" />
              {isAuthenticated ? (
                <>
                  <Link to="/messages" className="mp-drawer__link">
                    Messages{totalUnread > 0 ? ` (${totalUnread})` : ''}
                  </Link>
                  <Link to="/account" className="mp-drawer__link">
                    Account ({user?.name?.split(' ')[0] || 'Profile'})
                  </Link>
                  <Link to="/account?tab=favorites" className="mp-drawer__link">
                    Saved pets
                  </Link>
                  <Link to="/account?tab=listings" className="mp-drawer__link">
                    My listings
                  </Link>
                  <Link to="/account?tab=applications" className="mp-drawer__link">
                    Applications
                  </Link>
                  {isAdmin && (
                    <Link to="/admin" className="mp-drawer__link">
                      Admin moderation
                    </Link>
                  )}
                  <button
                    type="button"
                    className="mp-drawer__link mp-drawer__logout"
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
                  <Link to="/auth?mode=login" className="mp-drawer__link">
                    Log in
                  </Link>
                  <Link to="/auth?mode=register" className="mp-drawer__link">
                    Create account
                  </Link>
                </>
              )}
            </nav>

            <div className="mp-drawer__footer">
              <a
                href="/listings/new"
                onClick={(e) => {
                  setMenuOpen(false)
                  handleListPet(e)
                }}
                className="mp-btn mp-btn--primary mp-btn--lg"
                style={{ width: '100%' }}
              >
                <PlusIcon size={16} />
                <span>List a pet</span>
              </a>
            </div>
          </aside>
        </div>
      )}
    </>
  )
}
