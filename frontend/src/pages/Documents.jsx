import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "../api/axios.js";
import { useAuth } from "../context/AuthContext.jsx";

const EDUCATION_LEVELS = ["10th", "12th", "diploma", "undergraduate", "postgraduate", "phd"];
const CATEGORIES = ["general", "obc", "sc", "st", "ews", "minority", "other"];

const DOC_TYPE_OPTIONS = [
  { value: "auto", label: "Auto-detect" },
  { value: "marksheet", label: "Marksheet / result" },
  { value: "income_certificate", label: "Income certificate" },
  { value: "caste_certificate", label: "Caste / category certificate" },
  { value: "domicile_certificate", label: "Domicile / residence certificate" },
];
const DOC_TYPE_LABEL = {
  marksheet: "Marksheet",
  income_certificate: "Income certificate",
  caste_certificate: "Caste certificate",
  domicile_certificate: "Domicile certificate",
  other: "Other document",
};

// Which fields to show for each document type (name is shown read-only for verification)
const FIELDS_BY_TYPE = {
  marksheet: ["educationLevel", "course", "percentage", "board", "institution", "passingYear", "gender", "state"],
  income_certificate: ["familyIncome", "state"],
  caste_certificate: ["category", "state"],
  domicile_certificate: ["state", "gender"],
  other: ["educationLevel", "percentage", "institution", "familyIncome", "category", "gender", "state"],
};

const FIELD_META = {
  educationLevel: { label: "Education level", type: "select", options: EDUCATION_LEVELS },
  course: { label: "Course / stream", type: "text", placeholder: "e.g. B.Tech CSE" },
  percentage: { label: "Percentage (%)", type: "number", step: "0.01" },
  board: { label: "Board", type: "text" },
  institution: { label: "School / college", type: "text" },
  passingYear: { label: "Year of passing", type: "number" },
  state: { label: "State", type: "text", placeholder: "e.g. Himachal Pradesh" },
  familyIncome: { label: "Annual family income (₹)", type: "number" },
  category: { label: "Category", type: "select", options: CATEGORIES, upper: true },
  gender: { label: "Gender", type: "select", options: ["male", "female", "other"] },
};

const CONF_STYLE = {
  high: "bg-green-50 text-green-700",
  medium: "bg-amber-50 text-amber-700",
  low: "bg-red-50 text-red-700",
  none: "bg-gray-100 text-gray-500",
};
const CONF_LABEL = { high: "Looks right", medium: "Check this", low: "Low confidence", none: "Not found" };

const inputCls =
  "w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500";

const Documents = () => {
  const { user, updateUser } = useAuth();
  const fileRef = useRef(null);

  const [file, setFile] = useState(null);
  const [searchParams] = useSearchParams();
  const typeParam = searchParams.get("type");
  const [docType, setDocType] = useState(
    DOC_TYPE_OPTIONS.some((o) => o.value === typeParam) ? typeParam : "auto"
  );
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const [doc, setDoc] = useState(null); // document currently under review
  const [values, setValues] = useState({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [showText, setShowText] = useState(false);

  const [history, setHistory] = useState([]);

  const loadHistory = () =>
    api
      .get("/documents")
      .then((res) => setHistory(res.data.documents))
      .catch(() => {});

  useEffect(() => {
    loadHistory();
  }, []);

  const pickFile = (f) => {
    setError("");
    if (!f) return;
    if (!["image/jpeg", "image/png", "application/pdf"].includes(f.type)) {
      setError("Please choose a JPG, PNG or PDF file.");
      return;
    }
    if (f.size > 8 * 1024 * 1024) {
      setError("File is too large (max 8 MB).");
      return;
    }
    setFile(f);
  };

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    setError("");
    setSaved(false);
    try {
      const form = new FormData();
      form.append("document", file);
      form.append("docType", docType);
      // OCR on the very first run downloads language data, so allow a long wait
      const res = await api.post("/documents", form, { timeout: 180000 });
      const d = res.data.document;
      const initial = {};
      (FIELDS_BY_TYPE[d.docType] || FIELDS_BY_TYPE.other).forEach((k) => {
        initial[k] = d.extracted[k]?.value ?? "";
      });
      setDoc(d);
      setValues(initial);
      setShowText(false);
      loadHistory();
    } catch (err) {
      setError(err.response?.data?.message || "Upload failed. Is the backend running?");
    } finally {
      setUploading(false);
    }
  };

  const handleConfirm = async () => {
    setSaving(true);
    setError("");
    try {
      const res = await api.post(`/documents/${doc._id}/confirm`, { fields: values });
      updateUser(res.data.user);
      setSaved(true);
      loadHistory();
    } catch (err) {
      setError(err.response?.data?.message || "Could not save to your profile.");
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    setDoc(null);
    setFile(null);
    setSaved(false);
    setError("");
    if (fileRef.current) fileRef.current.value = "";
  };

  const removeDoc = async (id) => {
    if (!window.confirm("Delete this document? Values already saved to your profile stay.")) return;
    try {
      await api.delete(`/documents/${id}`);
      setHistory((h) => h.filter((d) => d._id !== id));
      if (doc?._id === id) reset();
    } catch {
      setError("Could not delete the document.");
    }
  };

  const fieldsForDoc = doc ? FIELDS_BY_TYPE[doc.docType] || FIELDS_BY_TYPE.other : [];

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-bold text-gray-900 mb-1 font-display">Upload your documents</h1>
      <p className="text-gray-500 text-sm mb-6">
        Upload a marksheet or certificate and we'll read it and pre-fill your profile. You review every value
        before anything is saved.
      </p>

      {error && <div className="bg-red-50 text-red-700 text-sm rounded-md px-3 py-2 mb-4">{error}</div>}

      {/* ---------- Step 1: upload ---------- */}
      {!doc && (
        <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          <div
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              pickFile(e.dataTransfer.files?.[0]);
            }}
            className="border-2 border-dashed border-brand-200 rounded-lg p-8 text-center cursor-pointer hover:bg-brand-50 transition-colors"
          >
            <input
              ref={fileRef}
              type="file"
              accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
              className="hidden"
              onChange={(e) => pickFile(e.target.files?.[0])}
            />
            {file ? (
              <>
                <p className="font-medium text-ink">{file.name}</p>
                <p className="text-xs text-gray-500 mt-1">{(file.size / 1024).toFixed(0)} KB — click to change</p>
              </>
            ) : (
              <>
                <p className="font-medium text-ink">Click to choose a file, or drag it here</p>
                <p className="text-xs text-gray-500 mt-1">JPG, PNG or PDF · up to 8 MB</p>
              </>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Document type</label>
            <select value={docType} onChange={(e) => setDocType(e.target.value)} className={inputCls}>
              {DOC_TYPE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <p className="text-xs text-gray-400 mt-1">Picking the type yourself gives more accurate results than auto-detect.</p>
          </div>

          <p className="text-xs text-gray-500">
            Tip: use a straight, well-lit photo with the whole page visible. Scanned PDFs should be uploaded as an
            image instead.
          </p>

          <button
            onClick={handleUpload}
            disabled={!file || uploading}
            className="bg-brand-600 text-white font-medium px-5 py-2.5 rounded-md hover:bg-brand-700 disabled:opacity-50"
          >
            {uploading ? "Reading your document…" : "Read document"}
          </button>
          {uploading && (
            <p className="text-xs text-gray-500">
              This can take 10–30 seconds (longer the very first time, while the reader sets itself up).
            </p>
          )}
        </div>
      )}

      {/* ---------- Step 2: review ---------- */}
      {doc && (
        <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-accent-600">{DOC_TYPE_LABEL[doc.docType]}</p>
              <p className="font-semibold text-ink">{doc.originalName}</p>
              <p className="text-xs text-gray-400 mt-0.5">
                {doc.method === "ocr" && <>Scan quality: {doc.ocrConfidence}% · </>}
                Extraction confidence:{" "}
                <span
                  className={
                    doc.overallConfidence >= 75
                      ? "text-green-700 font-medium"
                      : doc.overallConfidence >= 40
                      ? "text-amber-700 font-medium"
                      : "text-red-700 font-medium"
                  }
                >
                  {doc.overallConfidence}%
                </span>
              </p>
            </div>
            {!saved && (
              <button onClick={reset} className="text-sm text-gray-500 hover:text-gray-700">
                Upload different file
              </button>
            )}
          </div>

          {doc.warnings.map((w, i) => (
            <div key={i} className="bg-amber-50 text-amber-800 text-sm rounded-md px-3 py-2">
              {w}
            </div>
          ))}

          {doc.missingFields?.length > 0 && (
            <div className="bg-gray-50 border border-gray-200 rounded-md px-3 py-2 text-sm">
              <p className="font-medium text-gray-700 mb-1">Not found on this document</p>
              <div className="flex flex-wrap gap-1.5">
                {doc.missingFields.map((m) => (
                  <span key={m.key} className="text-xs bg-white border border-gray-300 text-gray-600 rounded px-2 py-0.5">
                    {m.label}
                  </span>
                ))}
              </div>
              <p className="text-xs text-gray-500 mt-1.5">
                Enter them below if you know them, or upload another document that contains them. Nothing is guessed for you.
              </p>
            </div>
          )}

          {doc.issues?.length > 0 && (
            <div className="bg-red-50 text-red-700 text-sm rounded-md px-3 py-2">
              {doc.issues.map((i) => (
                <p key={i.key}>
                  {i.label}: {i.message}
                </p>
              ))}
            </div>
          )}

          {doc.extracted.name?.value && (
            <div className="text-sm text-gray-600">
              Name on document: <span className="font-medium text-ink">{doc.extracted.name.value}</span>{" "}
              <span className="text-xs text-gray-400">(for verification only — not saved)</span>
            </div>
          )}

          {saved ? (
            <div className="bg-green-50 text-green-800 rounded-md px-4 py-4 space-y-3">
              <p className="font-medium">Saved to your profile.</p>
              <div className="flex flex-wrap gap-3">
                <Link
                  to="/matches"
                  className="bg-brand-600 text-white text-sm font-medium px-4 py-2 rounded-md hover:bg-brand-700"
                >
                  See my scholarship matches →
                </Link>
                <button onClick={reset} className="text-sm text-brand-700 font-medium px-2 py-2">
                  Upload another document
                </button>
              </div>
            </div>
          ) : (
            <>
              <p className="text-sm text-gray-600">Check each value and correct anything that's wrong, then save.</p>
              <div className="grid sm:grid-cols-2 gap-4">
                {fieldsForDoc.map((key) => {
                  const meta = FIELD_META[key];
                  const conf = doc.extracted[key]?.confidence || "none";
                  const note = doc.extracted[key]?.note;
                  return (
                    <div key={key}>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-sm font-medium text-gray-700">{meta.label}</label>
                        <span className={`text-[11px] px-1.5 py-0.5 rounded ${CONF_STYLE[conf]}`}>
                          {CONF_LABEL[conf]}
                        </span>
                      </div>
                      {meta.type === "select" ? (
                        <select
                          value={values[key] ?? ""}
                          onChange={(e) => setValues({ ...values, [key]: e.target.value })}
                          className={inputCls}
                        >
                          <option value="">Select</option>
                          {meta.options.map((o) => (
                            <option key={o} value={o}>
                              {meta.upper ? o.toUpperCase() : o}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type={meta.type}
                          step={meta.step}
                          value={values[key] ?? ""}
                          placeholder={meta.placeholder}
                          onChange={(e) => setValues({ ...values, [key]: e.target.value })}
                          className={inputCls}
                        />
                      )}
                      {note && <p className="text-[11px] text-gray-400 mt-1">{note}</p>}
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center gap-4">
                <button
                  onClick={handleConfirm}
                  disabled={saving}
                  className="bg-brand-600 text-white font-medium px-5 py-2.5 rounded-md hover:bg-brand-700 disabled:opacity-60"
                >
                  {saving ? "Saving…" : "Save to my profile"}
                </button>
                <button onClick={() => setShowText((s) => !s)} className="text-sm text-gray-500 hover:text-gray-700">
                  {showText ? "Hide" : "Show"} text we read
                </button>
              </div>
              {showText && (
                <pre className="text-xs bg-gray-50 border border-gray-200 rounded-md p-3 whitespace-pre-wrap max-h-64 overflow-auto">
                  {doc.rawText}
                </pre>
              )}
            </>
          )}
        </div>
      )}

      {/* ---------- History ---------- */}
      {history.length > 0 && (
        <div className="mt-10">
          <h2 className="text-sm font-semibold text-gray-700 mb-3">Your uploads</h2>
          <ul className="divide-y divide-gray-100 bg-white border border-gray-200 rounded-xl">
            {history.map((d) => (
              <li key={d._id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-ink truncate">{d.originalName}</p>
                  <p className="text-xs text-gray-400">
                    {DOC_TYPE_LABEL[d.docType]} · {new Date(d.createdAt).toLocaleDateString("en-IN")}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`text-xs px-2 py-0.5 rounded ${
                      d.status === "confirmed" ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {d.status === "confirmed" ? "Saved" : "Needs review"}
                  </span>
                  <button onClick={() => removeDoc(d._id)} className="text-xs text-red-500 hover:text-red-700">
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default Documents;
