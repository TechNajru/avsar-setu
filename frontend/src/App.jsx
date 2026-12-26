import { Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import Home from "./pages/Home.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import Profile from "./pages/Profile.jsx";
import ScholarshipList from "./pages/ScholarshipList.jsx";
import ScholarshipDetail from "./pages/ScholarshipDetail.jsx";
import Documents from "./pages/Documents.jsx";
import Matches from "./pages/Matches.jsx";
import Saved from "./pages/Saved.jsx";
import AdminRoute from "./components/AdminRoute.jsx";
import AdminScholarships from "./pages/admin/AdminScholarships.jsx";

function App() {
  return (
    <div className="min-h-screen flex flex-col bg-paper">
      <Navbar />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/scholarships" element={<ScholarshipList />} />
          <Route path="/scholarships/:id" element={<ScholarshipDetail />} />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/documents"
            element={
              <ProtectedRoute>
                <Documents />
              </ProtectedRoute>
            }
          />
          <Route
            path="/matches"
            element={
              <ProtectedRoute>
                <Matches />
              </ProtectedRoute>
            }
          />
          <Route
            path="/saved"
            element={
              <ProtectedRoute>
                <Saved />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <AdminScholarships />
              </AdminRoute>
            }
          />
          <Route
            path="*"
            element={
              <div className="max-w-xl mx-auto px-4 py-24 text-center">
                <h1 className="text-2xl font-semibold text-ink font-display">Page not found</h1>
                <p className="text-ink/60 mt-2 text-sm">
                  The page you're looking for doesn't exist.
                </p>
              </div>
            }
          />
        </Routes>
      </main>
      <footer className="border-t border-brand-100 py-6">
        <div className="max-w-6xl mx-auto px-4 text-sm text-ink/40">
          Avsar Setu — built for Indian students, one scholarship at a time.
        </div>
      </footer>
    </div>
  );
}

export default App;
