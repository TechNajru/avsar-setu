const mongoose = require("mongoose");

const scholarshipSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    provider: {
      type: String, // e.g. "Ministry of Minority Affairs", "Tata Trusts"
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
    },
    amount: {
      type: String, // free text since amounts vary ("Up to ₹50,000", "Full tuition")
      required: true,
    },
    applicationLink: {
      type: String,
      required: true,
    },
    deadline: {
      type: Date,
      required: true,
    },

    // --- Eligibility criteria used for filtering / future AI matching ---
    eligibility: {
      states: {
        // states this scholarship is open to; ["All India"] means no state restriction
        type: [String],
        default: ["All India"],
      },
      educationLevels: {
        type: [String], // subset of: 10th, 12th, diploma, undergraduate, postgraduate, phd
        default: [],
      },
      categories: {
        type: [String], // subset of: general, obc, sc, st, ews, minority, other
        default: [],
      },
      maxFamilyIncome: {
        type: Number, // annual income ceiling in INR; null = no limit
        default: null,
      },
      genders: {
        type: [String], // ["All"] or specific
        default: ["All"],
      },
      minPercentage: {
        type: Number, // minimum academic percentage required, if any
        default: null,
      },
    },

    eligibilityText: {
      // human-readable summary shown on the card, e.g. "SC/ST students, income < ₹2.5L"
      type: String,
      required: true,
    },

    category: {
      // top-level tag for filtering UI: "Merit", "Need-based", "Minority", "Girls", "Sports", etc.
      type: String,
      default: "General",
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

scholarshipSchema.index({ title: "text", provider: "text", description: "text" });

module.exports = mongoose.model("Scholarship", scholarshipSchema);
