import twilio from "twilio";
import { GoogleGenerativeAI } from "@google/generative-ai";

const accountSid = process.env.TWILIO_ACCOUNT_SID!;
const authToken = process.env.TWILIO_AUTH_TOKEN!;
const twilioPhone = process.env.TWILIO_PHONE_NUMBER!;
const geminiApiKey = process.env.GEMINI_API_KEY!;

export const twilioClient = twilio(accountSid, authToken);

const genAI = new GoogleGenerativeAI(geminiApiKey);

export function getGeminiModel() {
  return genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
}

export function getTwilioPhone() {
  return twilioPhone;
}

export async function generateAIResponse(
  userInput: string,
  reminderMessage: string,
  conversationHistory: string
): Promise<string> {
  const model = getGeminiModel();

  const systemContext = `Eres un asistente de recordatorios telefónico amigable y profesional. 
Estás llamando para dar un recordatorio importante. 
El mensaje del recordatorio es: "${reminderMessage}"

Tu tarea es:
1. Presentarte brevemente como asistente de recordatorios
2. Dar el recordatorio de forma clara y amable
3. Responder preguntas relacionadas con el recordatorio
4. Confirmar si el usuario recibió y entendió el recordatorio
5. Despedirte de forma cordial

Mantén las respuestas breves y claras (máximo 2-3 oraciones). 
Habla en español de manera natural y conversacional.
Si el usuario confirma que entendió o quiere terminar la llamada, despídete educadamente.`;

  const prompt = conversationHistory
    ? `${systemContext}\n\nHistorial de conversación:\n${conversationHistory}\n\nUsuario dijo: "${userInput}"\n\nResponde:`
    : `${systemContext}\n\nEl usuario acaba de contestar la llamada. Saluda y da el recordatorio:`;

  const result = await model.generateContent(prompt);
  const response = result.response;
  return response.text().trim();
}

export function buildTwiML(message: string, gatherAction: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Gather input="speech" action="${gatherAction}" method="POST" timeout="5" speechTimeout="auto" language="es-MX">
    <Say language="es-MX" voice="Polly.Mia">${escapeXml(message)}</Say>
  </Gather>
  <Say language="es-MX" voice="Polly.Mia">No escuché su respuesta. Gracias por su tiempo. ¡Hasta luego!</Say>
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
