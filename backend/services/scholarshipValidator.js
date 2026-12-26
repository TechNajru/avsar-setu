// Validates + normalises scholarship input from the admin form.
// Returns { errors: string[], data }. Pure function — unit tested.

const LEVELS = ["10th", "12th", "diploma", "undergraduate", "postgraduate", "phd"];
const CATEGORIES = ["general", "obc", "sc", "st", "ews", "minority", "other"];
const GENDERS = ["All", "Female", "Male", "Other"];
const TAGS = ["General", "Merit", "Need-based", "Minority", "Girls", "Sports", "Disability", "Research"];

const str = (v) => (typeof v === "string" ? v.trim() : "");
const strList = (v) =>
  (Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : [])
    .map((x) => String(x).trim())
    .filter(Boolean);
const numOrNull = (v) => (v === "" || v === null || v === undefined ? null : Number(v));

const validateScholarship = (body = {}) => {
  const errors = [];
  const data = {};

  for (const f of ["title", "provider", "description", "amount", "eligibilityText"]) {
    data[f] = str(body[f]);
    if (!data[f]) errors.push(`${f} is required`);
  }

  data.applicationLink = str(body.applicationLink);
  try {
    const u = new URL(data.applicationLink);
    if (!["http:", "https:"].includes(u.protocol)) throw new Error();
  } catch {
    errors.push("applicationLink must be a valid http(s) URL");
  }

  const deadline = new Date(body.deadline);
  if (!body.deadline || Number.isNaN(deadline.getTime())) errors.push("deadline must be a valid date");
  else data.deadline = deadline;

  const e = body.eligibility || {};
  const states = strList(e.states);
  const levels = strList(e.educationLevels).map((x) => x.toLowerCase());
  const cats = strList(e.categories).map((x) => x.toLowerCase());
  const genders = strList(e.genders);

  if (levels.some((x) => !LEVELS.includes(x))) errors.push(`educationLevels must be from: ${LEVELS.join(", ")}`);
  if (cats.some((x) => !CATEGORIES.includes(x))) errors.push(`categories must be from: ${CATEGORIES.join(", ")}`);
  const normGenders = genders.map((g) => GENDERS.find((x) => x.toLowerCase() === g.toLowerCase()));
  if (normGenders.some((g) => !g)) errors.push(`genders must be from: ${GENDERS.join(", ")}`);

  const maxInc = numOrNull(e.maxFamilyIncome);
  if (maxInc !== null && (!Number.isFinite(maxInc) || maxInc < 0)) errors.push("maxFamilyIncome must be a positive number or empty");
  const minPct = numOrNull(e.minPercentage);
  if (minPct !== null && (!Number.isFinite(minPct) || minPct < 0 || minPct > 100)) errors.push("minPercentage must be between 0 and 100 or empty");

  data.eligibility = {
    states: states.length ? states : ["All India"],
    educationLevels: levels,
    categories: cats,
    maxFamilyIncome: maxInc,
    genders: normGenders.filter(Boolean).length ? normGenders.filter(Boolean) : ["All"],
    minPercentage: minPct,
  };

  data.category = str(body.category) || "General";
  if (!TAGS.includes(data.category)) errors.push(`category must be from: ${TAGS.join(", ")}`);
  data.isActive = body.isActive === undefined ? true : Boolean(body.isActive);

  return { errors, data };
};

module.exports = { validateScholarship, LEVELS, CATEGORIES, GENDERS, TAGS };
