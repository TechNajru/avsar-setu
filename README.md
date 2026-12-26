# Avsar Setu (अवसर सेतु) — MVP + Stages 1–3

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


## Stage 1 — Document upload & auto-fill

Upload a marksheet / income / caste / domicile certificate → text is read →
fields are extracted and validated → student reviews and edits → confirmed values
are saved to the profile → scholarships are matched.

**Flow:** `/documents` → `POST /api/documents` → review form →
`POST /api/documents/:id/confirm` → `/matches` (`GET /api/scholarships/recommended`).

**How extraction works (and what it is not):** Tesseract.js OCR (pretrained, not trained by us)
reads images; `pdfjs-dist` reads text-based PDFs. Extraction is **hand-written regex + keyword rules** — no
machine-learning model is trained or used for parsing. Every field carries a confidence
(high / medium / low / none) from the rule that produced it; a field that isn't found stays empty
and is listed under "Not found on this document". Values are never guessed or filled from defaults.

| Piece | File |
|---|---|
| Upload, type + magic-byte checks, 8 MB cap | `middleware/upload.js` |
| Per-user upload rate limit (20/hour) | `middleware/rateLimit.js` |
| OCR / PDF text | `services/ocrService.js` |
| Rule-based extraction (marksheet, income, caste, domicile) | `services/documentParser.js` |
| Validation, missing fields, overall confidence | `services/documentValidator.js` |
| Eligibility matching (state, level, category, income, gender, marks) | `services/matchService.js` |
| API (upload / list / get / confirm / delete) | `routes/documentRoutes.js` |
| Express app (testable) / process entry | `app.js` / `server.js` |

**Security:** all document routes require JWT and are filtered by `user` (other users get 404);
files are stored under `backend/uploads/<userId>/` with random names and are never served statically;
file contents are sniffed (JPG/PNG/PDF signatures), not just the extension; responses are `no-store`;
`helmet` headers; 500-level error details are hidden in production; rejected uploads are deleted.

**Install / run (Windows PowerShell):**
```powershell
cd backend
npm install          # new deps: helmet, pdfjs-dist (pdf-parse was removed)
npm run dev          # your existing .env is used as-is
```
Optional new `.env` keys (all have defaults — see `.env.example`): `MAX_UPLOAD_MB`, `UPLOADS_PER_HOUR`,
`OCR_LANGS`, `OCR_LANG_PATH`. Frontend: no new packages.
The first image upload downloads ~10 MB of English OCR data into `backend/.tesseract-cache`.

**Tests (synthetic documents only):**
```powershell
cd backend
npm test             # unit tests + end-to-end API test with real OCR
```
The e2e test uses fake in-memory models (no database needed) but the real Express app, auth, upload,
OCR, parser and matcher. It needs internet on first run for OCR data, or set
`OCR_LANG_PATH` to a folder containing `eng.traineddata`. Fixtures live in `backend/tests/fixtures/`
(regenerate with `generate_fixtures.py`; all names/numbers are fake).

**Known limitations:**
- Parsing is rule-based and tuned for common CBSE / state-board / university layouts; unusual formats
  return "Not found" or "Low confidence" — that is what the review step is for.
- Scanned (image-only) PDFs are rejected with a message asking for a JPG/PNG.
- CGPA → % uses the CBSE ×9.5 rule (flagged low confidence); CGPA is preferred over SGPA.
- Handwriting and very poor photos read badly (a heavily degraded test scan extracted nothing and was flagged).
- Tested only on synthetic documents so far — real-document accuracy is unmeasured.
- Files are on local disk, unencrypted; no antivirus scan; rate limiter is in-memory (single server only).
- Matching loads up to 500 open scholarships and scores them in memory.
- Seed deadlines are fixed dates; expired scholarships are hidden from `/matches`.

## Stage 2 — Saved scholarships & "sharpen your matches"

- **Saved scholarships:** bookmark button on every card and detail page (logged-in users), `/saved` page.
  Saved items are re-scored against the *current* profile and keep showing even if you're not eligible
  (failed criteria are shown with ✗), so the shortlist doesn't silently change.
  API: `GET /api/saved`, `GET /api/saved/ids`, `POST /api/saved/:id` (idempotent), `DELETE /api/saved/:id`.
  Model: `models/SavedScholarship.js` (unique per student + scholarship).
- **Sharpen your matches:** `GET /api/scholarships/recommended` now also returns `gaps`
  (`[{ key, label, doc, count }]`) — which profile fields are unknown and how many scholarships each would
  clarify. `/matches` turns that into one-click links like `/documents?type=income_certificate`.
- **Seed script:** deadlines are now relative to the day you seed, and re-seeding **updates in place**
  (matched on title + provider) instead of wiping the collection, so saved bookmarks survive.
  Run `npm run seed` any time to refresh deadlines.

## Stage 3 — Admin panel & deadline reminders

**Admin panel** (`/admin`, admins only)
- List every scholarship including hidden and expired ones; search, filter by Live / Hidden / Expired, paginate.
- Add, edit, hide/show, delete. The form covers all matching rules (states, levels, categories, gender, income cap, min %), so new entries work with the matcher immediately.
- Delete is permanent and also removes students' bookmarks of it. Use **Hide** to take something down reversibly.
- API: `GET/POST /api/admin/scholarships`, `PUT/DELETE /api/admin/scholarships/:id`, `PATCH .../:id/active`, `GET /api/admin/options`. All require a logged-in user with `role: "admin"` (enforced server-side by `adminOnly`).
- **Making someone an admin:** register normally, then run `npm run make-admin -- you@example.com` in `backend/` (add `--revoke` to undo). There is deliberately no way to do this through the website.

**Deadline reminders**
- `/saved` shows a "Closing soon" panel: saved scholarships due in the next 30 days, with days left and an Apply link.
- Opt-in email reminders (checkbox on that panel): one digest email per student when a saved scholarship is **7, 3 or 1 day(s)** away (calendar days, India time). `ReminderLog` ensures each reminder is sent at most once.
- A daily job runs at 09:00 IST inside the server (`node-cron`). Run it by hand with `npm run remind`. Set `REMINDERS_ENABLED=false` on extra instances, or run `npm run remind` from your host's scheduler instead.
- **Email needs SMTP settings** (see `backend/.env.example`; Gmail app passwords work). Without them the job runs in dry-run mode: emails are printed to the console and nothing is marked as sent, so enabling SMTP later loses nothing.
- API: `GET /api/reminders`, `PUT /api/reminders/settings`.

Tests: `node tests/stage3.test.js` (49 checks; no DB or SMTP needed).

## Known gaps (intentional, for a Level 1 scope)

- No email verification or password reset flow.
- ~~No admin panel~~ — done in Stage 3.
- Parser has only been tuned on synthetic documents; real marksheets/certificates will need regex tuning.
- AI ranking not built yet (needs real usage data first).
- ~~Rule-based matching isn't wired into the UI~~ — done in Stage 1 (`/matches`).
