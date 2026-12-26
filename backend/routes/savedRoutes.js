const express = require("express");
const mongoose = require("mongoose");
const SavedScholarship = require("../models/SavedScholarship");
const Scholarship = require("../models/Scholarship");
const { protect } = require("../middleware/auth");
const { scoreScholarship } = require("../services/matchService");

const router = express.Router();

const validId = (id) => mongoose.Types.ObjectId.isValid(id);

// @route   GET /api/saved/ids
// @desc    Just the ids of saved scholarships (cheap — used to light up bookmark buttons)
router.get("/ids", protect, async (req, res, next) => {
  try {
    const rows = await SavedScholarship.find({ user: req.user._id });
    res.json({ ids: rows.map((r) => String(r.scholarship)) });
  } catch (err) {
    next(err);
  }
});

// @route   GET /api/saved
// @desc    Saved scholarships, each scored against the student's current profile.
//          Unlike /recommended, ineligible ones are kept (with failed checks shown) —
//          the student chose to save them, so hiding them would be surprising.
router.get("/", protect, async (req, res, next) => {
  try {
    const rows = await SavedScholarship.find({ user: req.user._id }).sort({ createdAt: -1 });
    const ids = rows.map((r) => r.scholarship);
    const found = ids.length ? await Scholarship.find({ _id: { $in: ids } }) : [];
    const byId = new Map(found.map((s) => [String(s._id), s]));

    const scholarships = rows
      .map((r) => byId.get(String(r.scholarship)))
      .filter(Boolean) // scholarship may have been deleted since it was saved
      .map((s) => ({ ...s.toObject(), match: scoreScholarship(s, req.user) }));

    res.json({ scholarships, total: scholarships.length });
  } catch (err) {
    next(err);
  }
});

// @route   POST /api/saved/:scholarshipId
// @desc    Save a scholarship (idempotent)
router.post("/:scholarshipId", protect, async (req, res, next) => {
  try {
    const { scholarshipId } = req.params;
    if (!validId(scholarshipId)) return res.status(404).json({ message: "Scholarship not found" });

    const scholarship = await Scholarship.findById(scholarshipId);
    if (!scholarship) return res.status(404).json({ message: "Scholarship not found" });

    const existing = await SavedScholarship.findOne({ user: req.user._id, scholarship: scholarshipId });
    if (!existing) {
      try {
        await SavedScholarship.create({ user: req.user._id, scholarship: scholarshipId });
      } catch (err) {
        if (err.code !== 11000) throw err; // double-click race: already saved is fine
      }
    }
    res.status(existing ? 200 : 201).json({ saved: true });
  } catch (err) {
    next(err);
  }
});

// @route   DELETE /api/saved/:scholarshipId
router.delete("/:scholarshipId", protect, async (req, res, next) => {
  try {
    if (!validId(req.params.scholarshipId)) return res.status(404).json({ message: "Scholarship not found" });
    await SavedScholarship.deleteOne({ user: req.user._id, scholarship: req.params.scholarshipId });
    res.json({ saved: false });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
