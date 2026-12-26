import { useSaved } from "../context/SavedContext.jsx";

// Bookmark toggle. Renders nothing for logged-out visitors.
const SaveButton = ({ scholarshipId, withLabel = false }) => {
  const { enabled, isSaved, toggle } = useSaved();
  if (!enabled) return null;
  const saved = isSaved(scholarshipId);

  return (
    <button
      type="button"
      onClick={() => toggle(scholarshipId)}
      aria-pressed={saved}
      aria-label={saved ? "Remove from saved scholarships" : "Save scholarship"}
      className={`inline-flex items-center gap-1.5 text-sm rounded-md px-2 py-1 transition-colors ${
        saved ? "text-accent-600 bg-accent-50" : "text-ink/40 hover:text-accent-600 hover:bg-accent-50"
      }`}
    >
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2">
        <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z" strokeLinejoin="round" />
      </svg>
      {withLabel && <span>{saved ? "Saved" : "Save"}</span>}
    </button>
  );
};

export default SaveButton;
