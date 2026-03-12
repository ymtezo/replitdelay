import { pgTable, text, serial, timestamp, real, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const delayInfoTable = pgTable("delay_info", {
  id: serial("id").primaryKey(),
  lineName: text("line_name").notNull(),
  lineNameKana: text("line_name_kana"),
  companyName: text("company_name").notNull(),
  stationName: text("station_name"),
  cause: text("cause"),
  delayMinutes: integer("delay_minutes"),
  status: text("status").notNull().default("delay"),
  description: text("description"),
  lat: real("lat"),
  lng: real("lng"),
  source: text("source").notNull().default("jrhokkaido"),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertDelayInfoSchema = createInsertSchema(delayInfoTable).omit({ id: true });
export type InsertDelayInfo = z.infer<typeof insertDelayInfoSchema>;
export type DelayInfo = typeof delayInfoTable.$inferSelect;
