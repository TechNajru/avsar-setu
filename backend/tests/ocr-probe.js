// Runs the REAL OCR + parser + validator over each fixture and prints results.
process.env.OCR_LANG_PATH = process.env.OCR_LANG_PATH || "/usr/share/tesseract-ocr/5/tessdata";
const path = require("path");
const { extractText, shutdownOcr } = require("../services/ocrService");
const { parseDocument } = require("../services/documentParser");
const { validateExtraction } = require("../services/documentValidator");

const files = [
  ["marksheet_cbse12.png", "image/png"], ["marksheet_university.jpg", "image/jpeg"], ["income_certificate.png", "image/png"],
  ["domicile_certificate.png", "image/png"], ["caste_certificate.png", "image/png"], ["marksheet_lowquality.jpg", "image/jpeg"],
  ["unrelated_page.png", "image/png"], ["marksheet_text.pdf", "application/pdf"], ["scanned_income.pdf", "application/pdf"],
];
(async () => {
  for (const [f, mime] of files) {
    process.stdout.write(`\n=== ${f}\n`);
    try {
      const t0 = Date.now();
      const { text, confidence, method } = await extractText(path.join(__dirname, "fixtures", f), mime);
      const p = parseDocument(text);
      const v = validateExtraction(p.docType, p.fields);
      const got = Object.fromEntries(Object.entries(p.fields).filter(([, x]) => x.value !== "").map(([k, x]) => [k, `${x.value} (${x.confidence})`]));
      console.log(`${method} ${Date.now() - t0}ms ocrConf=${confidence} type=${p.docType} overall=${v.overallConfidence}`);
      console.log("fields:", JSON.stringify(got));
      console.log("missing:", v.missingFields.map((m) => m.key).join(",") || "-", "| issues:", v.issues.map((i) => i.key).join(",") || "-");
      if (process.env.SHOWTEXT) console.log(text);
    } catch (e) { console.log("ERROR:", e.statusCode, e.message); }
  }
  await shutdownOcr();
})();
