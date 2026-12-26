const express = require("express");
const fs = require("fs/promises");
const Document = require("../models/Document");
const User = require("../models/User");
const { protect } = require("../middleware/auth");
const { uploadSingle } = require("../middleware/upload");
const { extractText } = require("../services/ocrService");
const { parseDocument } = require("../services/documentParser");
const { isProfileComplete } = require("../services/profileService");
const { validateExtraction, EDUCATION_LEVELS, CATEGORIES, GENDERS } = require("../services/documentValidator");
const { rateLimit } = require("../middleware/rateLimit");

const router = express.Router();

const DOC_TYPES = ["auto", "marksheet", "income_certificate", "caste_certificate", "domicile_certificate"];
const uploadLimiter = rateLimit({ max: Number(process.env.UPLOADS_PER_HOUR || 20) });

const safeUnlink = (p) => fs.unlink(p).catch(() => {});

const nameTokens = (n = "") => n.toLowerCase().split(/[^a-z]+/).filter((t) => t.length > 1);

// @route   POST /api/documents
// @desc    Upload a marksheet / certificate, run OCR + parsing, return fields for review
router.post("/", protect, uploadLimiter, uploadSingle("document"), async (req, res, next) => {
  if (!req.file) return res.status(400).json({ message: "No file uploaded (field name: document)" });

  try {
    const hint = DOC_TYPES.includes(req.body.docType) ? req.body.docType : "auto";
    const { text, confidence, method } = await extractText(req.file.path, req.file.mimetype);
    const parsed = parseDocument(text, hint);

    const warnings = [...parsed.warnings];
    if (method === "ocr" && confidence < 60) {
      warnings.push("The scan quality looks low, so some values may be wrong. Please double-check each field.");
    }
    // Catch a classmate's / wrong person's document before it lands on this profile
    const docName = nameTokens(parsed.fields.name.value);
    const profileName = nameTokens(req.user.name);
    if (docName.length && profileName.length && !docName.some((t) => profileName.includes(t))) {
      warnings.push(`The name on this document ("${parsed.fields.name.value}") doesn't match your account name. Make sure it's your document.`);
    }

    const validation = validateExtraction(parsed.docType, parsed.fields);

    const doc = await Document.create({
      user: req.user._id,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
      filePath: req.file.path,
      docType: parsed.docType,
      method,
      ocrConfidence: confidence,
      rawText: parsed.text,
      extracted: parsed.fields,
      warnings,
      missingFields: validation.missingFields,
      issues: validation.issues,
      overallConfidence: validation.overallConfidence,
    });

    res.status(201).json({
      document: {
        _id: doc._id,
        originalName: doc.originalName,
        docType: doc.docType,
        method: doc.method,
        ocrConfidence: doc.ocrConfidence,
        extracted: doc.extracted,
        warnings: doc.warnings,
        missingFields: doc.missingFields,
        issues: doc.issues,
        overallConfidence: doc.overallConfidence,
        status: doc.status,
        rawText: doc.rawText,
        createdAt: doc.createdAt,
      },
    });
  } catch (err) {
    await safeUnlink(req.file.path); // don't keep files we couldn't process
    next(err);
  }
});

// @route   GET /api/documents
// @desc    List the logged-in student's uploaded documents
router.get("/", protect, async (req, res, next) => {
  try {
    const documents = await Document.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50);
    res.json({ documents });
  } catch (err) {
    next(err);
  }
});

// @route   GET /api/documents/:id
router.get("/:id", protect, async (req, res, next) => {
  try {
    const document = await Document.findOne({ _id: req.params.id, user: req.user._id }).select("+rawText");
    if (!document) return res.status(404).json({ message: "Document not found" });
    res.json({ document });
  } catch (err) {
    next(err);
  }
});

// @route   POST /api/documents/:id/confirm
// @desc    Save the student-reviewed values to their profile
// @body    { fields: { state, educationLevel, course, category, familyIncome, percentage, board, institution, passingYear } }
router.post("/:id/confirm", protect, async (req, res, next) => {
  try {
    const doc = await Document.findOne({ _id: req.params.id, user: req.user._id });
    if (!doc) return res.status(404).json({ message: "Document not found" });

    const f = req.body.fields || {};
    const updates = {};
    const bad = (msg) => res.status(400).json({ message: msg });
    const has = (v) => v !== undefined && v !== null && v !== "";

    if (has(f.state)) updates.state = String(f.state).trim().slice(0, 60);
    if (has(f.course)) updates.course = String(f.course).trim().slice(0, 80);
    if (has(f.board)) updates.board = String(f.board).trim().slice(0, 80);
    if (has(f.institution)) updates.institution = String(f.institution).trim().slice(0, 120);

    if (has(f.gender)) {
      if (!GENDERS.includes(f.gender)) return bad("Invalid gender");
      updates.gender = f.gender;
    }
    if (has(f.educationLevel)) {
      if (!EDUCATION_LEVELS.includes(f.educationLevel)) return bad("Invalid education level");
      updates.educationLevel = f.educationLevel;
    }
    if (has(f.category)) {
      if (!CATEGORIES.includes(f.category)) return bad("Invalid category");
      updates.category = f.category;
    }
    if (has(f.familyIncome)) {
      const n = Number(f.familyIncome);
      if (!Number.isFinite(n) || n < 0 || n > 1e8) return bad("Family income must be a valid amount");
      updates.familyIncome = n;
    }
    if (has(f.percentage)) {
      const n = Number(f.percentage);
      if (!Number.isFinite(n) || n < 0 || n > 100) return bad("Percentage must be between 0 and 100");
      updates.percentage = n;
    }
    if (has(f.passingYear)) {
      const n = Number(f.passingYear);
      if (!Number.isInteger(n) || n < 1990 || n > new Date().getFullYear() + 1) return bad("Invalid passing year");
      updates.passingYear = n;
    }

    if (Object.keys(updates).length === 0) return bad("Nothing to save — fill in at least one field");

    const merged = { ...req.user.toObject(), ...updates };
    updates.profileCompleted = isProfileComplete(merged);

    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true });

    doc.status = "confirmed";
    doc.confirmedFields = Object.fromEntries(Object.entries(updates).filter(([k]) => k !== "profileCompleted"));
    doc.confirmedAt = new Date();
    await doc.save();

    res.json({ user, document: doc });
  } catch (err) {
    next(err);
  }
});

// @route   DELETE /api/documents/:id
router.delete("/:id", protect, async (req, res, next) => {
  try {
    const doc = await Document.findOne({ _id: req.params.id, user: req.user._id }).select("+filePath");
    if (!doc) return res.status(404).json({ message: "Document not found" });
    await safeUnlink(doc.filePath);
    await doc.deleteOne();
    res.json({ message: "Document deleted" });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
