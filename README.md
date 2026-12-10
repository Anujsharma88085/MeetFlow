# MeetFlow — AI-Powered Meeting Intelligence & Action Management Platform

**Turn conversations into completed work.**

MeetFlow is an end-to-end SaaS web application that transforms meeting audio recordings into structured, actionable work. Teams can upload recordings, automatically generate transcripts via Groq Whisper, extract executive summaries, key discussion points, decisions, and action items via Google Gemini, review and confirm those suggestions with human oversight, and track confirmed tasks across Kanban and list views.

---

## Demo

- **Live Application:** [https://meetflow-frontend-d85q.onrender.com](https://meetflow-frontend-d85q.onrender.com)
- **Demo Walkthrough Video:** [Watch MeetFlow Demo (Meetflow.mov)](./Meetflow.mov) ([GitHub Mirror](https://github.com/Anujsharma88085/MeetFlow/blob/main/Meetflow.mov))

---

## 1. Key Features

- **Secure Authentication, Profile & Multi-Workspace Isolation**
  - Registration, login, logout, password visibility toggles, and persistent HTTP-only JWT cookie sessions.
  - Asynchronous password reset flow via `Nodemailer` (`Mailtrap` in development, `Gmail` in production) with SHA-256 hashed single-use tokens.
  - Profile settings with Cloudinary avatar upload/removal and password update.
  - Automatic workspace creation on signup and multi-workspace switching in the sidebar.
- **Team Collaboration & Member Management**
  - Workspace `OWNER`s can add any already-registered MeetFlow user by email via the **Team** page (`POST /api/workspaces/members`).
  - Added teammates switch into the shared workspace from the sidebar workspace selector to view meetings, summaries, decisions, and tasks.
  - Team membership powers **AI assignee matching** (matching Gemini's suggested names against workspace members) and restricts task assignment strictly to workspace members.
  - Role-based access control (`OWNER` vs `MEMBER`) enforced on every backend route; owners can remove members at any time (`DELETE /api/workspaces/members/:userId`), immediately revoking workspace access.
- **Audio Recording Upload & Cloud Storage**
  - Supports MP3, WAV, M4A, and WEBM recordings (configurable up to 25 MB).
  - Validates file extensions, MIME types, and file sizes; stores audio in Cloudinary.
- **Two-Stage Asynchronous AI Pipeline**
  - **Stage 1 — Groq Whisper (`whisper-large-v3-turbo`)**: Transcribes audio recordings and stores full transcript + timestamped segments.
  - **Stage 2 — Google Gemini (`gemini-3.5-flash-lite` / configurable)**: Generates structured executive summaries, main topics, key points, decisions with transcript evidence, and action items with suggested assignees, deadlines, priorities, and confidence scores.
  - **MongoDB-Backed Reliability**: Atomic processing locks prevent duplicate execution; failed jobs preserve transcripts and can be retried without retranscribing; server restarts recover pending/interrupted jobs automatically.
- **Human-in-the-Loop Action Item Review**
  - AI-extracted action items start in `PENDING_REVIEW` and never pollute the task board automatically.
  - Smart assignee matching compares suggested names against workspace members (`SINGLE_MATCH`, `MULTIPLE_MATCHES`, `NO_MATCH`, `UNSPECIFIED`).
  - Owners can edit, assign, set deadlines/priorities, confirm into active tasks, or reject suggestions.
- **Task Management (Kanban & List Views)**
  - View all workspace tasks or filter to **My Tasks**.
  - Drag-free status transitions across `To Do`, `In Progress`, and `Completed`.
  - Filter by status, priority, assignee, deadline (`Overdue`, `Today`, `This Week`, `Upcoming`), and search query.
  - Backend-computed overdue detection and source transcript evidence links.
- **Live Analytics Dashboard**
  - Real-time database-calculated metric cards and Recharts visualizations (Tasks by Status, Tasks by Priority, Meeting Activity over time), recent meetings, and upcoming deadlines.
- **Built-in Demo & Seed Support**
  - Includes a one-click **Try Sample Meeting** option using a bundled transcript (zero AI credits consumed) and an optional CLI seed script (`npm run seed`).

---

## 2. Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Vite, JavaScript, Tailwind CSS v4, React Router DOM, Axios, React Context API, Lucide React, Recharts, React Hot Toast, React Hook Form |
| **Backend** | Node.js, Express.js, Mongoose, JWT (`jsonwebtoken`), `bcryptjs`, Multer, Zod, Helmet, `express-rate-limit`, CORS |
| **Database & Storage** | MongoDB Atlas, Cloudinary (audio files) |
| **AI Services** | Groq SDK (`whisper-large-v3-turbo`), Google Gen AI SDK (`@google/genai`, configurable Gemini Flash model) |
| **Testing** | Vitest, Supertest, React Testing Library |

---

## 3. Architecture Overview

```text
Frontend (React + Vite + Tailwind + Axios)
        │  HTTP-only JWT Cookies (withCredentials: true)
        ▼
Backend (Express REST API)
  ├── Auth & Workspace Middleware (JWT + Membership Verification)
  ├── Zod Input Validation & Centralized Error Handling
  ├── Controllers (thin HTTP handlers)
  └── Services & Workers
        ├── cloudinary.service.js   (Upload & delete audio recordings)
        ├── groq.service.js         (Speech-to-text transcription)
        ├── gemini.service.js       (Structured JSON insight extraction)
        ├── meetingProcessor.service.js (Atomic lock + 2-stage pipeline)
        └── meetingWorker.js        (Startup recovery & background polling)
        │
        ▼
MongoDB Atlas (Users, Workspaces, Meetings, Tasks)
```

---

## 4. Folder Structure

```text
MeetFlow/
├── client/
│   ├── src/
│   │   ├── components/
│   │   │   ├── common/          # Badge, Button, Logo, Modal, PasswordInput, StateViews
│   │   │   ├── layout/          # AppLayout, RouteGuards
│   │   │   └── meetings/        # UploadMeetingModal
│   │   ├── context/             # AuthContext
│   │   ├── pages/               # Landing, Login, Signup, ForgotPassword, ResetPassword, Dashboard, Meetings, MeetingDetails, Tasks, Team, Settings
│   │   ├── services/            # Axios client & error helper
│   │   ├── test/                # Frontend Vitest setup & tests
│   │   ├── utils/               # Date, duration, byte formatters
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── package.json
│   └── vite.config.js
├── server/
│   ├── config/                  # env.js, db.js
│   ├── controllers/             # auth, workspace, meeting, task, dashboard
│   ├── middleware/              # auth, workspace, upload, validate, rateLimiter, errorHandler
│   ├── models/                  # User, Workspace, Meeting, Task
│   ├── routes/                  # REST API route definitions
│   ├── services/                # Business logic & AI/Cloudinary integrations
│   ├── tests/                   # Supertest + Vitest integration tests
│   ├── utils/                   # AppError, asyncHandler, email.js, seed.js
│   ├── validators/              # Zod request schemas
│   ├── views/email/             # HTML email templates (passwordReset, welcome)
│   ├── workers/                 # meetingWorker.js
│   ├── app.js
│   ├── server.js
│   ├── .env.example
│   └── package.json
├── .gitignore
└── README.md
```

---

## 5. Prerequisites & External Service Setup

- **Node.js** `>= 20.x` and **npm** `>= 10.x`
- **MongoDB Atlas**: Create a free M0 cluster, add a database user, configure Network Access (allow your IP or `0.0.0.0/0` for Render), and copy the `mongodb+srv://...` connection string.
- **Groq API Key**: Create an account at [console.groq.com](https://console.groq.com) and generate an API key (`GROQ_API_KEY`).
- **Google Gemini API Key**: Generate an API key in [Google AI Studio](https://aistudio.google.com) (`GEMINI_API_KEY`) and configure `GEMINI_MODEL` (e.g., `gemini-3.5-flash-lite`) and optional `GEMINI_FALLBACK_MODELS`.
- **Cloudinary**: Create a free account at [cloudinary.com](https://cloudinary.com) and copy `Cloud Name`, `API Key`, and `API Secret`.
- **SMTP Email (Optional, for Forgot Password)**: Configure [Mailtrap](https://mailtrap.io) (`MAILTRAP_USER`, `MAILTRAP_PASS`) in development or Gmail App Password (`EMAIL_USERNAME`, `EMAIL_PASSWORD`) in production.

---

## 5.1 Team Collaboration & Role Permissions

MeetFlow isolates all meetings, transcripts, and tasks per workspace and enforces role-based permissions on every API endpoint:

| Capability | `OWNER` | `MEMBER` |
| --- | --- | --- |
| View workspace meetings, summaries, decisions & transcripts | Yes | Yes |
| View workspace tasks & **My Tasks** | Yes | Yes |
| Update status (`To Do` → `In Progress` → `Completed`) on own assigned tasks | Yes | Yes |
| Rename workspace & add/remove registered members by email | Yes | No |
| Upload, edit transcript, regenerate AI insights, retry, or delete meetings | Yes | No |
| Review, edit, confirm, or reject AI-extracted action items | Yes | No |
| Edit any task or delete confirmed tasks | Yes | No |

### Typical Team Workflow
1. Teammates register their own MeetFlow accounts.
2. The workspace `OWNER` opens **Team** and adds teammates by their registered email address.
3. Added members select the shared workspace from the top-left **Workspace switcher** in the sidebar.
4. When a meeting is processed, Gemini's `suggestedAssigneeName` is automatically compared against the workspace's member list during human review.
5. The `OWNER` confirms and assigns tasks to teammates, who then track and update their task statuses in **Tasks**.

---

## 6. Environment Configuration

### Backend (`server/.env`)
Copy `server/.env.example` to `server/.env` and fill in your credentials:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/meetflow?retryWrites=true&w=majority
JWT_SECRET="replace-with-a-long-random-secret"
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
GROQ_API_KEY=
GROQ_TRANSCRIPTION_MODEL=whisper-large-v3-turbo
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_FALLBACK_MODELS=gemini-3.5-flash,gemini-3-flash-preview
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_CALLBACK_URL=http://localhost:5000/api/auth/google/callback
APP_NAME=MeetFlow
EMAIL_FROM=noreply@meetflow.app
MAILTRAP_HOST=sandbox.smtp.mailtrap.io
MAILTRAP_PORT=587
MAILTRAP_USER=
MAILTRAP_PASS=
EMAIL_USERNAME=
EMAIL_PASSWORD=
MAX_AUDIO_SIZE_MB=25
```

> **Note:** If `JWT_SECRET` contains special characters such as `#`, wrap the value in double quotes (`"..."`) so `dotenv` does not treat `#` as an inline comment.

### Frontend (`client/.env`)
Copy `client/.env.example` to `client/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

---

## 7. Local Development Setup

### Install dependencies

```bash
cd server && npm install
cd ../client && npm install
```

### (Optional) Seed demo workspace data

```bash
cd server && npm run seed
```

Demo accounts created by the seed script:
- Owner: `alex@meetflow.demo` / `DemoUser123!`
- Member: `priya@meetflow.demo` / `DemoUser123!`

### Start the backend

```bash
cd server && npm run dev
```

The API listens on `http://localhost:5000` (health check: `GET /api/health`).

> **macOS Port 5000 Note:** macOS AirPlay Receiver (`ControlCenter`) listens on port `5000` by default, which can return `403 Forbidden` to local API requests. If you see `403` on port `5000`, either disable **AirPlay Receiver** in macOS System Settings or set `PORT=5001` in `server/.env` and `VITE_API_URL=http://localhost:5001/api` in `client/.env`.

### Start the frontend

```bash
cd client && npm run dev
```

Open `http://localhost:5173` in your browser.

---

## 8. Testing

### Backend integration tests (Vitest + Supertest)

```bash
cd server && npm test
```

### Frontend component tests (Vitest + Testing Library)

```bash
cd client && npm test
```

### Production frontend build check

```bash
cd client && npm run build
```

---

## 9. REST API Reference

| Group | Method & Path | Description |
| --- | --- | --- |
| **Health** | `GET /api/health` | Service and MongoDB status |
| **Auth** | `POST /api/auth/register` | Register user + auto-create workspace |
| | `POST /api/auth/login` | Login and set HTTP-only JWT cookie |
| | `POST /api/auth/logout` | Clear auth cookie |
| | `GET /api/auth/google` | Initiate Google OAuth 2.0 flow |
| | `GET /api/auth/google/callback` | Verify Google callback & issue HTTP-only JWT cookie |
| | `POST /api/auth/forgot-password` | Queue async password reset email |
| | `POST /api/auth/reset-password/:token` | Reset password with token & sign in |
| | `GET /api/auth/me` | Current user, active workspace, and workspaces |
| | `PATCH /api/auth/profile` | Update user name and job title |
| | `POST /api/auth/profile/avatar` | Upload/replace profile photo (Cloudinary) |
| | `DELETE /api/auth/profile/avatar` | Remove profile photo |
| | `PATCH /api/auth/password` | Update account password |
| **Workspaces** | `GET /api/workspaces` | List user workspaces |
| | `POST /api/workspaces/switch` | Switch active workspace |
| | `GET /api/workspaces/current` | Active workspace details |
| | `PATCH /api/workspaces/current` | Rename workspace (Owner) |
| | `GET /api/workspaces/members` | List workspace members |
| | `POST /api/workspaces/members` | Add registered user by email (Owner) |
| | `DELETE /api/workspaces/members/:userId` | Remove member (Owner) |
| **Meetings** | `POST /api/meetings/upload` | Upload audio (`multipart/form-data`, `audio` field) |
| | `POST /api/meetings/sample` | Create bundled demo meeting (Owner) |
| | `GET /api/meetings` | Search, filter, sort, paginate meetings |
| | `GET /api/meetings/:meetingId` | Meeting details & task counts |
| | `GET /api/meetings/:meetingId/status` | Poll processing status & stage |
| | `PATCH /api/meetings/:meetingId/transcript` | Edit transcript (Owner) |
| | `POST /api/meetings/:meetingId/regenerate` | Regenerate AI insights preserving confirmed tasks (Owner) |
| | `POST /api/meetings/:meetingId/retry` | Retry failed processing (Owner) |
| | `DELETE /api/meetings/:meetingId` | Delete meeting, tasks, and Cloudinary audio (Owner) |
| **Action Items** | `GET /api/meetings/:meetingId/action-items` | List extracted items with assignee match suggestions |
| | `PATCH /api/action-items/:actionItemId` | Edit draft item / assign member (Owner) |
| | `POST /api/action-items/:actionItemId/confirm` | Confirm item into active task (Owner) |
| | `POST /api/action-items/:actionItemId/reject` | Reject AI suggestion (Owner) |
| **Tasks** | `GET /api/tasks` | List confirmed workspace tasks with filters |
| | `GET /api/tasks/my-tasks` | List confirmed tasks assigned to current user |
| | `GET /api/tasks/:taskId` | Get task details |
| | `PATCH /api/tasks/:taskId` | Update task (Owner) or own task status (Member) |
| | `DELETE /api/tasks/:taskId` | Delete task (Owner) |
| **Dashboard** | `GET /api/dashboard/stats` | Workspace KPIs & Recharts datasets |
| | `GET /api/dashboard/recent-meetings` | Latest 5 meetings |
| | `GET /api/dashboard/upcoming-tasks` | Nearest upcoming & overdue deadlines |

---

## 10. Deployment Guide (Render & Vercel)

### Backend on Render
1. Create a **Web Service** connected to the repository with Root Directory `server`.
2. Build command: `npm install`
3. Start command: `npm start`
4. Set all environment variables from `server/.env.example`, setting:
   - `NODE_ENV=production`
   - `CLIENT_URL=https://<your-vercel-domain>.vercel.app`
5. Ensure MongoDB Atlas Network Access allows connections from Render.

### Frontend on Vercel
1. Import the repository into **Vercel** with Root Directory `client`.
2. Framework preset: **Vite** (`npm run build`, output directory `dist`).
3. Set `VITE_API_URL=https://<your-render-backend>.onrender.com/api`.
4. Add a `vercel.json` rewrite if serving SPA sub-routes directly:
   `{ "rewrites": [{ "source": "/(.*)", "destination": "/" }] }`.

---

## 11. Known Limitations

- Audio uploads are limited to a single file per meeting up to `MAX_AUDIO_SIZE_MB` (default 25 MB) and formats MP3, WAV, M4A, or WEBM.
- Team invitations add already-registered MeetFlow users by email rather than sending outbound email invites.
- Background job recovery runs inside the single Express process via a MongoDB lock + interval scanner rather than a separate Redis queue.
