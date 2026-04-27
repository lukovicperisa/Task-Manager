# Kanban Task Board

A web-based Kanban task board where multiple registered users collaborate on a shared board. Users create tasks (title + description) and drag-and-drop them across three columns: **To-Do → In Progress → Done**.

## Tech Stack

- **Frontend**: React 18 + TypeScript, Vite, `@hello-pangea/dnd`, React Router v6, CSS Modules
- **Backend**: Node.js 18+, Express.js, SQLite via `better-sqlite3`
- **Auth**: JWT (`jsonwebtoken`) + bcrypt
- **Testing**: Vitest + Supertest (backend), Vitest + React Testing Library (frontend)

## Project Structure

```
/
├── client/          # React frontend (Vite)
├── server/          # Express backend
├── package.json     # Root workspace config
└── README.md
```

## Local Setup

### Prerequisites

- Node.js 18+
- npm 8+ (for workspaces support)

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

```bash
cp server/.env.example server/.env
# Edit server/.env and set a strong JWT_SECRET (min 32 chars)
```

### 3. Start development servers

```bash
npm run dev
```

This starts both:
- **Backend** at `http://localhost:3001`
- **Frontend** at `http://localhost:5173`

The Vite dev server proxies `/api` requests to the backend automatically.

## Scripts Reference

| Command | Description |
|---------|-------------|
| `npm run dev` | Start both client and server in watch mode |
| `npm run build` | Build both client and server for production |
| `npm run test` | Run all tests (server then client) |
| `npm run dev --workspace=server` | Start server only |
| `npm run dev --workspace=client` | Start client only |
| `npm run test --workspace=server` | Run backend tests only |
| `npm run test --workspace=client` | Run frontend tests only |

## API Overview

| Method | Path | Description | Auth |
|--------|------|-------------|------|
| POST | `/api/auth/register` | Register new user | No |
| POST | `/api/auth/login` | Login, returns JWT | No |
| GET | `/api/tasks` | List all tasks | Yes |
| POST | `/api/tasks` | Create task | Yes |
| PUT | `/api/tasks/:id` | Update task (title, desc) | Yes |
| PATCH | `/api/tasks/:id/move` | Update status & position | Yes |
| DELETE | `/api/tasks/:id` | Delete task | Yes |

## Features

- **User registration & login** with JWT authentication
- **Shared Kanban board** with three columns: To-Do, In Progress, Done
- **Create, edit, delete tasks** (any logged-in user)
- **Drag-and-drop** tasks between columns and within columns
- **Task detail view** modal with full description, creator, and dates
- **Search/filter** tasks by title in real-time
- **Task count** per column header
