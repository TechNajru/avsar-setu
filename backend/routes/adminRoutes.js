const express = require("express");
const mongoose = require("mongoose");
const Scholarship = require("../models/Scholarship");
const SavedScholarship = require("../models/SavedScholarship");
const ReminderLog = require("../models/ReminderLog");
const { protect, adminOnly } = require("../middleware/auth");
const { validateScholarship, LEVELS, CATEGORIES, GENDERS, TAGS } = require("../services/scholarshipValidator");

const router = express.Router();
router.use(protect, adminOnly);

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const validId = (id) => mongoose.Types.ObjectId.isValid(id);

// @route   GET /api/admin/options — allowed values for the form dropdowns
router.get("/options", (req, res) => res.json({ levels: LEVELS, categories: CATEGORIES, genders: GENDERS, tags: TAGS }));

// @route   GET /api/admin/scholarships?search=&status=active|inactive|expired&page=&limit=
// Unlike the public list, this includes inactive and expired entries.
router.get("/scholarships", async (req, res, next) => {
  try {
    const { search, status, page = 1, limit = 20 } = req.query;
    const query = {};
    if (search) {
      const rx = new RegExp(escapeRegex(String(search).slice(0, 80)), "i");
      query.$or = [{ title: rx }, { provider: rx }];
    }
    if (status === "active") Object.assign(query, { isActive: true, deadline: { $gte: new Date() } });
    if (status === "inactive") query.isActive = false;
    if (status === "expired") query.deadline = { $lt: new Date() };

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const [scholarships, total] = await Promise.all([
      Scholarship.find(query).sort({ updatedAt: -1 }).skip((pageNum - 1) * limitNum).limit(limitNum),
      Scholarship.countDocuments(query),
    ]);
    res.json({ scholarships, pagination: { total, page: pageNum, pages: Math.ceil(total / limitNum) || 1 } });
  } catch (err) {
    next(err);
  }
});

// @route   POST /api/admin/scholarships
router.post("/scholarships", async (req, res, next) => {
  try {
    const { errors, data } = validateScholarship(req.body);
    if (errors.length) return res.status(400).json({ message: errors[0], errors });
    const scholarship = await Scholarship.create(data);
    res.status(201).json({ scholarship });
  } catch (err) {
    next(err);
  }
});

// @route   PUT /api/admin/scholarships/:id — full replace of the editable fields
router.put("/scholarships/:id", async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return res.status(404).json({ message: "Scholarship not found" });
    const { errors, data } = validateScholarship(req.body);
    if (errors.length) return res.status(400).json({ message: errors[0], errors });
    const scholarship = await Scholarship.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true });
    if (!scholarship) return res.status(404).json({ message: "Scholarship not found" });
    res.json({ scholarship });
  } catch (err) {
    next(err);
  }
});

// @route   PATCH /api/admin/scholarships/:id/active — quick hide/show without deleting
router.patch("/scholarships/:id/active", async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return res.status(404).json({ message: "Scholarship not found" });
    if (typeof req.body.isActive !== "boolean") return res.status(400).json({ message: "isActive (boolean) is required" });
    const scholarship = await Scholarship.findByIdAndUpdate(req.params.id, { isActive: req.body.isActive }, { new: true });
    if (!scholarship) return res.status(404).json({ message: "Scholarship not found" });
    res.json({ scholarship });
  } catch (err) {
    next(err);
  }
});

// @route   DELETE /api/admin/scholarships/:id — permanent; also removes students' bookmarks of it
router.delete("/scholarships/:id", async (req, res, next) => {
  try {
    if (!validId(req.params.id)) return res.status(404).json({ message: "Scholarship not found" });
    const scholarship = await Scholarship.findByIdAndDelete(req.params.id);
    if (!scholarship) return res.status(404).json({ message: "Scholarship not found" });
    await Promise.all([
      SavedScholarship.deleteMany({ scholarship: scholarship._id }),
      ReminderLog.deleteMany({ scholarship: scholarship._id }),
    ]);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
