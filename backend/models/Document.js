const mongoose = require("mongoose");

const documentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    filePath: { type: String, required: true, select: false },
    docType: {
      type: String,
      enum: ["marksheet", "income_certificate", "caste_certificate", "other"],
      default: "other",
    },
    method: { type: String, enum: ["ocr", "pdf-text"], default: "ocr" },
    ocrConfidence: { type: Number, default: 0 },
    rawText: { type: String, default: "", select: false },
    // { fieldName: { value, confidence, note? } } as guessed by the parser
    extracted: { type: mongoose.Schema.Types.Mixed, default: {} },
    warnings: { type: [String], default: [] },
    // From services/documentValidator.js
    missingFields: { type: [{ key: String, label: String, _id: false }], default: [] },
    issues: { type: [{ key: String, label: String, message: String, _id: false }], default: [] },
    overallConfidence: { type: Number, default: 0 },
    status: { type: String, enum: ["review", "confirmed"], default: "review" },
    // what the student actually approved (after editing)
    confirmedFields: { type: mongoose.Schema.Types.Mixed, default: null },
    confirmedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Document", documentSchema);
