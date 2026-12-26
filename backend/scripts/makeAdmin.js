// Usage: npm run make-admin -- student@example.com        (add --revoke to remove admin)
require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const User = require("../models/User");

(async () => {
  const email = (process.argv[2] || "").toLowerCase();
  const revoke = process.argv.includes("--revoke");
  if (!email || email.startsWith("--")) {
    console.error("Usage: npm run make-admin -- <email> [--revoke]");
    process.exit(1);
  }
  await connectDB();
  const user = await User.findOneAndUpdate({ email }, { role: revoke ? "student" : "admin" }, { new: true });
  console.log(user ? `${user.email} is now ${user.role}` : `No user found with email ${email} — register first.`);
  await mongoose.disconnect();
  process.exit(user ? 0 : 1);
})();
