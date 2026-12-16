# TaskVault — Personal To-Do App

A multi-user personal task management web application built with **React.js**, **Node.js / Express.js**, and **MongoDB**. Every user signs in to their own private account and can access, manage, search, and filter only their own tasks.

---

## Key Features

- **User Accounts & Authentication**
  - Register a new personal account, sign in, and log out securely using JWT authentication and `bcryptjs` password hashing.
  - No admin role, no task sharing, and no assigning tasks to other users.
- **Task Management**
  - Create, view details, edit, and delete personal tasks.
  - Mark tasks as complete or reopen completed tasks at any time.
- **Rich Task Details**
  - Each task includes a **title**, **description**, **priority** (`low`, `medium`, `high`), and **due date & time**.
- **Task Overview, Search & Filtering**
  - Interactive overview counters for **All**, **Pending**, **Upcoming**, **Overdue**, and **Completed** tasks.
  - Search tasks by title or description, filter by status or priority, and sort by due date, priority, or creation time.
- **Profile & Password Management**
  - View and update basic profile details (`name`, `email`, `bio`).
  - Change account password after verifying the current password.
- **Backend-Enforced User Privacy**
  - Every task document stores a required `user` reference (`ObjectId` pointing to `User`).
  - Every task query, update, completion toggle, and delete operation on the server explicitly filters by `{ _id, user: req.user._id }`, preventing users from viewing or modifying anyone else's tasks even via direct API calls.

---

## Technology Stack

- **Frontend:** React.js (Vite, React Router, Lucide Icons, custom CSS)
- **Backend:** Node.js, Express.js, Helmet, CORS, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`
- **Database:** MongoDB with Mongoose ODM
- **Testing:** Node.js built-in test runner (`node --test`), Supertest, `mongodb-memory-server`

---

## Project Structure

```text
todo-app/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   └── db.js               # MongoDB connection helper
│   │   ├── controllers/
│   │   │   ├── authController.js   # Register, login, logout, current user
│   │   │   ├── profileController.js# View/update profile & change password
│   │   │   └── taskController.js   # CRUD, overview counts, search/filter/sort
│   │   ├── middleware/
│   │   │   ├── auth.js             # JWT verification middleware (protect)
│   │   │   └── errorHandler.js     # Centralized Express error handling
│   │   ├── models/
│   │   │   ├── Task.js             # Task schema with required user owner ref
│   │   │   └── User.js             # User schema with bcrypt password hashing
│   │   ├── routes/
│   │   │   ├── authRoutes.js
│   │   │   ├── profileRoutes.js
│   │   │   └── taskRoutes.js
│   │   ├── app.js                  # Express app configuration
│   │   └── server.js               # Database connection & HTTP server entry
│   ├── tests/
│   │   ├── api.test.js             # Full MongoDB integration tests
│   │   └── controllers.test.js     # Fast API, validation & privacy tests
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/client.js           # Fetch API wrapper with Bearer token auth
│   │   ├── components/             # Navbar, OverviewCards, Filters, Modals
│   │   ├── context/AuthContext.jsx # Auth state & session persistence
│   │   ├── pages/                  # Login, Register, Dashboard, Profile
│   │   ├── styles/index.css        # Responsive UI styling
│   │   ├── utils/dateUtils.js      # Date formatting & overdue helpers
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
├── .gitignore
└── README.md
```

---

## How User Accounts & Private Tasks Are Handled

1. **Authentication Flow:**
   - Passwords are never stored in plain text; `User` hashes passwords with a salt using `bcryptjs` before saving to MongoDB.
   - On registration or login, the backend issues a signed JWT containing only the user's ID.
   - Protected routes run the `protect` middleware, which validates the `Authorization: Bearer <token>` header and loads `req.user` from MongoDB.
2. **Task Ownership & Privacy Enforcement:**
   - The `Task` schema defines `user: { type: ObjectId, ref: 'User', required: true, index: true }`.
   - When creating a task, `taskController.createTask` sets `user: req.user._id` on the server and ignores any `user` field sent by a client.
   - All read, update, toggle, and delete endpoints query `Task.findOne({ _id: req.params.id, user: req.user._id })` or `Task.find({ user: req.user._id, ... })`. Requests targeting another user's task ID return `404 Task not found`.
   - There are no admin accounts, shared boards, or cross-user task assignments.

---

## Environment Variables

Create `backend/.env` from `backend/.env.example` (never commit `.env` files or real secrets):

| Variable | Description | Example Placeholder |
| --- | --- | --- |
| `PORT` | Backend server port | `5000` |
| `MONGODB_URI` | MongoDB connection string (local or Atlas) | `mongodb://127.0.0.1:27017/personal_todo_app` |
| `JWT_SECRET` | Secret key used to sign JWT tokens | `replace_with_a_strong_random_secret_string` |
| `JWT_EXPIRES_IN` | Token expiration duration | `7d` |
| `CLIENT_URL` | Allowed frontend origin for CORS | `http://localhost:5173` |

Optional `frontend/.env` (from `frontend/.env.example`):

| Variable | Description | Example Placeholder |
| --- | --- | --- |
| `VITE_API_URL` | Backend API base URL (defaults to `/api` via Vite proxy in dev) | `http://localhost:5000/api` |

---

## Installation & Running Locally

### Prerequisites

- **Node.js** (v18+ recommended) and **npm**
- **MongoDB** running locally (`mongodb://127.0.0.1:27017`) or a **MongoDB Atlas** cluster URI

### 1. Configure & Start the Backend

```bash
cd backend
npm install
cp .env.example .env
# Edit backend/.env to set your MONGODB_URI and a strong JWT_SECRET
npm run dev
```

The backend API will run at `http://localhost:5000`.

### 2. Configure & Start the Frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

The React app will run at `http://localhost:5173` (proxying `/api/*` requests to `http://localhost:5000`).

### 3. Run Automated Backend Tests

Run the fast controller, validation, and user-privacy isolation test suite:

```bash
cd backend
npm test
```

You can also run the full MongoDB integration test suite (`tests/api.test.js`, which uses `TEST_MONGODB_URI` if provided or `mongodb-memory-server` otherwise):

```bash
cd backend
npm run test:integration
```

---

## API Endpoints Summary

### Auth (`/api/auth`)
- `POST /api/auth/register` — Register a new user account
- `POST /api/auth/login` — Authenticate and receive a JWT token
- `POST /api/auth/logout` — Log out the current session
- `GET /api/auth/me` — Get the authenticated user's details

### Profile (`/api/profile`, requires auth)
- `GET /api/profile` — View profile details
- `PUT /api/profile` — Update `name`, `email`, and `bio`
- `PUT /api/profile/password` — Change password (verifies `currentPassword`)

### Tasks (`/api/tasks`, requires auth, strictly scoped to `req.user._id`)
- `GET /api/tasks` — List user tasks (`search`, `status`, `priority`, `sort`) + `overview` counts
- `GET /api/tasks/overview` — Get counts (`total`, `pending`, `completed`, `overdue`, `upcoming`)
- `POST /api/tasks` — Create a new personal task
- `GET /api/tasks/:id` — Get a single task owned by the user
- `PUT /api/tasks/:id` — Edit a task owned by the user
- `PATCH /api/tasks/:id/toggle` — Mark task complete or reopen it
- `DELETE /api/tasks/:id` — Delete a task owned by the user

---

## Screenshots

> Add screenshots of the Sign In page, Task Dashboard (with overview cards & filters), Create/Edit Task modal, and Profile page here after running the application locally.
> <img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/f6b689d1-e111-4e5c-8980-a9a8c2075e4a" />
<img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/d0d8a5fe-b724-4755-96fc-8bd6b33b02e8" />


