// Runs the reminder job every day at 09:00 India time.
// Run only ONE scheduler per deployment if you can (set REMINDERS_ENABLED=false on extra instances);
// the ReminderLog unique index still prevents duplicate emails if two do run.
const cron = require("node-cron");
const User = require("../models/User");
const Scholarship = require("../models/Scholarship");
const SavedScholarship = require("../models/SavedScholarship");
const ReminderLog = require("../models/ReminderLog");
const { sendMail } = require("./mailer");
const { runReminderJob } = require("./reminderService");

const runNow = () => runReminderJob({ User, Scholarship, SavedScholarship, ReminderLog, sendMail });

const startScheduler = () => {
  if (process.env.REMINDERS_ENABLED === "false") {
    console.log("Reminder scheduler disabled (REMINDERS_ENABLED=false)");
    return null;
  }
  const schedule = process.env.REMINDER_CRON || "0 9 * * *";
  const task = cron.schedule(
    schedule,
    async () => {
      try {
        const summary = await runNow();
        console.log("[reminders] daily run:", JSON.stringify(summary));
      } catch (err) {
        console.error("[reminders] daily run failed:", err.message);
      }
    },
    { timezone: "Asia/Kolkata" }
  );
  console.log(`Reminder scheduler on (${schedule}, Asia/Kolkata)`);
  return task;
};

module.exports = { startScheduler, runNow };
