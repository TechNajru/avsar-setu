// Express app (no DB connection, no listen) — server.js starts it, tests import it.
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const errorHandler = require("./middleware/errorHandler");

const authRoutes = require("./routes/authRoutes");
const profileRoutes = require("./routes/profileRoutes");
const scholarshipRoutes = require("./routes/scholarshipRoutes");
const documentRoutes = require("./routes/documentRoutes");
const savedRoutes = require("./routes/savedRoutes");
const reminderRoutes = require("./routes/reminderRoutes");
const adminRoutes = require("./routes/adminRoutes");

const app = express();

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
  })
);
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", message: "Avsar Setu API is running" });
});

app.use("/api/auth", authRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/scholarships", scholarshipRoutes);
app.use("/api/saved", savedRoutes);
app.use("/api/reminders", reminderRoutes);
app.use("/api/admin", adminRoutes);
// Documents are private: never let browsers or proxies cache these responses
app.use("/api/documents", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
app.use("/api/documents", documentRoutes);

app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

app.use(errorHandler);

module.exports = app;
