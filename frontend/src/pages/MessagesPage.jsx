import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Header } from '../components/Header'
import { EmptyState } from '../components/EmptyState'
import { useFocusTrap } from '../hooks/useFocusTrap'
import {
  ArchiveIcon,
  ArrowLeftIcon,
  CheckDoubleIcon,
  CheckIcon,
  FlagIcon,
  SearchIcon,
  SendIcon,
} from '../components/Icons'
import { useAuth } from '../context/AuthContext'
import { useMessages } from '../context/MessagesContext'
import { useRouter } from '../context/RouterContext'
import { useToast } from '../context/ToastContext'
import { api, resolveMediaUrl } from '../services/api'
import { formatListingPrice, getUserFriendlyError } from '../utils/format'
import { getConversationPerspective, normalizeId } from '../utils/conversationPerspective'
import './MessagesPage.css'

const SUGGESTIONS = [
  'Could you tell me more about this pet?',
  'What is the pet’s temperament?',
  'Are there any special care requirements?',
  'Can we arrange a meeting?',
  'Is this listing still available?',
]

function formatShortTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  const now = new Date()
  if (d.toDateString() === now.toDateString()) {
    return new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit' }).format(d)
  }
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(d)
}

function createClientMessageId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `c-${crypto.randomUUID()}`
  }
  const bytes = new Uint8Array(12)
  crypto.getRandomValues(bytes)
  return `c-${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`
}

function formatDayHeading(iso) {
  const d = new Date(iso)
  const now = new Date()
  if (d.toDateString() === now.toDateString()) return 'Today'
  return new Intl.DateTimeFormat('en', { weekday: 'short', month: 'short', day: 'numeric' }).format(d)
}

export function MessagesPage() {
  const { isAuthenticated, loading: authLoading, user } = useAuth()
  const currentUserId = normalizeId(user)
  // Keying the workspace by currentUserId guarantees zero stale conversations,
  // messages, or drafts ever leak across logout or account switches.
  return (
    <MessagesWorkspace
      key={currentUserId || 'guest'}
      isAuthenticated={isAuthenticated}
      authLoading={authLoading}
      user={user}
      currentUserId={currentUserId}
    />
  )
}

function MessagesWorkspace({ isAuthenticated, authLoading, currentUserId }) {
  const { refreshUnreadCount } = useMessages()
  const { searchParams, navigate, fullPath } = useRouter()
  const { showToast } = useToast()

  const activeConvId = searchParams.get('c') || ''
  const initialDraft = searchParams.get('draft') || ''

  const [roleTab, setRoleTab] = useState('all')
  const [filterMode, setFilterMode] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [conversations, setConversations] = useState([])
  const [loadingList, setLoadingList] = useState(true)
  const [listError, setListError] = useState('')

  const [activeConv, setActiveConv] = useState(null)
  const [messages, setMessages] = useState([])
  const [loadingChat, setLoadingChat] = useState(false)
  const [chatError, setChatError] = useState('')

  const [draft, setDraft] = useState(initialDraft)
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')
  const [reportOpen, setReportOpen] = useState(false)
  const [reportReason, setReportReason] = useState('')

  const streamEndRef = useRef(null)
  const draftInitRef = useRef(activeConvId)
  const activeConvIdRef = useRef(activeConvId)
  const lastMessageAtRef = useRef('')
  const pendingClientMsgIdRef = useRef({ convId: '', content: '', id: '' })

  useEffect(() => {
    activeConvIdRef.current = activeConvId
    lastMessageAtRef.current = ''
  }, [activeConvId])

  useEffect(() => {
    if (messages.length > 0) {
      lastMessageAtRef.current = messages[messages.length - 1].createdAt || ''
    }
  }, [messages])

  const reportDialogRef = useFocusTrap({
    open: reportOpen,
    onEscape: () => setReportOpen(false),
  })

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate(`/auth?mode=login&next=${encodeURIComponent(fullPath)}`, { replace: true })
    }
  }, [authLoading, isAuthenticated, navigate, fullPath])

  const loadConversations = useCallback(async () => {
    if (!isAuthenticated) return
    try {
      const res = await api.getConversations({
        role: roleTab,
        filter: filterMode,
        q: searchQuery,
      })
      setListError('')
      setConversations(Array.isArray(res?.conversations) ? res.conversations : [])
    } catch (err) {
      setListError(getUserFriendlyError(err, 'Could not load conversations.'))
    } finally {
      setLoadingList(false)
    }
  }, [isAuthenticated, roleTab, filterMode, searchQuery])

  useEffect(() => {
    if (!isAuthenticated) return
    let active = true
    const controller = new AbortController()
    api
      .getConversations(
        { role: roleTab, filter: filterMode, q: searchQuery },
        controller.signal,
      )
      .then((res) => {
        if (!active) return
        const items = Array.isArray(res?.conversations) ? res.conversations : []
        if (import.meta.env.DEV) {
          console.debug(
            '[Petnook Messages]',
            items.map((c) => {
              const p = getConversationPerspective(c, currentUserId)
              return {
                conv: String(c._id).slice(-6),
                me: currentUserId.slice(-6),
                buyer: normalizeId(c.buyer).slice(-6),
                seller: normalizeId(c.seller).slice(-6),
                myRole: p?.myRole || 'invalid',
              }
            }),
          )
        }
        setListError('')
        setConversations(items)
      })
      .catch((err) => {
        if (err.name === 'AbortError' || !active) return
        setListError(getUserFriendlyError(err, 'Could not load conversations.'))
      })
      .finally(() => {
        if (active) setLoadingList(false)
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [isAuthenticated, currentUserId, roleTab, filterMode, searchQuery])

  const loadActiveChat = useCallback(async (convId, { markRead = true } = {}) => {
    if (!convId || !isAuthenticated) return
    try {
      const res = await api.getMessages(convId)
      setChatError('')
      setActiveConv(res?.conversation || null)
      const list = Array.isArray(res?.messages) ? res.messages : []
      setMessages(list)
      if (markRead && (res?.conversation?.unreadCount > 0)) {
        await api.markConversationRead(convId).catch(() => {})
        refreshUnreadCount()
        loadConversations()
      }
    } catch (err) {
      setChatError(getUserFriendlyError(err, 'Could not open this conversation.'))
    } finally {
      setLoadingChat(false)
    }
  }, [isAuthenticated, refreshUnreadCount, loadConversations])

  useEffect(() => {
    if (!activeConvId || !isAuthenticated) return
    let active = true
    let inFlight = false
    const controller = new AbortController()
    const draftFromUrl = searchParams.get('draft') || ''
    const isNewConv = draftInitRef.current !== activeConvId
    if (isNewConv) {
      draftInitRef.current = activeConvId
    }

    const fetchThread = (incremental = false) => {
      if (inFlight) return
      inFlight = true
      const opts = incremental && lastMessageAtRef.current ? { after: lastMessageAtRef.current } : {}
      api
        .getMessages(activeConvId, opts, controller.signal)
        .then((res) => {
          if (!active || activeConvIdRef.current !== activeConvId) return
          setChatError('')
          setActiveConv(res?.conversation || null)
          const incoming = Array.isArray(res?.messages) ? res.messages : []
          if (res?.incremental) {
            if (incoming.length > 0) {
              setMessages((prev) => {
                const seen = new Set(prev.map((m) => String(m._id)))
                const merged = [...prev]
                incoming.forEach((m) => {
                  if (!seen.has(String(m._id))) merged.push(m)
                })
                return merged
              })
            }
          } else {
            setMessages(incoming)
          }
          if (isNewConv && draftFromUrl) {
            setDraft((prev) => prev || draftFromUrl)
          }
          if (res?.conversation?.unreadCount > 0) {
            api
              .markConversationRead(activeConvId)
              .then(() => {
                if (!active) return
                refreshUnreadCount()
                void loadConversations()
              })
              .catch(() => {})
          }
        })
        .catch((err) => {
          if (err.name === 'AbortError' || !active || activeConvIdRef.current !== activeConvId) return
          setChatError(getUserFriendlyError(err, 'Could not open this conversation.'))
        })
        .finally(() => {
          inFlight = false
          if (active) setLoadingChat(false)
        })
    }

    fetchThread(false)

    // Reliable short-interval incremental polling while tab is visible (5s) + refresh on focus
    const poll = () => {
      if (document.visibilityState === 'visible') {
        fetchThread(true)
      }
    }
    const timer = window.setInterval(poll, 5000)
    window.addEventListener('focus', poll)
    return () => {
      active = false
      controller.abort()
      window.clearInterval(timer)
      window.removeEventListener('focus', poll)
    }
  }, [activeConvId, isAuthenticated]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    streamEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length, activeConvId])

  const handleSelectConversation = (convId) => {
    navigate(`/messages?c=${encodeURIComponent(convId)}`)
  }

  const handleSend = async (e) => {
    e?.preventDefault()
    const content = draft.trim()
    if (!content || !activeConvId || sending) return
    setSendError('')
    setSending(true)

    // Reuse the same clientMessageId on retry so ambiguous network failures never duplicate
    let clientMessageId
    if (
      pendingClientMsgIdRef.current.convId === activeConvId &&
      pendingClientMsgIdRef.current.content === content &&
      pendingClientMsgIdRef.current.id
    ) {
      clientMessageId = pendingClientMsgIdRef.current.id
    } else {
      clientMessageId = createClientMessageId()
      pendingClientMsgIdRef.current = { convId: activeConvId, content, id: clientMessageId }
    }

    try {
      const res = await api.sendMessage(activeConvId, content, clientMessageId)
      if (res?.message && activeConvIdRef.current === activeConvId) {
        setMessages((prev) =>
          prev.some((m) => String(m._id) === String(res.message._id))
            ? prev
            : [...prev, res.message],
        )
      }
      pendingClientMsgIdRef.current = { convId: '', content: '', id: '' }
      setDraft('')
      void loadConversations()
      refreshUnreadCount()
    } catch (err) {
      // Preserve draft & clientMessageId on failure so user can retry safely without duplicates
      setSendError(getUserFriendlyError(err, 'Message could not be sent. Please try again.'))
    } finally {
      setSending(false)
    }
  }

  const handleArchiveToggle = async () => {
    if (!activeConv) return
    try {
      const res = await api.archiveConversation(activeConv._id, !activeConv.isArchived)
      setActiveConv((prev) => (prev ? { ...prev, isArchived: res.archived } : prev))
      showToast(res.archived ? 'Conversation archived.' : 'Conversation restored.', 'success', 2600)
      loadConversations()
    } catch (err) {
      showToast(getUserFriendlyError(err, 'Could not update archive state.'), 'error')
    }
  }

  const handleReportSubmit = async (e) => {
    e.preventDefault()
    if (!activeConv || reportReason.trim().length < 3) return
    try {
      await api.reportConversation(activeConv._id, reportReason.trim())
      setReportOpen(false)
      setReportReason('')
      showToast('Conversation reported for review.', 'success')
    } catch (err) {
      showToast(getUserFriendlyError(err, 'Could not submit report.'), 'error')
    }
  }

  const groupedMessages = useMemo(() => {
    const out = []
    let lastDay = ''
    messages.forEach((m) => {
      const day = formatDayHeading(m.createdAt)
      if (day !== lastDay) {
        lastDay = day
        out.push({ type: 'date', key: `day-${day}-${m._id}`, label: day })
      }
      out.push({ type: 'msg', key: m._id, data: m })
    })
    return out
  }, [messages])

  const activePerspective = useMemo(
    () => getConversationPerspective(activeConv, currentUserId),
    [activeConv, currentUserId],
  )

  const listing = activePerspective?.pet || activeConv?.listing || null

  return (
    <div className="msg-page">
      <Header variant="solid" />

      <div className="msg-banner" aria-label="Messages">
        <div className="msg-banner__inner">
          <h1 className="msg-banner__title">Messages</h1>
          <img
            src="/assets/v5/how-envelope.jpg"
            alt=""
            aria-hidden="true"
            className="msg-banner__art"
          />
        </div>
      </div>

      <div className={`msg-shell ${activeConvId ? 'has-active' : ''}`}>
        {/* Left Panel: Conversation List */}
        <aside className="msg-inbox" aria-label="Conversations">
          <div className="msg-inbox__head">
            <h1 className="msg-inbox__title">Messages</h1>

            <label className="msg-search">
              <SearchIcon size={15} />
              <span className="sr-only">Search conversations</span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search pets or people…"
              />
            </label>

            <div className="msg-role-tabs" role="tablist" aria-label="Conversation role">
              {['all', 'buying', 'selling'].map((role) => (
                <button
                  key={role}
                  type="button"
                  role="tab"
                  aria-selected={roleTab === role}
                  className={`msg-role-tab ${roleTab === role ? 'is-active' : ''}`}
                  onClick={() => setRoleTab(role)}
                >
                  {role.charAt(0).toUpperCase() + role.slice(1)}
                </button>
              ))}
            </div>

            <div className="msg-filter-chips">
              {['all', 'unread', 'archived'].map((f) => (
                <button
                  key={f}
                  type="button"
                  className={`msg-chip ${filterMode === f ? 'is-active' : ''}`}
                  onClick={() => setFilterMode(f)}
                >
                  {f.charAt(0).toUpperCase() + f.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div className="msg-list">
            {loadingList ? (
              <p style={{ padding: '18px', fontSize: '0.9rem', color: 'var(--pn-ink-muted)' }}>
                Loading conversations…
              </p>
            ) : listError ? (
              <div style={{ padding: '18px', textAlign: 'center' }}>
                <p className="field-error" style={{ marginBottom: '10px' }}>{listError}</p>
                <button type="button" className="btn-secondary" onClick={loadConversations}>
                  Retry
                </button>
              </div>
            ) : conversations.length === 0 ? (
              <div style={{ padding: '24px 16px', textAlign: 'center', color: 'var(--pn-ink-muted)', fontSize: '0.9rem' }}>
                {filterMode === 'unread'
                  ? 'No unread conversations.'
                  : filterMode === 'archived'
                    ? 'No archived conversations.'
                    : 'No conversations yet.'}
              </div>
            ) : (
              conversations.map((conv) => {
                const perspective = getConversationPerspective(conv, currentUserId)
                if (!perspective) return null
                const selected = String(conv._id) === String(activeConvId)
                const unread = conv.unreadCount > 0
                return (
                  <button
                    key={conv._id}
                    type="button"
                    className={`msg-conv-item ${selected ? 'is-selected' : ''} ${unread ? 'is-unread' : ''}`}
                    onClick={() => handleSelectConversation(conv._id)}
                  >
                    <div className="msg-conv-item__thumb">
                      {conv.listing?.images?.[0]?.url && (
                        <img src={resolveMediaUrl(conv.listing.images[0].url)} alt="" />
                      )}
                    </div>
                    <div className="msg-conv-item__body">
                      <div className="msg-conv-item__row">
                        <span className="msg-conv-item__name">
                          {perspective.otherParticipant.name}
                        </span>
                        <span className="msg-conv-item__time">
                          {formatShortTime(conv.lastMessageAt)}
                        </span>
                      </div>
                      <div className="msg-conv-item__row">
                        <span className="msg-conv-item__pet">
                          {conv.listing?.name || 'Pet listing'} · {conv.listing?.listingType || ''}
                        </span>
                        <span
                          className={`msg-role-badge msg-role-badge--${perspective.otherParticipantRole}`}
                        >
                          {perspective.otherParticipantRole.toUpperCase()}
                        </span>
                      </div>
                      <div className="msg-conv-item__row">
                        <span className="msg-conv-item__preview">
                          {conv.lastMessagePreview || 'Start the conversation…'}
                        </span>
                        {unread && (
                          <span className="msg-unread-badge" aria-label={`${conv.unreadCount} unread`}>
                            {conv.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </aside>

        {/* Right Panel: Active Chat */}
        <section className="msg-chat" aria-label="Active conversation">
          {!activeConvId ? (
            <div className="msg-chat__empty">
              <EmptyState
                species="CAT"
                title="Your conversations start here."
                description="Explore pets and connect with their owners."
                actionLabel="Browse pets"
                onAction={() => navigate('/adopt')}
              />
            </div>
          ) : loadingChat ? (
            <div className="msg-chat__empty">
              <p style={{ color: 'var(--pn-ink-muted)' }}>Opening conversation…</p>
            </div>
          ) : chatError ? (
            <div className="msg-chat__empty">
              <p className="field-error">{chatError}</p>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => loadActiveChat(activeConvId)}
              >
                Retry
              </button>
            </div>
          ) : (
            <>
              <header className="msg-chat__head">
                <div className="msg-chat__head-left">
                  <button
                    type="button"
                    className="msg-back-btn"
                    onClick={() => navigate('/messages')}
                    aria-label="Back to conversations"
                  >
                    <ArrowLeftIcon size={20} />
                  </button>
                  <span className="pn-avatar" aria-hidden="true">
                    {(activePerspective?.otherParticipant.name || 'P').charAt(0).toUpperCase()}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className="msg-chat__peer-name">
                        {activePerspective?.otherParticipant.name || 'Petnook member'}
                      </span>
                      {activePerspective && (
                        <span
                          className={`msg-role-badge msg-role-badge--${activePerspective.otherParticipantRole}`}
                        >
                          {activePerspective.otherParticipantRole.toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="msg-chat__peer-sub">
                      {listing?.name || 'Pet'} · {listing?.status || 'ACTIVE'}
                    </div>
                  </div>
                </div>

                <div className="msg-chat__head-actions">
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={handleArchiveToggle}
                    title={activeConv?.isArchived ? 'Unarchive conversation' : 'Archive conversation'}
                    aria-label={activeConv?.isArchived ? 'Unarchive conversation' : 'Archive conversation'}
                  >
                    <ArchiveIcon size={17} />
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ color: 'var(--pn-danger)' }}
                    onClick={() => setReportOpen(true)}
                    title="Report conversation"
                    aria-label="Report conversation"
                  >
                    <FlagIcon size={16} />
                  </button>
                </div>
              </header>

              {listing && (
                <div className="msg-listing-strip">
                  <div className="msg-listing-strip__thumb">
                    {listing.images?.[0]?.url && (
                      <img src={resolveMediaUrl(listing.images[0].url)} alt="" />
                    )}
                  </div>
                  <div className="msg-listing-strip__info">
                    <strong>{listing.name}</strong>
                    <span>
                      {[
                        listing.breed,
                        listing.city,
                        listing.listingType === 'SALE'
                          ? formatListingPrice(listing.price, listing.currency)
                          : listing.listingType,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </div>
                  {listing.status === 'APPROVED' && (
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ padding: '6px 14px', fontSize: '0.82rem' }}
                      onClick={() => navigate(`/pets/${listing._id}`)}
                    >
                      View listing
                    </button>
                  )}
                </div>
              )}

              <p className="msg-safety">
                Stay safe: keep conversations inside Petnook and never send payments before meeting.
              </p>

              <div className="msg-stream" role="log" aria-live="polite">
                {groupedMessages.length === 0 ? (
                  <p style={{ margin: 'auto', color: 'var(--pn-ink-muted)', fontSize: '0.92rem', textAlign: 'center' }}>
                    Say hello to start your conversation about {listing?.name || 'this pet'}.
                  </p>
                ) : (
                  groupedMessages.map((item) => {
                    if (item.type === 'date') {
                      return (
                        <span key={item.key} className="msg-date-sep">
                          {item.label}
                        </span>
                      )
                    }
                    const m = item.data
                    const isMe = normalizeId(m.sender) === currentUserId
                    return (
                      <div key={item.key} className={`msg-bubble-row ${isMe ? 'is-me' : 'is-them'}`}>
                        <div className="msg-bubble">{m.content}</div>
                        <span className="msg-bubble-meta">
                          <span>{formatShortTime(m.createdAt)}</span>
                          {isMe &&
                            (m.readAt ? (
                              <CheckDoubleIcon size={14} />
                            ) : (
                              <CheckIcon size={13} />
                            ))}
                        </span>
                      </div>
                    )
                  })
                )}
                <div ref={streamEndRef} />
              </div>

              {messages.length === 0 && (
                <div className="msg-suggestions" aria-label="Suggested messages">
                  {SUGGESTIONS.map((text) => (
                    <button
                      key={text}
                      type="button"
                      className="msg-suggestion-chip"
                      onClick={() => setDraft(text)}
                    >
                      {text}
                    </button>
                  ))}
                </div>
              )}

              {sendError && (
                <p
                  className="field-error"
                  role="alert"
                  style={{ padding: '6px 16px 0', background: '#fffcf7' }}
                >
                  {sendError}
                </p>
              )}

              <form className="msg-composer" onSubmit={handleSend}>
                <label htmlFor="msg-input" className="sr-only">
                  Write a message
                </label>
                <textarea
                  id="msg-input"
                  rows={1}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      void handleSend()
                    }
                  }}
                  placeholder={
                    activeConv?.status === 'BLOCKED'
                      ? 'Messaging is disabled for this conversation.'
                      : 'Write a message… (Enter to send)'
                  }
                  disabled={activeConv?.status === 'BLOCKED' || sending}
                  maxLength={2000}
                />
                <button
                  type="submit"
                  className="msg-send-btn"
                  disabled={!draft.trim() || sending || activeConv?.status === 'BLOCKED'}
                  aria-label="Send message"
                >
                  <SendIcon size={18} />
                </button>
              </form>
            </>
          )}
        </section>
      </div>

      {reportOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setReportOpen(false)
          }}
        >
          <div ref={reportDialogRef} className="modal-panel" role="dialog" aria-modal="true" tabIndex={-1}>
            <h2 className="modal-title" style={{ marginBottom: '12px' }}>
              Report conversation
            </h2>
            <form onSubmit={handleReportSubmit}>
              <div className="field">
                <label htmlFor="conv-report-reason">Reason</label>
                <textarea
                  id="conv-report-reason"
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="Describe the issue for our moderation team."
                  required
                  minLength={3}
                />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setReportOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-danger">
                  Submit report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
