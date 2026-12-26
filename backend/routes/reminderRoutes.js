const express = require("express");
const User = require("../models/User");
const Scholarship = require("../models/Scholarship");
const SavedScholarship = require("../models/SavedScholarship");
const { protect } = require("../middleware/auth");
const { upcomingForUser } = require("../services/reminderService");
const { isConfigured } = require("../services/mailer");

const router = express.Router();

// @route   GET /api/reminders
// @desc    Saved scholarships closing within 30 days + the student's email-reminder setting
router.get("/", protect, async (req, res, next) => {
  try {
    const upcoming = await upcomingForUser({ SavedScholarship, Scholarship }, req.user._id);
    res.json({
      upcoming: upcoming.map(({ scholarship: s, daysLeft }) => ({
        _id: s._id,
        title: s.title,
        provider: s.provider,
        deadline: s.deadline,
        applicationLink: s.applicationLink,
        daysLeft,
      })),
      emailReminders: Boolean(req.user.emailReminders),
      emailConfigured: isConfigured(),
    });
  } catch (err) {
    next(err);
  }
});

// @route   PUT /api/reminders/settings   body: { emailReminders: boolean }
router.put("/settings", protect, async (req, res, next) => {
  try {
    if (typeof req.body.emailReminders !== "boolean") {
      return res.status(400).json({ message: "emailReminders (boolean) is required" });
    }
    const user = await User.findByIdAndUpdate(req.user._id, { emailReminders: req.body.emailReminders }, { new: true });
    res.json({ emailReminders: Boolean(user.emailReminders) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
