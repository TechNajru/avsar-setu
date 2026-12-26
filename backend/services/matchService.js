// Rule-based eligibility matching. Each scholarship is checked against the
// student's profile; a check is pass / fail / unknown (profile field missing).
// Only scholarships with no failed checks are returned, ranked by how many
// checks are positively confirmed. Swap this file for an AI ranker later —
// the route contract ({ scholarship, match }) stays the same.

const check = (key, status, text) => ({ key, status, text });

const scoreScholarship = (s, user) => {
  const e = s.eligibility || {};
  const checks = [];

  // State
  const states = e.states || [];
  if (states.length === 0 || states.includes("All India")) {
    checks.push(check("state", "pass", "Open to students from all states"));
  } else if (!user.state) {
    checks.push(check("state", "unknown", `Limited to ${states.join(", ")} — add your state`));
  } else if (states.includes(user.state)) {
    checks.push(check("state", "pass", `Open to students from ${user.state}`));
  } else {
    checks.push(check("state", "fail", `Only for ${states.join(", ")}`));
  }

  // Education level
  const levels = e.educationLevels || [];
  if (levels.length === 0) {
    checks.push(check("educationLevel", "pass", "Open to all education levels"));
  } else if (!user.educationLevel) {
    checks.push(check("educationLevel", "unknown", "Add your education level"));
  } else if (levels.includes(user.educationLevel)) {
    checks.push(check("educationLevel", "pass", `Matches your level (${user.educationLevel})`));
  } else {
    checks.push(check("educationLevel", "fail", `For ${levels.join(", ")} students`));
  }

  // Category
  const cats = (e.categories || []).filter((c) => c !== "all");
  if (cats.length === 0) {
    checks.push(check("category", "pass", "Open to all categories"));
  } else if (!user.category) {
    checks.push(check("category", "unknown", `For ${cats.map((c) => c.toUpperCase()).join("/")} — add your category`));
  } else if (cats.includes(user.category)) {
    checks.push(check("category", "pass", `Matches your category (${user.category.toUpperCase()})`));
  } else {
    checks.push(check("category", "fail", `For ${cats.map((c) => c.toUpperCase()).join("/")} students`));
  }

  // Income
  if (e.maxFamilyIncome === null || e.maxFamilyIncome === undefined) {
    checks.push(check("familyIncome", "pass", "No income limit"));
  } else if (user.familyIncome === null || user.familyIncome === undefined) {
    checks.push(check("familyIncome", "unknown", `Income limit ₹${e.maxFamilyIncome.toLocaleString("en-IN")} — upload an income certificate`));
  } else if (user.familyIncome <= e.maxFamilyIncome) {
    checks.push(check("familyIncome", "pass", `Your income is within the ₹${e.maxFamilyIncome.toLocaleString("en-IN")} limit`));
  } else {
    checks.push(check("familyIncome", "fail", `Income limit is ₹${e.maxFamilyIncome.toLocaleString("en-IN")}`));
  }

  // Gender
  const genders = (e.genders || []).filter((g) => g && g.toLowerCase() !== "all");
  if (genders.length === 0) {
    checks.push(check("gender", "pass", "Open to all genders"));
  } else if (!user.gender) {
    checks.push(check("gender", "unknown", `For ${genders.join("/")} students — add your gender`));
  } else if (genders.some((g) => g.toLowerCase() === user.gender)) {
    checks.push(check("gender", "pass", `Open to ${user.gender} students`));
  } else {
    checks.push(check("gender", "fail", `Only for ${genders.join("/")} students`));
  }

  // Marks
  if (e.minPercentage === null || e.minPercentage === undefined) {
    checks.push(check("percentage", "pass", "No minimum marks requirement"));
  } else if (user.percentage === null || user.percentage === undefined) {
    checks.push(check("percentage", "unknown", `Needs ${e.minPercentage}%+ — upload a marksheet`));
  } else if (user.percentage >= e.minPercentage) {
    checks.push(check("percentage", "pass", `Your ${user.percentage}% meets the ${e.minPercentage}% minimum`));
  } else {
    checks.push(check("percentage", "fail", `Needs at least ${e.minPercentage}% (you have ${user.percentage}%)`));
  }

  const pass = checks.filter((c) => c.status === "pass").length;
  const unknown = checks.filter((c) => c.status === "unknown").length;
  const fail = checks.filter((c) => c.status === "fail").length;

  return {
    eligible: fail === 0,
    score: Math.round((pass / checks.length) * 100),
    confirmed: pass,
    unknown,
    checks,
  };
};

const rankMatches = (scholarships, user) =>
  scholarships
    .map((s) => ({ scholarship: s, match: scoreScholarship(s, user) }))
    .filter(({ match }) => match.eligible)
    .sort((a, b) => b.match.score - a.match.score || new Date(a.scholarship.deadline) - new Date(b.scholarship.deadline));

// What the profile is missing, ranked by how many matched scholarships it would sharpen,
// plus which document would supply it. Drives the "improve your matches" nudge.
const GAP_INFO = {
  percentage: { label: "Marks / percentage", doc: "marksheet" },
  educationLevel: { label: "Education level", doc: "marksheet" },
  familyIncome: { label: "Family income", doc: "income_certificate" },
  category: { label: "Category (SC/ST/OBC/EWS…)", doc: "caste_certificate" },
  state: { label: "State of residence", doc: "domicile_certificate" },
  gender: { label: "Gender", doc: "profile" },
};

const summarizeGaps = (ranked) => {
  const counts = {};
  ranked.forEach(({ match }) =>
    match.checks.filter((c) => c.status === "unknown").forEach((c) => (counts[c.key] = (counts[c.key] || 0) + 1))
  );
  return Object.entries(counts)
    .map(([key, count]) => ({ key, count, ...(GAP_INFO[key] || { label: key, doc: "profile" }) }))
    .sort((a, b) => b.count - a.count);
};

module.exports = { scoreScholarship, rankMatches, summarizeGaps };
