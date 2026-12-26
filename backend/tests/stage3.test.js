// Stage 3 tests: admin panel API + deadline reminders. No database, no SMTP — models are in-memory fakes,
// the Express app, auth middleware, validator, reminder job and routes are the real code.
process.env.JWT_SECRET = "test-secret";
process.env.NODE_ENV = "test";
delete process.env.SMTP_HOST;

const jwt = require("jsonwebtoken");
const Module = require("module");

let seq = 1;
const newId = () => String(seq++).padStart(24, "0");
const inject = (rel, exports) => {
  const file = require.resolve(rel);
  const m = new Module(file);
  m.filename = file; m.loaded = true; m.exports = exports;
  require.cache[file] = m;
};

// ---- tiny in-memory Mongoose lookalike ----
const match = (doc, q) =>
  Object.entries(q).every(([k, v]) => {
    if (k === "$or") return v.some((sub) => match(doc, sub));
    const val = doc[k];
    if (v instanceof RegExp) return v.test(val);
    if (v && typeof v === "object" && !(v instanceof Date)) {
      return Object.entries(v).every(([op, x]) => {
        if (op === "$in") return x.map(String).includes(String(val));
        if (op === "$gte") return val >= x;
        if (op === "$lte") return val <= x;
        if (op === "$lt") return val < x;
        throw new Error("fake: unsupported op " + op);
      });
    }
    return String(val) === String(v);
  });

const makeModel = (uniqueKeys = null) => {
  const rows = [];
  const wrap = (r) => (r ? Object.assign(r, { toObject: () => ({ ...r }) }) : r);
  const query = (q) => {
    let list = rows.filter((r) => match(r, q || {}));
    const t = {
      sort: (s) => { const [[f, d]] = Object.entries(s); list = [...list].sort((a, b) => (a[f] > b[f] ? 1 : a[f] < b[f] ? -1 : 0) * d); return t; },
      skip: (n) => { list = list.slice(n); return t; },
      limit: (n) => { list = list.slice(0, n); return t; },
      select: () => t,
      then: (res, rej) => Promise.resolve(list.map(wrap)).then(res, rej),
    };
    return t;
  };
  return {
    rows,
    find: query,
    countDocuments: async (q) => rows.filter((r) => match(r, q || {})).length,
    findById: async (id) => wrap(rows.find((r) => String(r._id) === String(id))) || null,
    create: async (d) => {
      if (uniqueKeys && rows.some((r) => uniqueKeys.every((k) => String(r[k]) === String(d[k])))) {
        const e = new Error("dup"); e.code = 11000; throw e;
      }
      const r = { _id: newId(), createdAt: new Date(), updatedAt: new Date(), ...d };
      rows.push(r); return wrap(r);
    },
    findByIdAndUpdate: async (id, u) => {
      const r = rows.find((x) => String(x._id) === String(id));
      if (!r) return null;
      Object.assign(r, u, { updatedAt: new Date() }); return wrap(r);
    },
    findByIdAndDelete: async (id) => {
      const i = rows.findIndex((x) => String(x._id) === String(id));
      return i < 0 ? null : wrap(rows.splice(i, 1)[0]);
    },
    deleteOne: async (q) => { const i = rows.findIndex((r) => match(r, q)); if (i >= 0) rows.splice(i, 1); },
    deleteMany: async (q) => { for (let i = rows.length - 1; i >= 0; i--) if (match(rows[i], q)) rows.splice(i, 1); },
  };
};

const User = makeModel(), Scholarship = makeModel(), Saved = makeModel(["user", "scholarship"]), Log = makeModel(["user", "scholarship", "daysBefore"]);
inject("../models/User", User);
inject("../models/Scholarship", Scholarship);
inject("../models/SavedScholarship", Saved);
inject("../models/ReminderLog", Log);
inject("../models/Document", {});

const app = require("../app");
const { validateScholarship } = require("../services/scholarshipValidator");
const { daysUntil, runReminderJob, buildDigest } = require("../services/reminderService");

let pass = 0, fail = 0;
const ok = (c, label, detail = "") => { c ? pass++ : fail++; console.log(`  ${c ? "✓" : "✗"} ${label} ${c ? "" : detail}`); };
const DAY = 864e5;

(async () => {
  // ================= validator =================
  console.log("Scholarship validator");
  const good = {
    title: " Test Scholarship ", provider: "Tata", description: "d", amount: "₹10,000", applicationLink: "https://example.org/apply",
    deadline: "2027-03-01", eligibilityText: "t", category: "Merit",
    eligibility: { states: "Kerala, Tamil Nadu", educationLevels: ["UNDERGRADUATE"], categories: ["sc"], maxFamilyIncome: "250000", minPercentage: "", genders: ["female"] },
  };
  let r = validateScholarship(good);
  ok(r.errors.length === 0, "valid input accepted", r.errors.join("; "));
  ok(r.data.title === "Test Scholarship", "text trimmed");
  ok(r.data.eligibility.states.join() === "Kerala,Tamil Nadu", "comma-separated states parsed");
  ok(r.data.eligibility.educationLevels[0] === "undergraduate", "levels lowercased");
  ok(r.data.eligibility.maxFamilyIncome === 250000 && r.data.eligibility.minPercentage === null, "numbers parsed, empty → null");
  ok(r.data.eligibility.genders[0] === "Female", "gender normalised");
  r = validateScholarship({ ...good, applicationLink: "javascript:alert(1)" });
  ok(r.errors.some((e) => e.includes("applicationLink")), "javascript: link rejected");
  r = validateScholarship({ ...good, deadline: "not a date" });
  ok(r.errors.some((e) => e.includes("deadline")), "bad deadline rejected");
  r = validateScholarship({ ...good, eligibility: { ...good.eligibility, educationLevels: ["kindergarten"], minPercentage: 120 } });
  ok(r.errors.length === 2, "bad level + bad percentage rejected", r.errors.join("; "));
  r = validateScholarship({});
  ok(r.errors.length >= 6, "empty body rejected");
  r = validateScholarship({ ...good, eligibility: {} });
  ok(r.data.eligibility.states[0] === "All India" && r.data.eligibility.genders[0] === "All", "empty eligibility defaults to All India / All");

  // ================= daysUntil =================
  console.log("daysUntil (India calendar days)");
  const now = new Date("2026-11-17T04:30:00Z"); // 10:00 IST
  ok(daysUntil(new Date(now.getTime() + 7 * DAY), now) === 7, "7 days ahead = 7");
  ok(daysUntil(new Date("2026-11-17T17:00:00Z"), now) === 0, "later today = 0");
  ok(daysUntil(new Date("2026-11-16T10:00:00Z"), now) === -1, "yesterday = -1");
  ok(daysUntil(new Date("2026-11-25T10:00:00Z"), new Date("2026-11-17T20:00:00Z")) === 7, "evening UTC is already next day in IST");

  // ================= reminder job =================
  console.log("Reminder job");
  const mkU = async (name, emailReminders) => User.create({ name, email: name.split(" ")[0].toLowerCase() + "@x.in", emailReminders, role: "student" });
  const mkS = (title, days, extra = {}) =>
    Scholarship.create({ title, provider: "P", description: "d", amount: "a", applicationLink: "http://x", eligibilityText: "t", isActive: true, deadline: new Date(now.getTime() + days * DAY), ...extra });
  const A = await mkU("Asha Rao", true), B = await mkU("Bela", false), D = await mkU("Dev", true);
  const [s7, s3, s1, s10, sOff, sPast] = await Promise.all([
    mkS("Seven", 7), mkS("Three", 3), mkS("One", 1), mkS("Ten", 10), mkS("Inactive", 7, { isActive: false }), mkS("Past", -2),
  ]);
  for (const s of [s7, s3, s1, s10, sOff, sPast]) await Saved.create({ user: A._id, scholarship: s._id });
  await Saved.create({ user: B._id, scholarship: s7._id });

  const sent = [];
  const deps = (mail) => ({ User, Scholarship, SavedScholarship: Saved, ReminderLog: Log, sendMail: mail, now });
  const okMail = async (m) => { sent.push(m); return { sent: true }; };

  let sum = await runReminderJob(deps(okMail));
  ok(sent.length === 1 && sent[0].to === "asha@x.in", "one email, only to the opted-in student who saved something due", JSON.stringify(sum));
  ok(/Seven/.test(sent[0].text) && /Three/.test(sent[0].text) && /One/.test(sent[0].text), "digest lists the 7/3/1-day scholarships");
  ok(!/Ten|Inactive|Past/.test(sent[0].text), "10-day, inactive and expired scholarships are not included");
  ok(sent[0].text.indexOf("One") < sent[0].text.indexOf("Seven"), "soonest deadline listed first");
  ok(Log.rows.length === 3, "3 reminder log rows written");

  sum = await runReminderJob(deps(okMail));
  ok(sent.length === 1 && sum.skipped === 3, "re-running the same day sends nothing new", JSON.stringify(sum));

  await Saved.create({ user: D._id, scholarship: s3._id });
  sum = await runReminderJob(deps(async () => ({ sent: false, dryRun: true })));
  ok(sum.dryRun === 1 && Log.rows.filter((l) => String(l.user) === D._id).length === 0, "dry run (no SMTP) does not consume reminders");
  sum = await runReminderJob(deps(async () => { throw new Error("smtp down"); }));
  ok(sum.failed === 1 && Log.rows.filter((l) => String(l.user) === D._id).length === 0, "failed send releases the claim so it can retry");
  const origErr = console.error; console.error = () => {};
  sum = await runReminderJob(deps(okMail));
  console.error = origErr;
  ok(sent.length === 2 && sent[1].to === "dev@x.in", "retry after failure delivers");
  ok(/tomorrow/.test(buildDigest(A, [{ scholarship: s1, daysLeft: 1 }]).subject), "single-item digest subject says \"tomorrow\"");
  ok(buildDigest({ name: "<b>X</b>" }, [{ scholarship: { title: "<script>", deadline: now }, daysLeft: 3 }]).html.includes("&lt;script&gt;"), "HTML digest escapes titles");

  // ================= HTTP: admin + reminders =================
  console.log("HTTP API");
  const admin = await User.create({ name: "Admin", email: "admin@x.in", role: "admin" });
  const tok = (u) => jwt.sign({ id: u._id }, process.env.JWT_SECRET);
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const call = async (method, url, { token, json } = {}) => {
    const headers = { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(json ? { "Content-Type": "application/json" } : {}) };
    const res = await fetch(base + url, { method, headers, body: json ? JSON.stringify(json) : undefined });
    let data = null; try { data = await res.json(); } catch {}
    return { status: res.status, data };
  };

  ok((await call("GET", "/admin/scholarships")).status === 401, "admin list without token → 401");
  ok((await call("GET", "/admin/scholarships", { token: tok(A) })).status === 403, "admin list as student → 403");
  ok((await call("POST", "/admin/scholarships", { token: tok(A), json: good })).status === 403, "create as student → 403");
  ok((await call("DELETE", `/admin/scholarships/${s7._id}`, { token: tok(A) })).status === 403, "delete as student → 403");

  let res = await call("GET", "/admin/scholarships?limit=100", { token: tok(admin) });
  ok(res.status === 200 && res.data.scholarships.length === 6, "admin list includes inactive + expired", JSON.stringify(res.data).slice(0, 120));
  res = await call("GET", "/admin/scholarships?status=inactive", { token: tok(admin) });
  ok(res.data.scholarships.length === 1 && res.data.scholarships[0].title === "Inactive", "status=inactive filter");
  res = await call("GET", "/admin/scholarships?status=expired", { token: tok(admin) });
  ok(res.data.scholarships.length === 1 && res.data.scholarships[0].title === "Past", "status=expired filter");
  res = await call("GET", "/admin/scholarships?search=" + encodeURIComponent("(("), { token: tok(admin) });
  ok(res.status === 200, "regex metacharacters in search don't crash");
  res = await call("GET", "/admin/scholarships?search=thr", { token: tok(admin) });
  ok(res.data.scholarships.length === 1, "search is case-insensitive substring");

  res = await call("POST", "/admin/scholarships", { token: tok(admin), json: { ...good, title: "" } });
  ok(res.status === 400 && /title/.test(res.data.message), "create with missing title → 400");
  res = await call("POST", "/admin/scholarships", { token: tok(admin), json: { ...good, isAdmin: true, _id: "x" } });
  ok(res.status === 201 && res.data.scholarship.title === "Test Scholarship" && res.data.scholarship._id !== "x" && !("isAdmin" in res.data.scholarship), "create → 201, unknown fields ignored");
  const newId_ = res.data.scholarship._id;
  res = await call("PUT", `/admin/scholarships/${newId_}`, { token: tok(admin), json: { ...good, title: "Renamed", amount: "₹99" } });
  ok(res.status === 200 && res.data.scholarship.title === "Renamed", "update → 200");
  res = await call("PUT", `/admin/scholarships/000000000000000000009999`, { token: tok(admin), json: good });
  ok(res.status === 404, "update unknown id → 404");
  res = await call("PATCH", `/admin/scholarships/${newId_}/active`, { token: tok(admin), json: { isActive: false } });
  ok(res.status === 200 && res.data.scholarship.isActive === false, "deactivate");
  res = await call("PATCH", `/admin/scholarships/${newId_}/active`, { token: tok(admin), json: { isActive: "no" } });
  ok(res.status === 400, "non-boolean isActive → 400");

  await Saved.create({ user: B._id, scholarship: newId_ });
  res = await call("DELETE", `/admin/scholarships/${newId_}`, { token: tok(admin) });
  ok(res.status === 200 && !Scholarship.rows.some((s) => s._id === newId_), "delete removes scholarship");
  ok(!Saved.rows.some((r) => String(r.scholarship) === newId_), "delete also removes students' bookmarks");

  // reminders
  res = await call("GET", "/reminders", { token: tok(A) });
  const titles = (res.data.upcoming || []).map((u) => u.title);
  ok(res.status === 200 && titles.join() === "One,Three,Seven,Ten", "GET /reminders: saved, active, upcoming, soonest first", titles.join());
  ok(res.data.emailReminders === true && res.data.emailConfigured === false, "reports opt-in state and SMTP status");
  ok((await call("GET", "/reminders")).status === 401, "reminders need login");
  res = await call("PUT", "/reminders/settings", { token: tok(B), json: { emailReminders: true } });
  ok(res.status === 200 && res.data.emailReminders === true && User.rows.find((u) => u._id === B._id).emailReminders === true, "opt in");
  res = await call("PUT", "/reminders/settings", { token: tok(B), json: { emailReminders: "yes" } });
  ok(res.status === 400, "non-boolean setting → 400");

  // a student can't promote themselves through the profile route
  ok(!require("fs").readFileSync(require.resolve("../routes/profileRoutes"), "utf8").includes('"role"'), "profile route does not accept `role`");

  server.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
