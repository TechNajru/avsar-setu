# Avsar Setu (अवसर सेतु) — Level 1 MVP

An India-focused web platform that helps students discover and apply for
scholarships matched to their actual eligibility — state, education level,
category, and family income.

**Stack:** React (Vite) + Tailwind CSS · Node.js + Express · MongoDB + Mongoose · JWT auth

## Project structure

```
avsar-setu/
├── backend/          Express API + MongoDB models
│   ├── config/        DB connection
│   ├── models/        User, Scholarship (Mongoose schemas)
│   ├── middleware/     JWT auth guard, centralized error handler
│   ├── routes/         auth, profile, scholarships
│   └── seed/            10 sample real-format Indian scholarships
└── frontend/         React SPA
    ├── src/pages/        Home, Login, Register, Profile, ScholarshipList, ScholarshipDetail
    ├── src/components/  Navbar, ScholarshipCard, FilterBar, ProtectedRoute
    ├── src/context/       AuthContext (JWT session state)
    └── src/api/           Axios instance with auth interceptor
```

## Running it locally

You need Node.js 18+ and a MongoDB connection (local `mongod`, or a free
[MongoDB Atlas](https://www.mongodb.com/atlas) cluster).

**1. Backend**
```bash
cd backend
npm install
cp .env.example .env      # paste your MONGO_URI, set a real JWT_SECRET
npm run seed                # loads 10 sample scholarships into the DB
npm run dev                  # http://localhost:5000
```

**2. Frontend** (new terminal)
```bash
cd frontend
npm install
cp .env.example .env      # VITE_API_URL=http://localhost:5000/api by default
npm run dev                  # http://localhost:5173
```

Open `http://localhost:5173`, register an account, fill in your profile, and
browse `/scholarships`.

## What's actually implemented (Level 1 scope)

- **Auth**: register/login with bcrypt-hashed passwords, JWT issued on
  success, `protect` middleware guards private routes.
- **Profile**: name, state, education level, course, category, family income
  — stored on the User document, editable any time.
- **Search & filter**: `GET /api/scholarships` supports free-text search
  (Mongo text index on title/provider/description) plus filters for state,
  education level, category, and max family income, with pagination.
- **Scholarship cards & detail page**: cards show title, provider, amount,
  a plain-English eligibility summary, and days-to-deadline; the detail page
  breaks eligibility down field-by-field and links to the real application
  page.
- **Responsive UI**: Tailwind, mobile-first grid, no layout that breaks
  below 375px.

## Why it's built to add AI later without a rewrite

This was the brief's explicit requirement, so it shaped two decisions:

1. **Eligibility is structured data, not just text.** Every scholarship
   stores `eligibility.states`, `eligibility.educationLevels`,
   `eligibility.categories`, `eligibility.maxFamilyIncome`, etc. as typed
   fields, alongside a human-readable `eligibilityText` for the UI. An AI
   recommender consumes the same structured fields — it doesn't need a
   separate data model.
2. **There's already a `GET /api/scholarships/recommended` endpoint** that
   does simple rule-based matching against the logged-in student's profile
   today. When you're ready to add an LLM- or embedding-based ranking layer,
   you replace the matching logic *inside that one route handler* — the
   frontend, auth, and schemas don't change at all.

## Known gaps in this MVP (intentional, for a Level 1 scope)

- No email verification or password reset flow.
- No admin panel to add/edit scholarships — they're seeded via script.
  (Level 2 candidate.)
- No "saved/bookmarked scholarships" feature yet.
- Rule-based matching in `/recommended` isn't wired into the UI yet — it's
  built and testable via API, but there's no frontend page consuming it.
  That's a natural next step before the AI layer.
