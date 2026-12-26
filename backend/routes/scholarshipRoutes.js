const express = require("express");
const Scholarship = require("../models/Scholarship");
const { protect } = require("../middleware/auth");
const { rankMatches, summarizeGaps } = require("../services/matchService");

const router = express.Router();

// @route   GET /api/scholarships
// @desc    List + search + filter scholarships
// @query   search, state, educationLevel, category, maxIncome, page, limit
router.get("/", async (req, res, next) => {
  try {
    const { search, state, educationLevel, category, maxIncome, page = 1, limit = 12 } = req.query;

    const query = { isActive: true };

    if (search) {
      query.$text = { $search: search };
    }

    if (state) {
      query["eligibility.states"] = { $in: [state, "All India"] };
    }

    if (educationLevel) {
      query["eligibility.educationLevels"] = { $in: [educationLevel] };
    }

    if (category) {
      // top-level display category, e.g. Merit / Need-based / Minority / Girls / Sports
      query.category = category;
    }

    if (maxIncome) {
      query.$or = [
        { "eligibility.maxFamilyIncome": { $gte: Number(maxIncome) } },
        { "eligibility.maxFamilyIncome": null },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    const [scholarships, total] = await Promise.all([
      Scholarship.find(query).sort({ deadline: 1 }).skip(skip).limit(limitNum),
      Scholarship.countDocuments(query),
    ]);

    res.json({
      scholarships,
      pagination: {
        total,
        page: pageNum,
        pages: Math.ceil(total / limitNum) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
});

// @route   GET /api/scholarships/recommended
// @desc    Scholarships matched against the logged-in student's profile.
//          Returns [{ ...scholarship, match: { score, checks[], unknown } }].
//          Anything the profile can't confirm yet shows up as an "unknown" check
//          (e.g. "upload a marksheet") instead of silently excluding the scholarship.
router.get("/recommended", protect, async (req, res, next) => {
  try {
    const u = req.user;
    const hasAnything = u.state || u.educationLevel || u.category || u.familyIncome != null || u.percentage != null || u.gender;
    if (!hasAnything) {
      return res.status(400).json({
        message: "Upload a marksheet or certificate (or fill in your profile) to see matches",
      });
    }

    const open = await Scholarship.find({ isActive: true, deadline: { $gte: new Date() } }).limit(500);
    const ranked = rankMatches(open, u);
    const gaps = summarizeGaps(ranked);

    res.json({
      scholarships: ranked.map(({ scholarship, match }) => ({ ...scholarship.toObject(), match })),
      total: ranked.length,
      gaps, // [{ key, label, doc, count }] — what to add to sharpen these matches
    });
  } catch (err) {
    next(err);
  }
});

// @route   GET /api/scholarships/:id
// @desc    Get single scholarship details
router.get("/:id", async (req, res, next) => {
  try {
    const scholarship = await Scholarship.findById(req.params.id);
    if (!scholarship) {
      return res.status(404).json({ message: "Scholarship not found" });
    }
    res.json({ scholarship });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
