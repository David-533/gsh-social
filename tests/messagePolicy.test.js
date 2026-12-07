import test from "node:test";
import assert from "node:assert/strict";
import { canRespondToRequest, canSendInConversation, conversationPreview, conversationSection, messageNotificationCount, outgoingMessagePreview, unreadMessageCount } from "../src/utils/messagePolicy.js";

const pending = { senderId: "alice", recipientId: "bob", participants: ["alice", "bob"], status: "pending" };

test("only the recipient can accept or refuse a pending request", () => {
  assert.equal(canRespondToRequest(pending, "bob"), true);
  assert.equal(canRespondToRequest(pending, "alice"), false);
  assert.equal(canRespondToRequest(pending, "other"), false);
});

test("a pending request cannot receive additional messages", () => {
  assert.equal(canSendInConversation(pending, "alice"), false);
  assert.equal(canSendInConversation(pending, "bob"), false);
});

test("accepted conversations permit participants, not strangers", () => {
  const accepted = { ...pending, status: "accepted" };
  assert.equal(canSendInConversation(accepted, "alice"), true);
  assert.equal(canSendInConversation(accepted, "bob"), true);
  assert.equal(canSendInConversation(accepted, "other"), false);
  assert.equal(canSendInConversation({ ...pending, status: "declined" }, "alice"), false);
});

test("requests are separated from sent requests and accepted conversations", () => {
  assert.equal(conversationSection(pending, "bob"), "requests");
  assert.equal(conversationSection(pending, "alice"), "sent");
  assert.equal(conversationSection({ ...pending, status: "declined" }, "alice"), "sent");
  assert.equal(conversationSection({ ...pending, status: "accepted" }, "bob"), "conversations");
});

test("notifications count incoming initial messages and replies after the read marker", () => {
  const accepted = { ...pending, status: "accepted", createdAt: new Date(1000) };
  const replies = [
    { senderId: "alice", createdAt: new Date(2000) },
    { senderId: "bob", createdAt: new Date(2500) },
    { senderId: "alice", createdAt: new Date(3000) },
  ];
  assert.equal(unreadMessageCount(accepted, replies, new Date(1500), "bob"), 2);
  assert.equal(unreadMessageCount(accepted, replies, new Date(3500), "bob"), 0);
  assert.equal(unreadMessageCount({ ...accepted, status: "pending" }, replies, null, "bob"), 0);
  assert.equal(unreadMessageCount(accepted, [{ senderId: "bob", createdAt: new Date(4000) }], new Date(3500), "bob"), 0);
});

test("navbar notifications combine incoming requests and unread replies", () => {
  assert.equal(messageNotificationCount([
    { section: "requests" },
    { section: "conversations", unreadCount: 2 },
    { section: "sent", unreadCount: 0 },
  ]), 3);
});

test("an open chat does not flash, while other unread chats and requests stay notified", () => {
  const notifications = [
    { id: "open", section: "conversations", unreadCount: 1 },
    { id: "other", section: "conversations", unreadCount: 2 },
    { id: "request", section: "requests", unreadCount: 0 },
  ];
  assert.equal(messageNotificationCount(notifications, "open"), 3);
  assert.equal(messageNotificationCount(notifications), 4);
});

test("conversation preview follows the latest message and supports older records", () => {
  assert.equal(conversationPreview({ initialText: "Premier message", lastMessage: "Dernière réponse" }), "Dernière réponse");
  assert.equal(conversationPreview({ initialText: "Premier message" }), "Premier message");
});
test("a photo without text shows a photo preview, a photo with text keeps the text", () => {
  assert.equal(outgoingMessagePreview("  ", true), "📷 Photo");
  assert.equal(outgoingMessagePreview("Regarde", true), "Regarde");
  assert.equal(outgoingMessagePreview("Salut", false), "Salut");
  assert.equal(outgoingMessagePreview("", false), "");
});
