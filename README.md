<p align="center">
  <span style="font-size:48px">❤️‍🩹</span>
</p>

<h1 align="center">CareRelay</h1>

<p align="center">
  <strong>AI-Powered Post-Visit Care Plan Platform</strong><br/>
  <em>Turn doctor-patient consultations into clear, actionable patient care plans — automatically.</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19.2-61DAFB?logo=react&logoColor=white" alt="React 19"/>
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white" alt="TypeScript"/>
  <img src="https://img.shields.io/badge/Vite-7.3-646CFF?logo=vite&logoColor=white" alt="Vite"/>
  <img src="https://img.shields.io/badge/Express-4.21-000000?logo=express&logoColor=white" alt="Express"/>
  <img src="https://img.shields.io/badge/Supabase-BaaS-3FCF8E?logo=supabase&logoColor=white" alt="Supabase"/>
  <img src="https://img.shields.io/badge/Gemini_AI-2.5_Flash-4285F4?logo=google&logoColor=white" alt="Gemini"/>
  <img src="https://img.shields.io/badge/Groq_Whisper-v3-F55036?logo=openai&logoColor=white" alt="Groq Whisper"/>
  <img src="https://img.shields.io/badge/Vercel-Deployed-000000?logo=vercel&logoColor=white" alt="Vercel"/>
  <img src="https://img.shields.io/badge/Node-%3E%3D20-339933?logo=node.js&logoColor=white" alt="Node 20+"/>
  <img src="https://img.shields.io/badge/License-Private-red" alt="License"/>
</p>

---

## 📌 Table of Contents

- [Overview](#-overview)
- [The Problem We Solve](#-the-problem-we-solve)
- [Key Features](#-key-features)
- [Architecture](#-architecture)
- [Tech Stack](#-tech-stack)
- [AI Pipeline](#-ai-pipeline)
- [Database Schema](#-database-schema)
- [API Reference](#-api-reference)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [Environment Variables](#-environment-variables)
- [Deployment](#-deployment)
- [Security Model](#-security-model)
- [QA & Testing](#-qa--testing)
- [Demo Credentials](#-demo-credentials)
- [Roadmap](#-roadmap)
- [Team](#-team)
- [License](#-license)

---

## 🧠 Overview

**CareRelay** is a full-stack healthcare platform that bridges the gap between what happens in a doctor's consultation and what the patient actually does afterwards. Using AI-powered audio transcription (Groq Whisper large-v3) and intelligent task extraction (Google Gemini 2.5 Flash), CareRelay automatically converts consultation recordings into structured, patient-friendly care plans with prioritized tasks, medication reminders, lab bookings, lifestyle recommendations, and safety alerts.

The platform serves **two distinct user roles**:

| Role | Interface | Purpose |
|------|-----------|---------|
| **Patient** | Mobile-first PWA | View visit summary, complete daily tasks, upload documents, chat with AI about care plan |
| **Doctor** | Desktop portal | Record consultations, review AI-extracted plans, monitor patient compliance, handle escalations |

---

## 🎯 The Problem We Solve

> **75% of patients forget what their doctor told them within 48 hours of a consultation.**

After a doctor visit, patients leave with verbal instructions, handwritten notes, or dense prescriptions they don't fully understand. This leads to:

- ❌ Missed medications and incorrect dosages
- ❌ Forgotten lab tests and follow-up appointments
- ❌ Inability to recall warning signs discussed during the visit
- ❌ Zero visibility for doctors into patient compliance between visits

**CareRelay solves this** by recording the consultation (with consent), transcribing it via AI, extracting every actionable instruction into a structured care plan, and delivering it to the patient as a clear, mobile-friendly task list — while giving the doctor real-time compliance monitoring and escalation alerts.

---

## ✨ Key Features

### 🧑‍⚕️ Patient App (Mobile-First)

| Feature | Description |
|---------|-------------|
| **Task Dashboard** | Prioritized daily task list (P0–P3) with categories: medication, monitoring, lifestyle, lab tests, appointments |
| **Task Detail View** | Step-by-step "How To" instructions, "Why This Matters" explanations, doctor's personal notes, source quotes from the consultation |
| **Visit Brief** | AI-generated plain-English visit summary with diagnoses explained, medication changes, and ordered tests |
| **AI Chat (Saathi)** | RAG-powered conversational AI that answers questions grounded in the patient's actual visit context |
| **Emergency Safety Tripwire** | Instant detection of life-threatening keywords (chest pain, stroke, seizure) with auto-escalation to doctor + emergency call button |
| **Document Upload** | Upload lab results, prescriptions, and reports; AI analyzes and links them to care plan tasks |
| **Daily Progress Ring** | Visual progress indicator showing task completion for the day |

### 👨‍⚕️ Doctor Portal (Desktop)

| Feature | Description |
|---------|-------------|
| **Audio Recording & Transcription** | Upload consultation recordings → Groq Whisper large-v3 transcription → Gemini task extraction |
| **Plan Review & Approval** | Review AI-extracted tasks with confidence scores, edit/approve/reject individual tasks, then push to patient |
| **Patient Portfolio** | Full patient roster with risk levels, compliance stats, and pre-visit readiness badges |
| **Patient Detail View** | Deep-dive into individual patients: action plan, chat history, documents, visit history, pre-visit briefing |
| **Pre-Visit Briefing** | AI-generated + deterministic briefing with risk score, adherence metrics, open loops, suggested agenda, and "first 5 minutes" guidance |
| **Escalation Queue** | Real-time escalation feed via Supabase Realtime; acknowledge with notes |
| **KPI Dashboard** | Active patients, compliance rate, pending reviews, and escalation counts |
| **Template Library** | Pre-built care plan packs for common conditions (Diabetes, Hypertension, Post-Stent, Asthma, etc.) |

---

## 🏗 Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                        PATIENT MOBILE APP                          │
│                  React 19 + Vite 7 + TailwindCSS 4                 │
│         (Framer Motion · Recharts · Lucide Icons · PWA-style)      │
└────────────────────────────┬────────────────────────────────────────┘
                             │  HTTPS / JWT Bearer
                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│                       EXPRESS BACKEND (API)                         │
│           Node 20+ · TypeScript · Express 4 · Vercel Serverless    │
│                                                                     │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────────┐   │
│  │/transcribe│  │  /chat   │  │  /plan   │  │ /patient /doctor │   │
│  │  Groq +   │  │ Gemini   │  │ Approve  │  │   Dashboard &    │   │
│  │  Gemini   │  │  RAG     │  │ Workflow │  │   CRUD APIs      │   │
│  └─────┬─────┘  └────┬─────┘  └────┬─────┘  └────────┬─────────┘   │
│        │              │             │                  │             │
│        ▼              ▼             ▼                  ▼             │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │                    Supabase (PostgreSQL)                      │   │
│  │  doctors · patients · visits · tasks · escalations           │   │
│  │  chat_messages · documents · Storage (audio + documents)     │   │
│  │  Row Level Security (RLS) · Realtime Subscriptions           │   │
│  └──────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────┘

External AI Services:
  ├── Groq API        → Whisper large-v3 (audio transcription, 25MB limit)
  ├── Google Gemini   → 2.5 Flash (task extraction, chat, document analysis)
  └── OpenRouter      → Gemma 4 26B (optional Saathi chat backend)
```

---

## 🛠 Tech Stack

### Frontend (`carerelay-app/`)

| Technology | Version | Purpose |
|-----------|---------|---------|
| React | 19.2.6 | UI framework |
| TypeScript | 5.9.3 | Type safety |
| Vite | 7.3.2 | Build tool & dev server |
| TailwindCSS | 4.1.17 | Utility-first CSS |
| Framer Motion | 12.38+ | Animations & transitions |
| Recharts | 3.8.1 | Charts & data visualization |
| Lucide React | 1.14+ | Icon library |
| Supabase JS | 2.105+ | Auth & real-time client |
| React Router DOM | 7.15+ | Client-side routing |

### Backend (`carerelay-backend/`)

| Technology | Version | Purpose |
|-----------|---------|---------|
| Express | 4.21.2 | HTTP server & REST API |
| TypeScript | 5.8.3 | Type safety |
| TSX | 4.22+ | TypeScript execution (dev) |
| Supabase JS | 2.49+ | Database & storage client (service role) |
| Google Generative AI | 0.21+ | Gemini API client |
| Groq SDK | 0.12+ | Whisper transcription client |
| Multer | 2.1.1 | Multipart file upload handling |
| UUID | 11.1+ | Unique ID generation |
| CORS | 2.8.5 | Cross-origin security |

### Infrastructure

| Service | Purpose |
|---------|---------|
| Supabase | PostgreSQL database, Auth, Row Level Security, Realtime, Storage |
| Vercel | Frontend & backend deployment (serverless functions) |
| Groq Cloud | Free Whisper large-v3 transcription API |
| Google AI Studio | Free Gemini 2.5 Flash API |

---

## 🤖 AI Pipeline

CareRelay uses a **multi-model AI pipeline** across three core workflows:

### 1. Consultation → Care Plan Pipeline

```
Doctor uploads audio recording
        │
        ▼
┌─────────────────────────┐
│  1. Groq Whisper v3     │  Audio → Transcript (supports mp3, wav, webm, ogg, mp4)
│     (up to 25MB)        │
└────────────┬────────────┘
             ▼
┌─────────────────────────┐
│  2. Gemini 2.5 Flash    │  Transcript + Patient Context → Structured JSON
│     Task Extraction     │  
│                         │  Extracts: tasks[], diagnoses[], summary
│                         │  Each task has: title, description, category,
│                         │  priority (P0-P3), dueDate, howTo[], whyItMatters,
│                         │  sourceQuote, confidence score (0.0-1.0)
└────────────┬────────────┘
             ▼
┌─────────────────────────┐
│  3. Draft → DB          │  Visit record created with status='draft'
│     Doctor Review       │  Tasks saved with ai_extracted=true
│                         │  Doctor reviews, edits, approves → status='approved'
│                         │  Tasks pushed to patient dashboard
└─────────────────────────┘
```

### 2. Patient Chat (RAG-Powered)

```
Patient asks a question
        │
        ▼
┌─────────────────────────┐
│  Safety Tripwire Check  │  Regex-based instant emergency detection
│  (No AI call needed)    │  Detects: chest pain, stroke, seizure, overdose, etc.
│                         │  Handles negation: "I don't have chest pain" → safe
└────────────┬────────────┘
             │ (if safe)
             ▼
┌─────────────────────────┐
│  Gemini RAG Chat        │  System prompt loaded with:
│                         │  - Visit summary, diagnoses, medications
│                         │  - Active care tasks (status + category)
│                         │  - Last 6 conversation turns
│                         │  - Strict guardrails (no diagnosis, no prescription)
└─────────────────────────┘
```

### 3. Pre-Visit Briefing (Hybrid Deterministic + AI)

```
Doctor opens patient detail
        │
        ▼
┌─────────────────────────┐
│  Deterministic Engine   │  Computes from DB:
│  (No AI needed)         │  - Risk score (0-100) from escalations, overdue tasks, profile
│                         │  - Readiness badge: ready / needs_review / urgent
│                         │  - Adherence metrics, open loops, evidence trail
│                         │  - Missing data audit
└────────────┬────────────┘
             │ (optional AI enrichment)
             ▼
┌─────────────────────────┐
│  Gemini Narrative Layer │  Rewrites: oneLineSummary, firstFiveMinutes,
│                         │  suggestedAgendaItems, questionsToAsk, medicationReview
│                         │  Falls back to deterministic if AI fails
└─────────────────────────┘
```

---

## 🗄 Database Schema

CareRelay uses **Supabase PostgreSQL** with 7 tables, all protected by Row Level Security (RLS):

```sql
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│   doctors    │     │   patients   │     │    visits     │
├──────────────┤     ├──────────────┤     ├──────────────┤
│ id (PK)      │◄────│ doctor_id    │     │ id (PK)      │
│ user_id (FK) │     │ id (PK)      │◄────│ patient_id   │
│ name         │     │ user_id (FK) │     │ doctor_id    │
│ specialty    │     │ name         │     │ date         │
│ avatar_url   │     │ age / dob    │     │ transcript   │
│ created_at   │     │ conditions[] │     │ summary      │
└──────────────┘     │ medications[]│     │ status       │
                     │ risk_level   │     │ diagnoses    │
                     │ last_visit_id│     │ audio_url    │
                     │ avatar       │     │ specialty    │
                     └──────┬───────┘     └──────┬───────┘
                            │                     │
              ┌─────────────┼─────────────────────┤
              │             │                     │
              ▼             ▼                     ▼
┌──────────────┐  ┌──────────────┐     ┌──────────────────┐
│    tasks     │  │ escalations  │     │  chat_messages    │
├──────────────┤  ├──────────────┤     ├──────────────────┤
│ id (PK)      │  │ id (PK)      │     │ id (PK)          │
│ visit_id     │  │ patient_id   │     │ patient_id       │
│ patient_id   │  │ doctor_id    │     │ visit_id         │
│ title        │  │ severity     │     │ role             │
│ category     │  │ type         │     │ content          │
│ priority     │  │ message      │     │ created_at       │
│ status       │  │ triggered_by │     └──────────────────┘
│ due_date     │  │ acknowledged │
│ how_to[]     │  │ note         │     ┌──────────────────┐
│ confidence   │  └──────────────┘     │   documents      │
│ ai_extracted │                       ├──────────────────┤
└──────────────┘                       │ id (PK)          │
                                       │ patient_id       │
                                       │ name / type      │
                                       │ ai_summary       │
                                       │ linked_task_id   │
                                       │ status           │
                                       └──────────────────┘
```

**Visit statuses:** `processing` → `draft` → `approved` → `sent`  
**Task statuses:** `pending` | `completed` | `overdue` | `blocked` | `rejected`  
**Task priorities:** `P0` (life-threatening) → `P1` (urgent) → `P2` (important) → `P3` (routine)  
**Task categories:** `medication` · `lab_test` · `appointment` · `monitoring` · `lifestyle_diet` · `lifestyle_exercise` · `warning_sign` · `referral` · `documentation` · `education`

**Realtime enabled on:** `escalations`, `tasks` (live doctor badge updates)

---

## 📡 API Reference

### Patient APIs

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/patient/dashboard` | Patient JWT | Returns tasks, patient profile, current visit |
| `POST` | `/api/patient/complete-task` | Patient JWT | Mark a task as completed |
| `POST` | `/api/patient/block-task` | Patient JWT | Block a task with reason |
| `GET` | `/api/patient/documents` | Patient JWT | List patient documents |
| `POST` | `/api/patient/upload-document` | Patient JWT | Upload document (multipart) |

### Chat APIs

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/chat` | Patient JWT | Send message, receive AI response |
| `GET` | `/api/chat/history` | Patient JWT | Load chat history for a visit |

### Doctor APIs

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/doctor/dashboard` | Doctor JWT | KPIs, patients list, escalations |
| `GET` | `/api/doctor/patients/:id` | Doctor JWT | Patient detail with stats |
| `GET` | `/api/doctor/patients/:id/pre-visit-briefing` | Doctor JWT | Deterministic pre-visit briefing |
| `POST` | `/api/doctor/patients/:id/pre-visit-summary` | Doctor JWT | AI-enriched pre-visit briefing |
| `GET` | `/api/doctor/patients/:id/chat` | Doctor JWT | Patient's chat history |
| `GET` | `/api/doctor/patients/:id/documents` | Doctor JWT | Patient's documents |
| `POST` | `/api/doctor/acknowledge-escalation` | Doctor JWT | Acknowledge an escalation |

### Transcription & Plan APIs

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/transcribe` | Doctor JWT | Upload audio → transcribe → extract tasks |
| `GET` | `/api/pending-drafts` | Doctor JWT | List unapproved visit drafts |
| `POST` | `/api/approve-plan` | Doctor JWT | Approve/reject tasks, push to patient |

### Health Check

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/health` | None | Service health status |

---

## 📁 Project Structure

```
carerelay/
├── carerelay-app/                    # 🖥️  Frontend (React + Vite + TypeScript)
│   ├── src/
│   │   ├── App.tsx                   # Root component — routing, auth, state management
│   │   ├── main.tsx                  # Entry point
│   │   ├── index.css                 # Global styles + TailwindCSS
│   │   ├── components/
│   │   │   ├── doctor/
│   │   │   │   └── DoctorSidebar.tsx # Doctor portal navigation sidebar
│   │   │   ├── patient/
│   │   │   │   ├── BottomNav.tsx     # Patient mobile bottom navigation
│   │   │   │   ├── TaskCard.tsx      # Individual task card component
│   │   │   │   └── DailyProgressCard.tsx  # Progress ring card
│   │   │   └── shared/
│   │   │       ├── Avatar.tsx        # Avatar component
│   │   │       ├── Badge.tsx         # Status badges (priority, category)
│   │   │       ├── Button.tsx        # Reusable button component
│   │   │       ├── Modal.tsx         # Dialog/modal component
│   │   │       ├── ProgressRing.tsx  # SVG circular progress indicator
│   │   │       ├── Skeleton.tsx      # Loading skeleton placeholder
│   │   │       └── Toast.tsx         # Toast notification system
│   │   ├── screens/
│   │   │   ├── auth/
│   │   │   │   └── LoginScreen.tsx   # Dual-role login (patient/doctor)
│   │   │   ├── patient/
│   │   │   │   ├── PatientHome.tsx   # Task list + daily progress
│   │   │   │   ├── TaskDetail.tsx    # Full task detail with howTo, whyItMatters
│   │   │   │   ├── VisitBrief.tsx    # AI visit summary for patient
│   │   │   │   ├── Documents.tsx     # Document list + upload
│   │   │   │   └── AskChat.tsx       # RAG-powered AI chat + emergency detection
│   │   │   └── doctor/
│   │   │       ├── DoctorDashboard.tsx    # KPI cards, recent escalations
│   │   │       ├── DoctorInbox.tsx        # Pending drafts for review
│   │   │       ├── PlanReview.tsx         # Task-by-task review & approval
│   │   │       ├── PatientPortfolio.tsx   # Patient list with risk/compliance
│   │   │       ├── PatientDetail.tsx      # Deep patient view (38KB)
│   │   │       └── EscalationQueue.tsx    # Real-time escalation management
│   │   ├── lib/
│   │   │   ├── api.ts                # API client — all backend calls + JWT
│   │   │   └── supabase.ts           # Supabase client initialization
│   │   └── types/
│   │       └── index.ts              # TypeScript interfaces (Task, Patient, Visit, etc.)
│   ├── package.json
│   ├── vite.config.ts
│   ├── vercel.json                   # SPA rewrite rules
│   └── tsconfig.json
│
├── carerelay-backend/                # ⚙️  Backend (Express + TypeScript)
│   ├── src/
│   │   ├── index.ts                  # Express server, CORS, route mounting
│   │   ├── routes/
│   │   │   ├── transcribe.ts         # POST /api/transcribe — full AI pipeline
│   │   │   ├── chat.ts               # POST /api/chat — RAG chat + emergency
│   │   │   ├── plan.ts               # POST /api/approve-plan, GET /api/pending-drafts
│   │   │   ├── patient.ts            # Patient dashboard + task actions
│   │   │   ├── doctor.ts             # Doctor dashboard + patient detail
│   │   │   └── documents.ts          # Document CRUD + upload
│   │   ├── middleware/
│   │   │   └── auth.ts               # JWT validation, role guards
│   │   ├── services/
│   │   │   └── preVisitBriefing.ts   # Pre-visit briefing engine (20KB)
│   │   ├── prompts/
│   │   │   └── index.ts              # All AI prompts (task extraction, chat, docs)
│   │   ├── lib/
│   │   │   ├── supabase.ts           # Supabase service-role client
│   │   │   ├── gemini.ts             # Google Gemini client initialization
│   │   │   └── groq.ts              # Groq Whisper client initialization
│   │   └── types/
│   │       └── index.ts              # Backend TypeScript interfaces
│   ├── api/
│   │   └── index.ts                  # Vercel serverless entry point
│   ├── supabase/
│   │   ├── schema.sql                # Full database schema + RLS policies
│   │   ├── schema_part1_tables.sql   # Tables only
│   │   └── schema_part2_policies.sql # RLS policies only
│   ├── setup.mjs                     # One-command demo seed script
│   ├── package.json
│   ├── vercel.json                   # API rewrite rules
│   └── tsconfig.json
│
├── ppt/                              # 📊 Presentation materials
│   ├── Brainbyte_MSIT.pptx
│   └── CareRelay Presentation.pdf
│
├── PRD.pdf                           # 📄 Product Requirements Document
└── README.md                         # ← You are here
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** ≥ 20
- **npm** (comes with Node.js)
- A **Supabase** project ([supabase.com](https://supabase.com) — free tier works)
- A **Groq** API key ([console.groq.com](https://console.groq.com) — free)
- A **Google Gemini** API key ([aistudio.google.com](https://aistudio.google.com) — free)

### Step 1: Clone the Repository

```bash
git clone https://github.com/your-username/carerelay.git
cd carerelay
```

### Step 2: Set Up the Database

1. Create a new project on [supabase.com](https://supabase.com)
2. Go to **SQL Editor** → **New query**
3. Paste the contents of `carerelay-backend/supabase/schema.sql` and run it
4. Go to **Storage** → Create two private buckets:
   - `carerelay-audio` (for consultation recordings)
   - `carerelay-documents` (for patient uploads)

### Step 3: Configure Environment Variables

**Backend** (`carerelay-backend/.env`):

```bash
cp carerelay-backend/.env.example carerelay-backend/.env
```

Fill in:

```env
SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
GROQ_API_KEY=your_groq_api_key_here
GEMINI_API_KEY=your_gemini_api_key_here
PORT=3001
FRONTEND_URL=http://localhost:5173
NODE_ENV=development
```

**Frontend** (`carerelay-app/.env`):

```bash
cp carerelay-app/.env.example carerelay-app/.env
```

Fill in:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key_here
VITE_API_URL=http://localhost:3001
```

### Step 4: Seed Demo Data

```bash
cd carerelay-backend
npm install
node setup.mjs
```

This creates:
- Doctor account: `doctor@carerelay.com`
- Patient account: `patient@carerelay.com`
- A sample visit with 5 AI-extracted tasks

### Step 5: Start Development Servers

**Terminal 1 — Backend:**

```bash
cd carerelay-backend
npm install
npm run dev
```

**Terminal 2 — Frontend:**

```bash
cd carerelay-app
npm install
npm run dev
```

### Step 6: Open the App

Navigate to **http://localhost:5173** and log in with the demo credentials.

---

## 🔐 Environment Variables

### Backend (`carerelay-backend/.env`)

| Variable | Required | Description |
|----------|----------|-------------|
| `SUPABASE_URL` | ✅ | Your Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ | Service role key (bypasses RLS) |
| `GROQ_API_KEY` | ✅ | Groq API key for Whisper transcription |
| `GEMINI_API_KEY` | ✅ | Google Gemini API key |
| `PORT` | ❌ | Server port (default: `3001`) |
| `FRONTEND_URL` | ❌ | Allowed CORS origins (comma-separated) |
| `NODE_ENV` | ❌ | `development` or `production` |
| `OPENROUTER_API_KEY` | ❌ | Optional OpenRouter key for Saathi chat |
| `OPENROUTER_MODEL` | ❌ | OpenRouter model (default: `google/gemma-4-26b-a4b-it`) |
| `GEMINI_TEXT_MODEL` | ❌ | Gemini model name (default: `gemini-2.5-flash`) |
| `SAATHI_ENABLED` | ❌ | Enable Saathi chat backend (`true`/`false`) |

### Frontend (`carerelay-app/.env`)

| Variable | Required | Description |
|----------|----------|-------------|
| `VITE_SUPABASE_URL` | ✅ | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | ✅ | Supabase anonymous/public key |
| `VITE_API_URL` | ✅ | Backend API base URL |

---

## 🌐 Deployment

Both frontend and backend are configured for **Vercel** deployment:

### Frontend Deployment

```bash
cd carerelay-app
vercel --prod
```

Set environment variables in Vercel Project Settings:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_API_URL` → your deployed backend URL

### Backend Deployment

```bash
cd carerelay-backend
vercel --prod
```

Set environment variables in Vercel Project Settings:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `GROQ_API_KEY`
- `GEMINI_API_KEY`
- `FRONTEND_URL` → your deployed frontend URL

The backend uses Vercel Serverless Functions via `api/index.ts` entry point with URL rewrites configured in `vercel.json`.

---

## 🔒 Security Model

### Authentication

- **Supabase Auth** with email/password authentication
- **JWT Bearer tokens** attached to every API request
- Backend validates JWT via `supabase.auth.getUser(token)`

### Authorization (Role-Based)

| Layer | Mechanism |
|-------|-----------|
| API Middleware | `authenticate` → `requireDoctor` / `requirePatient` role guards |
| Database (RLS) | Row Level Security on every table — patients only see their own data, doctors only see their patients |
| CORS | Scoped to project-specific Vercel preview URLs (SEC-002) — no wildcard `*.vercel.app` |

### Data Isolation

- Patients can only read their own tasks, visits, chat messages, and documents
- Doctors can only access patients assigned to them (`doctor_id` foreign key)
- Service role key is server-side only — never exposed to the frontend

### Safety Tripwire

The emergency detection system uses a **zero-latency regex check** (no AI call needed) before processing any chat message. Emergency keywords trigger:
1. Immediate `EmergencyCard` UI with emergency call button (999/112)
2. Escalation record inserted into DB
3. Supabase Realtime pushes notification to doctor's dashboard instantly
4. Negation-aware: "I don't have chest pain" is correctly identified as non-emergency

---

## 🧪 QA & Testing

### Browser Smoke Tests (Playwright)

```bash
npx playwright test qa-browser-smoke.spec.ts
```

The QA suite covers:
- ✅ Patient login, navigation across all tabs (Tasks, Visit, Docs, Ask)
- ✅ Task detail view with "Why This Matters"
- ✅ AI chat send/receive with "Always confirm with Dr." validation
- ✅ Doctor login, dashboard KPIs
- ✅ Inbox → Plan Review → Approve All workflow
- ✅ Escalation Queue → Acknowledge flow
- ✅ Patient Portfolio → Patient Detail navigation
- ✅ Template Library and Settings pages
- ✅ Zero console errors assertion

Tests use **self-seeding** — they create test data via Supabase service role and clean up after themselves.

---

## 🔑 Demo Credentials

| Role | Email | Password |
|------|-------|----------|
| 👨‍⚕️ Doctor | `doctor@carerelay.com` | `password123` |
| 🧑‍⚕️ Patient | `patient@carerelay.com` | `password123` |

> These are created by running `node setup.mjs` in the backend directory.

---

## 🗺 Roadmap

- [ ] **Vitals Tracking** — BP, blood sugar, weight logging with trend charts
- [ ] **Push Notifications** — Task reminders and escalation alerts via FCM
- [ ] **Multi-language Support** — Hindi, Spanish, and other regional languages
- [ ] **Voice-to-Task** — Patient voice check-ins analyzed by AI
- [ ] **Wearable Integration** — Import data from Apple Health / Google Fit
- [ ] **PDF Visit Report** — Generate shareable PDF summaries for patients
- [ ] **FHIR/HL7 Integration** — Interoperability with hospital EHR systems
- [ ] **Caregiver Access** — Family members can view patient progress
- [ ] **Medication Interaction Checker** — AI-powered drug interaction alerts
- [ ] **Analytics Dashboard** — Population-level compliance and outcome insights for clinics

---

## 👥 Team

**Brainbyte — MSIT**

Built as part of the MSIT (Maharaja Surajmal Institute of Technology) academic project.

---

## 📄 License

This project is private and proprietary. All rights reserved.

---

<p align="center">
  <strong>CareRelay</strong> — Your doctor's plan. Your daily action. ❤️‍🩹
</p>
