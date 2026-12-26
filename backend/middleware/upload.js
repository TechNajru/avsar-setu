const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const UPLOAD_ROOT = path.join(__dirname, "..", "uploads");
const ALLOWED = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "application/pdf": [".pdf"],
};
const MAX_MB = Number(process.env.MAX_UPLOAD_MB || 8);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(UPLOAD_ROOT, String(req.user._id));
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    // never trust the client filename on disk
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_MB * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    const exts = ALLOWED[file.mimetype];
    const ext = path.extname(file.originalname).toLowerCase();
    if (!exts || !exts.includes(ext)) {
      const err = new Error("Only JPG, PNG or PDF files are allowed");
      err.statusCode = 400;
      return cb(err);
    }
    cb(null, true);
  },
});

// The browser-supplied mimetype/extension can be faked, so also check the
// file's real signature ("magic bytes") before anything tries to parse it.
const sniffType = (filePath) => {
  const fd = fs.openSync(filePath, "r");
  const buf = Buffer.alloc(8);
  fs.readSync(fd, buf, 0, 8, 0);
  fs.closeSync(fd);
  if (buf.slice(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "image/jpeg";
  if (buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.slice(0, 5).toString("latin1") === "%PDF-") return "application/pdf";
  return null;
};

// Wraps multer so its errors become clean 400 JSON responses
const uploadSingle = (field) => (req, res, next) =>
  upload.single(field)(req, res, (err) => {
    if (err) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({ message: `File too large (max ${MAX_MB} MB)` });
      }
      return res.status(err.statusCode || 400).json({ message: err.message });
    }
    if (req.file) {
      const real = sniffType(req.file.path);
      if (real !== req.file.mimetype) {
        fs.unlink(req.file.path, () => {});
        return res.status(400).json({ message: "File content doesn't match its type. Upload a genuine JPG, PNG or PDF." });
      }
    }
    next();
  });

module.exports = { uploadSingle };
