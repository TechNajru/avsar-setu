const isProfileComplete = (u) =>
  Boolean(u.state) &&
  Boolean(u.educationLevel) &&
  Boolean(u.category) &&
  u.familyIncome !== null &&
  u.familyIncome !== undefined &&
  u.familyIncome !== "";

module.exports = { isProfileComplete };
