const assert = require("assert");
const { parseDocument } = require("../services/documentParser");
const { scoreScholarship, rankMatches } = require("../services/matchService");

const v = (r, k) => r.fields[k].value;

// 1. CBSE class 12 marksheet (noisy, one-line OCR style)
let r = parseDocument(`CENTRAL BOARD OF SECONDARY EDUCATION
SENIOR SCHOOL CERTIFICATE EXAMINATION 2024
Name of Candidate : RAHUL SHARMA Roll No: 1234567
Father's Name: SURESH SHARMA
School: GOVT. SENIOR SECONDARY SCHOOL, SOLAN
Total Marks Obtained 425 Maximum Marks 500
Himachal Pradesh`);
assert.strictEqual(r.docType, "marksheet");
assert.strictEqual(v(r, "name"), "Rahul Sharma");
assert.strictEqual(v(r, "educationLevel"), "12th");
assert.strictEqual(v(r, "percentage"), 85);
assert.strictEqual(v(r, "board"), "CBSE");
assert.strictEqual(v(r, "state"), "Himachal Pradesh");
assert.strictEqual(v(r, "passingYear"), 2024);

// 2. University semester sheet with CGPA
r = parseDocument(`Bahra University
B.Tech (Computer Science and Engineering) - 6th Semester
Student's Name: NAJRUDEEN
CGPA: 8.2
Session: 2025`);
assert.strictEqual(v(r, "educationLevel"), "undergraduate");
assert.strictEqual(r.fields.percentage.confidence, "low");
assert.strictEqual(v(r, "percentage"), 77.9);
assert.ok(/B\.?Tech/i.test(v(r, "course")));

// 3. Income certificate
r = parseDocument(`Government of Himachal Pradesh
INCOME CERTIFICATE
This is to certify that Shri Suresh Kumar S/O Ram Lal is resident of Solan, Himachal Pradesh.
His annual family income from all sources is Rs. 2,40,000/- (Rupees Two Lakh Forty Thousand only).
Date: 12/03/2025`);
assert.strictEqual(r.docType, "income_certificate");
assert.strictEqual(v(r, "familyIncome"), 240000);
assert.strictEqual(v(r, "name"), "Suresh Kumar");

// 4. Caste certificate
r = parseDocument(`CASTE CERTIFICATE
Certified that Km. Priya Devi belongs to the Scheduled Caste community. Himachal Pradesh Himachal Pradesh`);
assert.strictEqual(r.docType, "caste_certificate");
assert.strictEqual(v(r, "category"), "sc");

// 5. Year must not be read as income
r = parseDocument("INCOME CERTIFICATE\nIssued in income year 2024 for the family.", "income_certificate");
assert.strictEqual(v(r, "familyIncome"), "");

// 6. Explicit percentage + junk text
r = parseDocument("Secondary School Examination Class X\nPercentage: 91.4%", "auto");
assert.strictEqual(v(r, "percentage"), 91.4);
assert.strictEqual(v(r, "educationLevel"), "10th");

// 7. Garbage -> warning, no crash
r = parseDocument("xx");
assert.ok(r.warnings.length > 0);

// Matching
const sch = (over) => ({ deadline: new Date(Date.now() + 864e5 * 30), eligibility: { states: ["All India"], educationLevels: [], categories: [], maxFamilyIncome: null, minPercentage: null, ...over } });
const user = { state: "Himachal Pradesh", educationLevel: "undergraduate", category: "sc", familyIncome: 200000, percentage: 78 };
assert.ok(scoreScholarship(sch({ categories: ["sc"], maxFamilyIncome: 250000, minPercentage: 60 }), user).eligible);
assert.ok(!scoreScholarship(sch({ minPercentage: 80 }), user).eligible);
assert.ok(!scoreScholarship(sch({ states: ["Kerala"] }), user).eligible);
assert.ok(!scoreScholarship(sch({ maxFamilyIncome: 100000 }), user).eligible);
const partial = scoreScholarship(sch({ minPercentage: 60 }), { ...user, percentage: null });
assert.ok(partial.eligible && partial.unknown === 1);
assert.strictEqual(rankMatches([sch({ minPercentage: 60 }), sch({})], { ...user, percentage: null })[0].match.score, 100);

// --- Stage 1 hardening additions ---
const { validateExtraction } = require("../services/documentValidator");

// domicile + gender (explicit label only)
r = parseDocument("DOMICILE CERTIFICATE\nThis is to certify that Km. Priya Devi D/O Shri Mohan Lal is a permanent resident of State of Himachal Pradesh.\nGender : Female");
assert.strictEqual(r.docType, "domicile_certificate");
assert.strictEqual(v(r, "state"), "Himachal Pradesh");
assert.strictEqual(v(r, "gender"), "female");
assert.strictEqual(v(parseDocument("Name: Rahul Kumar Roll No 5"), "gender"), "", "gender never guessed");

// CGPA preferred over SGPA
r = parseDocument("Bachelor of Technology semester\nSGPA : 9.0  CGPA : 8.0");
assert.strictEqual(v(r, "percentage"), 76);

// name stops at connecting words
r = parseDocument("CASTE CERTIFICATE\nCertified that Km. Kavya Devi belongs to the Scheduled Caste community");
assert.strictEqual(v(r, "name"), "Kavya Devi");

// institution keeps the word School
r = parseDocument("Senior School Certificate Examination\nSchool : GOVT. SENIOR SECONDARY SCHOOL, SOLAN Roll No: 5");
assert.strictEqual(v(r, "institution"), "Govt. Senior Secondary School, Solan");

// table-style total row
r = parseDocument("Senior School Certificate Examination\nMathematics 90 100\nTOTAL   425   500");
assert.strictEqual(v(r, "percentage"), 85);

// validator: missing fields, implausible values, confidence
let val = validateExtraction("marksheet", { educationLevel: { value: "12th", confidence: "high" }, percentage: { value: "", confidence: "none" }, institution: { value: "", confidence: "none" }, passingYear: { value: 2024, confidence: "medium" }, board: { value: "", confidence: "none" } });
assert.deepStrictEqual(val.missingFields.map((m) => m.key), ["percentage", "institution", "board"]);
assert.strictEqual(val.fieldsFound, 2);
val = validateExtraction("income_certificate", { familyIncome: { value: 5e9, confidence: "high" } });
assert.ok(val.issues.some((i) => i.key === "familyIncome"));
val = validateExtraction("domicile_certificate", { state: { value: "Atlantis", confidence: "low" } });
assert.ok(val.issues.some((i) => i.key === "state"));
assert.strictEqual(validateExtraction("other", {}).overallConfidence, 0);

// gender matching
assert.ok(!scoreScholarship(sch({ genders: ["Female"] }), { ...user, gender: "male" }).eligible);
assert.ok(scoreScholarship(sch({ genders: ["Female"] }), { ...user, gender: "female" }).eligible);
const gUnknown = scoreScholarship(sch({ genders: ["Female"] }), { ...user, gender: "" });
assert.ok(gUnknown.eligible && gUnknown.unknown === 1);

console.log("all parser + matcher tests passed");
