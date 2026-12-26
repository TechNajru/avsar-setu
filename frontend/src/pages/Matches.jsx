import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/axios.js";
import ScholarshipCard from "../components/ScholarshipCard.jsx";

const DOC_LABEL = {
  marksheet: "a marksheet",
  income_certificate: "an income certificate",
  caste_certificate: "a caste / category certificate",
  domicile_certificate: "a domicile certificate",
};

const Matches = () => {
  const [items, setItems] = useState([]);
  const [gaps, setGaps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [needsProfile, setNeedsProfile] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/scholarships/recommended")
      .then((res) => {
        setItems(res.data.scholarships);
        setGaps(res.data.gaps || []);
      })
      .catch((err) => {
        if (err.response?.status === 400) setNeedsProfile(true);
        else setError("Could not load your matches. Is the backend running?");
      })
      .finally(() => setLoading(false));
  }, []);

  // Group gaps by the document that would fill them, so the nudge is one action per document
  const byDoc = gaps.reduce((acc, g) => {
    (acc[g.doc] = acc[g.doc] || []).push(g);
    return acc;
  }, {});

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-bold text-gray-900 mb-1 font-display">Your scholarship matches</h1>
      <p className="text-gray-500 text-sm mb-6">
        Open scholarships you're not ruled out of, based on your profile. Higher score = more of the criteria
        confirmed from your documents.
      </p>

      {loading && <div className="text-center py-16 text-gray-400">Finding your matches...</div>}
      {error && <div className="text-center py-16 text-red-500">{error}</div>}

      {needsProfile && (
        <div className="bg-white border border-gray-200 rounded-xl p-8 text-center">
          <p className="text-ink font-medium mb-1">We don't know enough about you yet.</p>
          <p className="text-sm text-gray-500 mb-4">Upload a marksheet or certificate and we'll fill your profile in for you.</p>
          <Link to="/documents" className="bg-brand-600 text-white text-sm font-medium px-4 py-2 rounded-md hover:bg-brand-700">
            Upload a document
          </Link>
        </div>
      )}

      {!loading && !error && !needsProfile && items.length === 0 && (
        <div className="text-center py-16 text-gray-400">No open scholarships match your profile right now.</div>
      )}

      {!loading && items.length > 0 && (
        <>
          {gaps.length > 0 && (
            <div className="bg-amber-50 border border-amber-100 rounded-md px-4 py-3 mb-6">
              <p className="text-sm font-medium text-amber-900 mb-2">Sharpen these matches</p>
              <ul className="space-y-1.5">
                {Object.entries(byDoc).map(([doc, list]) => (
                  <li key={doc} className="text-sm text-amber-900 flex flex-wrap items-center gap-x-2">
                    <span>
                      {list.map((g) => g.label).join(", ")}{" "}
                      <span className="text-amber-700">
                        (affects {Math.max(...list.map((g) => g.count))} scholarship
                        {Math.max(...list.map((g) => g.count)) === 1 ? "" : "s"})
                      </span>
                    </span>
                    {doc === "profile" ? (
                      <Link to="/profile" className="font-medium underline">
                        Add in profile
                      </Link>
                    ) : (
                      <Link to={`/documents?type=${doc}`} className="font-medium underline">
                        Upload {DOC_LABEL[doc]}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {items.map((s) => (
              <ScholarshipCard key={s._id} scholarship={s} match={s.match} />
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export default Matches;
