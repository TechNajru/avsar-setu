// Tiny in-memory per-user rate limiter (enough for one server instance).
// OCR is CPU-heavy, so cap uploads to stop one account from hogging the worker.
const buckets = new Map();

const rateLimit = ({ windowMs = 60 * 60 * 1000, max = 20, message = "Too many uploads. Please try again later." } = {}) =>
  (req, res, next) => {
    const key = String(req.user?._id || req.ip);
    const now = Date.now();
    const hits = (buckets.get(key) || []).filter((t) => now - t < windowMs);
    if (hits.length >= max) {
      res.set("Retry-After", String(Math.ceil((windowMs - (now - hits[0])) / 1000)));
      return res.status(429).json({ message });
    }
    hits.push(now);
    buckets.set(key, hits);
    next();
  };

module.exports = { rateLimit };
