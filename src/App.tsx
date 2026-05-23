import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import DashboardLayout from './layouts/DashboardLayout';
import Login from './views/Login';

// Admin Views
import AdminOverview from './views/admin/Overview';
import StudentManagement from './views/admin/StudentManagement';
import OrgManagement from './views/admin/OrgManagement';

// Placeholders for other roles
const StudentDashboard = () => <div className="p-8 text-2xl font-bold">Student Dashboard (Coming Soon)</div>;
const OrgDashboard = () => <div className="p-8 text-2xl font-bold">Organization Dashboard (Coming Soon)</div>;
const Profile = () => <div className="p-8 text-2xl font-bold">User Profile</div>;
const Settings = () => <div className="p-8 text-2xl font-bold">Account Settings</div>;

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/login" element={<Login />} />
          
          {/* Protected Dashboard Routes */}
          <Route element={<ProtectedRoute />}>
            <Route element={<DashboardLayout />}>
              
              {/* Admin Shared Routes */}
              <Route element={<ProtectedRoute allowedRoles={['Admin']} />}>
                <Route path="/admin" element={<AdminOverview />} />
                <Route path="/admin/students" element={<StudentManagement />} />
                <Route path="/admin/organizations" element={<OrgManagement />} />
              </Route>

              {/* Student Routes */}
              <Route element={<ProtectedRoute allowedRoles={['Student']} />}>
                <Route path="/student" element={<StudentDashboard />} />
              </Route>

              {/* Org Routes */}
              <Route element={<ProtectedRoute allowedRoles={['Organization']} />}>
                <Route path="/org" element={<OrgDashboard />} />
              </Route>

              {/* Common Protected Routes */}
              <Route path="/profile" element={<Profile />} />
              <Route path="/settings" element={<Settings />} />

            </Route>
          </Route>

          {/* Root redirect */}
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
