import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

// Client-side convenience only — the real protection is the server's adminOnly middleware.
const AdminRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="text-center py-20 text-gray-500">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "admin") {
    return (
      <div className="max-w-xl mx-auto px-4 py-24 text-center">
        <h1 className="text-2xl font-semibold text-ink font-display">Admins only</h1>
        <p className="text-ink/60 mt-2 text-sm">Your account doesn't have access to this page.</p>
      </div>
    );
  }
  return children;
};

export default AdminRoute;
