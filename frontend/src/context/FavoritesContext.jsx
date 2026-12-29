import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '../services/api'
import { useAuth } from './AuthContext'
import { useToast } from './ToastContext'
import { useRouter } from './RouterContext'

const FavoritesContext = createContext(null)

export function FavoritesProvider({ children }) {
  const { isAuthenticated } = useAuth()
  const { showToast } = useToast()
  const { navigate, fullPath } = useRouter()
  const [favoriteIds, setFavoriteIds] = useState(() => new Set())
  const [favoriteItems, setFavoriteItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [pendingIds, setPendingIds] = useState(() => new Set())

  const refreshFavorites = useCallback(async () => {
    if (!isAuthenticated) {
      setFavoriteIds(new Set())
      setFavoriteItems([])
      return
    }
    setLoading(true)
    try {
      const res = await api.getFavorites()
      const list = Array.isArray(res?.favorites) ? res.favorites : []
      setFavoriteItems(list)
      const ids = new Set(
        list
          .map((item) => item?.pet?._id || item?.pet)
          .filter(Boolean)
          .map(String),
      )
      setFavoriteIds(ids)
    } catch {
      // Keep previous state silently on background refresh
    } finally {
      setLoading(false)
    }
  }, [isAuthenticated])

  useEffect(() => {
    let active = true
    if (!isAuthenticated) return
    api
      .getFavorites()
      .then((res) => {
        if (!active) return
        const list = Array.isArray(res?.favorites) ? res.favorites : []
        setFavoriteItems(list)
        setFavoriteIds(
          new Set(
            list
              .map((item) => item?.pet?._id || item?.pet)
              .filter(Boolean)
              .map(String),
          ),
        )
      })
      .catch(() => {
        // Keep previous state on background fetch failure
      })
    return () => {
      active = false
    }
  }, [isAuthenticated])

  const isFavorite = useCallback(
    (petId) => favoriteIds.has(String(petId)),
    [favoriteIds],
  )

  const toggleFavorite = useCallback(
    async (petId) => {
      const id = String(petId)
      if (!isAuthenticated) {
        showToast('Please sign in to save pets to your favorites.')
        navigate(`/auth?mode=login&next=${encodeURIComponent(fullPath)}`)
        return false
      }
      if (pendingIds.has(id)) return favoriteIds.has(id)

      const wasSaved = favoriteIds.has(id)
      const prevIds = new Set(favoriteIds)
      const nextIds = new Set(favoriteIds)
      if (wasSaved) nextIds.delete(id)
      else nextIds.add(id)

      // Optimistic update
      setFavoriteIds(nextIds)
      setPendingIds((prev) => new Set(prev).add(id))

      try {
        if (wasSaved) {
          await api.removeFavorite(id)
          setFavoriteItems((prev) => prev.filter((item) => String(item?.pet?._id || item?.pet) !== id))
          showToast('Removed from saved pets.', 'info', 2600)
          return false
        }
        await api.addFavorite(id)
        showToast('Saved to your favorites.', 'success', 2600)
        // Sync full item list in background
        refreshFavorites()
        return true
      } catch (err) {
        // Restore previous state on failure and explain how to retry
        setFavoriteIds(prevIds)
        showToast(
          err.message
            ? `${err.message}. Please tap the heart again to retry.`
            : 'Could not update saved state. Please try again.',
          'error',
        )
        return wasSaved
      } finally {
        setPendingIds((prev) => {
          const next = new Set(prev)
          next.delete(id)
          return next
        })
      }
    },
    [isAuthenticated, pendingIds, favoriteIds, showToast, navigate, fullPath, refreshFavorites],
  )

  const value = useMemo(
    () => ({
      favoriteIds,
      favoriteItems,
      loading,
      isFavorite,
      toggleFavorite,
      refreshFavorites,
      isPending: (id) => pendingIds.has(String(id)),
    }),
    [favoriteIds, favoriteItems, loading, isFavorite, toggleFavorite, refreshFavorites, pendingIds],
  )

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useFavorites() {
  const ctx = useContext(FavoritesContext)
  if (!ctx) throw new Error('useFavorites must be used inside FavoritesProvider')
  return ctx
}
