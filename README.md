# Collage Connect

A full-stack campus collaboration application built with **Next.js + Flask** for role-based student and faculty workflows, messaging, groups, attendance, announcements, and AI-assisted utilities.

## Table Of Contents
- [Overview](#overview)
- [Core Features](#core-features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [API Overview](#api-overview)
- [Troubleshooting](#troubleshooting)
- [Security Notes](#security-notes)

## Overview
Collage Connect provides a unified campus collaboration experience with:
- Role-aware onboarding (`student`, `teacher`, `admin`, `superadmin`)
- Group and direct messaging
- Clubs, friends, and announcements
- Attendance and syllabus workflows
- Resource/file flows backed by MongoDB + GridFS
- WebRTC signaling support via Socket.IO
- AI endpoints for chat and document-related operations

## Core Features
- Role-based authentication and profile setup
- Group spaces with chat, files, and member management
- Direct messaging with presence and delivery state
- Club discovery and joining workflows
- Announcements and moderation workflows
- Attendance tracking and class-teacher flows
- Syllabus tracking and class-level updates
- AI assistant endpoints and upload support

## Tech Stack
| Layer | Technology |
| --- | --- |
| Frontend | Next.js 14, React 18, TypeScript |
| UI | Tailwind CSS, Radix UI, shadcn-style components |
| Backend | Flask, Flask-CORS, Flask-SocketIO |
| Auth/Integration | Firebase Web SDK, Firebase Admin SDK |
| Database | MongoDB Atlas |
| File Storage | GridFS |
| Realtime Signaling | Socket.IO |

## Architecture
```text
Frontend (Next.js)  <----HTTP/REST---->  Backend (Flask Blueprints)
       |                                            |
       +------- Socket.IO (WebRTC signaling) -------+
                                                    |
                                                    v
                                          MongoDB Atlas + GridFS
                                                    |
                                                    v
                                             Firebase Admin
```

## Project Structure
```text
collage-connect/
|- Frontend/
|  |- app/
|  |- components/
|  |- hooks/
|  |- lib/
|  |- services/
|  `- package.json
|- Backend/
|  |- app/
|  |  |- routes/
|  |  |- controllers/
|  |  |- middleware/
|  |  |- services/
|  |  `- utils/
|  |- run.py
|  `- requirements.txt
|- db/
|  `- mongo.py
`- README.md
```

## Getting Started
### Prerequisites
- Node.js 18+
- Python 3.11 or 3.12
- npm
- pip

### 1) Clone And Install
```bash
git clone <your-repo-url>
cd collage-connect
```

### 2) Backend Setup
```bash
cd Backend
python -m venv .venv
# Windows PowerShell
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python run.py
```
Backend default URL: `http://127.0.0.1:5000`

### 3) Frontend Setup
```bash
cd Frontend
npm install
npm run dev
```
Frontend default URL: `http://localhost:3000`

## Environment Variables
Use separate env files for backend and frontend:
- `Backend/.env`
- `Frontend/.env.local` (or `Frontend/.env`)

### Backend (`Backend/.env`)
```env
# Core backend
PORT=5000
SOCKET_CORS_ALLOWED_ORIGINS=http://localhost:3000
MONGO_URI=mongodb+srv://username:password@cluster.mongodb.net/?appName=YourApp

# SMTP / OTP mail
SMTP_EMAIL=your-smtp-email@example.com
SMTP_PASSWORD=your-smtp-app-password
SMTP_SERVER=smtp.gmail.com
SMTP_PORT=587

# Storage / integrations
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your-supabase-service-role-key
SUPABASE_BUCKET=notes
FIREBASE_STORAGE_BUCKET=your-project.appspot.com

# Firebase token verification override (optional)
FIREBASE_PROJECT_ID=your-firebase-project-id
GOOGLE_CLOUD_PROJECT=your-gcp-project-id

# AI providers
GEMINI_API_KEY=your-gemini-api-key
VERCEL_AI_API_KEY=your-vercel-ai-api-key
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_CONNECT_TIMEOUT=5
OLLAMA_READ_TIMEOUT=90
```

### Frontend (`Frontend/.env.local`)
```env
# Backend URL
NEXT_PUBLIC_API_URL=http://127.0.0.1:5000
NEXT_PUBLIC_BACKEND_URL=http://127.0.0.1:5000

# Firebase web app (core required)
NEXT_PUBLIC_FIREBASE_API_KEY=your-firebase-api-key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your-project-id

# Firebase web app (recommended)
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
NEXT_PUBLIC_FIREBASE_DATABASE_URL=https://your-project-default-rtdb.firebaseio.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your-firebase-messaging-sender-id
NEXT_PUBLIC_FIREBASE_APP_ID=your-firebase-app-id
NEXT_PUBLIC_FIREBASE_VAPID_KEY=your-firebase-web-push-vapid-key

# Realtime/WebRTC options
NEXT_PUBLIC_SIGNALING_URL=http://127.0.0.1:5000
NEXT_PUBLIC_SOCKET_PATH=/socket.io
NEXT_PUBLIC_SOCKET_WITH_CREDENTIALS=false
NEXT_PUBLIC_WEBRTC_FORCE_RELAY=false
NEXT_PUBLIC_WEBRTC_ICE_SERVERS=[]
```

### Firebase Admin Credentials
Place Firebase Admin JSON at:
- `Backend/serviceAccountKey.json`

## API Overview
High-level route groups:
- `/api/auth/*`
- `/api/admin/*`
- `/api/superadmin/*`
- `/api/teacher/*`
- `/api/groups/*`
- `/api/messaging/*`
- `/api/friends/*`
- `/api/clubs/*`
- `/api/announcements/*`
- `/api/resources/*`
- `/api/summary/*`
- `/api/ai/*`
- `/api/public/users/*`
- `/api/public/groups/*`

Socket.IO signaling events are handled by the backend signaling server and include participant join/leave/watch and peer signaling relay events.

## Troubleshooting
- `401 Invalid token`: ensure frontend sends `Authorization: Bearer <firebase-id-token>`.
- Frontend cannot reach backend: verify `NEXT_PUBLIC_API_URL` / `NEXT_PUBLIC_BACKEND_URL`.
- Socket issues: verify backend is running and signaling URL/CORS values match.
- Upload or file preview errors: verify MongoDB connection and GridFS availability.
- Firebase errors: verify `Backend/serviceAccountKey.json` and frontend Firebase env values.

## Security Notes
- Never commit real secrets to Git.
- Keep `.env*` files ignored.
- Rotate credentials if previously exposed.
- Use secret managers for production deployments.
