const EDUCATION_LEVELS = ["10th", "12th", "diploma", "undergraduate", "postgraduate", "phd"];
const CATEGORIES = ["Merit", "Need-based", "Minority", "Girls", "Sports"];
const STATES = [
  "Himachal Pradesh",
  "Punjab",
  "Haryana",
  "Delhi",
  "Uttar Pradesh",
  "Maharashtra",
  "Karnataka",
  "Tamil Nadu",
  "West Bengal",
  "Rajasthan",
];

const FilterBar = ({ filters, onChange, onReset }) => {
  const handle = (key) => (e) => onChange({ ...filters, [key]: e.target.value });

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 flex flex-wrap gap-3 items-end">
      <div className="flex-1 min-w-[200px]">
        <label className="block text-xs font-medium text-gray-500 mb-1">Search</label>
        <input
          type="text"
          value={filters.search}
          onChange={handle("search")}
          placeholder="Search by title, provider..."
          className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-500 mb-1">State</label>
        <select
          value={filters.state}
          onChange={handle("state")}
          className="border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
        >
          <option value="">Any</option>
          {STATES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-500 mb-1">Education Level</label>
        <select
          value={filters.educationLevel}
          onChange={handle("educationLevel")}
          className="border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
        >
          <option value="">Any</option>
          {EDUCATION_LEVELS.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-500 mb-1">Type</label>
        <select
          value={filters.category}
          onChange={handle("category")}
          className="border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
        >
          <option value="">Any</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-500 mb-1">Max Family Income</label>
        <input
          type="number"
          value={filters.maxIncome}
          onChange={handle("maxIncome")}
          placeholder="e.g. 250000"
          className="w-36 border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
        />
      </div>

      <button
        onClick={onReset}
        className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-900"
      >
        Clear
      </button>
    </div>
  );
};

export default FilterBar;
