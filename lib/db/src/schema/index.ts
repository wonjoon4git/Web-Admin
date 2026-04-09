import { pgTable, serial, text, boolean, real, integer, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const shopsTable = pgTable("shops", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  address: text("address").notNull(),
  lat: real("lat"),
  lng: real("lng"),
  phone: text("phone"),
  businessHours: text("business_hours"),
  categories: text("categories").array().notNull().default([]),
  tags: text("tags").array().notNull().default([]),
  isPublic: boolean("is_public").notNull().default(false),
  region: text("region"),
  imageUrl: text("image_url"),
  galleryImages: text("gallery_images").array().notNull().default([]),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const expertsTable = pgTable("experts", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password"),
  phone: text("phone"),
  approvalStatus: text("approval_status").notNull().default("PENDING"),
  adminMemo: text("admin_memo"),
  rejectReason: text("reject_reason"),
  profileImageUrl: text("profile_image_url"),
  specialties: text("specialties").array().notNull().default([]),
  serviceCategories: text("service_categories").array().notNull().default([]),
  shopId: integer("shop_id").references(() => shopsTable.id),
  careerStartYear: integer("career_start_year"),
  bio: text("bio"),
  schedulingInterval: integer("scheduling_interval").notNull().default(60),
  businessHoursJson: jsonb("business_hours_json"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const membershipsTable = pgTable("memberships", {
  id: serial("id").primaryKey(),
  expertId: integer("expert_id").notNull().references(() => expertsTable.id),
  shopId: integer("shop_id").notNull().references(() => shopsTable.id),
  status: text("status").notNull().default("PENDING"),
  rejectReason: text("reject_reason"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const serviceTemplatesTable = pgTable("service_templates", {
  id: serial("id").primaryKey(),
  category: text("category").notNull(),
  title: text("title").notNull(),
  guideText: text("guide_text"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const reservationsTable = pgTable("reservations", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id"),
  customerName: text("customer_name").notNull(),
  expertId: integer("expert_id"),
  expertName: text("expert_name"),
  shopId: integer("shop_id"),
  shopName: text("shop_name"),
  serviceTitle: text("service_title").notNull(),
  serviceItems: jsonb("service_items"),
  totalPrice: integer("total_price"),
  status: text("status").notNull().default("PENDING"),
  repairStep: text("repair_step"),
  scheduledAt: timestamp("scheduled_at"),
  completionDate: timestamp("completion_date"),
  repairContent: text("repair_content"),
  repairImageUrls: jsonb("repair_image_urls").$type<string[]>().default([]),
  adminMemo: text("admin_memo"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const inquiriesTable = pgTable("inquiries", {
  id: serial("id").primaryKey(),
  type: text("type").notNull().default("INQUIRY"),
  status: text("status").notNull().default("OPEN"),
  title: text("title").notNull(),
  content: text("content").notNull(),
  reporterId: integer("reporter_id"),
  reporterName: text("reporter_name"),
  targetType: text("target_type"),
  targetId: integer("target_id"),
  adminMemo: text("admin_memo"),
  adminReply: text("admin_reply"),
  relatedReservationId: integer("related_reservation_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  passwordHash: text("password_hash"),
  loginMethod: text("login_method").notNull().default("이메일"),
  hasPassword: boolean("has_password").notNull().default(false),
  kakaoId: text("kakao_id").unique(),
  naverId: text("naver_id").unique(),
  agreedMarketingSms: boolean("agreed_marketing_sms").notNull().default(false),
  agreedMarketingEmail: boolean("agreed_marketing_email").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const reviewsTable = pgTable("reviews", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => usersTable.id),
  shopId: integer("shop_id").references(() => shopsTable.id),
  expertId: integer("expert_id").references(() => expertsTable.id),
  reservationId: integer("reservation_id"),
  rating: integer("rating").notNull().default(5),
  content: text("content"),
  photos: text("photos").array(),
  paidAmount: integer("paid_amount"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const expertServicesTable = pgTable("expert_services", {
  id: serial("id").primaryKey(),
  expertId: integer("expert_id").notNull().references(() => expertsTable.id),
  category: text("category").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  priceMin: integer("price_min").notNull(),
  priceMax: integer("price_max").notNull(),
  priceType: text("price_type").notNull().default("FIXED"),
  options: jsonb("options"),
  estimatedDuration: text("estimated_duration"),
  imageUrl: text("image_url"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const favoritesTable = pgTable("favorites", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id),
  shopId: integer("shop_id").references(() => shopsTable.id),
  expertId: integer("expert_id").references(() => expertsTable.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertExpertServiceSchema = createInsertSchema(expertServicesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertExpertService = z.infer<typeof insertExpertServiceSchema>;
export type ExpertService = typeof expertServicesTable.$inferSelect;

export const insertFavoriteSchema = createInsertSchema(favoritesTable).omit({ id: true, createdAt: true });
export type InsertFavorite = z.infer<typeof insertFavoriteSchema>;
export type Favorite = typeof favoritesTable.$inferSelect;

export const insertShopSchema = createInsertSchema(shopsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertShop = z.infer<typeof insertShopSchema>;
export type Shop = typeof shopsTable.$inferSelect;

export const insertExpertSchema = createInsertSchema(expertsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertExpert = z.infer<typeof insertExpertSchema>;
export type Expert = typeof expertsTable.$inferSelect;

export const insertMembershipSchema = createInsertSchema(membershipsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertMembership = z.infer<typeof insertMembershipSchema>;
export type Membership = typeof membershipsTable.$inferSelect;

export const insertServiceTemplateSchema = createInsertSchema(serviceTemplatesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertServiceTemplate = z.infer<typeof insertServiceTemplateSchema>;
export type ServiceTemplate = typeof serviceTemplatesTable.$inferSelect;

export const insertReservationSchema = createInsertSchema(reservationsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertReservation = z.infer<typeof insertReservationSchema>;
export type Reservation = typeof reservationsTable.$inferSelect;

export const insertInquirySchema = createInsertSchema(inquiriesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertInquiry = z.infer<typeof insertInquirySchema>;
export type Inquiry = typeof inquiriesTable.$inferSelect;

export const chatRoomsTable = pgTable("chat_rooms", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id),
  expertId: integer("expert_id").notNull().references(() => expertsTable.id),
  expertName: text("expert_name"),
  shopId: integer("shop_id"),
  shopName: text("shop_name"),
  lastMessage: text("last_message"),
  lastMessageAt: timestamp("last_message_at").defaultNow(),
  userUnreadCount: integer("user_unread_count").notNull().default(0),
  expertUnreadCount: integer("expert_unread_count").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertChatRoomSchema = createInsertSchema(chatRoomsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertChatRoom = z.infer<typeof insertChatRoomSchema>;
export type ChatRoom = typeof chatRoomsTable.$inferSelect;

export const messagesTable = pgTable("messages", {
  id: serial("id").primaryKey(),
  roomId: integer("room_id").notNull().references(() => chatRoomsTable.id),
  senderId: integer("sender_id"),
  senderType: text("sender_type").notNull().default("USER"),
  content: text("content").notNull(),
  msgType: text("msg_type").notNull().default("TEXT"),
  metadata: jsonb("metadata"),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertMessageSchema = createInsertSchema(messagesTable).omit({ id: true, createdAt: true });
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type Message = typeof messagesTable.$inferSelect;

export const userAddressesTable = pgTable("user_addresses", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id),
  label: text("label").notNull(),
  address: text("address").notNull(),
  detailAddress: text("detail_address"),
  lat: real("lat"),
  lng: real("lng"),
  isPrimary: boolean("is_primary").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const noticesTable = pgTable("notices", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  isPublished: boolean("is_published").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const expertSchedulesTable = pgTable("expert_schedules", {
  id: serial("id").primaryKey(),
  expertId: integer("expert_id").notNull().references(() => expertsTable.id),
  date: text("date").notNull(),
  isHoliday: boolean("is_holiday").notNull().default(false),
  availableSlots: jsonb("available_slots"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const expertNotificationsTable = pgTable("expert_notifications", {
  id: serial("id").primaryKey(),
  expertId: integer("expert_id").notNull().references(() => expertsTable.id),
  type: text("type").notNull(), // NEW_RESERVATION | RESERVATION_CANCELED | NEW_MESSAGE | NEW_REVIEW
  title: text("title").notNull(),
  body: text("body").notNull(),
  relatedId: integer("related_id"),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const userNotificationsTable = pgTable("user_notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id),
  type: text("type").notNull(), // RESERVATION_CONFIRMED | RESERVATION_CANCELED | REPAIR_STEP_CHANGED | PAYMENT_REQUESTED | REPAIR_COMPLETED
  title: text("title").notNull(),
  body: text("body").notNull(),
  relatedId: integer("related_id"),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const priceOffersTable = pgTable("price_offers", {
  id: serial("id").primaryKey(),
  chatRoomId: integer("chat_room_id").notNull().references(() => chatRoomsTable.id),
  expertId: integer("expert_id").notNull().references(() => expertsTable.id),
  userId: integer("user_id").notNull().references(() => usersTable.id),
  serviceId: integer("service_id"),
  status: text("status").notNull().default("PENDING"),
  expertAmount: integer("expert_amount").notNull(),
  userAmount: integer("user_amount"),
  currentRound: integer("current_round").notNull().default(1),
  maxRounds: integer("max_rounds").notNull().default(3),
  proposedBy: text("proposed_by").notNull().default("EXPERT"),
  description: text("description"),
  messageId: integer("message_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const reviewDisputesTable = pgTable("review_disputes", {
  id: serial("id").primaryKey(),
  reviewId: integer("review_id").notNull().references(() => reviewsTable.id),
  expertId: integer("expert_id").notNull().references(() => expertsTable.id),
  title: text("title").notNull(),
  content: text("content").notNull(),
  photos: text("photos").array().notNull().default([]),
  status: text("status").notNull().default("PENDING"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const paymentRequestsTable = pgTable("payment_requests", {
  id: serial("id").primaryKey(),
  reservationId: integer("reservation_id").notNull().unique().references(() => reservationsTable.id, { onDelete: "cascade" }),
  basePrice: integer("base_price").notNull(),
  extraAmount: integer("extra_amount"),
  extraReason: text("extra_reason"),
  totalAmount: integer("total_amount").notNull(),
  status: text("status").notNull().default("PENDING"),
  tossOrderId: text("toss_order_id").unique(),
  tossPaymentKey: text("toss_payment_key"),
  requestedAt: timestamp("requested_at").defaultNow().notNull(),
  paidAt: timestamp("paid_at"),
  settlementRequestedAt: timestamp("settlement_requested_at"),
  releasedAt: timestamp("released_at"),
  cancelledAt: timestamp("cancelled_at"),
});
export type PaymentRequest = typeof paymentRequestsTable.$inferSelect;

export const shopApplicationsTable = pgTable("shop_applications", {
  id: serial("id").primaryKey(),
  shopName: text("shop_name").notNull(),
  ownerName: text("owner_name").notNull(),
  phone: text("phone").notNull(),
  businessPhone: text("business_phone"),
  email: text("email").notNull(),
  address: text("address").notNull(),
  businessType: text("business_type"),
  message: text("message"),
  status: text("status").notNull().default("PENDING"),
  adminMemo: text("admin_memo"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertShopApplicationSchema = createInsertSchema(shopApplicationsTable).omit({ id: true, status: true, adminMemo: true, createdAt: true, updatedAt: true });
export type InsertShopApplication = z.infer<typeof insertShopApplicationSchema>;
export type ShopApplication = typeof shopApplicationsTable.$inferSelect;

export const notifySignupsTable = pgTable("notify_signups", {
  id: serial("id").primaryKey(),
  email: text("email").notNull(),
  appType: text("app_type").notNull().default("customer"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
export type NotifySignup = typeof notifySignupsTable.$inferSelect;

export const careerVerificationRequestsTable = pgTable("career_verification_requests", {
  id: serial("id").primaryKey(),
  expertId: integer("expert_id").notNull().references(() => expertsTable.id),
  businessLicenseImageUrl: text("business_license_image_url").notNull(),
  status: text("status").notNull().default("pending"),
  reviewedCareerStartYear: integer("reviewed_career_start_year"),
  rejectionReason: text("rejection_reason"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
export type CareerVerificationRequest = typeof careerVerificationRequestsTable.$inferSelect;
