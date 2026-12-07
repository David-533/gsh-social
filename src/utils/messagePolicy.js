export const canRespondToRequest = (conversation, uid) =>
  conversation?.status === "pending" && conversation.recipientId === uid;

export const canSendInConversation = (conversation, uid) =>
  conversation?.status === "accepted" && conversation.participants?.includes(uid);

export const conversationSection = (conversation, uid) => {
  if (conversation.status === "pending" && conversation.recipientId === uid) return "requests";
  if (conversation.status === "pending" && conversation.senderId === uid) return "sent";
  if (conversation.status === "declined" && conversation.senderId === uid) return "sent";
  if (conversation.status === "accepted") return "conversations";
  return "closed";
};

const timestampMillis = value => value?.toMillis?.() ?? (value instanceof Date ? value.getTime() : 0);

export const unreadMessageCount = (conversation, messages, lastReadAt, uid) => {
  if (!conversation || conversation.status !== "accepted" || !conversation.participants?.includes(uid)) return 0;
  const lastReadMillis = timestampMillis(lastReadAt);
  const initialMessageIsUnread = conversation.senderId !== uid
    && timestampMillis(conversation.createdAt) > lastReadMillis;
  const unreadReplies = messages.filter(message => message.senderId !== uid
    && timestampMillis(message.createdAt) > lastReadMillis).length;
  return Number(initialMessageIsUnread) + unreadReplies;
};

export const messageNotificationCount = (conversations, activeConversationId = "") => conversations.reduce((total, conversation) => {
  if (conversation.id === activeConversationId && conversation.section === "conversations") return total;
  if (conversation.section === "requests") return total + 1;
  return total + (conversation.unreadCount || 0);
}, 0);

// Aperçu dans la liste des conversations : le texte, ou « Photo » si le message n'en a pas.
export const outgoingMessagePreview = (text, hasImage) => text.trim() || (hasImage ? "📷 Photo" : "");

export const conversationPreview = conversation => conversation?.lastMessage || conversation?.initialText || "";