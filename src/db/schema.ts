import { relations, sql } from "drizzle-orm";
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  publicKey: jsonb("public_key"),
  encryptedPrivateKey: jsonb("encrypted_private_key"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable("sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  sessionHash: text("session_hash").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  sessionHashIdx: uniqueIndex("sessions_session_hash_idx").on(table.sessionHash),
}));

export const calendars = pgTable("calendars", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerUserId: uuid("owner_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  nameCiphertext: text("name_ciphertext"),
  nameIv: text("name_iv"),
  algorithmVersion: text("algorithm_version").notNull(),
  keyVersion: integer("key_version").notNull().default(1),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const calendarMembers = pgTable(
  "calendar_members",
  {
    calendarId: uuid("calendar_id")
      .notNull()
      .references(() => calendars.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    wrappedCalendarKey: text("wrapped_calendar_key"),
    keyVersion: integer("key_version").notNull().default(1),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.calendarId, table.userId] }),
  })
);

export const calendarInvites = pgTable("calendar_invites", {
  id: uuid("id").primaryKey().defaultRandom(),
  calendarId: uuid("calendar_id")
    .notNull()
    .references(() => calendars.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  role: text("role").notNull(),
  encryptedCalendarKeyForInvite: text("encrypted_calendar_key_for_invite"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdBy: uuid("created_by")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const events = pgTable("events", {
  id: uuid("id").primaryKey(),
  calendarId: uuid("calendar_id")
    .notNull()
    .references(() => calendars.id, { onDelete: "cascade" }),
  ciphertext: text("ciphertext").notNull(),
  iv: text("iv").notNull(),
  algorithmVersion: text("algorithm_version").notNull(),
  aadVersion: integer("aad_version").notNull(),
  keyVersion: integer("key_version").notNull(),
  startAt: timestamp("start_at", { withTimezone: true }).notNull(),
  endAt: timestamp("end_at", { withTimezone: true }).notNull(),
  timezone: text("timezone").notNull(),
  allDay: boolean("all_day").notNull().default(false),
  version: integer("version").notNull(),
  updatedBy: uuid("updated_by")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
}, (table) => ({
  updatedIdx: uniqueIndex("events_calendar_id_id_idx").on(table.calendarId, table.id),
}));

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  calendars: many(calendarMembers),
}));

export const calendarsRelations = relations(calendars, ({ one, many }) => ({
  owner: one(users, {
    fields: [calendars.ownerUserId],
    references: [users.id],
  }),
  members: many(calendarMembers),
  invites: many(calendarInvites),
  events: many(events),
}));

export const calendarMembersRelations = relations(calendarMembers, ({ one }) => ({
  calendar: one(calendars, {
    fields: [calendarMembers.calendarId],
    references: [calendars.id],
  }),
  user: one(users, {
    fields: [calendarMembers.userId],
    references: [users.id],
  }),
}));

export const eventsRelations = relations(events, ({ one }) => ({
  calendar: one(calendars, {
    fields: [events.calendarId],
    references: [calendars.id],
  }),
  updatedByUser: one(users, {
    fields: [events.updatedBy],
    references: [users.id],
  }),
}));

export const nowSql = sql`now()`;
