// Run the reminder job once, right now (for testing, or from an external cron / Render / Railway scheduler).
// Usage: npm run remind
require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const { runNow } = require("../services/scheduler");

(async () => {
  await connectDB();
  console.log("[reminders] summary:", JSON.stringify(await runNow()));
  await mongoose.disconnect();
  process.exit(0);
})();
