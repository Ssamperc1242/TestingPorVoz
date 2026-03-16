import { eq } from "drizzle-orm";
import { db, remindersTable, contactsTable, callRecordsTable } from "@workspace/db";
import { getTwilioClient, getTwilioPhone } from "./twilio-gemini";

async function processPendingReminders() {
  const now = new Date();

  const dueReminders = await db
    .select({
      id: remindersTable.id,
      contactId: remindersTable.contactId,
      contactPhone: contactsTable.phone,
      contactName: contactsTable.name,
      message: remindersTable.message,
      title: remindersTable.title,
      scheduledAt: remindersTable.scheduledAt,
    })
    .from(remindersTable)
    .leftJoin(contactsTable, eq(remindersTable.contactId, contactsTable.id))
    .where(eq(remindersTable.status, "pending"));

  const toCall = dueReminders.filter(
    (r) => r.scheduledAt && new Date(r.scheduledAt) <= now
  );

  if (toCall.length > 0) {
    console.log(
      `[Scheduler] ${now.toISOString()} — ${toCall.length} recordatorio(s) por disparar`
    );
  }

  for (const reminder of toCall) {
    if (!reminder.contactPhone) {
      console.warn(
        `[Scheduler] Recordatorio #${reminder.id} sin número de teléfono, marcando como fallido`
      );
      await db
        .update(remindersTable)
        .set({ status: "failed" })
        .where(eq(remindersTable.id, reminder.id));
      continue;
    }

    try {
      const baseUrl = process.env.REPLIT_DOMAINS?.split(",")[0]
        ? `https://${process.env.REPLIT_DOMAINS.split(",")[0]}`
        : `http://localhost:${process.env.PORT ?? 8080}`;

      console.log(
        `[Scheduler] Llamando a ${reminder.contactName} (${reminder.contactPhone}) — "${reminder.title}"`
      );

      const call = await getTwilioClient().calls.create({
        url: `${baseUrl}/api/calls/webhook/voice?reminderId=${reminder.id}&message=${encodeURIComponent(reminder.message ?? "")}`,
        to: reminder.contactPhone,
        from: getTwilioPhone(),
        statusCallback: `${baseUrl}/api/calls/webhook/status`,
        statusCallbackMethod: "POST",
      });

      await db.insert(callRecordsTable).values({
        reminderId: reminder.id,
        contactId: reminder.contactId,
        callSid: call.sid,
        status: "initiated",
      });

      await db
        .update(remindersTable)
        .set({ status: "called" })
        .where(eq(remindersTable.id, reminder.id));

      console.log(`[Scheduler] Llamada iniciada: ${call.sid}`);
    } catch (err: unknown) {
      const error = err as Error;
      console.error(
        `[Scheduler] Error al llamar para recordatorio #${reminder.id}:`,
        error.message
      );

      await db.insert(callRecordsTable).values({
        reminderId: reminder.id,
        contactId: reminder.contactId,
        callSid: null,
        status: "failed",
      });

      await db
        .update(remindersTable)
        .set({ status: "failed" })
        .where(eq(remindersTable.id, reminder.id));
    }
  }
}

export function startScheduler() {
  console.log("[Scheduler] Iniciado — revisando recordatorios cada 30 segundos");
  processPendingReminders();
  setInterval(processPendingReminders, 30_000);
}
