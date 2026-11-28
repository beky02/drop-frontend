// The inbox is the sample's notices (fixtures.ts), changed in place by the read marks (`readAt`).
import type { MockDb } from "../../store";

export const createStore = () => ({});

export const createCounters = () => ({});

/** The bell's count (`Me.unreadNotifications`, the list's `unreadCount`): the notices not read yet. */
export const unreadCount = (db: Pick<MockDb, "notifications">) =>
  db.notifications.filter((notice) => notice.readAt === null).length;
