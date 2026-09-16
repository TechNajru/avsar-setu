import { Link } from "react-router-dom";

const daysLeft = (deadline) => {
  const diff = Math.ceil((new Date(deadline) - new Date()) / (1000 * 60 * 60 * 24));
  return diff;
};

const ScholarshipCard = ({ scholarship }) => {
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

      <h3 className="font-semibold text-ink leading-snug font-display">{scholarship.title}</h3>
      <p className="text-sm text-ink/50">{scholarship.provider}</p>

      <p className="text-sm text-ink/70 line-clamp-2">{scholarship.eligibilityText}</p>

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
