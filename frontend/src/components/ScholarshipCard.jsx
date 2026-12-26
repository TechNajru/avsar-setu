import { Link } from "react-router-dom";
import SaveButton from "./SaveButton.jsx";

const daysLeft = (deadline) => {
  const diff = Math.ceil((new Date(deadline) - new Date()) / (1000 * 60 * 60 * 24));
  return diff;
};

const ScholarshipCard = ({ scholarship, match }) => {
  const left = daysLeft(scholarship.deadline);
  const urgent = left <= 14 && left >= 0;

  return (
    <div className="bg-white border border-brand-100 border-l-[3px] border-l-accent-500 rounded-sm p-5 flex flex-col gap-3 hover:border-brand-200 transition-colors">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-accent-600">
          {scholarship.category}
        </span>
        {left >= 0 ? (
          <span className={`text-xs font-medium ${urgent ? "text-red-600" : "text-ink/50"}`}>
            {left === 0 ? "Closes today" : `${left} days left`}
          </span>
        ) : (
          <span className="text-xs font-medium text-ink/30">Closed</span>
        )}
      </div>

      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold text-ink leading-snug font-display">{scholarship.title}</h3>
        <SaveButton scholarshipId={scholarship._id} />
      </div>
      <p className="text-sm text-ink/50">{scholarship.provider}</p>

      <p className="text-sm text-ink/70 line-clamp-2">{scholarship.eligibilityText}</p>

      {match && (
        <div className="bg-brand-50 rounded-sm px-3 py-2 space-y-1">
          <p className="text-xs font-semibold text-brand-600">
            {match.eligible ? `${match.score}% criteria confirmed` : "You don't meet all the criteria"}
          </p>
          <ul className="space-y-0.5">
            {match.checks.map((c) => (
              <li
                key={c.key}
                className={`text-xs flex gap-1.5 ${
                  c.status === "pass" ? "text-green-700" : c.status === "fail" ? "text-red-700" : "text-amber-700"
                }`}
              >
                <span>{c.status === "pass" ? "✓" : c.status === "fail" ? "✗" : "?"}</span>
                <span>{c.text}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex items-center justify-between mt-auto pt-2 border-t border-brand-50">
        <span className="font-semibold text-ink">{scholarship.amount}</span>
        <Link
          to={`/scholarships/${scholarship._id}`}
          className="text-sm font-medium text-brand-600 hover:text-brand-700"
        >
          View details →
        </Link>
      </div>
    </div>
  );
};

export default ScholarshipCard;
