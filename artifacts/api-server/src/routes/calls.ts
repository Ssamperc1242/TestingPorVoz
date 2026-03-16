import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, callRecordsTable, contactsTable } from "@workspace/db";
import { ListCallsResponse } from "@workspace/api-zod";
import { generateAIResponse, buildTwiML, buildEndTwiML } from "../lib/twilio-gemini";

const router: IRouter = Router();

const conversationStore = new Map<string, { history: string; message: string }>();

router.get("/calls", async (_req, res): Promise<void> => {
  const calls = await db
    .select({
      id: callRecordsTable.id,
      reminderId: callRecordsTable.reminderId,
      contactId: callRecordsTable.contactId,
      contactName: contactsTable.name,
      callSid: callRecordsTable.callSid,
      status: callRecordsTable.status,
      duration: callRecordsTable.duration,
      transcript: callRecordsTable.transcript,
      createdAt: callRecordsTable.createdAt,
    })
    .from(callRecordsTable)
    .leftJoin(contactsTable, eq(callRecordsTable.contactId, contactsTable.id))
    .orderBy(desc(callRecordsTable.createdAt));
  res.json(ListCallsResponse.parse(calls));
});

router.post("/calls/webhook/voice", async (req, res): Promise<void> => {
  const callSid = (req.body?.CallSid as string) ?? "";
  const message = (req.query?.message as string) ?? "Tienes un recordatorio importante.";
  const reminderId = req.query?.reminderId as string;

  conversationStore.set(callSid, { history: "", message: decodeURIComponent(message) });

  const gatherAction = `/api/calls/webhook/gather?reminderId=${reminderId ?? ""}`;

  try {
    const aiGreeting = await generateAIResponse("", decodeURIComponent(message), "");
    conversationStore.set(callSid, {
      history: `Asistente: ${aiGreeting}`,
      message: decodeURIComponent(message),
    });

    res.set("Content-Type", "text/xml");
    res.send(buildTwiML(aiGreeting, gatherAction));
  } catch {
    res.set("Content-Type", "text/xml");
    res.send(buildTwiML(decodeURIComponent(message), gatherAction));
  }
});

router.post("/calls/webhook/gather", async (req, res): Promise<void> => {
  const callSid = (req.body?.CallSid as string) ?? "";
  const speechResult = (req.body?.SpeechResult as string) ?? "";
  const confidence = parseFloat((req.body?.Confidence as string) ?? "0");

  const session = conversationStore.get(callSid) ?? { history: "", message: "Tienes un recordatorio." };
  const reminderId = req.query?.reminderId as string;
  const gatherAction = `/api/calls/webhook/gather?reminderId=${reminderId ?? ""}`;

  if (!speechResult || confidence < 0.3) {
    res.set("Content-Type", "text/xml");
    res.send(buildEndTwiML("No pude escucharle correctamente. Gracias por su tiempo. ¡Hasta luego!"));
    return;
  }

  const updatedHistory = session.history
    ? `${session.history}\nUsuario: ${speechResult}`
    : `Usuario: ${speechResult}`;

  const endPhrases = ["adiós", "adios", "hasta luego", "gracias", "entendí", "entendi", "ok", "de acuerdo", "listo", "bye"];
  const isEnding = endPhrases.some((p) => speechResult.toLowerCase().includes(p));

  try {
    const aiResponse = await generateAIResponse(speechResult, session.message, session.history);

    const newHistory = `${updatedHistory}\nAsistente: ${aiResponse}`;
    conversationStore.set(callSid, { ...session, history: newHistory });

    if (callSid && reminderId) {
      await db
        .update(callRecordsTable)
        .set({ transcript: newHistory })
        .where(eq(callRecordsTable.callSid, callSid));
    }

    if (isEnding || aiResponse.toLowerCase().includes("hasta luego") || aiResponse.toLowerCase().includes("adiós")) {
      conversationStore.delete(callSid);
      res.set("Content-Type", "text/xml");
      res.send(buildEndTwiML(aiResponse));
      return;
    }

    res.set("Content-Type", "text/xml");
    res.send(buildTwiML(aiResponse, gatherAction));
  } catch {
    res.set("Content-Type", "text/xml");
    res.send(buildEndTwiML("Lo siento, tuve un problema técnico. Gracias por su tiempo. ¡Hasta luego!"));
  }
});

router.post("/calls/webhook/status", async (req, res): Promise<void> => {
  const callSid = req.body?.CallSid as string;
  const callStatus = req.body?.CallStatus as string;
  const callDuration = parseInt(req.body?.CallDuration ?? "0", 10);

  if (callSid) {
    await db
      .update(callRecordsTable)
      .set({
        status: callStatus ?? "completed",
        duration: isNaN(callDuration) ? null : callDuration,
      })
      .where(eq(callRecordsTable.callSid, callSid));

    conversationStore.delete(callSid);
  }

  res.sendStatus(200);
});

export default router;
