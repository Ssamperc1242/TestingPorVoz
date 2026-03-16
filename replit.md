# Workspace

## Overview

Sistema de recordatorios telefónicos con IA. Permite gestionar contactos, programar recordatorios y realizar llamadas automáticas usando Twilio + conversación inteligente con Google Gemini.

## Stack

- **Language**: Python 3.11
- **Web framework**: Django 5 + Gunicorn
- **Database**: PostgreSQL + Django ORM
- **Scheduler**: APScheduler (BackgroundScheduler, cada 30 segundos)
- **Phone calls**: Twilio Python SDK
- **AI Conversation**: Google Gemini 1.5 Flash (google-generativeai)
- **Frontend**: Django templates + Tailwind CSS (CDN) + Alpine.js + Chart.js

## Features

- Dashboard con estadísticas de contactos, recordatorios pendientes y llamadas exitosas
- Gestión de contactos (CRUD)
- Gestión de recordatorios vinculados a contactos
- Llamadas telefónicas automáticas via Twilio
- Conversación inteligente en español usando Gemini 1.5 Flash
- Historial de llamadas con transcripciones
- Webhooks de Twilio para manejar la conversación en tiempo real
- Scheduler automático para disparar llamadas a la hora programada

## Structure

```text
django_app/
├── manage.py
├── requirements.txt
├── porvoz/                 # Configuración del proyecto Django
│   ├── settings.py         # Settings (DATABASE_URL, INSTALLED_APPS, etc.)
│   ├── urls.py             # URL raíz
│   └── wsgi.py
├── contacts/               # App de contactos (CRUD)
│   ├── models.py           # Contact (managed=False, tabla existente)
│   ├── views.py            # API JSON endpoints
│   └── urls.py
├── reminders/              # App de recordatorios
│   ├── models.py           # Reminder (managed=False)
│   ├── views.py            # API JSON endpoints + trigger_call
│   ├── scheduler.py        # APScheduler — revisa recordatorios cada 30s
│   ├── apps.py             # Arranca scheduler en ready()
│   └── urls.py
├── calls/                  # App de llamadas + webhooks Twilio
│   ├── models.py           # CallRecord (managed=False)
│   ├── views.py            # API + webhooks voice/gather/status
│   └── urls.py
├── core/                   # Vistas de páginas HTML
│   ├── views.py            # Dashboard, contacts page, reminders page, calls page
│   └── urls.py
├── ai/
│   └── twilio_gemini.py    # Integración lazy de Twilio + Gemini
└── templates/
    ├── base.html           # Layout, nav, toast sistema
    ├── dashboard.html      # Panel con stats + Chart.js
    ├── contacts/list.html  # Tabla CRUD con Alpine.js modals
    ├── reminders/list.html # Tabla CRUD + botón "Llamar ahora"
    └── calls/list.html     # Historial con transcripciones
```

## Environment Variables Required

- `TWILIO_ACCOUNT_SID` - Twilio Account SID
- `TWILIO_AUTH_TOKEN` - Twilio Auth Token
- `TWILIO_PHONE_NUMBER` - Twilio phone number (e.g. +1XXXXXXXXXX)
- `GEMINI_API_KEY` - Google Gemini API key
- `DATABASE_URL` - PostgreSQL connection string (auto-set by Replit)
- `DJANGO_SECRET_KEY` - Django secret key (optional, has dev default)

## Twilio Webhooks

When deployed, Twilio calls these webhooks:
- `POST /api/calls/webhook/voice` - Initial call handler (greets user with Gemini)
- `POST /api/calls/webhook/gather` - Processes speech and responds with AI
- `POST /api/calls/webhook/status` - Updates call status in DB

## URL Routes

### Pages (HTML)
- `/` → Dashboard
- `/contacts/` → Contacts management
- `/reminders/` → Reminders management
- `/calls/` → Call history

### API (JSON)
- `GET /api/healthz` → Health check
- `GET/POST /api/contacts` → List / create contacts
- `GET/PATCH/DELETE /api/contacts/{id}` → Get / update / delete contact
- `GET/POST /api/reminders` → List / create reminders
- `GET/PATCH/DELETE /api/reminders/{id}` → Get / update / delete reminder
- `POST /api/reminders/{id}/call` → Trigger immediate call
- `GET /api/calls` → List call records

## Database Tables

Uses the same existing PostgreSQL tables (managed=False in Django ORM):
- `contacts` — id, name, phone, notes, created_at
- `reminders` — id, contact_id, title, message, scheduled_at, status, created_at
- `call_records` — id, reminder_id, contact_id, call_sid, status, duration, transcript, created_at

## Workflow

Runs with gunicorn (1 worker):
```
PORT=3000 gunicorn --chdir django_app porvoz.wsgi:application --bind 0.0.0.0:3000 --workers 1 --timeout 120
```
