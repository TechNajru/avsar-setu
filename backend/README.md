# Avsar Setu — Backend

Node.js + Express + MongoDB API for the Avsar Setu scholarship platform.

## Setup

```bash
cd backend
npm install
cp .env.example .env   # then edit MONGO_URI / JWT_SECRET if needed
npm run seed            # loads 10 sample India scholarships into the DB
npm run dev              # starts on http://localhost:5000
```

Requires a running MongoDB instance (local `mongod`, or a free MongoDB Atlas cluster — just paste its connection string into `MONGO_URI`).

## API Endpoints

| Method | Route | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | No | Register a student |
| POST | `/api/auth/login` | No | Login, returns JWT |
| GET | `/api/auth/me` | Yes | Get logged-in user |
| GET | `/api/profile` | Yes | Get profile |
| PUT | `/api/profile` | Yes | Update profile (state, educationLevel, course, category, familyIncome) |
| GET | `/api/scholarships` | No | List/search/filter scholarships (`?search=&state=&educationLevel=&category=&maxIncome=&page=&limit=`) |
| GET | `/api/scholarships/:id` | No | Scholarship details |
| GET | `/api/scholarships/recommended` | Yes | Scholarships matched to the logged-in student's profile |

## Architecture notes (why it's built this way)

- **Rule-based matching now, AI-ready later**: `GET /api/scholarships/recommended` currently does simple field matching (state/education level/category/income) against the user's profile. It's isolated in one route handler — when you're ready to add AI-powered ranking, you swap the matching logic inside that one function (e.g. call an LLM/embedding service to re-rank the filtered list) without touching the frontend, auth, or data model at all.
- **Eligibility as structured data**: each scholarship stores eligibility as typed fields (`states`, `educationLevels`, `categories`, `maxFamilyIncome`) *and* a human-readable `eligibilityText` for display. This is what makes both filtering and future AI matching possible — the AI layer would just consume the same structured fields.
- **JWT auth, stateless**: no server-side sessions, so the API scales horizontally without needing sticky sessions or a shared session store.
