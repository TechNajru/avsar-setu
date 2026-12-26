const mongoose = require("mongoose");

// One row per reminder email item already sent, so the daily job never repeats itself.
// The unique index also makes the job safe if two server instances run it at once.
const reminderLogSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    scholarship: { type: mongoose.Schema.Types.ObjectId, ref: "Scholarship", required: true },
    daysBefore: { type: Number, required: true },
  },
  { timestamps: true }
);

reminderLogSchema.index({ user: 1, scholarship: 1, daysBefore: 1 }, { unique: true });

module.exports = mongoose.model("ReminderLog", reminderLogSchema);
