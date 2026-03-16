import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const callRecordsTable = pgTable("call_records", {
  id: serial("id").primaryKey(),
  reminderId: integer("reminder_id"),
  contactId: integer("contact_id"),
  callSid: text("call_sid"),
  status: text("status").notNull().default("initiated"),
  duration: integer("duration"),
  transcript: text("transcript"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertCallRecordSchema = createInsertSchema(callRecordsTable).omit({ id: true, createdAt: true });
export type InsertCallRecord = z.infer<typeof insertCallRecordSchema>;
export type CallRecord = typeof callRecordsTable.$inferSelect;
