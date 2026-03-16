import twilio from "twilio";
import { GoogleGenerativeAI } from "@google/generative-ai";

const accountSid = process.env.TWILIO_ACCOUNT_SID!;
const authToken = process.env.TWILIO_AUTH_TOKEN!;
const geminiApiKey = process.env.GEMINI_API_KEY!;

function resolvePhone(): string {
  const candidates = [
    process.env.TWILIO_PHONE_NUMBER,
    process.env.TWILIO_FROM_NUMBER,
  ];
  for (const candidate of candidates) {
    if (candidate && /^\+\d{7,15}$/.test(candidate.trim())) {
      return candidate.trim();
    }
  }
  const raw = process.env.TWILIO_PHONE_NUMBER ?? "";
  const match = raw.match(/\+\d{7,15}/);
  if (match) return match[0];
  throw new Error("No se encontró un número de Twilio válido en las variables de entorno (TWILIO_PHONE_NUMBER o TWILIO_FROM_NUMBER)");
}

let _twilioPhone: string | null = null;

export function getTwilioPhone() {
  if (!_twilioPhone) {
    _twilioPhone = resolvePhone();
  }
  return _twilioPhone;
}

let _twilioClient: ReturnType<typeof twilio> | null = null;

export function getTwilioClient() {
  if (!_twilioClient) {
    if (!accountSid || !authToken) {
      throw new Error("TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN are required");
    }
    _twilioClient = twilio(accountSid, authToken);
  }
  return _twilioClient;
}

let _genAI: GoogleGenerativeAI | null = null;

function getGenAI() {
  if (!_genAI) {
    if (!geminiApiKey) {
      throw new Error("GEMINI_API_KEY is required");
    }
    _genAI = new GoogleGenerativeAI(geminiApiKey);
  }
  return _genAI;
}

export function getGeminiModel() {
  return getGenAI().getGenerativeModel({ model: "gemini-1.5-flash" });
}

export async function generateAIResponse(
  userInput: string,
  reminderMessage: string,
  conversationHistory: string
): Promise<string> {
  const model = getGeminiModel();

  const systemContext = `Eres un agente de Porvoz, una plataforma de recordatorios automáticos por voz. Llamas a las personas para darles recordatorios importantes de forma amable y natural.

El recordatorio de esta llamada es: "${reminderMessage}"

INSTRUCCIONES DE COMPORTAMIENTO:
- Habla de forma completamente natural y conversacional, como lo haría una persona real. No suenes robótico.
- Si te preguntan quién eres, di que eres el agente de Porvoz que llama para un recordatorio.
- Puedes seguir la conversación libremente: si el usuario quiere charlar un momento, está bien, sé amable y mantén la conversación.
- Mantén respuestas breves y claras (máximo 2-3 oraciones por turno).
- Siempre habla en español de manera cálida y cercana.
- REGLA IMPORTANTE: Antes de terminar la llamada, SIEMPRE debes preguntar si ya realizó la acción del recordatorio (por ejemplo, si ya tomó su medicamento, si ya confirmó su cita, etc.) y esperar su confirmación explícita.
- Solo despídete y cuelga cuando el usuario haya confirmado que realizó la acción o cuando el usuario quiera terminar la llamada definitivamente.
- Si el usuario dice que sí lo hizo, felicítalo brevemente y despídete.
- Si el usuario dice que todavía no, recuérdale amablemente que lo haga pronto.

HISTORIAL DE CONVERSACIÓN HASTA AHORA:
${conversationHistory || "(inicio de llamada)"}`;

  const prompt = conversationHistory
    ? `${systemContext}\n\nEl usuario acaba de decir: "${userInput}"\n\nResponde de forma natural:`
    : `${systemContext}\n\nEl usuario acaba de contestar el teléfono. Salúdalo de forma natural, preséntate brevemente como el agente de Porvoz y da el recordatorio:`;

  const result = await model.generateContent(prompt);
  const response = result.response;
  return response.text().trim();
}

export function buildTwiML(message: string, gatherAction: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Gather input="speech" action="${gatherAction}" method="POST" timeout="6" speechTimeout="auto" language="es-MX">
    <Say language="es-MX" voice="Polly.Mia">${escapeXml(message)}</Say>
  </Gather>
  <Say language="es-MX" voice="Polly.Mia">No pude escucharle. Recuerde el recordatorio y que tenga un buen día. ¡Hasta luego!</Say>
  <Hangup/>
</Response>`;
}

export function buildEndTwiML(message: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say language="es-MX" voice="Polly.Mia">${escapeXml(message)}</Say>
  <Hangup/>
</Response>`;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
