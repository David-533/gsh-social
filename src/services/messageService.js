import { collection, deleteDoc, doc, getDoc, limit, limitToLast, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from "firebase/firestore";
import { db } from "../firebase";
import { ensureEmailVerified } from "./emailVerification";
import { uploadPhoto } from "./cloudinary";
import { conversationSection, messageNotificationCount, outgoingMessagePreview, unreadMessageCount } from "../utils/messagePolicy";

export const subscribeConversations = (uid, callback, onError, { includeLegacyPreviews = false } = {}) => {
  const legacyPreviews = new Map();
  const previewSubscriptions = new Map();
  let conversations = [];

  const publish = () => callback(conversations.map(conversation => ({
    ...conversation,
    lastMessage: conversation.lastMessage || legacyPreviews.get(conversation.id) || conversation.initialText || "",
  })).sort((left, right) =>
    (right.lastMessageAt?.toMillis?.() || right.updatedAt?.toMillis?.() || right.createdAt?.toMillis?.() || 0)
    - (left.lastMessageAt?.toMillis?.() || left.updatedAt?.toMillis?.() || left.createdAt?.toMillis?.() || 0)));

  const stopConversations = onSnapshot(
    query(collection(db, "conversations"), where("participants", "array-contains", uid)),
    snapshot => {
      conversations = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
      const needsLegacyPreview = new Set(conversations.filter(item => !item.lastMessage).map(item => item.id));

      for (const [conversationId, unsubscribe] of previewSubscriptions) {
        if (needsLegacyPreview.has(conversationId)) continue;
        unsubscribe();
        previewSubscriptions.delete(conversationId);
        legacyPreviews.delete(conversationId);
      }

      if (includeLegacyPreviews) {
        conversations.filter(item => !item.lastMessage && !previewSubscriptions.has(item.id)).forEach(conversation => {
          previewSubscriptions.set(conversation.id, onSnapshot(
            query(collection(db, "conversations", conversation.id, "messages"), orderBy("createdAt", "desc"), limit(1)),
            messages => {
              legacyPreviews.set(conversation.id, messages.docs[0]?.data().text || conversation.initialText || "");
              publish();
            },
            onError,
          ));
        });
      }

      publish();
    },
    onError,
  );

  return () => {
    stopConversations();
    previewSubscriptions.forEach(unsubscribe => unsubscribe());
    previewSubscriptions.clear();
  };
};

export const subscribeConversationMessages = (conversationId, callback, onError, count = 100) => onSnapshot(
  query(collection(db, "conversations", conversationId, "messages"), orderBy("createdAt", "asc"), limitToLast(count)),
  snapshot => callback(snapshot.docs.map(message => ({ id: message.id, ...message.data() }))),
  onError,
);

export const subscribeBlockedUsers = (uid, callback, onError) => onSnapshot(
  collection(db, "users", uid, "blocked"),
  snapshot => callback(snapshot.docs.map(item => item.id)),
  onError,
);

export const markConversationRead = (conversationId, uid) => setDoc(
  doc(db, "conversations", conversationId, "reads", uid),
  { lastReadAt: serverTimestamp() },
  { merge: true },
);

export const setActiveMessageConversation = conversationId => {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("message-conversation-active", { detail: conversationId || "" }));
};

export const subscribeMessageNotifications = (uid, callback, onError) => {
  const watchers = new Map();
  let latestConversations = [];
  let activeConversationId = "";

  const publish = () => {
    const notifications = latestConversations.map(conversation => {
      const section = conversationSection(conversation, uid);
      const watcher = watchers.get(conversation.id);
      const unreadCount = section === "conversations" && watcher?.messagesReady && watcher?.readReady
        ? unreadMessageCount(conversation, watcher.messages, watcher.lastReadAt, uid)
        : 0;
      return { id: conversation.id, section, unreadCount };
    });
    const unreadByConversation = Object.fromEntries(notifications.map(item => [item.id, item.unreadCount]));
    callback({ total: messageNotificationCount(notifications, activeConversationId), unreadByConversation });
  };

  const handleActiveConversation = event => {
    activeConversationId = event.detail || "";
    publish();
  };
  if (typeof window !== "undefined") window.addEventListener("message-conversation-active", handleActiveConversation);

  const stopConversations = subscribeConversations(uid, conversations => {
    latestConversations = conversations;
    const activeAccepted = new Set(conversations.filter(item => item.status === "accepted").map(item => item.id));
    for (const [conversationId, watcher] of watchers) {
      if (activeAccepted.has(conversationId)) continue;
      watcher.stopMessages();
      watcher.stopRead();
      watchers.delete(conversationId);
    }

    conversations.forEach(conversation => {
      if (conversation.status !== "accepted" || watchers.has(conversation.id)) return;
      const watcher = { messages: [], lastReadAt: null, messagesReady: false, readReady: false, stopMessages: null, stopRead: null };
      watchers.set(conversation.id, watcher);
      // 20 messages suffisent pour compter les non lus sans télécharger tout l'historique (photos comprises).
      watcher.stopMessages = subscribeConversationMessages(conversation.id, messages => {
        watcher.messages = messages;
        watcher.messagesReady = true;
        publish();
      }, onError, 20);
      watcher.stopRead = onSnapshot(doc(db, "conversations", conversation.id, "reads", uid), snapshot => {
        watcher.lastReadAt = snapshot.data()?.lastReadAt || null;
        watcher.readReady = true;
        publish();
      }, onError);
    });
    publish();
  }, onError);

  return () => {
    stopConversations();
    if (typeof window !== "undefined") window.removeEventListener("message-conversation-active", handleActiveConversation);
    watchers.forEach(watcher => { watcher.stopMessages?.(); watcher.stopRead?.(); });
    watchers.clear();
  };
};

export const getMessageMember = async uid => {
  const snapshot = await getDoc(doc(db, "users", uid));
  if (!snapshot.exists()) throw new Error("member-not-found");
  const { pseudo, photo } = snapshot.data();
  return { id: uid, pseudo, photo };
};

export const sendMessageRequest = async (senderId, recipientId, text) => {
  await ensureEmailVerified();
  const initialText = text.trim();
  if (!initialText || initialText.length > 2000 || senderId === recipientId) throw new Error("invalid-message");
  const [following, followedBy] = await Promise.all([
    getDoc(doc(db, "users", senderId, "following", recipientId)),
    getDoc(doc(db, "users", recipientId, "following", senderId)),
  ]);
  const conversationId = `${senderId}_${recipientId}`;
  await setDoc(doc(db, "conversations", conversationId), {
    senderId,
    recipientId,
    participants: [senderId, recipientId],
    status: following.exists() && followedBy.exists() ? "accepted" : "pending",
    initialText,
    lastMessage: initialText,
    lastMessageAt: serverTimestamp(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return conversationId;
};

export const respondToMessageRequest = async (conversationId, uid, status) => {
  if (!['accepted', 'declined'].includes(status)) throw new Error("invalid-response");
  const batch = writeBatch(db);
  batch.update(doc(db, "conversations", conversationId), { status, updatedAt: serverTimestamp() });
  if (status === "accepted") {
    batch.set(doc(db, "conversations", conversationId, "reads", uid), { lastReadAt: serverTimestamp() }, { merge: true });
  }
  await batch.commit();
};

// La photo est envoyée à Cloudinary et le message garde son lien. Sans Cloudinary, elle est réduite et
// stockée dans le message (les règles Firestore limitent l'image à 450 000 caractères).
export const sendConversationMessage = async (conversationId, uid, text, imageFile = null) => {
  await ensureEmailVerified();
  const message = text.trim();
  if ((!message && !imageFile) || message.length > 2000) throw new Error("invalid-message");
  if (imageFile && !imageFile.type?.startsWith("image/")) throw new Error("invalid-image");
  const image = imageFile ? await uploadPhoto(imageFile, { maxSide: 1600, maxLength: 420000, quality: 0.86 }) : "";
  const batch = writeBatch(db);
  const messageRef = doc(collection(db, "conversations", conversationId, "messages"));
  batch.set(messageRef, {
    senderId: uid,
    text: message,
    ...(image ? { image } : {}),
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, "conversations", conversationId, "reads", uid), {
    lastReadAt: serverTimestamp(),
  }, { merge: true });
  batch.update(doc(db, "conversations", conversationId), {
    lastMessage: outgoingMessagePreview(message, Boolean(image)),
    lastMessageAt: serverTimestamp(),
  });
  await batch.commit();
  return messageRef.id;
};

export const setUserBlocked = (uid, targetUid, blocked) => {
  const blockRef = doc(db, "users", uid, "blocked", targetUid);
  return blocked ? setDoc(blockRef, { uid: targetUid, createdAt: serverTimestamp() }) : deleteDoc(blockRef);
};