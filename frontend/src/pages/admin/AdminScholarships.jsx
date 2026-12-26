import { useCallback, useEffect, useState } from "react";
import api from "../../api/axios.js";

const EMPTY = {
  title: "", provider: "", description: "", amount: "", applicationLink: "", deadline: "", eligibilityText: "",
  category: "General", isActive: true,
  states: "All India", educationLevels: [], categories: [], gender: "All", maxFamilyIncome: "", minPercentage: "",
};

const toForm = (s) => ({
  title: s.title, provider: s.provider, description: s.description, amount: s.amount,
  applicationLink: s.applicationLink, deadline: String(s.deadline).slice(0, 10), eligibilityText: s.eligibilityText,
  category: s.category || "General", isActive: s.isActive,
  states: (s.eligibility?.states || []).join(", "),
  educationLevels: s.eligibility?.educationLevels || [],
  categories: s.eligibility?.categories || [],
  gender: s.eligibility?.genders?.[0] || "All",
  maxFamilyIncome: s.eligibility?.maxFamilyIncome ?? "",
  minPercentage: s.eligibility?.minPercentage ?? "",
});

const toPayload = (f) => ({
  title: f.title, provider: f.provider, description: f.description, amount: f.amount,
  applicationLink: f.applicationLink, deadline: f.deadline, eligibilityText: f.eligibilityText,
  category: f.category, isActive: f.isActive,
  eligibility: {
    states: f.states, educationLevels: f.educationLevels, categories: f.categories,
    genders: [f.gender], maxFamilyIncome: f.maxFamilyIncome, minPercentage: f.minPercentage,
  },
});

const inputCls = "w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500";
const Field = ({ label, hint, children }) => (
  <label className="block">
    <span className="block text-xs font-medium text-gray-700 mb-1">{label}</span>
    {children}
    {hint && <span className="block text-xs text-gray-400 mt-1">{hint}</span>}
  </label>
);

const ScholarshipForm = ({ initial, options, onClose, onSaved }) => {
  const [f, setF] = useState(initial.form);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const toggle = (k, v) => setF({ ...f, [k]: f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v] });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (initial.id) await api.put(`/admin/scholarships/${initial.id}`, toPayload(f));
      else await api.post("/admin/scholarships", toPayload(f));
      onSaved();
    } catch (err) {
      setError(err.response?.data?.message || "Could not save.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-20 bg-black/40 flex items-start justify-center overflow-y-auto p-4">
      <form onSubmit={submit} className="bg-white rounded-xl shadow-xl w-full max-w-2xl my-8 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-ink font-display">{initial.id ? "Edit scholarship" : "Add scholarship"}</h2>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none" aria-label="Close">×</button>
        </div>

        <Field label="Title *"><input className={inputCls} value={f.title} onChange={set("title")} required /></Field>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Provider *"><input className={inputCls} value={f.provider} onChange={set("provider")} required /></Field>
          <Field label="Amount *" hint="e.g. ₹12,000 per year"><input className={inputCls} value={f.amount} onChange={set("amount")} required /></Field>
        </div>
        <Field label="Description *"><textarea className={inputCls} rows={3} value={f.description} onChange={set("description")} required /></Field>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Application link *"><input type="url" className={inputCls} value={f.applicationLink} onChange={set("applicationLink")} placeholder="https://" required /></Field>
          <Field label="Deadline *"><input type="date" className={inputCls} value={f.deadline} onChange={set("deadline")} required /></Field>
        </div>
        <Field label="Eligibility summary (shown to students) *">
          <input className={inputCls} value={f.eligibilityText} onChange={set("eligibilityText")} required />
        </Field>

        <fieldset className="border border-gray-200 rounded-lg p-4 space-y-4">
          <legend className="text-xs font-semibold text-gray-500 px-1">Matching rules (used for eligibility checks)</legend>
          <Field label="States" hint="Comma-separated. Use “All India” for no state restriction.">
            <input className={inputCls} value={f.states} onChange={set("states")} />
          </Field>
          <div>
            <span className="block text-xs font-medium text-gray-700 mb-1">Education levels <span className="text-gray-400">(none = any)</span></span>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {options.levels.map((l) => (
                <label key={l} className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={f.educationLevels.includes(l)} onChange={() => toggle("educationLevels", l)} />{l}</label>
              ))}
            </div>
          </div>
          <div>
            <span className="block text-xs font-medium text-gray-700 mb-1">Student categories <span className="text-gray-400">(none = any)</span></span>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {options.categories.map((c) => (
                <label key={c} className="flex items-center gap-1.5 text-sm uppercase"><input type="checkbox" checked={f.categories.includes(c)} onChange={() => toggle("categories", c)} />{c}</label>
              ))}
            </div>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <Field label="Gender">
              <select className={inputCls} value={f.gender} onChange={set("gender")}>{options.genders.map((g) => <option key={g}>{g}</option>)}</select>
            </Field>
            <Field label="Max family income (₹)" hint="Empty = no limit"><input type="number" min="0" className={inputCls} value={f.maxFamilyIncome} onChange={set("maxFamilyIncome")} /></Field>
            <Field label="Min. percentage" hint="Empty = none"><input type="number" min="0" max="100" step="0.1" className={inputCls} value={f.minPercentage} onChange={set("minPercentage")} /></Field>
          </div>
        </fieldset>

        <div className="grid sm:grid-cols-2 gap-4 items-end">
          <Field label="Category tag">
            <select className={inputCls} value={f.category} onChange={set("category")}>{options.tags.map((t) => <option key={t}>{t}</option>)}</select>
          </Field>
          <label className="flex items-center gap-2 text-sm pb-2"><input type="checkbox" checked={f.isActive} onChange={(e) => setF({ ...f, isActive: e.target.checked })} />Visible to students</label>
        </div>

        {error && <p className="text-sm text-red-600 bg-red-50 rounded-md px-3 py-2">{error}</p>}
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm rounded-md bg-gray-100 hover:bg-gray-200">Cancel</button>
          <button disabled={busy} className="px-4 py-2 text-sm rounded-md bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-60">{busy ? "Saving..." : "Save"}</button>
        </div>
      </form>
    </div>
  );
};

const AdminScholarships = () => {
  const [options, setOptions] = useState(null);
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null); // { id?, form }

  useEffect(() => {
    api.get("/admin/options").then((r) => setOptions(r.data)).catch(() => setError("Could not load admin options."));
  }, []);

  // debounce the search box
  useEffect(() => {
    const t = setTimeout(() => { setQuery(search); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(() => {
    setLoading(true);
    api
      .get("/admin/scholarships", { params: { search: query || undefined, status: status || undefined, page } })
      .then((r) => { setItems(r.data.scholarships); setPagination(r.data.pagination); setError(""); })
      .catch(() => setError("Could not load scholarships."))
      .finally(() => setLoading(false));
  }, [query, status, page]);

  useEffect(load, [load]);

  const toggleActive = async (s) => {
    try { await api.patch(`/admin/scholarships/${s._id}/active`, { isActive: !s.isActive }); load(); }
    catch { setError("Could not update visibility."); }
  };
  const remove = async (s) => {
    if (!window.confirm(`Delete "${s.title}" permanently?\n\nIt will also disappear from students' saved lists. To just hide it, use Hide instead.`)) return;
    try { await api.delete(`/admin/scholarships/${s._id}`); load(); }
    catch { setError("Could not delete."); }
  };

  const now = Date.now();

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 font-display">Manage scholarships</h1>
          <p className="text-sm text-gray-500">{pagination.total} total · changes go live immediately</p>
        </div>
        <button
          disabled={!options}
          onClick={() => setEditing({ form: EMPTY })}
          className="bg-brand-600 text-white text-sm font-medium px-4 py-2 rounded-md hover:bg-brand-700 disabled:opacity-60"
        >
          + Add scholarship
        </button>
      </div>

      <div className="flex flex-wrap gap-3 mb-4">
        <input className={inputCls + " sm:max-w-xs"} placeholder="Search title or provider" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className={inputCls + " sm:max-w-[10rem]"} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All statuses</option>
          <option value="active">Live</option>
          <option value="inactive">Hidden</option>
          <option value="expired">Expired</option>
        </select>
      </div>

      {error && <p className="text-sm text-red-600 bg-red-50 rounded-md px-3 py-2 mb-4">{error}</p>}

      <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs text-gray-500">
            <tr><th className="px-4 py-3">Scholarship</th><th className="px-4 py-3">Deadline</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading && <tr><td colSpan={4} className="px-4 py-10 text-center text-gray-400">Loading...</td></tr>}
            {!loading && items.length === 0 && <tr><td colSpan={4} className="px-4 py-10 text-center text-gray-400">No scholarships found.</td></tr>}
            {!loading && items.map((s) => {
              const expired = new Date(s.deadline).getTime() < now;
              return (
                <tr key={s._id}>
                  <td className="px-4 py-3"><p className="font-medium text-ink">{s.title}</p><p className="text-xs text-gray-500">{s.provider} · {s.category}</p></td>
                  <td className="px-4 py-3 whitespace-nowrap">{new Date(s.deadline).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className={`text-xs font-medium px-2 py-1 rounded-full ${!s.isActive ? "bg-gray-100 text-gray-600" : expired ? "bg-amber-50 text-amber-700" : "bg-green-50 text-green-700"}`}>
                      {!s.isActive ? "Hidden" : expired ? "Expired" : "Live"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap space-x-3">
                    <button onClick={() => setEditing({ id: s._id, form: toForm(s) })} className="text-brand-600 hover:underline">Edit</button>
                    <button onClick={() => toggleActive(s)} className="text-gray-600 hover:underline">{s.isActive ? "Hide" : "Show"}</button>
                    <button onClick={() => remove(s)} className="text-red-600 hover:underline">Delete</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {pagination.pages > 1 && (
        <div className="flex items-center justify-center gap-4 mt-5 text-sm">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="px-3 py-1.5 rounded-md bg-gray-100 disabled:opacity-40">Previous</button>
          <span className="text-gray-500">Page {pagination.page} of {pagination.pages}</span>
          <button disabled={page >= pagination.pages} onClick={() => setPage(page + 1)} className="px-3 py-1.5 rounded-md bg-gray-100 disabled:opacity-40">Next</button>
        </div>
      )}

      {editing && options && (
        <ScholarshipForm initial={editing} options={options} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
      )}
    </div>
  );
};

export default AdminScholarships;
