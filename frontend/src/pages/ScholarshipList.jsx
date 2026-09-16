import { useEffect, useState, useCallback } from "react";
import api from "../api/axios.js";
import ScholarshipCard from "../components/ScholarshipCard.jsx";
import FilterBar from "../components/FilterBar.jsx";

const emptyFilters = { search: "", state: "", educationLevel: "", category: "", maxIncome: "" };

const ScholarshipList = () => {
  const [filters, setFilters] = useState(emptyFilters);
  const [scholarships, setScholarships] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);

  const fetchScholarships = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = Object.fromEntries(
        Object.entries({ ...filters, page }).filter(([, v]) => v !== "")
      );
      const res = await api.get("/scholarships", { params });
      setScholarships(res.data.scholarships);
      setPages(res.data.pagination.pages);
    } catch (err) {
      setError("Could not load scholarships. Is the backend running?");
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    const timeout = setTimeout(fetchScholarships, 300); // debounce search typing
    return () => clearTimeout(timeout);
  }, [fetchScholarships]);

  const handleFilterChange = (next) => {
    setPage(1);
    setFilters(next);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-bold text-gray-900 mb-1">Browse Scholarships</h1>
      <p className="text-gray-500 text-sm mb-6">
        Filter by state, education level, category, and income to find what fits you.
      </p>

      <div className="mb-6">
        <FilterBar filters={filters} onChange={handleFilterChange} onReset={() => setFilters(emptyFilters)} />
      </div>

      {loading && <div className="text-center py-16 text-gray-400">Loading scholarships...</div>}
      {error && <div className="text-center py-16 text-red-500">{error}</div>}

      {!loading && !error && scholarships.length === 0 && (
        <div className="text-center py-16 text-gray-400">No scholarships match your filters.</div>
      )}

      {!loading && !error && scholarships.length > 0 && (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {scholarships.map((s) => (
              <ScholarshipCard key={s._id} scholarship={s} />
            ))}
          </div>

          {pages > 1 && (
            <div className="flex items-center justify-center gap-3 mt-8">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-3 py-1.5 rounded-md border border-gray-300 text-sm disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-sm text-gray-500">
                Page {page} of {pages}
              </span>
              <button
                disabled={page >= pages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 rounded-md border border-gray-300 text-sm disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default ScholarshipList;
