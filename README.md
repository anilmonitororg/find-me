# Pin2Meet — Private PIN Group Chat for Crowds & Phone-Free Zones

**Live Deployment:** [https://pin2meet.xpertbite.in](https://pin2meet.xpertbite.in)

**Pin2Meet** is a responsive Next.js (TypeScript/TSX) + MongoDB + Socket.IO web application built for crowded events, festivals, stations, and venues where phones aren't allowed.

Anyone can save their group's names and phone numbers with a **4–6 digit numeric PIN** without creating an account. Later, anyone in the group can open **Pin2Meet** on any phone, enter their registered **Phone Number + PIN**, and automatically open their private group chat — see everyone's numbers, tap to call, see how many people are active right now, and message instantaneously. Only the group creator can delete the chat when everyone reconnects, moving the record into the **Super Admin Bin** (and the creator can restore it within 30 days).

---

## Key Features

### Public Experience (No User Login Required)
- **No Account Signup:** Public landing page explains the workflow clearly and lets anyone create or open a group chat immediately.
- **Create Group Record:** Add the **Creator Name & Phone**, dynamically add an unlimited list of **Members (Name + Phone)**, optional **Group/Event Title** and **Meetup Spot Note**, and set a **4 to 6 digit numeric PIN**.
- **Phone + PIN Auto-Open Chat:** Any registered member can log in from any phone using their phone number (supports local `10-digit`, leading `0`, and `+91` normalization) + PIN, opening the private chat automatically.
- **View Numbers & One-Tap Call:** Inside the chat, everyone sees all group members' names, phone numbers, online indicators, and direct `tel:` **Call Now** buttons (responsive right sidebar on desktop, slide-over drawer on mobile).
- **Live Active Count & Real-Time Chat:** Powered by **Socket.IO** (`Instant Live`) with automatic serverless `Live Sync` fallback on Vercel, showing active members (`online / total`), typing indicators, and instant message delivery.
- **Creator-Only Delete + "No Record Found" Prompt:** Only the person who created the group (verified by creator phone + PIN) can delete the chat. Deletion disconnects live sockets, moves the group to the **Super Admin Bin**, and subsequent login attempts with those numbers show **"No record found"** with a shortcut to create a new record.

### Super Admin Dashboard (`/admin`)
- **Login Protected:** Only administrators authenticate via `/admin` (HTTP-only HMAC-signed cookie + `scrypt` password hashing).
- **Real-Time Overview:** Live metrics for Active Groups, Active Members, Online Now, Messages Sent, and Deleted in Bin.
- **Bin & Lifecycle Controls:** Inspect chats deleted by creators or admins (`Deleted by Creator` / `Deleted by Super Admin`), view full message transcripts, **Restore** back to Active, **Purge Forever**, or **Empty Bin**.
- **Helpdesk Tools:** Search by name, phone, or group code (`P2M-XXXX`), reset a group's PIN, broadcast `[Admin Notice]` messages into a live chat, view Audit Logs, update Admin Password, and export full JSON backups.

---

## Tech Stack

- **Frontend & API:** Next.js 16 (App Router, TypeScript / TSX), React 19, Tailwind CSS v4, Lucide Icons
- **Database:** MongoDB with Mongoose (`MONGODB_URI` for Atlas/external MongoDB, or automatic persistent local `./data/mongo` via `mongodb-memory-server` for local dev)
- **Real-Time Engine:** Socket.IO (`server.ts`) + built-in serverless REST live-sync fallback (`/api/groups/messages`, `/api/groups/heartbeat`) for zero-config Vercel deployments
- **Testing:** Node native test runner (`tsx --test`)

---

## Quick Start (Local Development)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment (Optional Locally)
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```
- If `MONGODB_URI` is left blank locally, **Pin2Meet** automatically starts a persistent local MongoDB instance inside `./data/mongo`.
- Default Super Admin login (unless overridden in `.env.local`):
  - **URL:** `http://localhost:3000/admin`
  - **Username:** `admin`
  - **Password:** `FindMe@2026`

### 3. Run Development Server
```bash
npm run dev
```
Open `http://localhost:3000` (Public App) or `http://localhost:3000/admin` (Super Admin Dashboard).

### 4. Production Build & Run (Custom Node Server with Full Socket.IO)
```bash
npm run build
npm start
```

### 5. Run Integration Tests & Typecheck
```bash
npm run typecheck
npm test
```

---

## Deploying to Vercel

This repository is structured to deploy directly to **Vercel** out of the box (`vercel.json` + `next.config.ts` with `outputFileTracingExcludes` so `mongodb-memory-server` and `./data` are excluded from serverless function bundles).

### Step 1: Set Up MongoDB Atlas
Vercel Serverless Functions are stateless and read-only, so set a MongoDB connection string (for example, a free **MongoDB Atlas** cluster).

### Step 2: Import Repo on Vercel & Add Environment Variables
In **Vercel Project Settings → Environment Variables**, configure:

| Variable | Required on Vercel | Description |
| --- | --- | --- |
| `MONGODB_URI` | **Yes** | Your MongoDB Atlas connection string (`mongodb+srv://...`) |
| `SESSION_SECRET` | **Yes (Recommended)** | Long random secret for signing member & admin HMAC tokens |
| `ADMIN_USERNAME` | Optional | Initial Super Admin username (defaults to `admin`) |
| `ADMIN_PASSWORD` | Optional | Initial Super Admin password (defaults to `FindMe@2026`) |
| `NEXT_PUBLIC_SOCKET_URL` | Optional | External Socket.IO server URL (see below) |

### Step 3: Real-Time Modes on Vercel
1. **Zero-Config Vercel Serverless Mode (Default):**
   If `NEXT_PUBLIC_SOCKET_URL` is not set, `ChatRoom` and `AdminDashboard` detect that Vercel Serverless does not host `/socket.io` and seamlessly switch to built-in **Live Sync** (`GET/POST /api/groups/messages`, `POST /api/groups/heartbeat`), keeping messaging, active user counts, creator deletion detection, and admin updates working cleanly on Vercel with zero extra servers.
2. **Optional Hybrid WebSocket Mode (Vercel + External `server.ts`):**
   If you want persistent WebSocket connections alongside Vercel, deploy `server.ts` (`npm run build && npm start`) on Railway, Render, or Fly.io with the same `MONGODB_URI` and `SESSION_SECRET` plus `ALLOWED_ORIGINS=https://your-app.vercel.app`, and set `NEXT_PUBLIC_SOCKET_URL=https://your-socket-server-url` in Vercel.

---

## Self-Hosting Full Node + Socket.IO Server (Render / Railway / VPS)

Because `server.ts` serves both Next.js and Socket.IO on a single port (`PORT`, default `3000`):
- **Install Command:** `npm install`
- **Build Command:** `npm run build`
- **Start Command:** `npm start`
- **Environment Variables:** `MONGODB_URI`, `SESSION_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`

---

## Project Structure

```text
├── server.ts                          # Custom Node HTTP + Next.js + Socket.IO server
├── vercel.json                        # Vercel Next.js deployment configuration
├── next.config.ts                     # Next.js config & serverless tracing exclusions
├── src/
│   ├── app/
│   │   ├── page.tsx                   # Public Pin2Meet home route (/)
│   │   ├── admin/page.tsx             # Super Admin dashboard route (/admin)
│   │   └── api/
│   │       ├── health/route.ts        # Server health & Mongo mode endpoint
│   │       ├── groups/                # Group create, Phone+PIN login, session, messages, heartbeat, delete
│   │       └── admin/                 # Admin auth, dashboard, group inspect/pin/broadcast/restore/purge, export
│   ├── components/
│   │   ├── PublicApp.tsx              # Public landing, Create Record & Phone+PIN Login UI
│   │   ├── ChatRoom.tsx               # Responsive private chat, call drawer & creator controls
│   │   └── AdminDashboard.tsx         # Responsive Super Admin dashboard, Bin & audit logs
│   ├── lib/
│   │   ├── auth.ts                    # Phone normalization, scrypt PIN hashing, HMAC tokens, rate limit
│   │   ├── mongodb.ts                 # MongoDB Atlas / local persistent MongoDB connector
│   │   ├── models.ts                  # Mongoose schemas, queries & audit logging
│   │   ├── presence.ts                # Live Socket.IO room & active-user state
│   │   └── routeAuth.ts               # API route auth guards
│   └── types/findme.ts                # Shared TypeScript interfaces
├── flutter_app/                       # Minimal Flutter mobile app (Create + Open Chat)
└── tests/
    └── integration.test.ts            # End-to-end integration tests (Next.js + MongoDB + Socket.IO)
```

---

## Flutter Mobile App (`flutter_app/`)

A clean, minimal Flutter app focused strictly on **Open Chat** and **Create** (plus viewing group contacts, calling, and creator delete) using the same backend APIs:

```bash
cd flutter_app
flutter pub get
flutter run
```

By default the Flutter app connects directly to **`https://pin2meet.xpertbite.in`** (configurable via `--dart-define=API_BASE_URL=...` or the in-app server icon).
