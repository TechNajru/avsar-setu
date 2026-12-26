import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
      <nav className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 font-bold text-lg text-brand-700">
          <span className="w-8 h-8 rounded-lg bg-brand-600 text-white flex items-center justify-center text-sm">
            AS
          </span>
          Avsar Setu
        </Link>

        <div className="flex items-center gap-6 text-sm font-medium">
          <Link to="/scholarships" className="text-gray-600 hover:text-brand-600">
            Scholarships
          </Link>

          {user ? (
            <>
              <Link to="/matches" className="text-gray-600 hover:text-brand-600">
                My Matches
              </Link>
              <Link to="/saved" className="text-gray-600 hover:text-brand-600">
                Saved
              </Link>
              <Link to="/documents" className="text-gray-600 hover:text-brand-600">
                Documents
              </Link>
              <Link to="/profile" className="text-gray-600 hover:text-brand-600">
                My Profile
              </Link>
              {user.role === "admin" && (
                <Link to="/admin" className="text-brand-700 hover:text-brand-600">
                  Admin
                </Link>
              )}
              <span className="hidden sm:inline text-gray-400">Hi, {user.name.split(" ")[0]}</span>
              <button
                onClick={handleLogout}
                className="px-3 py-1.5 rounded-md bg-gray-100 hover:bg-gray-200 text-gray-700"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="text-gray-600 hover:text-brand-600">
                Login
              </Link>
              <Link
                to="/register"
                className="px-3 py-1.5 rounded-md bg-brand-600 text-white hover:bg-brand-700"
              >
                Get Started
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
};

export default Navbar;
