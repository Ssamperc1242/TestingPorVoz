import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, callRecordsTable, contactsTable } from "@workspace/db";
import { ListCallsResponse } from "@workspace/api-zod";
import { generateAIResponse, buildTwiML, buildEndTwiML } from "../lib/twilio-gemini";

const router: IRouter = Router();

const conversationStore = new Map<string, { history: string; message: string }>();

function getBaseUrl(): string {
  // Para correr localmente: define BASE_URL en tu .env (ej: https://xxxx.ngrok.io)
  if (process.env.BASE_URL) return process.env.BASE_URL.replace(/\/$/, "");
  const domain = process.env.REPLIT_DOMAINS?.split(",")[0];
  return domain ? `https://${domain}` : `http://localhost:${process.env.PORT ?? 8080}`;
}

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
  const rawMessage = (req.query?.message as string) ?? "";
  const reminderId = (req.query?.reminderId as string) ?? "";
  const reminderMessage = rawMessage ? decodeURIComponent(rawMessage) : "Tienes un recordatorio importante.";

  const baseUrl = getBaseUrl();
  const gatherAction = `${baseUrl}/api/calls/webhook/gather?reminderId=${reminderId}`;

  conversationStore.set(callSid, { history: "", message: reminderMessage });

  try {
    const aiGreeting = await generateAIResponse("", reminderMessage, "");
    conversationStore.set(callSid, {
      history: `Asistente: ${aiGreeting}`,
      message: reminderMessage,
    });
    res.set("Content-Type", "text/xml");
    res.send(buildTwiML(aiGreeting, gatherAction));
  } catch (err) {
    console.error("[Voice webhook] Error generando saludo con Gemini:", err);
    const fallback = "Hola, le llama el agente de Porvoz con un recordatorio importante. ¿Me puede escuchar?";
    conversationStore.set(callSid, { history: `Asistente: ${fallback}`, message: reminderMessage });
    res.set("Content-Type", "text/xml");
    res.send(buildTwiML(fallback, gatherAction));
  }
});

router.post("/calls/webhook/gather", async (req, res): Promise<void> => {
  const callSid = (req.body?.CallSid as string) ?? "";
  const speechResult = (req.body?.SpeechResult as string) ?? "";
  const confidence = parseFloat((req.body?.Confidence as string) ?? "0");
  const reminderId = (req.query?.reminderId as string) ?? "";

  const baseUrl = getBaseUrl();
  const gatherAction = `${baseUrl}/api/calls/webhook/gather?reminderId=${reminderId}`;

  const session = conversationStore.get(callSid) ?? { history: "", message: "Tienes un recordatorio." };

  if (!speechResult || confidence < 0.2) {
    res.set("Content-Type", "text/xml");
    res.send(buildTwiML("Disculpe, no le escuché bien. ¿Puede repetir?", gatherAction));
    return;
  }

  const updatedHistory = session.history
    ? `${session.history}\nUsuario: ${speechResult}`
    : `Usuario: ${speechResult}`;

  try {
    const aiResponse = await generateAIResponse(speechResult, session.message, session.history);

    const newHistory = `${updatedHistory}\nAsistente: ${aiResponse}`;
    conversationStore.set(callSid, { ...session, history: newHistory });

    if (callSid) {
      await db
        .update(callRecordsTable)
        .set({ transcript: newHistory })
        .where(eq(callRecordsTable.callSid, callSid));
    }

    const farewell = ["hasta luego", "adiós", "adios", "que tenga", "cuídese", "cuidese", "buen día", "buen dia"];
    const isEnding = farewell.some((p) => aiResponse.toLowerCase().includes(p));

    if (isEnding) {
      conversationStore.delete(callSid);
      res.set("Content-Type", "text/xml");
      res.send(buildEndTwiML(aiResponse));
      return;
    }

    res.set("Content-Type", "text/xml");
    res.send(buildTwiML(aiResponse, gatherAction));
  } catch (err) {
    console.error("[Gather webhook] Error generando respuesta con Gemini:", err);
    res.set("Content-Type", "text/xml");
    res.send(buildTwiML("Disculpe, tuve un inconveniente. ¿Podría repetir lo que me dijo?", gatherAction));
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
