import { db } from "@workspace/db";
import { expertNotificationsTable } from "@workspace/db/schema";
import { pushToExpert } from "./wsManager.js";

export type NotificationType =
  | "NEW_RESERVATION"
  | "RESERVATION_CANCELED"
  | "NEW_MESSAGE"
  | "NEW_REVIEW";

interface CreateNotificationParams {
  expertId: number;
  type: NotificationType;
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
