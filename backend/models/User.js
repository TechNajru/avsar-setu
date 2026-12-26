const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Please enter a valid email"],
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: 6,
      select: false,
    },
    // Profile fields — used for eligibility matching against scholarships
    state: {
      type: String,
      trim: true,
      default: "",
    },
    educationLevel: {
      type: String,
      enum: ["", "10th", "12th", "diploma", "undergraduate", "postgraduate", "phd"],
      default: "",
    },
    course: {
      type: String,
      trim: true,
      default: "",
    },
    category: {
      type: String,
      enum: ["", "general", "obc", "sc", "st", "ews", "minority", "other"],
      default: "",
    },
    familyIncome: {
      type: Number, // annual family income in INR
      default: null,
    },
    // Filled from uploaded documents (Stage 1) or edited manually
    gender: {
      type: String,
      enum: ["", "male", "female", "other"],
      default: "",
    },
    percentage: {
      type: Number, // latest overall percentage, 0-100
      min: 0,
      max: 100,
      default: null,
    },
    board: { type: String, trim: true, default: "" },
    institution: { type: String, trim: true, default: "" },
    passingYear: { type: Number, default: null },
    profileCompleted: {
      type: Boolean,
      default: false,
    },
    // Stage 3
    role: {
      type: String,
      enum: ["student", "admin"],
      default: "student",
    },
    // Opt-in: email a digest when a saved scholarship's deadline is 7 / 3 / 1 days away
    emailReminders: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

// Hash password before saving
userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Never leak password field even if accidentally selected
userSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

module.exports = mongoose.model("User", userSchema);
