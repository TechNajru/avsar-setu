// Deadline reminders for saved scholarships.
// Students opt in (User.emailReminders). A daily job emails ONE digest per student listing every
// saved scholarship whose deadline is exactly 7, 3 or 1 days away (calendar days, India time).
// ReminderLog guarantees each (student, scholarship, window) is emailed at most once.

const REMINDER_WINDOWS = [7, 3, 1];
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const istDayNumber = (d) => Math.floor((new Date(d).getTime() + IST_OFFSET_MS) / DAY_MS);

// Calendar days from `now` to the deadline day in IST. 0 = due today, negative = passed.
const daysUntil = (deadline, now = new Date()) => istDayNumber(deadline) - istDayNumber(now);

const formatDate = (d) =>
  new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

const buildDigest = (user, items) => {
  const sorted = [...items].sort((a, b) => a.daysLeft - b.daysLeft);
  const when = (n) => (n === 1 ? "tomorrow" : `in ${n} days`);
  const base = (process.env.CLIENT_URL || "http://localhost:5173").replace(/\/$/, "");
  const lines = sorted.map((i) => `• ${i.scholarship.title} — closes ${when(i.daysLeft)} (${formatDate(i.scholarship.deadline)})`);
  const subject =
    sorted.length === 1
      ? `Deadline ${when(sorted[0].daysLeft)}: ${sorted[0].scholarship.title}`
      : `${sorted.length} saved scholarships are closing soon`;
  const text = [
    `Hi ${String(user.name || "there").split(" ")[0]},`,
    "",
    "These scholarships you saved on Avsar Setu are closing soon:",
    "",
    ...lines,
    "",
    `Review and apply: ${base}/saved`,
    "",
    `You get these because email reminders are on. Turn them off any time on the Saved page: ${base}/saved`,
  ].join("\n");
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const html =
    `<p>Hi ${esc(String(user.name || "there").split(" ")[0])},</p><p>These scholarships you saved on Avsar Setu are closing soon:</p><ul>` +
    sorted
      .map((i) => `<li><strong>${esc(i.scholarship.title)}</strong> — closes ${when(i.daysLeft)} (${formatDate(i.scholarship.deadline)})</li>`)
      .join("") +
    `</ul><p><a href="${esc(base)}/saved">Review and apply</a></p><p style="color:#888;font-size:12px">You get these because email reminders are on. Turn them off any time on the Saved page.</p>`;
  return { subject, text, html };
};

// Saved scholarships closing within `withinDays` (default 30), soonest first. Used by GET /api/reminders.
const upcomingForUser = async ({ SavedScholarship, Scholarship }, userId, now = new Date(), withinDays = 30) => {
  const rows = await SavedScholarship.find({ user: userId });
  const ids = rows.map((r) => r.scholarship);
  if (!ids.length) return [];
  const found = await Scholarship.find({ _id: { $in: ids }, isActive: true });
  return found
    .map((s) => ({ scholarship: s, daysLeft: daysUntil(s.deadline, now) }))
    .filter((x) => x.daysLeft >= 0 && x.daysLeft <= withinDays)
    .sort((a, b) => a.daysLeft - b.daysLeft);
};

// The daily job. Dependencies are injected so it can be tested without a database or SMTP.
const runReminderJob = async ({ User, Scholarship, SavedScholarship, ReminderLog, sendMail, now = new Date() }) => {
  const summary = { users: 0, emailsSent: 0, dryRun: 0, failed: 0, skipped: 0 };
  const maxDays = Math.max(...REMINDER_WINDOWS);

  // 1. Scholarships whose deadline day is one of the reminder windows
  const horizon = new Date(now.getTime() + (maxDays + 2) * DAY_MS);
  const candidates = await Scholarship.find({ isActive: true, deadline: { $gte: new Date(now.getTime() - DAY_MS), $lte: horizon } });
  const due = new Map();
  for (const s of candidates) {
    const d = daysUntil(s.deadline, now);
    if (REMINDER_WINDOWS.includes(d)) due.set(String(s._id), { scholarship: s, daysLeft: d });
  }
  if (!due.size) return summary;

  // 2. Students who saved any of them, grouped by student
  const saved = await SavedScholarship.find({ scholarship: { $in: [...due.keys()] } });
  const byUser = new Map();
  for (const r of saved) {
    const k = String(r.user);
    if (!byUser.has(k)) byUser.set(k, []);
    byUser.get(k).push(due.get(String(r.scholarship)));
  }
  if (!byUser.size) return summary;

  const users = await User.find({ _id: { $in: [...byUser.keys()] }, emailReminders: true });

  for (const user of users) {
    summary.users++;
    // 3. Claim each (user, scholarship, window) first; a duplicate-key error means it was already sent
    const claimed = [];
    for (const item of byUser.get(String(user._id))) {
      try {
        const log = await ReminderLog.create({ user: user._id, scholarship: item.scholarship._id, daysBefore: item.daysLeft });
        claimed.push({ item, log });
      } catch (err) {
        if (err.code !== 11000) throw err;
        summary.skipped++;
      }
    }
    if (!claimed.length) continue;

    // 4. One digest email. If sending fails (or SMTP isn't configured), release the claims so a re-run the
    //    same day (`npm run remind`) can retry; failures are counted in the summary and logged.
    const digest = buildDigest(user, claimed.map((c) => c.item));
    try {
      const result = await sendMail({ to: user.email, ...digest });
      if (result.sent) summary.emailsSent++;
      else {
        summary.dryRun++;
        // dry run (no SMTP configured) must not consume the reminder
        await Promise.all(claimed.map((c) => ReminderLog.deleteOne({ _id: c.log._id })));
      }
    } catch (err) {
      summary.failed++;
      console.error(`[reminders] email to ${user.email} failed: ${err.message}`);
      await Promise.all(claimed.map((c) => ReminderLog.deleteOne({ _id: c.log._id })));
    }
  }
  return summary;
};

module.exports = { REMINDER_WINDOWS, daysUntil, buildDigest, upcomingForUser, runReminderJob };
