import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

const Home = () => {
  const { user } = useAuth();

  return (
    <div>
      <section className="max-w-6xl mx-auto px-4 pt-16 pb-14 sm:pt-24 sm:pb-20 grid lg:grid-cols-[1.1fr_0.9fr] gap-12 items-center">
        <div>
          <p className="text-sm font-medium text-accent-600 mb-4">
            अवसर सेतु — a bridge to opportunity
          </p>
          <h1 className="text-4xl sm:text-5xl font-semibold text-ink leading-[1.1] max-w-lg">
            Every scholarship you qualify for, in one place
          </h1>
          <p className="mt-5 text-base text-ink/70 max-w-md leading-relaxed">
            Set up your profile once — state, education level, category, family
            income — and Avsar Setu filters India's scholarships down to the ones
            you can actually apply for.
          </p>
          <div className="mt-8 flex items-center gap-4">
            <Link
              to="/scholarships"
              className="px-6 py-3 rounded-md bg-brand-600 text-white font-medium hover:bg-brand-700 transition-colors"
            >
              Browse scholarships
            </Link>
            {!user && (
              <Link
                to="/register"
                className="px-6 py-3 text-ink font-medium hover:text-brand-600 transition-colors"
              >
                Create free account
              </Link>
            )}
          </div>
        </div>

        {/* Bridge motif: profile on one side, matched scholarships on the other */}
        <div className="relative bg-white border border-brand-100 rounded-lg p-8">
          <div className="flex items-center justify-between text-xs font-medium text-ink/50 mb-6">
            <span>YOUR PROFILE</span>
            <span>MATCHED SCHOLARSHIPS</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex-1 space-y-2">
              {["State", "Education level", "Category", "Family income"].map((f) => (
                <div key={f} className="text-sm bg-brand-50 text-brand-700 rounded px-3 py-2">
                  {f}
                </div>
              ))}
            </div>
            <svg width="40" height="120" viewBox="0 0 40 120" className="shrink-0 text-accent-500">
              <path
                d="M2 20 C 20 20, 20 100, 38 100"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeDasharray="4 4"
              />
              <circle cx="38" cy="100" r="3" fill="currentColor" />
            </svg>
            <div className="flex-1 space-y-2">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-9 bg-accent-50 border border-accent-100 rounded" />
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-brand-100 bg-white">
        <div className="max-w-6xl mx-auto px-4 py-16 grid sm:grid-cols-3 gap-10">
          {[
            {
              title: "Build your profile",
              desc: "Tell us your state, course, category, and family income — once.",
            },
            {
              title: "Discover matches",
              desc: "Search and filter scholarships by the eligibility rules that actually apply to you.",
            },
            {
              title: "Apply directly",
              desc: "Every listing links straight to its official application page.",
            },
          ].map((f) => (
            <div key={f.title} className="border-l-2 border-accent-400 pl-5">
              <h3 className="font-semibold text-ink font-display text-lg">{f.title}</h3>
              <p className="text-sm text-ink/60 mt-1.5 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default Home;
