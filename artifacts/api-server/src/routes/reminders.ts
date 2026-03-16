import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, remindersTable, contactsTable, callRecordsTable } from "@workspace/db";
import {
  CreateReminderBody,
  UpdateReminderBody,
  GetReminderParams,
  UpdateReminderParams,
  DeleteReminderParams,
  TriggerCallParams,
  GetReminderResponse,
  UpdateReminderResponse,
  ListRemindersResponse,
  TriggerCallResponse,
} from "@workspace/api-zod";
import { getTwilioClient, getTwilioPhone } from "../lib/twilio-gemini";

const router: IRouter = Router();

router.get("/reminders", async (_req, res): Promise<void> => {
  const reminders = await db
    .select({
      id: remindersTable.id,
      contactId: remindersTable.contactId,
      contactName: contactsTable.name,
      contactPhone: contactsTable.phone,
      title: remindersTable.title,
      message: remindersTable.message,
      scheduledAt: remindersTable.scheduledAt,
      status: remindersTable.status,
      createdAt: remindersTable.createdAt,
    })
    .from(remindersTable)
    .leftJoin(contactsTable, eq(remindersTable.contactId, contactsTable.id))
    .orderBy(remindersTable.scheduledAt);
  res.json(ListRemindersResponse.parse(reminders));
});

router.post("/reminders", async (req, res): Promise<void> => {
  const body = { ...req.body };
  if (body.scheduledAt && typeof body.scheduledAt === "string") {
    body.scheduledAt = new Date(body.scheduledAt);
  }
  const parsed = CreateReminderBody.safeParse(body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [reminder] = await db.insert(remindersTable).values(parsed.data).returning();
  const [contact] = await db.select().from(contactsTable).where(eq(contactsTable.id, reminder.contactId));
  res.status(201).json(
    GetReminderResponse.parse({
      ...reminder,
      contactName: contact?.name ?? null,
      contactPhone: contact?.phone ?? null,
    })
  );
});

router.get("/reminders/:id", async (req, res): Promise<void> => {
  const params = GetReminderParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [row] = await db
    .select({
      id: remindersTable.id,
      contactId: remindersTable.contactId,
      contactName: contactsTable.name,
      contactPhone: contactsTable.phone,
      title: remindersTable.title,
      message: remindersTable.message,
      scheduledAt: remindersTable.scheduledAt,
      status: remindersTable.status,
      createdAt: remindersTable.createdAt,
    })
    .from(remindersTable)
    .leftJoin(contactsTable, eq(remindersTable.contactId, contactsTable.id))
    .where(eq(remindersTable.id, params.data.id));
  if (!row) {
    res.status(404).json({ error: "Reminder not found" });
    return;
  }
  res.json(GetReminderResponse.parse(row));
});

router.patch("/reminders/:id", async (req, res): Promise<void> => {
  const params = UpdateReminderParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const patchBody = { ...req.body };
  if (patchBody.scheduledAt && typeof patchBody.scheduledAt === "string") {
    patchBody.scheduledAt = new Date(patchBody.scheduledAt);
  }
  const parsed = UpdateReminderBody.safeParse(patchBody);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [reminder] = await db
    .update(remindersTable)
    .set(parsed.data)
    .where(eq(remindersTable.id, params.data.id))
    .returning();
  if (!reminder) {
    res.status(404).json({ error: "Reminder not found" });
    return;
  }
  const [contact] = await db.select().from(contactsTable).where(eq(contactsTable.id, reminder.contactId));
  res.json(
    UpdateReminderResponse.parse({
      ...reminder,
      contactName: contact?.name ?? null,
      contactPhone: contact?.phone ?? null,
    })
  );
});

router.delete("/reminders/:id", async (req, res): Promise<void> => {
  const params = DeleteReminderParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [reminder] = await db.delete(remindersTable).where(eq(remindersTable.id, params.data.id)).returning();
  if (!reminder) {
    res.status(404).json({ error: "Reminder not found" });
    return;
  }
  res.sendStatus(204);
});

router.post("/reminders/:id/call", async (req, res): Promise<void> => {
  const params = TriggerCallParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [row] = await db
    .select({
      id: remindersTable.id,
      contactId: remindersTable.contactId,
      contactName: contactsTable.name,
      contactPhone: contactsTable.phone,
      title: remindersTable.title,
      message: remindersTable.message,
      status: remindersTable.status,
      scheduledAt: remindersTable.scheduledAt,
      createdAt: remindersTable.createdAt,
    })
    .from(remindersTable)
    .leftJoin(contactsTable, eq(remindersTable.contactId, contactsTable.id))
    .where(eq(remindersTable.id, params.data.id));

  if (!row) {
    res.status(404).json({ error: "Reminder not found" });
    return;
  }

  if (!row.contactPhone) {
    res.status(400).json({ error: "Contact has no phone number" });
    return;
  }

  try {
    const baseUrl = process.env.REPLIT_DOMAINS?.split(",")[0]
      ? `https://${process.env.REPLIT_DOMAINS.split(",")[0]}`
      : `http://localhost:${process.env.PORT ?? 8080}`;

    const call = await getTwilioClient().calls.create({
      url: `${baseUrl}/api/calls/webhook/voice?reminderId=${row.id}&message=${encodeURIComponent(row.message)}`,
      to: row.contactPhone,
      from: getTwilioPhone(),
      statusCallback: `${baseUrl}/api/calls/webhook/status`,
      statusCallbackMethod: "POST",
    });

    await db.insert(callRecordsTable).values({
      reminderId: row.id,
      contactId: row.contactId,
      callSid: call.sid,
      status: "initiated",
    });

    await db
      .update(remindersTable)
      .set({ status: "called" })
      .where(eq(remindersTable.id, params.data.id));

    res.json(TriggerCallResponse.parse({ success: true, callSid: call.sid, message: "Call initiated successfully" }));
  } catch (err: unknown) {
    const error = err as Error;
    await db.insert(callRecordsTable).values({
      reminderId: row.id,
      contactId: row.contactId,
      callSid: null,
      status: "failed",
    });
    await db
      .update(remindersTable)
      .set({ status: "failed" })
      .where(eq(remindersTable.id, params.data.id));

    res.status(500).json(TriggerCallResponse.parse({ success: false, callSid: null, message: error.message ?? "Call failed" }));
  }
});

export default router;
