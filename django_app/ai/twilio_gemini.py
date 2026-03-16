import os
import html

_twilio_client = None
_twilio_phone = None
_gemini_model = None


def get_twilio_client():
    global _twilio_client
    if _twilio_client is None:
        account_sid = os.environ.get("TWILIO_ACCOUNT_SID")
        auth_token = os.environ.get("TWILIO_AUTH_TOKEN")
        if not account_sid or not auth_token:
            raise RuntimeError("Las variables TWILIO_ACCOUNT_SID y TWILIO_AUTH_TOKEN son obligatorias")
        from twilio.rest import Client
        _twilio_client = Client(account_sid, auth_token)
    return _twilio_client


def get_twilio_phone():
    global _twilio_phone
    if _twilio_phone is None:
        import re
        candidates = [
            os.environ.get("TWILIO_PHONE_NUMBER"),
            os.environ.get("TWILIO_FROM_NUMBER"),
        ]
        for candidate in candidates:
            if candidate:
                candidate = candidate.strip()
                if re.match(r"^\+\d{7,15}$", candidate):
                    _twilio_phone = candidate
                    return _twilio_phone
                match = re.search(r"\+\d{7,15}", candidate)
                if match:
                    _twilio_phone = match.group(0)
                    return _twilio_phone
        raise RuntimeError("No se encontró un número de Twilio válido en TWILIO_PHONE_NUMBER o TWILIO_FROM_NUMBER")
    return _twilio_phone


def _get_gemini_model():
    global _gemini_model
    if _gemini_model is None:
        api_key = os.environ.get("GEMINI_API_KEY")
        if not api_key:
            raise RuntimeError("La variable GEMINI_API_KEY es obligatoria")
        import google.generativeai as genai
        genai.configure(api_key=api_key)
        _gemini_model = genai.GenerativeModel("gemini-1.5-flash")
    return _gemini_model


def generate_ai_response(user_input: str, reminder_message: str, conversation_history: str) -> str:
    model = _get_gemini_model()

    system_context = f"""Eres un agente de Porvoz, una plataforma de recordatorios automáticos por voz. Llamas a las personas para darles recordatorios importantes de forma amable y natural.

El recordatorio de esta llamada es: "{reminder_message}"

INSTRUCCIONES DE COMPORTAMIENTO:
- Habla de forma completamente natural y conversacional, como lo haría una persona real. No suenes robótico.
- Si te preguntan quién eres, di que eres el agente de Porvoz que llama para un recordatorio.
- Puedes seguir la conversación libremente: si el usuario quiere charlar un momento, está bien, sé amable y mantén la conversación.
- Mantén respuestas breves y claras (máximo 2-3 oraciones por turno).
- Siempre habla en español de manera cálida y cercana.
- REGLA IMPORTANTE: Antes de terminar la llamada, SIEMPRE debes preguntar si ya realizó la acción del recordatorio y esperar su confirmación explícita.
- Solo despídete y cuelga cuando el usuario haya confirmado que realizó la acción o cuando el usuario quiera terminar la llamada definitivamente.
- Si el usuario dice que sí lo hizo, felicítalo brevemente y despídete.
- Si el usuario dice que todavía no, recuérdale amablemente que lo haga pronto.

HISTORIAL DE CONVERSACIÓN HASTA AHORA:
{conversation_history or "(inicio de llamada)"}"""

    if conversation_history:
        prompt = f"{system_context}\n\nEl usuario acaba de decir: \"{user_input}\"\n\nResponde de forma natural:"
    else:
        prompt = f"{system_context}\n\nEl usuario acaba de contestar el teléfono. Salúdalo de forma natural, preséntate brevemente como el agente de Porvoz y da el recordatorio:"

    response = model.generate_content(prompt)
    return response.text.strip()


def _escape_xml(text: str) -> str:
    return html.escape(text, quote=True)


def build_twiml(message: str, gather_action: str) -> str:
    safe_msg = _escape_xml(message)
    safe_action = _escape_xml(gather_action)
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Gather input="speech" action="{safe_action}" method="POST" timeout="6" speechTimeout="auto" language="es-MX">
    <Say language="es-MX" voice="Polly.Mia">{safe_msg}</Say>
  </Gather>
  <Say language="es-MX" voice="Polly.Mia">No pude escucharle. Recuerde el recordatorio y que tenga un buen día. ¡Hasta luego!</Say>
  <Hangup/>
</Response>"""


def build_end_twiml(message: str) -> str:
    safe_msg = _escape_xml(message)
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say language="es-MX" voice="Polly.Mia">{safe_msg}</Say>
  <Hangup/>
</Response>"""


def get_base_url() -> str:
    if os.environ.get("BASE_URL"):
        return os.environ["BASE_URL"].rstrip("/")
    domains = os.environ.get("REPLIT_DOMAINS", "")
    first_domain = domains.split(",")[0].strip() if domains else ""
    if first_domain:
        return f"https://{first_domain}"
    port = os.environ.get("PORT", "8000")
    return f"http://localhost:{port}"
