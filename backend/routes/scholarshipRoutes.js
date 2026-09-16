const express = require("express");
const Scholarship = require("../models/Scholarship");
const { protect } = require("../middleware/auth");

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
// @desc    Scholarships matched against the logged-in student's profile
//          (simple rule-based matching now — swappable for an AI-ranked
//          version later without changing the frontend contract)
router.get("/recommended", protect, async (req, res, next) => {
  try {
    const { state, educationLevel, category, familyIncome } = req.user;

    if (!state || !educationLevel || !category || familyIncome === null) {
      return res.status(400).json({
        message: "Complete your profile to see personalized recommendations",
      });
    }

    const query = {
      isActive: true,
      "eligibility.states": { $in: [state, "All India"] },
      "eligibility.educationLevels": { $in: [educationLevel] },
      $or: [
        { "eligibility.maxFamilyIncome": { $gte: familyIncome } },
        { "eligibility.maxFamilyIncome": null },
      ],
    };

    // categories array empty means open to all categories
    const scholarships = await Scholarship.find(query).sort({ deadline: 1 }).limit(20);

    const filtered = scholarships.filter(
      (s) =>
        s.eligibility.categories.length === 0 ||
        s.eligibility.categories.includes(category) ||
        s.eligibility.categories.includes("all")
    );

    res.json({ scholarships: filtered });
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
