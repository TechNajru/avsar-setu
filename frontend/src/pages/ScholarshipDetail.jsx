import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import api from "../api/axios.js";
import SaveButton from "../components/SaveButton.jsx";

const formatDate = (d) =>
  new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

const daysLeft = (deadline) =>
  Math.ceil((new Date(deadline) - new Date()) / (1000 * 60 * 60 * 24));

const ScholarshipDetail = () => {
  const { id } = useParams();
  const [scholarship, setScholarship] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    setError("");
    api
      .get(`/scholarships/${id}`)
      .then((res) => setScholarship(res.data.scholarship))
      .catch((err) =>
        setError(err.response?.data?.message || "Could not load this scholarship.")
      )
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return <div className="text-center py-24 text-ink/40">Loading...</div>;
  }

  if (error || !scholarship) {
    return (
      <div className="max-w-xl mx-auto px-4 py-24 text-center">
        <p className="text-ink/60">{error || "Scholarship not found."}</p>
        <Link to="/scholarships" className="text-brand-600 font-medium hover:underline mt-4 inline-block">
          ← Back to all scholarships
        </Link>
      </div>
    );
  }

  const left = daysLeft(scholarship.deadline);
  const e = scholarship.eligibility || {};

  const criteria = [
    { label: "States", value: e.states?.join(", ") || "All India" },
    { label: "Education level", value: e.educationLevels?.length ? e.educationLevels.join(", ") : "Any" },
    { label: "Category", value: e.categories?.length ? e.categories.join(", ").toUpperCase() : "Open to all" },
    {
      label: "Max family income",
      value: e.maxFamilyIncome ? `₹${e.maxFamilyIncome.toLocaleString("en-IN")} / year` : "No limit",
    },
    { label: "Gender", value: e.genders?.join(", ") || "All" },
    { label: "Min. percentage", value: e.minPercentage ? `${e.minPercentage}%` : "Not specified" },
  ];

  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <Link to="/scholarships" className="text-sm text-brand-600 hover:underline">
        ← Back to all scholarships
      </Link>

      <div className="mt-4 flex items-start justify-between gap-4">
        <div>
          <span className="text-xs font-medium text-accent-600">{scholarship.category}</span>
          <h1 className="text-2xl sm:text-3xl font-semibold text-ink font-display mt-1 leading-tight">
            {scholarship.title}
          </h1>
          <p className="text-ink/50 mt-1">{scholarship.provider}</p>
        </div>
        <div className="text-right shrink-0">
          <p className="font-semibold text-ink text-lg">{scholarship.amount}</p>
          {left >= 0 ? (
            <p className={`text-xs mt-1 ${left <= 14 ? "text-red-600" : "text-ink/50"}`}>
              {left === 0 ? "Closes today" : `${left} days left`} · {formatDate(scholarship.deadline)}
            </p>
          ) : (
            <p className="text-xs mt-1 text-ink/30">Closed on {formatDate(scholarship.deadline)}</p>
          )}
        </div>
      </div>

      <p className="mt-6 text-ink/80 leading-relaxed">{scholarship.description}</p>

      <div className="mt-8 bg-white border border-brand-100 rounded-sm p-6">
        <h2 className="font-semibold text-ink font-display text-lg mb-4">Eligibility criteria</h2>
        <dl className="grid sm:grid-cols-2 gap-x-8 gap-y-4">
          {criteria.map((c) => (
            <div key={c.label}>
              <dt className="text-xs font-medium text-ink/40 uppercase tracking-wide">{c.label}</dt>
              <dd className="text-sm text-ink mt-0.5">{c.value}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-ink/60 mt-5 pt-4 border-t border-brand-50">
          {scholarship.eligibilityText}
        </p>
      </div>

      <div className="mt-8 flex items-center gap-4">
      <a
        href={scholarship.applicationLink}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-block px-6 py-3 rounded-md bg-brand-600 text-white font-medium hover:bg-brand-700 transition-colors"
      >
        Apply on official site →
      </a>
      <SaveButton scholarshipId={scholarship._id} withLabel />
      </div>
    </div>
  );
};

export default ScholarshipDetail;
