const fs = require("fs/promises");
const path = require("path");
const { createWorker } = require("tesseract.js");

// One shared Tesseract worker (WASM, no native install needed on Windows).
// First run downloads the language data (~10 MB for English) and caches it
// in backend/.tesseract-cache — later runs are offline and fast.
let workerPromise = null;
let queue = Promise.resolve();

const getWorker = () => {
  if (!workerPromise) {
    const opts = { cachePath: path.join(__dirname, "..", ".tesseract-cache") };
    // Optional: point at a local folder containing eng.traineddata to run fully offline
    if (process.env.OCR_LANG_PATH) {
      opts.langPath = process.env.OCR_LANG_PATH;
      opts.gzip = false;
    }
    workerPromise = createWorker(process.env.OCR_LANGS || "eng", 1, opts).catch((err) => {
      workerPromise = null; // allow retry on next request
      const e = new Error(
        "OCR engine could not start. The first run needs internet to download language data — check your connection and try again."
      );
      e.statusCode = 503;
      e.cause = err;
      throw e;
    });
  }
  return workerPromise;
};

const shutdownOcr = async () => {
  if (!workerPromise) return;
  const w = await workerPromise.catch(() => null);
  workerPromise = null;
  if (w) await w.terminate();
};

const ocrImage = (filePath) => {
  // Serialise jobs so concurrent uploads don't fight over the single worker
  const job = queue.then(async () => {
    const worker = await getWorker();
    const { data } = await worker.recognize(filePath);
    return { text: data.text || "", confidence: Math.round(data.confidence || 0) };
  });
  queue = job.catch(() => {});
  return job;
};

const MAX_PDF_PAGES = 5;

// pdfjs-dist (legacy build runs on plain Node). Replaces pdf-parse, which failed
// on some PDFs ("bad XRef entry") and returned stale text after a failure.
let pdfjsLib = null;
const loadPdfjs = () => {
  if (pdfjsLib) return pdfjsLib;
  // pdf.js prints harmless "Cannot polyfill DOMMatrix" notices on load in Node (we only extract text)
  const log = console.log;
  const warn = console.warn;
  const quiet = (orig) => (...a) => (String(a[0]).startsWith("Warning: Cannot polyfill") ? undefined : orig(...a));
  console.log = quiet(log);
  console.warn = quiet(warn);
  try {
    pdfjsLib = require("pdfjs-dist/legacy/build/pdf.js");
  } finally {
    console.log = log;
    console.warn = warn;
  }
  return pdfjsLib;
};

const readPdfText = async (filePath) => {
  const pdfjs = loadPdfjs();
  const data = new Uint8Array(await fs.readFile(filePath));
  let doc;
  try {
    doc = await pdfjs.getDocument({ data, useSystemFonts: true, disableFontFace: true, isEvalSupported: false, verbosity: 0 }).promise;
  } catch (err) {
    const e = new Error(
      err?.name === "PasswordException"
        ? "This PDF is password-protected. Remove the password and upload again."
        : "This PDF could not be read. Try exporting it again, or upload a JPG/PNG photo instead."
    );
    e.statusCode = 422;
    throw e;
  }
  let out = "";
  for (let i = 1; i <= Math.min(doc.numPages, MAX_PDF_PAGES); i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    out += content.items.map((it) => it.str + (it.hasEOL ? "\n" : " ")).join("") + "\n";
  }
  await doc.destroy();
  return out.trim();
};

// Returns { text, confidence, method }
const extractText = async (filePath, mimeType) => {
  if (mimeType === "application/pdf") {
    const text = await readPdfText(filePath);
    if (text.replace(/\s/g, "").length < 40) {
      const e = new Error(
        "This PDF looks scanned (no selectable text). Please upload it as a JPG/PNG photo or screenshot instead."
      );
      e.statusCode = 422;
      throw e;
    }
    return { text, confidence: 100, method: "pdf-text" };
  }
  const { text, confidence } = await ocrImage(filePath);
  return { text, confidence, method: "ocr" };
};

module.exports = { extractText, shutdownOcr };
