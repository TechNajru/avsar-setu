import { useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import api from "../api/axios.js";

const EDUCATION_LEVELS = ["10th", "12th", "diploma", "undergraduate", "postgraduate", "phd"];
const CATEGORIES = ["general", "obc", "sc", "st", "ews", "minority", "other"];

const Profile = () => {
  const { user, updateUser } = useAuth();
  const [form, setForm] = useState({
    name: user.name || "",
    state: user.state || "",
    educationLevel: user.educationLevel || "",
    course: user.course || "",
    category: user.category || "",
    familyIncome: user.familyIncome ?? "",
    gender: user.gender || "",
    percentage: user.percentage ?? "",
    board: user.board || "",
    institution: user.institution || "",
    passingYear: user.passingYear ?? "",
  });
  const [status, setStatus] = useState({ type: "", message: "" });
  const [saving, setSaving] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatus({ type: "", message: "" });
    try {
      const num = (v) => (v === "" ? null : Number(v));
      const payload = {
        ...form,
        familyIncome: num(form.familyIncome),
        percentage: num(form.percentage),
        passingYear: num(form.passingYear),
      };
      const res = await api.put("/profile", payload);
      updateUser(res.data.user);
      setStatus({ type: "success", message: "Profile updated successfully." });
    } catch (err) {
      setStatus({ type: "error", message: err.response?.data?.message || "Failed to update profile." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <h1 className="text-2xl font-bold text-gray-900 mb-1">My Profile</h1>
      <p className="text-gray-500 text-sm mb-6">
        Keep this updated — it's what we use to match you with eligible scholarships.
      </p>

      {!user.profileCompleted && (
        <div className="bg-amber-50 text-amber-800 text-sm rounded-md px-3 py-2 mb-4">
          Complete your profile to unlock personalized scholarship recommendations.
        </div>
      )}

      {status.message && (
        <div
          className={`text-sm rounded-md px-3 py-2 mb-4 ${
            status.type === "success" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"
          }`}
        >
          {status.message}
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
          <input
            name="name"
            value={form.name}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">State</label>
            <input
              name="state"
              value={form.state}
              onChange={handleChange}
              placeholder="e.g. Himachal Pradesh"
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Education Level</label>
            <select
              name="educationLevel"
              value={form.educationLevel}
              onChange={handleChange}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="">Select</option>
              {EDUCATION_LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Course</label>
            <input
              name="course"
              value={form.course}
              onChange={handleChange}
              placeholder="e.g. B.Tech CSE"
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
            <select
              name="category"
              value={form.category}
              onChange={handleChange}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="">Select</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c.toUpperCase()}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Annual Family Income (₹)</label>
          <input
            type="number"
            name="familyIncome"
            value={form.familyIncome}
            onChange={handleChange}
            placeholder="e.g. 300000"
            className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>


        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Gender</label>
          <select
            name="gender"
            value={form.gender}
            onChange={handleChange}
            className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <option value="">Prefer not to say</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="other">Other</option>
          </select>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Latest Percentage (%)</label>
            <input
              type="number"
              step="0.01"
              name="percentage"
              value={form.percentage}
              onChange={handleChange}
              placeholder="e.g. 85.4"
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Year of Passing</label>
            <input
              type="number"
              name="passingYear"
              value={form.passingYear}
              onChange={handleChange}
              placeholder="e.g. 2024"
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Board / University</label>
            <input
              name="board"
              value={form.board}
              onChange={handleChange}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">School / College</label>
            <input
              name="institution"
              value={form.institution}
              onChange={handleChange}
              className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>
        </div>

        <p className="text-xs text-gray-400">
          Tip: <a href="/documents" className="text-brand-600 underline">upload a marksheet or certificate</a> to
          fill these in automatically.
        </p>

        <button
          type="submit"
          disabled={saving}
          className="bg-brand-600 text-white font-medium px-5 py-2.5 rounded-md hover:bg-brand-700 disabled:opacity-60"
        >
          {saving ? "Saving..." : "Save Profile"}
        </button>
      </form>
    </div>
  );
};

export default Profile;
