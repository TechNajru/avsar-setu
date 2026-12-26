// Validation + missing-field detection for parsed documents.
// Nothing here invents values: it only reports what is absent, implausible,
// or weakly read, so the student knows exactly what to check.
const { STATES } = require("./documentParser");

const EDUCATION_LEVELS = ["10th", "12th", "diploma", "undergraduate", "postgraduate", "phd"];
const CATEGORIES = ["general", "obc", "sc", "st", "ews", "minority", "other"];
const GENDERS = ["male", "female", "other"];

// Fields we expect to find on each document type (name is verification-only)
const EXPECTED = {
  marksheet: ["educationLevel", "percentage", "institution", "passingYear", "board"],
  income_certificate: ["familyIncome"],
  caste_certificate: ["category"],
  domicile_certificate: ["state"],
  other: [],
};

const FIELD_LABEL = {
  educationLevel: "Education level",
  percentage: "Percentage / marks",
  institution: "School / college",
  passingYear: "Year of passing",
  board: "Board / university",
  familyIncome: "Annual family income",
  category: "Category",
  state: "State",
  name: "Name",
  gender: "Gender",
  course: "Course",
};

const WEIGHT = { high: 1, medium: 0.7, low: 0.4, none: 0 };

const validateField = (key, value) => {
  const now = new Date().getFullYear();
  switch (key) {
    case "percentage":
      if (!(Number(value) >= 0 && Number(value) <= 100)) return "Percentage must be between 0 and 100";
      break;
    case "familyIncome":
      if (!(Number(value) >= 0 && Number(value) < 1e8)) return "Income looks implausible";
      break;
    case "passingYear":
      if (!(Number(value) >= 1990 && Number(value) <= now + 1)) return `Year should be between 1990 and ${now + 1}`;
      break;
    case "educationLevel":
      if (!EDUCATION_LEVELS.includes(value)) return "Unknown education level";
      break;
    case "category":
      if (!CATEGORIES.includes(value)) return "Unknown category";
      break;
    case "gender":
      if (!GENDERS.includes(value)) return "Unknown gender value";
      break;
    case "state":
      if (!STATES.includes(value)) return "Not a recognised Indian state / UT name";
      break;
    default:
  }
  return null;
};

// -> { missingFields[], issues[], overallConfidence (0-100), fieldsFound, fieldsExpected }
const validateExtraction = (docType, fields) => {
  const expected = EXPECTED[docType] || [];
  const missingFields = expected
    .filter((k) => !fields[k] || fields[k].value === "")
    .map((k) => ({ key: k, label: FIELD_LABEL[k] || k }));

  const issues = [];
  Object.entries(fields).forEach(([k, f]) => {
    if (f.value === "" || f.value === null || f.value === undefined) return;
    const msg = validateField(k, f.value);
    if (msg) issues.push({ key: k, label: FIELD_LABEL[k] || k, message: msg });
  });

  // Confidence = average over the fields this document type should contain.
  // If nothing is expected (unknown doc type), average whatever was found.
  const basis = expected.length
    ? expected
    : Object.keys(fields).filter((k) => k !== "name" && fields[k].value !== "");
  const overall = basis.length
    ? basis.reduce((sum, k) => sum + (WEIGHT[fields[k]?.confidence || "none"] || 0), 0) / basis.length
    : 0;

  return {
    missingFields,
    issues,
    overallConfidence: Math.round(overall * 100),
    fieldsExpected: expected.length,
    fieldsFound: expected.length - missingFields.length,
  };
};

module.exports = { validateExtraction, validateField, EXPECTED, EDUCATION_LEVELS, CATEGORIES, GENDERS };
