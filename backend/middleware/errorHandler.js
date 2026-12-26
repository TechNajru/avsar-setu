// Centralized error handler — keeps route code clean and error responses consistent
const errorHandler = (err, req, res, next) => {
  // Mongoose bad ObjectId
  if (err.name === "CastError") {
    return res.status(404).json({ message: "Resource not found" });
  }

  // Mongoose duplicate key
  if (err.code === 11000) {
    return res.status(400).json({ message: "Duplicate field value entered" });
  }

  // Mongoose validation error
  if (err.name === "ValidationError") {
    const messages = Object.values(err.errors).map((val) => val.message);
    return res.status(400).json({ message: messages.join(", ") });
  }

  const status = err.statusCode || 500;
  // Expected 4xx/503 errors (bad upload, scanned PDF, OCR offline) are not worth a stack trace
  if (status >= 500 && status !== 503) console.error(err.stack);

  res.status(status).json({
    // Expected errors carry user-safe messages; hide internals on real 500s in production
    message: status >= 500 && status !== 503 && process.env.NODE_ENV === "production" ? "Server error" : err.message || "Server error",
  });
};

module.exports = errorHandler;
