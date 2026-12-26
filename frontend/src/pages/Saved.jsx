import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/axios.js";
import ScholarshipCard from "../components/ScholarshipCard.jsx";
import ReminderPanel from "../components/ReminderPanel.jsx";

const Saved = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = () =>
    api
      .get("/saved")
      .then((res) => setItems(res.data.scholarships))
      .catch(() => setError("Could not load your saved scholarships."))
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-bold text-gray-900 mb-1 font-display">Saved scholarships</h1>
      <p className="text-gray-500 text-sm mb-6">
        Your shortlist. Eligibility shown here is checked against your current profile, so it updates when you add documents.
        Un-bookmarking a card keeps it on screen until you leave, so you can undo.
      </p>

      <ReminderPanel />

      {loading && <div className="text-center py-16 text-gray-400">Loading...</div>}
      {error && <div className="text-center py-16 text-red-500">{error}</div>}

      {!loading && !error && items.length === 0 && (
        <div className="bg-white border border-gray-200 rounded-xl p-8 text-center">
          <p className="text-ink font-medium mb-1">Nothing saved yet.</p>
          <p className="text-sm text-gray-500 mb-4">Tap the bookmark on any scholarship to keep it here.</p>
          <Link to="/matches" className="bg-brand-600 text-white text-sm font-medium px-4 py-2 rounded-md hover:bg-brand-700">
            See my matches
          </Link>
        </div>
      )}

      {items.length > 0 && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((s) => (
            <ScholarshipCard key={s._id} scholarship={s} match={s.match} />
          ))}
        </div>
      )}
    </div>
  );
};

export default Saved;
