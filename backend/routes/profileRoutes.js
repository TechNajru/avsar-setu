const express = require("express");
const User = require("../models/User");
const { protect } = require("../middleware/auth");

const router = express.Router();

// @route   GET /api/profile
// @desc    Get logged-in student's profile
router.get("/", protect, async (req, res) => {
  res.json({ user: req.user });
});

// @route   PUT /api/profile
// @desc    Update student profile (state, educationLevel, course, category, familyIncome)
router.put("/", protect, async (req, res, next) => {
  try {
    const allowedFields = ["name", "state", "educationLevel", "course", "category", "familyIncome"];
    const updates = {};

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    // Mark profile as completed once the core eligibility fields are filled in
    const willBeComplete =
      (updates.state ?? req.user.state) &&
      (updates.educationLevel ?? req.user.educationLevel) &&
      (updates.category ?? req.user.category) &&
      (updates.familyIncome ?? req.user.familyIncome) !== null;

    updates.profileCompleted = Boolean(willBeComplete);

    const user = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    });

    res.json({ user });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
