import { db } from "@workspace/db";
import { expertNotificationsTable, userNotificationsTable } from "@workspace/db/schema";
import { pushToExpert, pushSseToUser } from "./wsManager.js";

export type NotificationType =
  | "NEW_RESERVATION"
  | "RESERVATION_CANCELED"
  | "NEW_MESSAGE"
  | "NEW_REVIEW"
  | "PAYMENT_COMPLETED";

export type UserNotificationType =
  | "RESERVATION_CONFIRMED"
  | "RESERVATION_CANCELED"
  | "REPAIR_STEP_CHANGED"
  | "PAYMENT_REQUESTED"
  | "REPAIR_COMPLETED";

interface CreateNotificationParams {
  expertId: number;
  type: NotificationType;
  title: string;
  body: string;
  relatedId?: number;
}

interface CreateUserNotificationParams {
  userId: number;
  type: UserNotificationType;
  title: string;
  body: string;
  relatedId?: number;
}

export async function createNotification(params: CreateNotificationParams) {
  const { expertId, type, title, body, relatedId } = params;

  const [notification] = await db
    .insert(expertNotificationsTable)
    .values({ expertId, type, title, body, relatedId: relatedId ?? null })
    .returning();

  pushToExpert(expertId, {
    type: "NOTIFICATION",
    data: {
      id: notification.id,
      type: notification.type,
      title: notification.title,
      body: notification.body,
      relatedId: notification.relatedId,
      isRead: false,
      createdAt: notification.createdAt.toISOString(),
    },
  });

  return notification;
}

export async function createUserNotification(params: CreateUserNotificationParams) {
  const { userId, type, title, body, relatedId } = params;

  const [notification] = await db
    .insert(userNotificationsTable)
    .values({ userId, type, title, body, relatedId: relatedId ?? null })
    .returning();

  pushSseToUser(userId, {
    type: "NOTIFICATION",
    data: {
      id: notification.id,
      type: notification.type,
      title: notification.title,
      body: notification.body,
      relatedId: notification.relatedId,
      isRead: false,
      createdAt: notification.createdAt.toISOString(),
    },
  });

  return notification;
}
