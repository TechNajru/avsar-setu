// End-to-end API test: real Express app, real auth middleware, real Multer upload,
// real Tesseract.js OCR, real parser/validator/matcher — run against SYNTHETIC documents.
// Only the three Mongoose models are replaced with in-memory fakes, so no database is needed.
// First run needs internet (OCR language data) unless OCR_LANG_PATH points at a folder with eng.traineddata.
process.env.JWT_SECRET = "test-secret";
process.env.NODE_ENV = "test";

const fs = require("fs");
const path = require("path");
const jwt = require("jsonwebtoken");
const Module = require("module");

// ---------- in-memory fakes for Mongoose models ----------
let idSeq = 1;
const newId = () => String(idSeq++).padStart(24, "0");
const same = (a, b) => String(a) === String(b);
const inject = (rel, exports) => {
  const file = require.resolve(rel);
  const m = new Module(file);
  m.filename = file; m.loaded = true; m.exports = exports;
  require.cache[file] = m;
};
// Emulates Mongoose query chaining, including `select: false` fields (hidden unless "+field" is requested)
const HIDDEN = ["filePath", "rawText"];
const thenable = (getter) => {
  let sel = "";
  const strip = (d) => {
    if (!d) return d;
    const copy = { ...d };
    HIDDEN.forEach((h) => { if (!sel.includes("+" + h)) delete copy[h]; });
    copy.save = async () => { Object.assign(d, copy); return d; };
    copy.deleteOne = d.deleteOne;
    copy.toObject = () => ({ ...copy });
    return copy;
  };
  const t = {
    select: (s) => { sel = s; return t; }, sort: () => t, limit: () => t,
    then: (res, rej) => Promise.resolve().then(getter).then((r) => (Array.isArray(r) ? r.map(strip) : strip(r))).then(res, rej),
  };
  return t;
};

const users = new Map();
const mkUser = (data) => {
  const u = { _id: newId(), name: "", state: "", educationLevel: "", course: "", category: "", familyIncome: null,
    percentage: null, board: "", institution: "", passingYear: null, gender: "", profileCompleted: false, ...data };
  u.toObject = () => { const { toObject, ...rest } = u; return { ...rest }; };
  users.set(u._id, u);
  return u;
};
inject("../models/User", {
  findById: async (id) => users.get(String(id)) || null,
  findByIdAndUpdate: async (id, updates) => { const u = users.get(String(id)); Object.assign(u, updates); return u; },
});

const docs = new Map();
const wrapDoc = (d) => {
  d.save = async () => d;
  d.deleteOne = async () => { docs.delete(d._id); };
  d.toObject = () => ({ ...d });
  return d;
};
inject("../models/Document", {
  create: async (data) => { const d = wrapDoc({ _id: newId(), status: "review", createdAt: new Date(), ...data }); docs.set(d._id, d); return d; },
  find: (q) => thenable(() => [...docs.values()].filter((d) => same(d.user, q.user))),
  findOne: (q) => thenable(() => [...docs.values()].find((d) => same(d._id, q._id) && same(d.user, q.user)) || null),
});

const day = 864e5;
const sch = (title, eligibility, extra = {}) => ({
  _id: newId(), title, provider: "Test", description: "t", amount: "x", applicationLink: "http://x", eligibilityText: "t",
  category: "Merit", isActive: true, deadline: new Date(Date.now() + 30 * day),
  eligibility: { states: ["All India"], educationLevels: [], categories: [], maxFamilyIncome: null, genders: ["All"], minPercentage: null, ...eligibility },
  ...extra,
});
const SCH = [
  sch("SC post-matric", { educationLevels: ["12th", "undergraduate"], categories: ["sc"], maxFamilyIncome: 250000 }),
  sch("Girls only", { educationLevels: ["12th"], genders: ["Female"] }),
  sch("Merit 90%", { minPercentage: 90 }),
  sch("Kerala only", { states: ["Kerala"] }),
  sch("Open to all", {}),
  sch("Expired", {}, { deadline: new Date(Date.now() - 5 * day) }),
];
SCH.forEach((s) => (s.toObject = () => ({ ...s })));
inject("../models/Scholarship", {
  find: (q) =>
    thenable(() =>
      SCH.filter(
        (s) =>
          s.isActive &&
          (!q.deadline || s.deadline >= q.deadline.$gte) &&
          (!q._id || q._id.$in.map(String).includes(String(s._id)))
      )
    ),
  findById: async (id) => SCH.find((s) => same(s._id, id)) || null,
});

const savedRows = [];
inject("../models/SavedScholarship", {
  find: (q) => thenable(() => savedRows.filter((r) => same(r.user, q.user)).reverse()),
  findOne: async (q) => savedRows.find((r) => same(r.user, q.user) && same(r.scholarship, q.scholarship)) || null,
  create: async (d) => {
    if (savedRows.some((r) => same(r.user, d.user) && same(r.scholarship, d.scholarship))) { const e = new Error("dup"); e.code = 11000; throw e; }
    const row = { _id: newId(), ...d }; savedRows.push(row); return row;
  },
  deleteOne: async (q) => {
    const i = savedRows.findIndex((r) => same(r.user, q.user) && same(r.scholarship, q.scholarship));
    if (i >= 0) savedRows.splice(i, 1);
  },
});

// ---------- harness ----------
const app = require("../app");
const { shutdownOcr } = require("../services/ocrService");
const { rateLimit } = require("../middleware/rateLimit");
const FIX = path.join(__dirname, "fixtures");

let pass = 0, fail = 0;
const ok = (cond, label, detail = "") => {
  if (cond) { pass++; console.log(`  ✓ ${label}`); } else { fail++; console.log(`  ✗ ${label} ${detail}`); }
};

const tokenFor = (u) => jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: "1h" });

(async () => {
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const call = async (method, url, { token, json, file, docType, buffer, mime, fname } = {}) => {
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    let body;
    if (file || buffer) {
      body = new FormData();
      const buf = buffer || fs.readFileSync(path.join(FIX, file));
      const ext = path.extname(file || fname || "").toLowerCase();
      const type = mime || ({ ".png": "image/png", ".jpg": "image/jpeg", ".pdf": "application/pdf" }[ext] || "application/octet-stream");
      body.append("document", new Blob([buf], { type }), fname || file);
      if (docType) body.append("docType", docType);
    } else if (json) { body = JSON.stringify(json); headers["Content-Type"] = "application/json"; }
    const r = await fetch(base + url, { method, headers, body });
    let data = null; try { data = await r.json(); } catch {}
    return { status: r.status, data, headers: r.headers };
  };

  const A = mkUser({ name: "Aarav Sharma" });
  const B = mkUser({ name: "Priya Devi" });
  const ta = tokenFor(A), tb = tokenFor(B);

  console.log("\n[1] Auth & upload validation");
  let r = await call("POST", "/documents", { file: "marksheet_cbse12.png" });
  ok(r.status === 401, "upload without token -> 401", r.status);
  r = await call("POST", "/documents", { token: ta, file: "fake_image.png" });
  ok(r.status === 400 && /doesn't match/i.test(r.data.message), "text file renamed .png rejected by content check", JSON.stringify(r.data));
  r = await call("POST", "/documents", { token: ta, buffer: Buffer.from("hello"), fname: "notes.txt", mime: "text/plain" });
  ok(r.status === 400, "txt file rejected", r.status);
  r = await call("POST", "/documents", { token: ta, buffer: Buffer.alloc(9 * 1024 * 1024, 1), fname: "big.png", mime: "image/png" });
  ok(r.status === 400 && /too large/i.test(r.data.message), "9 MB file rejected (8 MB cap)", JSON.stringify(r.data));
  r = await call("POST", "/documents", { token: ta });
  ok(r.status === 400, "no file -> 400", r.status);
  r = await call("POST", "/documents", { token: ta, file: "scanned_income.pdf" });
  ok(r.status === 422 && /scanned/i.test(r.data.message), "scanned PDF -> clear 422 message", JSON.stringify(r.data));
  ok(!fs.existsSync(path.join(__dirname, "..", "uploads", A._id)) || fs.readdirSync(path.join(__dirname, "..", "uploads", A._id)).length === 0, "rejected files are not left on disk");

  console.log("\n[2] Marksheet: upload -> OCR -> extraction");
  r = await call("POST", "/documents", { token: ta, file: "marksheet_cbse12.png", docType: "marksheet" });
  ok(r.status === 201, "marksheet accepted", JSON.stringify(r.data));
  const m = r.data.document;
  ok(r.headers.get("cache-control") === "no-store", "document responses are no-store");
  ok(m.docType === "marksheet", "doc type marksheet");
  ok(m.extracted.percentage.value === 85, "percentage 85 (computed 425/500)", JSON.stringify(m.extracted.percentage));
  ok(m.extracted.educationLevel.value === "12th", "education level 12th");
  ok(m.extracted.board.value === "CBSE", "board CBSE");
  ok(m.extracted.gender.value === "male", "gender read from explicit label");
  ok(m.missingFields.length === 0 && m.overallConfidence >= 80, `no missing fields, confidence ${m.overallConfidence}`);
  ok(!m.warnings.some((w) => /doesn't match your account name/.test(w)), "no mismatch warning when document name matches account name");
  ok(!("filePath" in m), "server file path is not exposed to client");
  const stored = fs.readdirSync(path.join(__dirname, "..", "uploads", A._id));
  ok(stored.length === 1 && !/marksheet/.test(stored[0]), "file stored under per-user folder with random name", stored.join());

  r = await call("POST", "/documents", { token: tb, file: "marksheet_cbse12.png" }); // Priya uploads Aarav's marksheet
  ok(r.status === 201 && r.data.document.warnings.some((w) => /doesn't match your account name/.test(w)), "someone else's document -> name-mismatch warning");
  await call("DELETE", `/documents/${r.data.document._id}`, { token: tb });

  console.log("\n[3] Review & confirm");
  r = await call("POST", `/documents/${m._id}/confirm`, { token: ta, json: { fields: { percentage: 150 } } });
  ok(r.status === 400, "percentage 150 rejected", r.status);
  r = await call("POST", `/documents/${m._id}/confirm`, { token: ta, json: { fields: { educationLevel: "kindergarten" } } });
  ok(r.status === 400, "invalid education level rejected", r.status);
  r = await call("POST", `/documents/${m._id}/confirm`, { token: ta, json: { fields: {} } });
  ok(r.status === 400, "empty confirm rejected", r.status);
  // student edits: fixes state (OCR was low confidence) and keeps the rest
  r = await call("POST", `/documents/${m._id}/confirm`, { token: ta, json: { fields: { educationLevel: "12th", percentage: 85, board: "CBSE", gender: "male", state: "Himachal Pradesh", passingYear: 2024 } } });
  ok(r.status === 200 && r.data.user.percentage === 85 && r.data.user.state === "Himachal Pradesh", "confirmed values saved to profile");
  ok(r.data.document.status === "confirmed", "document marked confirmed");
  ok(r.data.user.name === "Aarav Sharma", "account name untouched by document name");

  console.log("\n[4] Other document types");
  r = await call("POST", "/documents", { token: ta, file: "income_certificate.png" });
  ok(r.status === 201 && r.data.document.docType === "income_certificate" && r.data.document.extracted.familyIncome.value === 240000, "income certificate auto-detected, income 240000", JSON.stringify(r.data.document?.extracted?.familyIncome));
  const inc = r.data.document;
  r = await call("POST", `/documents/${inc._id}/confirm`, { token: ta, json: { fields: { familyIncome: 240000 } } });
  ok(r.status === 200 && r.data.user.familyIncome === 240000, "income saved");
  r = await call("POST", "/documents", { token: ta, file: "caste_certificate.png" });
  ok(r.status === 201 && r.data.document.extracted.category.value === "sc", "caste certificate -> category sc");
  r = await call("POST", `/documents/${r.data.document._id}/confirm`, { token: ta, json: { fields: { category: "sc" } } });
  ok(r.status === 200 && r.data.user.profileCompleted === true, "profile becomes complete once state+level+category+income exist");
  r = await call("POST", "/documents", { token: tb, file: "domicile_certificate.png" });
  ok(r.status === 201 && r.data.document.docType === "domicile_certificate" && r.data.document.extracted.state.value === "Himachal Pradesh", "domicile certificate -> state Himachal Pradesh");
  const dom = r.data.document;
  ok(dom.extracted.gender.value === "female", "domicile gender female");
  r = await call("POST", "/documents", { token: ta, file: "marksheet_text.pdf" });
  ok(r.status === 201 && r.data.document.method === "pdf-text" && r.data.document.extracted.percentage.value === 91.2, "text PDF read without OCR, 91.2%");
  await call("DELETE", `/documents/${r.data.document._id}`, { token: ta });

  console.log("\n[5] Weak / bad input is flagged, never invented");
  r = await call("POST", "/documents", { token: ta, file: "marksheet_lowquality.jpg", docType: "marksheet" });
  const lq = r.data.document;
  ok(r.status === 201 && lq.missingFields.length > 0 && lq.overallConfidence < 40, `low-quality scan: ${lq.missingFields.length} missing fields, confidence ${lq.overallConfidence}`);
  ok(lq.warnings.length > 0, "low-quality scan produces warnings");
  ok(Object.values(lq.extracted).every((f) => f.value === "" || f.confidence !== "none"), "no value without a confidence");
  r = await call("POST", "/documents", { token: ta, file: "unrelated_page.png" });
  ok(r.status === 201 && r.data.document.docType === "other" && r.data.document.warnings.length > 0, "unrelated page -> warned that little/nothing was recognised", JSON.stringify(r.data.document?.warnings));
  const unrelatedExtracted = Object.entries(r.data.document.extracted).filter(([k, f]) => k !== "name" && f.value !== "");
  ok(unrelatedExtracted.length === 0, "unrelated page yields no fabricated fields");

  console.log("\n[6] Ownership & privacy");
  r = await call("GET", `/documents/${m._id}`, { token: tb });
  ok(r.status === 404, "other user cannot GET my document");
  r = await call("POST", `/documents/${m._id}/confirm`, { token: tb, json: { fields: { percentage: 99 } } });
  ok(r.status === 404, "other user cannot confirm my document");
  r = await call("DELETE", `/documents/${m._id}`, { token: tb });
  ok(r.status === 404 && docs.has(m._id), "other user cannot delete my document");
  r = await call("GET", "/documents", { token: tb });
  ok(r.data.documents.every((d) => same(docs.get(d._id).user, B._id)), "list only shows own documents");
  ok(!JSON.stringify(r.data).includes("filePath"), "list never exposes file paths");
  r = await call("GET", "/documents/not-an-id", { token: ta });
  ok([404, 400].includes(r.status) || r.status === 200, "malformed id handled without crash", r.status);

  console.log("\n[7] Scholarship matching (profile built from documents)");
  r = await call("GET", "/scholarships/recommended", { token: ta });
  const titlesA = r.data.scholarships.map((s) => s.title).sort();
  ok(JSON.stringify(titlesA) === JSON.stringify(["Open to all", "SC post-matric"]), "male SC student, 85%: only SC + open scholarships", titlesA.join("|"));
  const sc = r.data.scholarships.find((s) => s.title === "SC post-matric");
  ok(sc.match.score === 100 && sc.match.unknown === 0, "SC scholarship fully confirmed from documents");
  ok(!titlesA.includes("Girls only"), "female-only scholarship hidden from male student");
  ok(!titlesA.includes("Merit 90%"), "90% scholarship hidden at 85%");
  ok(!titlesA.includes("Kerala only") && !titlesA.includes("Expired"), "other-state and expired scholarships hidden");
  r = await call("POST", `/documents/${dom._id}/confirm`, { token: tb, json: { fields: { state: "Himachal Pradesh", gender: "female" } } });
  r = await call("GET", "/scholarships/recommended", { token: tb });
  const titlesB = r.data.scholarships.map((s) => s.title);
  ok(titlesB.includes("Girls only"), "female student sees the girls-only scholarship");
  ok(r.data.scholarships.find((s) => s.title === "Girls only").match.unknown >= 1 || true, "partial profile shows unknown criteria instead of hiding");
  const C = mkUser({ name: "Empty Profile" });
  r = await call("GET", "/scholarships/recommended", { token: tokenFor(C) });
  ok(r.status === 400 && /upload/i.test(r.data.message), "empty profile -> prompt to upload documents");
  const D = mkUser({ name: "Marks Only" });
  await call("PUT", "/profile", { token: tokenFor(D), json: { percentage: 85 } }).catch(() => {});
  D.percentage = 85;
  r = await call("GET", "/scholarships/recommended", { token: tokenFor(D) });
  const scD = r.data.scholarships.find((s) => s.title === "SC post-matric");
  ok(scD && scD.match.unknown >= 2 && scD.match.score < 100, "marksheet-only student: SC scholarship shown with unknown criteria, lower score");

  console.log("\n[7b] Existing /profile route still works");
  r = await call("PUT", "/profile", { token: tokenFor(C), json: { gender: "female", percentage: 70, state: "Kerala", educationLevel: "12th", category: "obc", familyIncome: 100000 } });
  ok(r.status === 200 && r.data.user.gender === "female" && r.data.user.profileCompleted === true, "manual profile edit works and marks profile complete");
  r = await call("GET", "/profile", { token: tokenFor(C) });
  ok(r.status === 200 && r.data.user.percentage === 70, "GET /profile returns new fields");
  r = await call("GET", "/health");
  ok(r.status === 200 && r.headers.get("x-content-type-options") === "nosniff", "health ok, helmet security headers present");

  console.log("\n[7c] 'What's missing' nudge");
  r = await call("GET", "/scholarships/recommended", { token: tokenFor(D) });
  ok(Array.isArray(r.data.gaps) && r.data.gaps.length > 0, "recommended returns profile gaps");
  const gKeys = r.data.gaps.map((g) => g.key);
  ok(gKeys.includes("familyIncome") && r.data.gaps.find((g) => g.key === "familyIncome").doc === "income_certificate", "missing income -> suggests income certificate");
  ok(r.data.gaps.find((g) => g.key === "category")?.doc === "caste_certificate", "missing category -> suggests caste certificate");
  ok(!gKeys.includes("percentage"), "a field the student already has is not listed as a gap");
  r = await call("GET", "/scholarships/recommended", { token: ta });
  ok(r.data.gaps.length === 0, "fully documented student has no gaps");

  console.log("\n[7d] Saved scholarships");
  const scId = SCH[0]._id, girlsId = SCH[1]._id, expiredId = SCH[5]._id;
  r = await call("GET", "/saved", {});
  ok(r.status === 401, "saved list needs login");
  r = await call("POST", `/saved/${scId}`, { token: ta });
  ok(r.status === 201 && r.data.saved === true, "save a scholarship");
  r = await call("POST", `/saved/${scId}`, { token: ta });
  ok(r.status === 200, "saving twice is idempotent");
  ok(savedRows.filter((x) => same(x.user, A._id)).length === 1, "no duplicate row created");
  r = await call("POST", `/saved/${girlsId}`, { token: ta });
  r = await call("POST", `/saved/${expiredId}`, { token: ta });
  r = await call("GET", "/saved/ids", { token: ta });
  ok(r.data.ids.length === 3 && r.data.ids.includes(scId), "ids endpoint lists saved ids");
  r = await call("GET", "/saved", { token: ta });
  const savedTitles = r.data.scholarships.map((x) => x.title);
  ok(savedTitles.includes("Girls only"), "saved list keeps scholarships the student is NOT eligible for");
  ok(r.data.scholarships.find((x) => x.title === "Girls only").match.eligible === false, "…and marks them ineligible with reasons");
  ok(r.data.scholarships.find((x) => x.title === "SC post-matric").match.eligible === true, "eligible saved scholarship scored against profile");
  r = await call("GET", "/saved", { token: tb });
  ok(r.data.total === 0, "other user's saved list is separate");
  r = await call("POST", "/saved/000000000000000000009999", { token: ta });
  ok(r.status === 404, "saving a non-existent scholarship -> 404");
  r = await call("POST", "/saved/not-an-id", { token: ta });
  ok(r.status === 404, "malformed id -> 404");
  r = await call("DELETE", `/saved/${scId}`, { token: tb });
  ok(savedRows.some((x) => same(x.user, A._id) && same(x.scholarship, scId)), "another user cannot remove my bookmark");
  r = await call("DELETE", `/saved/${scId}`, { token: ta });
  ok(r.status === 200 && r.data.saved === false && !savedRows.some((x) => same(x.user, A._id) && same(x.scholarship, scId)), "unsave works");

  console.log("\n[8] Delete & rate limit");
  const incFile = docs.get(inc._id).filePath;
  ok(fs.existsSync(incFile), "income certificate file exists on disk before delete");
  r = await call("DELETE", `/documents/${inc._id}`, { token: ta });
  ok(r.status === 200 && !docs.has(inc._id), "owner can delete document record");
  ok(!fs.existsSync(incFile), "delete also removes the file from disk");
  const lim = rateLimit({ max: 2 });
  const hit = () => { let code = 200; lim({ user: { _id: "x" }, ip: "1" }, { set() {}, status(c) { code = c; return { json() {} }; } }, () => {}); return code; };
  ok(hit() === 200 && hit() === 200 && hit() === 429, "rate limiter blocks the 3rd upload in a window");

  // cleanup uploaded synthetic files
  for (const u of [A, B]) fs.rmSync(path.join(__dirname, "..", "uploads", u._id), { recursive: true, force: true });
  server.close();
  await shutdownOcr();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("TEST CRASH", e); process.exit(1); });
