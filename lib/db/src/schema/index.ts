import { pgTable, serial, text, varchar, decimal, integer, jsonb, timestamp, uuid, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  password_hash: text("password_hash").notNull(),
  subscription_tier: text("subscription_tier").notNull().default("free"),
  subscription_start: timestamp("subscription_start", { withTimezone: true }),
  subscription_end: timestamp("subscription_end", { withTimezone: true }),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const clientsTable = pgTable("clients", {
  id: uuid("id").defaultRandom().primaryKey(),
  user_id: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  address: text("address"),
  phone: text("phone"),
  hourly_rate: decimal("hourly_rate", { precision: 10, scale: 2 }).notNull().default("0"),
  travel_rate: decimal("travel_rate", { precision: 10, scale: 2 }).notNull().default("0"),
  latitude: decimal("latitude", { precision: 10, scale: 7 }),
  longitude: decimal("longitude", { precision: 10, scale: 7 }),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updated_at: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("idx_clients_user_id").on(table.user_id),
  index("idx_clients_name").on(table.name),
]);

export const servicesTable = pgTable("services", {
  id: uuid("id").defaultRandom().primaryKey(),
  user_id: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  default_rate: decimal("default_rate", { precision: 10, scale: 2 }).notNull().default("0"),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("idx_services_user_id").on(table.user_id),
]);

export const timeEntriesTable = pgTable("time_entries", {
  id: uuid("id").defaultRandom().primaryKey(),
  user_id: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  client_id: uuid("client_id").notNull().references(() => clientsTable.id, { onDelete: "cascade" }),
  service_id: uuid("service_id").references(() => servicesTable.id, { onDelete: "set null" }),
  start_time: timestamp("start_time", { withTimezone: true }).notNull(),
  end_time: timestamp("end_time", { withTimezone: true }),
  duration_minutes: integer("duration_minutes").notNull().default(0),
  billable_minutes: integer("billable_minutes").notNull().default(0),
  total_amount: decimal("total_amount", { precision: 10, scale: 2 }).notNull().default("0"),
  notes: text("notes"),
  pauses: jsonb("pauses").notNull().default([]),
  travel_time_minutes: integer("travel_time_minutes").notNull().default(0),
  expenses: decimal("expenses", { precision: 10, scale: 2 }).notNull().default("0"),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updated_at: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("idx_time_entries_user_id").on(table.user_id),
  index("idx_time_entries_client_id").on(table.client_id),
  index("idx_time_entries_service_id").on(table.service_id),
  index("idx_time_entries_start_time").on(table.start_time),
]);

export const predefinedNotesTable = pgTable("predefined_notes", {
  id: uuid("id").defaultRandom().primaryKey(),
  user_id: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  text: text("text").notNull(),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("idx_predefined_notes_user_id").on(table.user_id),
]);

export const invoicesTable = pgTable("invoices", {
  id: uuid("id").defaultRandom().primaryKey(),
  user_id: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  client_id: uuid("client_id").notNull().references(() => clientsTable.id, { onDelete: "cascade" }),
  invoice_number: text("invoice_number").notNull(),
  date: timestamp("date", { withTimezone: true }).notNull(),
  due_date: timestamp("due_date", { withTimezone: true }),
  subtotal: decimal("subtotal", { precision: 10, scale: 2 }).notNull().default("0"),
  tax_rate: decimal("tax_rate", { precision: 5, scale: 2 }).notNull().default("0"),
  tax_amount: decimal("tax_amount", { precision: 10, scale: 2 }).notNull().default("0"),
  discount: decimal("discount", { precision: 10, scale: 2 }).notNull().default("0"),
  total: decimal("total", { precision: 10, scale: 2 }).notNull().default("0"),
  notes: text("notes"),
  status: text("status").notNull().default("draft"),
  line_items: jsonb("line_items").notNull().default([]),
  sent_at: timestamp("sent_at", { withTimezone: true }),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updated_at: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("idx_invoices_user_id").on(table.user_id),
  index("idx_invoices_client_id").on(table.client_id),
]);

export type User = typeof usersTable.$inferSelect;
export type Client = typeof clientsTable.$inferSelect;
export type Service = typeof servicesTable.$inferSelect;
export type TimeEntry = typeof timeEntriesTable.$inferSelect;
export type PredefinedNote = typeof predefinedNotesTable.$inferSelect;
export type Invoice = typeof invoicesTable.$inferSelect;
