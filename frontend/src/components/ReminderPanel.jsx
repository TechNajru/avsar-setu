import { useEffect, useState } from "react";
import api from "../api/axios.js";

const fmt = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const label = (n) => (n === 0 ? "Closes today" : n === 1 ? "Closes tomorrow" : `${n} days left`);
const tone = (n) => (n <= 3 ? "bg-red-50 text-red-700" : n <= 7 ? "bg-amber-50 text-amber-700" : "bg-gray-100 text-gray-600");

const ReminderPanel = () => {
  const [data, setData] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/reminders").then((res) => setData(res.data)).catch(() => setError("Could not load deadlines."));
  }, []);

  const toggleEmail = async () => {
    setSaving(true);
    setError("");
    try {
      const res = await api.put("/reminders/settings", { emailReminders: !data.emailReminders });
      setData({ ...data, emailReminders: res.data.emailReminders });
    } catch {
      setError("Could not update your reminder setting.");
    } finally {
      setSaving(false);
    }
  };

  if (!data) return error ? <p className="text-sm text-red-500 mb-6">{error}</p> : null;

  return (
    <section className="bg-white border border-gray-200 rounded-xl p-5 mb-8">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
        <div>
          <h2 className="font-semibold text-ink font-display">Closing soon</h2>
          <p className="text-xs text-gray-500">Saved scholarships with a deadline in the next 30 days.</p>
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={data.emailReminders}
            disabled={saving}
            onChange={toggleEmail}
            className="h-4 w-4 accent-brand-600"
          />
          Email me 7, 3 and 1 day before
        </label>
      </div>

      {data.emailReminders && !data.emailConfigured && (
        <p className="text-xs text-amber-700 bg-amber-50 rounded-md px-3 py-2 mb-3">
          Email sending isn't set up on this server yet (no SMTP settings), so reminders are only logged for now.
        </p>
      )}
      {error && <p className="text-sm text-red-500 mb-2">{error}</p>}

      {data.upcoming.length === 0 ? (
        <p className="text-sm text-gray-500">Nothing closing in the next 30 days.</p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {data.upcoming.map((u) => (
            <li key={u._id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink truncate">{u.title}</p>
                <p className="text-xs text-gray-500">
                  {u.provider} · {fmt(u.deadline)}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className={`text-xs font-medium px-2 py-1 rounded-full ${tone(u.daysLeft)}`}>{label(u.daysLeft)}</span>
                <a href={u.applicationLink} target="_blank" rel="noopener noreferrer" className="text-sm text-brand-600 hover:underline">
                  Apply
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default ReminderPanel;
