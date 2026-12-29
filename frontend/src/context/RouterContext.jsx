import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'

const RouterContext = createContext(null)

function readLocation() {
  return {
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
    state: window.history.state || null,
  }
}

export function RouterProvider({ children }) {
  const [loc, setLoc] = useState(readLocation)
  const scrollPositions = useRef(new Map())
  const isPopNav = useRef(false)

  useEffect(() => {
    const onPopState = () => {
      isPopNav.current = true
      setLoc(readLocation())
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    const key = `${loc.pathname}${loc.search}`
    if (isPopNav.current) {
      isPopNav.current = false
      const savedY = scrollPositions.current.get(key)
      if (typeof savedY === 'number') {
        requestAnimationFrame(() => window.scrollTo(0, savedY))
      }
    } else {
      window.scrollTo(0, 0)
    }
  }, [loc.pathname, loc.search])

  const navigate = useCallback((to, options = {}) => {
    const { replace = false, state = null } = options
    const currentKey = `${window.location.pathname}${window.location.search}`
    scrollPositions.current.set(currentKey, window.scrollY)

    const targetUrl = new URL(to, window.location.origin)
    const nextPath = `${targetUrl.pathname}${targetUrl.search}`
    if (replace) {
      window.history.replaceState(state, '', nextPath)
    } else {
      window.history.pushState(state, '', nextPath)
    }
    setLoc({
      pathname: targetUrl.pathname,
      search: targetUrl.search,
      state,
    })
  }, [])

  const searchParams = useMemo(() => new URLSearchParams(loc.search), [loc.search])

  const value = useMemo(
    () => ({
      pathname: loc.pathname,
      search: loc.search,
      searchParams,
      state: loc.state,
      fullPath: `${loc.pathname}${loc.search}`,
      navigate,
    }),
    [loc.pathname, loc.search, loc.state, searchParams, navigate],
  )

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useRouter() {
  const ctx = useContext(RouterContext)
  if (!ctx) throw new Error('useRouter must be used inside RouterProvider')
  return ctx
}

export function Link({ to, onClick, children, ...props }) {
  const { navigate } = useRouter()
  const handleClick = (e) => {
    if (onClick) onClick(e)
    if (
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      props.target === '_blank'
    ) {
      return
    }
    e.preventDefault()
    navigate(to)
  }
  return (
    <a href={to} onClick={handleClick} {...props}>
      {children}
    </a>
  )
}
