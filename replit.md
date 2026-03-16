# Workspace

## Overview

Sistema de recordatorios telefónicos con IA. Permite gestionar contactos, programar recordatorios y realizar llamadas automáticas usando Twilio + conversación inteligente con Google Gemini.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Phone calls**: Twilio
- **AI Conversation**: Google Gemini 1.5 Flash
- **Frontend**: React + Vite + Tailwind CSS

## Features

- Dashboard con estadísticas de contactos, recordatorios pendientes y llamadas exitosas
- Gestión de contactos (CRUD)
- Gestión de recordatorios vinculados a contactos
- Llamadas telefónicas automáticas via Twilio
- Conversación inteligente en español usando Gemini 1.5 Flash
- Historial de llamadas con transcripciones
- Webhooks de Twilio para manejar la conversación en tiempo real

## Structure

```text
artifacts-monorepo/
├── artifacts/
│   ├── api-server/         # Express API server (Twilio + Gemini logic)
│   │   ├── src/lib/twilio-gemini.ts  # Twilio + Gemini integration
│   │   └── src/routes/
│   │       ├── contacts.ts
│   │       ├── reminders.ts
│   │       └── calls.ts    # Twilio webhooks + call history
│   └── reminder-calls/     # React frontend
│       └── src/pages/      # Dashboard, Contacts, Reminders, Calls
├── lib/
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/
│       └── src/schema/
│           ├── contacts.ts
│           ├── reminders.ts
│           └── call_records.ts
```

## Environment Variables Required

- `TWILIO_ACCOUNT_SID` - Twilio Account SID
- `TWILIO_AUTH_TOKEN` - Twilio Auth Token
- `TWILIO_PHONE_NUMBER` - Twilio phone number (e.g. +1XXXXXXXXXX)
- `GEMINI_API_KEY` - Google Gemini API key
- `DATABASE_URL` - PostgreSQL connection string (auto-set by Replit)

## Twilio Webhooks

When deployed, Twilio calls these webhooks:
- `POST /api/calls/webhook/voice` - Initial call handler (greets user with Gemini)
- `POST /api/calls/webhook/gather` - Processes speech and responds with AI
- `POST /api/calls/webhook/status` - Updates call status in DB

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references.

## Packages

### `artifacts/api-server` (`@workspace/api-server`)

Express 5 API server with Twilio + Gemini integration.

### `artifacts/reminder-calls` (`@workspace/reminder-calls`)

React + Vite frontend with dashboard, contacts, reminders, and call history pages.
