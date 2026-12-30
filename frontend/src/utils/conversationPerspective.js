/**
 * Canonical ID normalizer — safely handles raw MongoDB ObjectIds,
 * strings, and populated documents ({ _id } or { id }).
 */
export function normalizeId(val) {
  if (!val) return ''
  if (typeof val === 'object') return String(val._id || val.id || '')
  return String(val)
}

function formatParticipant(participant, fallbackLabel) {
  if (!participant || typeof participant !== 'object') {
    return {
      id: normalizeId(participant),
      name: fallbackLabel,
      avatar: null,
    }
  }
  return {
    id: normalizeId(participant),
    name: participant.name || fallbackLabel,
    avatar: participant.avatar || null,
  }
}

/**
 * Derives the current user's perspective for a single conversation strictly from
 * normalized database IDs — never from display names, emails, or assumed roles.
 *
 * Returns null if the current user is not a legitimate participant or if
 * the conversation is malformed (buyer === seller).
 */
export function getConversationPerspective(conversation, currentUserId) {
  if (!conversation) return null
  const uid = normalizeId(currentUserId)
  if (!uid) return null

  const buyerId = normalizeId(conversation.buyer)
  const sellerId = normalizeId(conversation.seller)

  // Reject malformed self-conversations
  if (buyerId && sellerId && buyerId === sellerId) {
    return null
  }

  const isBuyer = Boolean(buyerId && buyerId === uid)
  const isSeller = Boolean(sellerId && sellerId === uid)

  if (!isBuyer && !isSeller) {
    return null
  }

  const rawOther = isBuyer ? conversation.seller : conversation.buyer
  const otherParticipant = formatParticipant(
    rawOther || conversation.otherParticipant,
    isBuyer ? 'Pet owner' : 'Interested member',
  )

  return {
    isBuyer,
    isSeller,
    myRole: isBuyer ? 'buyer' : 'seller',
    otherParticipantRole: isBuyer ? 'seller' : 'buyer',
    otherParticipant,
    pet: conversation.listing || null,
  }
}
