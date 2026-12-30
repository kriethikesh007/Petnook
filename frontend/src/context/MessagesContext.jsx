import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '../services/api'
import { useAuth } from './AuthContext'

const MessagesContext = createContext(null)

export function MessagesProvider({ children }) {
  const { isAuthenticated, user } = useAuth()
  const userId = user?._id || user?.id || ''
  const [unreadState, setUnreadState] = useState({ userId: '', conversations: 0, total: 0 })

  const refreshUnreadCount = useCallback(async () => {
    if (!isAuthenticated || !userId) return
    try {
      const res = await api.getUnreadMessagesCount()
      setUnreadState({
        userId,
        conversations: Number(res?.unreadConversations) || 0,
        total: Number(res?.totalUnreadMessages) || 0,
      })
    } catch {
      // Keep last known count quietly during background polling
    }
  }, [isAuthenticated, userId])

  useEffect(() => {
    if (!isAuthenticated || !userId) return
    let active = true
    let inFlight = false
    const poll = () => {
      if (inFlight || document.visibilityState !== 'visible') return
      inFlight = true
      api
        .getUnreadMessagesCount()
        .then((res) => {
          if (!active) return
          setUnreadState({
            userId,
            conversations: Number(res?.unreadConversations) || 0,
            total: Number(res?.totalUnreadMessages) || 0,
          })
        })
        .catch(() => {})
        .finally(() => {
          inFlight = false
        })
    }
    poll()
    const timer = window.setInterval(poll, 20000)
    window.addEventListener('focus', poll)
    return () => {
      active = false
      window.clearInterval(timer)
      window.removeEventListener('focus', poll)
    }
  }, [isAuthenticated, userId])

  const isCurrentUser = isAuthenticated && userId && unreadState.userId === userId
  const value = useMemo(
    () => ({
      unreadConversations: isCurrentUser ? unreadState.conversations : 0,
      totalUnread: isCurrentUser ? unreadState.total : 0,
      refreshUnreadCount,
    }),
    [isCurrentUser, unreadState, refreshUnreadCount],
  )

  return <MessagesContext.Provider value={value}>{children}</MessagesContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useMessages() {
  const ctx = useContext(MessagesContext)
  if (!ctx) throw new Error('useMessages must be used inside MessagesProvider')
  return ctx
}
