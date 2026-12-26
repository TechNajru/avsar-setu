require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const Scholarship = require("../models/Scholarship");

// Deadlines are relative to the day you seed, so the demo data never goes stale
const inDays = (n) => new Date(Date.now() + n * 24 * 60 * 60 * 1000);

const scholarships = [
  {
    title: "National Means-cum-Merit Scholarship (NMMS)",
    provider: "Ministry of Education, Govt. of India",
    description:
      "A central government scholarship for meritorious students from economically weaker sections to reduce the dropout rate at the secondary stage.",
    amount: "₹12,000 per year",
    applicationLink: "https://scholarships.gov.in",
    deadline: inDays(43),
    eligibility: {
      states: ["All India"],
      educationLevels: ["10th"],
      categories: [],
      maxFamilyIncome: 350000,
      genders: ["All"],
      minPercentage: 55,
    },
    eligibilityText: "Class 9-10 students, family income below ₹3.5 LPA, min. 55% marks",
    category: "Merit",
  },
  {
    title: "Post Matric Scholarship for SC Students",
    provider: "Ministry of Social Justice and Empowerment",
    description:
      "Financial assistance for SC students studying post-matriculation or post-secondary courses to enable them to complete their education.",
    amount: "Tuition fee + maintenance allowance",
    applicationLink: "https://scholarships.gov.in",
    deadline: inDays(58),
    eligibility: {
      states: ["All India"],
      educationLevels: ["undergraduate", "postgraduate", "diploma"],
      categories: ["sc"],
      maxFamilyIncome: 250000,
      genders: ["All"],
      minPercentage: null,
    },
    eligibilityText: "SC category students, family income below ₹2.5 LPA",
    category: "Need-based",
  },
  {
    title: "AICTE Pragati Scholarship for Girls",
    provider: "All India Council for Technical Education (AICTE)",
    description:
      "Promotes technical education among girl students by providing financial support to pursue diploma or degree level technical courses.",
    amount: "₹50,000 per year",
    applicationLink: "https://www.aicte-india.org/schemes/students-development-schemes",
    deadline: inDays(13),
    eligibility: {
      states: ["All India"],
      educationLevels: ["undergraduate", "diploma"],
      categories: [],
      maxFamilyIncome: 800000,
      genders: ["Female"],
      minPercentage: null,
    },
    eligibilityText: "Girl students in technical courses, family income below ₹8 LPA",
    category: "Girls",
  },
  {
    title: "Kishore Vaigyanik Protsahan Yojana (KVPY) Fellowship",
    provider: "Indian Institute of Science (IISc)",
    description:
      "A fellowship program to encourage students with an aptitude for research to pursue a career in basic science research.",
    amount: "₹5,000–₹7,000 per month + annual contingency",
    applicationLink: "http://kvpy.iisc.ernet.in",
    deadline: inDays(18),
    eligibility: {
      states: ["All India"],
      educationLevels: ["12th", "undergraduate"],
      categories: [],
      maxFamilyIncome: null,
      genders: ["All"],
      minPercentage: 75,
    },
    eligibilityText: "Class 11-12 or 1st year UG science students, min. 75% marks",
    category: "Merit",
  },
  {
    title: "Himachal Pradesh State Merit Scholarship",
    provider: "Department of Higher Education, Himachal Pradesh",
    description:
      "State-run scholarship to support meritorious students of Himachal Pradesh pursuing higher education within the state.",
    amount: "₹15,000 per year",
    applicationLink: "https://himachal.nic.in",
    deadline: inDays(63),
    eligibility: {
      states: ["Himachal Pradesh"],
      educationLevels: ["undergraduate", "postgraduate"],
      categories: [],
      maxFamilyIncome: 400000,
      genders: ["All"],
      minPercentage: 60,
    },
    eligibilityText: "HP domicile students, min. 60% marks, family income below ₹4 LPA",
    category: "Merit",
  },
  {
    title: "Maulana Azad National Fellowship for Minority Students",
    provider: "Ministry of Minority Affairs",
    description:
      "Financial support for minority community students to pursue M.Phil and Ph.D. degrees in universities, colleges, and institutions recognized by the UGC.",
    amount: "₹31,000–₹35,000 per month",
    applicationLink: "https://scholarships.gov.in",
    deadline: inDays(84),
    eligibility: {
      states: ["All India"],
      educationLevels: ["phd"],
      categories: ["minority"],
      maxFamilyIncome: 600000,
      genders: ["All"],
      minPercentage: null,
    },
    eligibilityText: "Minority community M.Phil/PhD scholars, family income below ₹6 LPA",
    category: "Minority",
  },
  {
    title: "Central Sector Scheme of Scholarship for College Students",
    provider: "Department of Higher Education, Govt. of India",
    description:
      "Scholarship for meritorious students from low-income families to meet a part of their day-to-day expenses while pursuing higher education.",
    amount: "₹10,000–₹20,000 per year",
    applicationLink: "https://scholarships.gov.in",
    deadline: inDays(13),
    eligibility: {
      states: ["All India"],
      educationLevels: ["undergraduate", "postgraduate"],
      categories: [],
      maxFamilyIncome: 450000,
      genders: ["All"],
      minPercentage: 80,
    },
    eligibilityText: "UG/PG students in top 20th percentile of Class 12, income below ₹4.5 LPA",
    category: "Merit",
  },
  {
    title: "Reliance Foundation Undergraduate Scholarship",
    provider: "Reliance Foundation",
    description:
      "Supports meritorious students with financial need to pursue undergraduate education across any stream in India.",
    amount: "Up to ₹2,00,000 over the course duration",
    applicationLink: "https://www.reliancefoundation.org/scholarships",
    deadline: inDays(28),
    eligibility: {
      states: ["All India"],
      educationLevels: ["undergraduate"],
      categories: [],
      maxFamilyIncome: 1500000,
      genders: ["All"],
      minPercentage: 60,
    },
    eligibilityText: "First-year UG students, min. 60% marks, family income below ₹15 LPA",
    category: "Need-based",
  },
  {
    title: "Sitaram Jindal Foundation Scholarship",
    provider: "Sitaram Jindal Foundation",
    description:
      "Provides financial assistance to deserving students across school, diploma, undergraduate, and postgraduate levels.",
    amount: "₹500–₹4,000 per month depending on course level",
    applicationLink: "https://www.sitaramjindalfoundation.org",
    deadline: inDays(74),
    eligibility: {
      states: ["All India"],
      educationLevels: ["12th", "diploma", "undergraduate", "postgraduate"],
      categories: [],
      maxFamilyIncome: 250000,
      genders: ["All"],
      minPercentage: null,
    },
    eligibilityText: "Students from economically weaker families, income below ₹2.5 LPA",
    category: "Need-based",
  },
  {
    title: "National Sports Talent Search Scholarship",
    provider: "Sports Authority of India",
    description:
      "Identifies and nurtures sporting talent among school-going children by providing scholarships for training and education.",
    amount: "₹33,000 per year",
    applicationLink: "https://sportsauthorityofindia.nic.in",
    deadline: inDays(38),
    eligibility: {
      states: ["All India"],
      educationLevels: ["10th", "12th"],
      categories: [],
      maxFamilyIncome: null,
      genders: ["All"],
      minPercentage: null,
    },
    eligibilityText: "School students aged 8-14 with demonstrated sporting talent",
    category: "Sports",
  },
];

const seedDB = async () => {
  try {
    await connectDB();
    // Upsert by (title, provider) instead of wiping the collection: re-running the seed
    // refreshes deadlines/details but keeps each scholarship's _id, so students' saved
    // bookmarks keep pointing at the right documents.
    const result = await Scholarship.bulkWrite(
      scholarships.map((s) => ({
        updateOne: {
          filter: { title: s.title, provider: s.provider },
          update: { $set: s },
          upsert: true,
        },
      }))
    );
    console.log(
      `Seeded scholarships: ${result.upsertedCount} added, ${result.modifiedCount} refreshed, ${scholarships.length} total.`
    );
    process.exit(0);
  } catch (err) {
    console.error("Seeding error:", err);
    process.exit(1);
  }
};

seedDB();
