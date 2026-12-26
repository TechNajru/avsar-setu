// Rule-based extractor for Indian academic / income / caste documents.
// No external APIs, no ML model — just normalisation + regex + keyword rules.
// Every field comes back as { value, confidence } so the UI can flag weak guesses
// and the student always reviews before anything is saved to the profile.

const STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat",
  "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh",
  "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab",
  "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand",
  "West Bengal", "Delhi", "Jammu and Kashmir", "Ladakh", "Chandigarh", "Puducherry",
  "Andaman and Nicobar Islands", "Dadra and Nagar Haveli and Daman and Diu", "Lakshadweep",
];

const BOARDS = [
  ["CBSE", /\bC\.?B\.?S\.?E\.?\b|central\s+board\s+of\s+secondary/i],
  ["CISCE (ICSE/ISC)", /\bI\.?C\.?S\.?E\.?\b|\bCISCE\b|\bI\.?S\.?C\.?\b(?=\s+(?:exam|year))|council\s+for\s+the\s+indian\s+school/i],
  ["HPBOSE", /\bHPBOSE\b|himachal\s+pradesh\s+board\s+of\s+school\s+education/i],
  ["NIOS", /\bNIOS\b|national\s+institute\s+of\s+open\s+schooling/i],
  ["PSEB", /\bPSEB\b|punjab\s+school\s+education\s+board/i],
  ["UP Board", /uttar\s+pradesh\s+madhyamik|\bUPMSP\b|board\s+of\s+high\s+school\s+and\s+intermediate\s+education/i],
  ["Maharashtra State Board", /maharashtra\s+state\s+board/i],
];

const normalize = (raw = "") =>
  raw
    .replace(/\r/g, "")
    .replace(/[|]/g, " ")
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

const clean = (s) => (s || "").replace(/\s+/g, " ").trim();
const titleCase = (s) =>
  clean(s)
    .toLowerCase()
    .replace(/(^|[\s.'-])([a-z])/g, (_, a, b) => a + b.toUpperCase());

const found = (value, confidence, note) => ({ value, confidence, ...(note ? { note } : {}) });
const missing = () => ({ value: "", confidence: "none" });

// ---------- document type ----------
const detectDocType = (text, hint) => {
  if (hint && hint !== "auto") return hint;
  if (/income\s+certificate|certificate\s+of\s+income/i.test(text)) return "income_certificate";
  if (/domicile\s+certificate|certificate\s+of\s+domicile|residence\s+certificate|residential\s+certificate|permanent\s+resident\s+certificate/i.test(text))
    return "domicile_certificate";
  if (/caste\s+certificate|community\s+certificate|(?:sc|st|obc)\s+certificate|ews\s+certificate|economically\s+weaker\s+section\s+certificate/i.test(text))
    return "caste_certificate";
  if (/mark\s*-?\s*sheet|marks\s+memo|statement\s+of\s+marks|grade\s+(?:sheet|card)|result\s+(?:sheet|card)|total\s+marks|percentage|cgpa|sgpa|examination/i.test(text))
    return "marksheet";
  return "other";
};

// ---------- individual extractors ----------
const cutAtKeywords = (s) =>
  s.split(/\s+(?:father|mother|guardian|roll|class|date|dob|sex|gender|regn|registration|school|board|s\/o|d\/o|w\/o|son|daughter|resident|has|is|belongs|belong|who|hereby|resides|being|was)\b/i)[0];

const extractName = (text) => {
  const patterns = [
    /(?:name\s+of\s+(?:the\s+)?(?:candidate|student|examinee|holder|applicant)|(?:candidate|student|applicant)(?:'s|s)?\s+name)\s*[:\-–]?\s*([A-Za-z][A-Za-z .']{2,60})/i,
    /^\s*name\s*[:\-–]\s*([A-Za-z][A-Za-z .']{2,60})/im,
    /certif(?:y|ied)\s+that\s+(?:shri|smt|kumari|km|mr|ms|mrs|sh)?\.?\s*([A-Za-z][A-Za-z .'/]{2,60})/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (!m) continue;
    const name = titleCase(cutAtKeywords(m[1]).replace(/[^A-Za-z .']/g, " "));
    if (name.length < 3) continue;
    const words = name.split(" ").filter(Boolean);
    return found(name, words.length >= 2 ? "medium" : "low");
  }
  return missing();
};

const pct = (n) => Math.round(n * 100) / 100;

const extractPercentage = (text) => {
  // 1. Explicit percentage printed on the document
  let m = text.match(/(?:percentage(?:\s+of\s+marks)?|per\s*cent(?:age)?|aggregate\s+(?:percentage|%))\s*[:\-=]?\s*(\d{2,3}(?:\.\d{1,2})?)\s*%?/i);
  if (m && Number(m[1]) <= 100 && Number(m[1]) >= 20) return found(Number(m[1]), "high");

  // 2. Total obtained / maximum
  m = text.match(/(?:total|aggregate|grand\s+total)[^\n]{0,30}?(?:obtained|secured)?[^\d\n]{0,15}(\d{2,4})\s*(?:\/|out\s+of|of)\s*(\d{2,4})/i)
    || text.match(/(?:total|aggregate|grand\s+total)[^\n]{0,30}?(?:obtained|secured)?[^\d\n]{0,15}(\d{2,4})[^\d\n]{0,25}(?:max(?:imum)?(?:\s+marks)?)[^\d\n]{0,10}(\d{2,4})/i);
  if (m) {
    const got = Number(m[1]);
    const max = Number(m[2]);
    if (max >= 100 && max <= 1500 && got <= max && got / max >= 0.2) {
      return found(pct((got / max) * 100), "high", `Computed from ${got}/${max}`);
    }
  }

  // 2b. Table row such as "TOTAL   425   500"
  m = text.match(/^\s*(?:grand\s+)?total\b[^\d\n]{0,20}(\d{2,4})\s+(\d{3,4})\b/im);
  if (m) {
    const got = Number(m[1]);
    const max = Number(m[2]);
    if (max >= 100 && max <= 1500 && got <= max && got / max >= 0.2) {
      return found(pct((got / max) * 100), "medium", `Computed from ${got}/${max}`);
    }
  }

  // 3. CGPA first (cumulative); SGPA is one semester only, so it is a weaker fallback
  m = text.match(/\b(?:cgpa|cpi)\s*[:\-=]?\s*(\d{1,2}(?:\.\d{1,2})?)(?:\s*\/\s*(10|4))?/i);
  let label = "CGPA";
  if (!m) {
    m = text.match(/\b(?:sgpa|gpa)\s*[:\-=]?\s*(\d{1,2}(?:\.\d{1,2})?)(?:\s*\/\s*(10|4))?/i);
    label = "SGPA (one semester only)";
  }
  if (m) {
    const g = Number(m[1]);
    const scale = Number(m[2] || 10);
    if (scale === 10 && g > 0 && g <= 10) {
      return found(pct(g * 9.5), "low", `Converted from ${label} ${g} using the CBSE x9.5 rule — check your institution's formula`);
    }
  }

  // 4. Any "NN.N%" on the page
  m = text.match(/\b(\d{2,3}(?:\.\d{1,2})?)\s*%/);
  if (m && Number(m[1]) >= 30 && Number(m[1]) <= 100) return found(Number(m[1]), "low");

  return missing();
};

const extractEducationLevel = (text) => {
  const t = text;
  if (/ph\.?\s?d\b|doctorate|doctor\s+of\s+philosophy/i.test(t)) return found("phd", "medium");
  if (/\bm\.?\s?tech\b|\bm\.?\s?sc\b|\bm\.?\s?com\b|\bMBA\b|\bMCA\b|\bM\.A\.|master\s+of|post\s*-?\s*graduate/i.test(t)) return found("postgraduate", "medium");
  if (/\bb\.?\s?tech\b|\bb\.?\s?e\.|\bb\.?\s?sc\b|\bb\.?\s?com\b|\bBCA\b|\bBBA\b|\bB\.A\.|\bb\.?\s?pharm|\bMBBS\b|\bLLB\b|bachelor\s+of|under\s*-?\s*graduate|\bsemester\b/i.test(t)) return found("undergraduate", "medium");
  if (/\bdiploma\b|polytechnic/i.test(t)) return found("diploma", "medium");
  if (/senior\s+secondary|higher\s+secondary|class\s*[-:]?\s*(?:xii|12|twelfth)\b|\b12th\b|intermediate\s+(?:exam|certificate)|\bHSC\b|plus\s*two/i.test(t)) return found("12th", "high");
  if (/secondary\s+school\s+(?:examination|certificate)|class\s*[-:]?\s*(?:x|10|tenth)\b|\b10th\b|matriculation|high\s+school\s+(?:examination|certificate)|\bSSC\b|\bAISSE\b/i.test(t)) return found("10th", "high");
  return missing();
};

const extractCourse = (text, level) => {
  if (level === "12th") {
    const m = text.match(/(?:stream|group)\s*[:\-]?\s*(science|commerce|arts|humanities)/i)
      || text.match(/\b(science|commerce|humanities)\s+(?:stream|group)\b/i);
    return m ? found(titleCase(m[1]), "medium") : missing();
  }
  if (["undergraduate", "postgraduate", "diploma", "phd"].includes(level)) {
    const m = text.match(/\b((?:B\.?\s?Tech|B\.?\s?E\.|B\.?\s?Sc|B\.?\s?Com|BCA|BBA|B\.A\.|B\.?\s?Pharm|M\.?\s?Tech|M\.?\s?Sc|M\.?\s?Com|MBA|MCA|Diploma)\b\.?(?:\s*(?:in|\(|-|,|:)?\s*[A-Za-z][A-Za-z &]{2,40})?)/i)
      || text.match(/\b((?:bachelor|master)\s+of\s+[A-Za-z &]{3,40})/i);
    if (m) return found(clean(m[1].replace(/\s*[(]\s*$/, "")), "low");
  }
  return missing();
};

const extractBoard = (text) => {
  for (const [name, re] of BOARDS) if (re.test(text)) return found(name, "high");
  const m = text.match(/board\s+of\s+(?:school|secondary|higher\s+secondary|intermediate)[A-Za-z ,]{0,40}education/i);
  return m ? found(titleCase(m[0]), "low") : missing();
};

const cutInstitution = (s) => s.split(/\s+(?:roll|father|mother|class|date|dob|sex|gender|stream|regn|registration|enrol\w*)\b/i)[0];

const extractInstitution = (text) => {
  let m = text.match(/(?:school|college|institute|institution|university)\s*(?:name)?\s*[:\-–]\s*([^\n]{4,100})/i);
  if (m) return found(titleCase(cutInstitution(m[1])), "medium");
  const line = text
    .split("\n")
    .map(clean)
    .find((l) => l.length >= 8 && l.length <= 90 && /\b(university|college|institute|vidyalaya|polytechnic|public school|senior secondary school)\b/i.test(l) && !/board|examination|certificate/i.test(l));
  return line ? found(titleCase(line), "low") : missing();
};

const extractYear = (text) => {
  const now = new Date().getFullYear();
  const m = text.match(/(?:year\s+of\s+(?:passing|examination)|passing\s+year|examination\s+(?:held\s+in|year)|session|month\s*(?:&|and)?\s*year(?:\s+of\s+passing)?)\s*[:\-]?\s*(?:[A-Za-z]+[\s,\-/]*)?((?:19|20)\d{2})/i);
  if (m && Number(m[1]) <= now) return found(Number(m[1]), "medium");
  const years = (text.match(/\b(?:19|20)\d{2}\b/g) || []).map(Number).filter((y) => y >= 2000 && y <= now);
  return years.length ? found(Math.max(...years), "low", "Latest year found on the document") : missing();
};

const extractState = (text) => {
  const flat = text.replace(/&/g, " and ").replace(/\s+/g, " ");
  let best = null;
  for (const s of STATES) {
    const count = (flat.match(new RegExp(`\\b${s.replace(/ /g, "\\s+")}\\b`, "gi")) || []).length;
    if (count && (!best || count > best.count)) best = { state: s, count };
  }
  if (!best) return missing();
  return found(best.state, best.count >= 2 ? "medium" : "low", "Taken from the letterhead / address — confirm it is your state of domicile");
};

const extractCategory = (text) => {
  if (!/caste|community|category|EWS|economically\s+weaker|scheduled|backward/i.test(text)) return missing();
  if (/scheduled\s+caste|\bSC\b/.test(text) || /scheduled\s+caste/i.test(text)) return found("sc", "high");
  if (/scheduled\s+tribe|\bST\b/.test(text) || /scheduled\s+tribe/i.test(text)) return found("st", "high");
  if (/other\s+backward|\bOBC\b|non[-\s]?creamy/i.test(text)) return found("obc", "high");
  if (/economically\s+weaker|\bEWS\b/.test(text) || /economically\s+weaker/i.test(text)) return found("ews", "high");
  if (/\bgeneral\b/i.test(text)) return found("general", "low");
  return missing();
};

const extractGender = (text) => {
  // Only explicit labels — never guessed from a name or title
  const m = text.match(/\b(?:sex|gender)\s*[:\-–]?\s*(female|male|transgender|other|f|m)\b/i);
  if (!m) return missing();
  const v = m[1].toLowerCase();
  const value = v === "f" || v === "female" ? "female" : v === "m" || v === "male" ? "male" : "other";
  return found(value, v.length === 1 ? "medium" : "high");
};

const parseAmount = (s) => Number(String(s).replace(/,/g, ""));
const looksLikeYear = (raw) => /^(19|20)\d{2}$/.test(raw);

const extractIncome = (text) => {
  let m = text.match(/(?:annual|yearly|total|family|gross)\s+(?:family\s+)?income[^0-9₹]{0,60}?(?:rs\.?|inr|₹)?\s*([0-9][0-9,]{3,9})/i);
  if (m && !looksLikeYear(m[1])) {
    const v = parseAmount(m[1]);
    if (v > 0 && v < 1e8) return found(v, "high");
  }
  m = text.match(/income[^0-9]{0,80}?(?:rs\.?|inr|₹)\s*([0-9][0-9,]{3,9})/i);
  if (m && !looksLikeYear(m[1])) {
    const v = parseAmount(m[1]);
    if (v > 0 && v < 1e8) return found(v, "medium");
  }
  return missing();
};

// ---------- main entry ----------
const parseDocument = (rawText, docTypeHint = "auto") => {
  const text = normalize(rawText);
  const docType = detectDocType(text, docTypeHint);
  const fields = {
    name: extractName(text),
    gender: extractGender(text),
    state: extractState(text),
    educationLevel: missing(),
    course: missing(),
    category: missing(),
    familyIncome: missing(),
    percentage: missing(),
    board: missing(),
    institution: missing(),
    passingYear: missing(),
  };

  if (docType === "marksheet") {
    fields.educationLevel = extractEducationLevel(text);
    fields.course = extractCourse(text, fields.educationLevel.value);
    fields.percentage = extractPercentage(text);
    fields.board = extractBoard(text);
    fields.institution = extractInstitution(text);
    fields.passingYear = extractYear(text);
  } else if (docType === "income_certificate") {
    fields.familyIncome = extractIncome(text);
    fields.category = extractCategory(text);
  } else if (docType === "domicile_certificate") {
    // state is the point of this document; extractState already ran above
    if (fields.state.value) {
      fields.state = { ...fields.state, confidence: fields.state.confidence === "low" ? "medium" : "high" };
    }
  } else if (docType === "caste_certificate") {
    fields.category = extractCategory(text);
    fields.familyIncome = extractIncome(text);
  } else {
    // Unknown document — try everything, flag weak guesses via confidence
    fields.educationLevel = extractEducationLevel(text);
    fields.percentage = extractPercentage(text);
    fields.familyIncome = extractIncome(text);
    fields.category = extractCategory(text);
    fields.institution = extractInstitution(text);
  }

  const warnings = [];
  const filled = Object.entries(fields).filter(([k, f]) => f.value !== "" && k !== "name").length;
  if (text.length < 40) warnings.push("Very little text was read. Try a sharper, well-lit photo or a higher-resolution scan.");
  else if (filled === 0) warnings.push("Couldn't recognise any fields. Check the document type, or fill the fields in manually below.");

  return { docType, fields, warnings, text };
};

module.exports = { parseDocument, normalize, STATES };
